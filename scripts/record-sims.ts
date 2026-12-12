// Records every practice simulator as a deterministic frame sequence, so animations can be reviewed
// frame by frame and compared between versions.
//
// Usage:  npm run build && npm run record:sims -- [options]
//   --only unit,pbt        record these simulators (keys from SimMount: unit, pbt, canary, ...)
//   --lang de              page language (default en)
//   --mobile               Pixel 7 viewport instead of a 1280px desktop
//   --reduced-motion       emulate prefers-reduced-motion: reduce
//   --fps 10               frames per second of simulated time (default 10)
//   --scale 2              device pixel ratio of the frames (default 1)
//   --settle 2.5           seconds without change that end a step (default 2.5)
//   --base-url http://…    use a running server instead of starting `astro preview` on dist/
//   --out dir              output folder (default reports/sim-recordings)
//   --verify               record twice and fail if any frame differs
//
// Determinism: the page runs on Playwright's fake clock (setTimeout, requestAnimationFrame, Date,
// performance.now) and never advances on its own; performance.now is aligned to the 16 ms frame grid. Math.random is seeded. CSS animations and
// transitions are paused and seeked to the fake clock before every frame. Each frame is one step
// of 1/fps seconds of page time, so the same build gives byte-identical frames.
//
//   --scenarios            instead of the first steps below, drive every setting in src/sim/scenarios.ts
//                          on a fresh page and compare the page's outcome code with the table
//
// Output: <out>/index.html (player with scrubber, step list and filmstrip), one folder per
// simulator with frames and manifest.json, and an .mp4 per simulator when ffmpeg is on PATH.
// With --scenarios also <out>/findings.json: per setting the expected and the shown outcome code.
import { chromium, devices, type Locator, type Page } from '@playwright/test';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { SIM_SCENARIOS, type Pick, type SimKey } from '../src/sim/scenarios.ts';
import { CHANGES as SNAPSHOT_CHANGES } from '../src/sim/engine/snapshot.ts';

type Step =
  | { do: 'click'; sel: string; label: string; nth?: number; waitFor?: string; max?: number }
  | { do: 'clickEach'; sel: string; label: string; limit?: number; max?: number }
  | { do: 'fill'; sel: string; value: string; label: string; nth?: number; max?: number }
  | { do: 'select'; sel: string; value: string; label: string; nth?: number; max?: number }
  | { do: 'stepper'; label: string }
  | { do: 'radio'; value: string; label: string; max?: number }
  | { do: 'check'; sel: string; on: boolean; label: string; nth?: number; max?: number }
  | { do: 'reload'; label: string }
  | { do: 'expect'; label: string; scenario: string; expect: string[]; known?: string }
  | { do: 'note'; label: string };

const PRIMARY = '.btn:not(.ghost)';
const NEXT = '.sim-trace .sim-row .btn:last-child';

/** What a learner would do first. Selectors are scoped to the simulator and work in both languages. */
const SCENARIOS: Record<string, Step[]> = {
  unit: [
    { do: 'fill', sel: '.sim-table tbody tr:first-child input[type=number]', nth: 0, value: '0', label: 'Set age of example 1 to 0' },
    { do: 'fill', sel: '.sim-table tbody tr:first-child input[type=number]', nth: 1, value: '14000', label: 'Expect 14000 cents' },
    { do: 'click', sel: '.btn.ghost:not(.sm)', label: 'Add an example' },
  ],
  typecheck: [
    { do: 'click', sel: PRIMARY, label: 'Run the type checker', waitFor: '[data-typecheck-output] .sim-hint' },
    { do: 'clickEach', sel: '.sim-seg label', label: 'Switch revision', limit: 3 },
  ],
  mutation: [
    { do: 'click', sel: PRIMARY, label: 'Run mutation testing', max: 8 },
    { do: 'click', sel: '.btn.ghost:not(.sm)', nth: 0, label: 'Use better tests', max: 3 },
    { do: 'click', sel: PRIMARY, label: 'Run again', max: 8 },
  ],
  pbt: [{ do: 'click', sel: PRIMARY, label: 'Run properties', max: 8 }, { do: 'stepper', label: 'Shrink step' }],
  fuzz: [{ do: 'click', sel: PRIMARY, label: 'Start fuzzing', max: 8 }, { do: 'stepper', label: 'Trace step' }],
  differential: [{ do: 'click', sel: PRIMARY, label: 'Compare implementations' }, { do: 'stepper', label: 'Trace step' }],
  formal: [{ do: 'click', sel: PRIMARY, label: 'Check the model', max: 8 }, { do: 'stepper', label: 'Counterexample step' }],
  canary: [
    { do: 'click', sel: PRIMARY, label: 'Start the rollout (crash bug)', max: 12 },
    { do: 'click', sel: '.sim-seg label', nth: 2, label: 'Pick the silent bug' },
    { do: 'click', sel: PRIMARY, label: 'Start the rollout (silent bug)', max: 12 },
    { do: 'click', sel: 'input[type=checkbox]', label: 'Watch the business metric' },
    { do: 'click', sel: PRIMARY, label: 'Start the rollout (with metric)', max: 12 },
  ],
  flags: [
    { do: 'click', sel: PRIMARY, label: 'Trigger the incident' },
    { do: 'clickEach', sel: '.sim-seg label', label: 'Switch option', limit: 3 },
  ],
  tdd: [
    { do: 'click', sel: PRIMARY, label: 'Run the tests on the stub' },
    { do: 'click', sel: '.btn.ghost:not(.sm):not([hidden])', nth: 0, label: 'Show the solution (runs the tests)' },
    { do: 'click', sel: '.btn.ghost:not(.sm):not([hidden])', nth: 0, label: 'Use the cleaner version (refactor)' },
  ],
  regression: [{ do: 'click', sel: PRIMARY, label: 'Run the suite' }, { do: 'stepper', label: 'Trace step' }],
  snapshot: [
    { do: 'click', sel: '.snap-actions .btn', nth: 0, label: 'Approve change 1' },
    { do: 'click', sel: '.snap-actions .btn', nth: 3, label: 'Reject change 2' },
    { do: 'click', sel: 'input[type=checkbox]', label: 'Turn on auto-update' },
  ],
  contract: [
    { do: 'click', sel: PRIMARY, label: 'Verify the contract' },
    { do: 'clickEach', sel: 'input[type=checkbox]', label: 'Toggle provider change', limit: 4 },
  ],
  dbc: [
    { do: 'clickEach', sel: '.sim-seg label', label: 'Pick a caller', limit: 4 },
    { do: 'clickEach', sel: 'input[type=checkbox]', label: 'Toggle a contract', limit: 4 },
  ],
  lint: [
    { do: 'clickEach', sel: '.lint-rules input[type=checkbox]', label: 'Turn off a rule', limit: 2 },
    { do: 'click', sel: '.sim-seg label', nth: 1, label: 'Switch to the CI view' },
    { do: 'click', sel: PRIMARY, label: 'Run CI on the patch' },
  ],
  integrity: [
    { do: 'clickEach', sel: 'input[type=checkbox]', label: 'Turn on a gate' },
    { do: 'clickEach', sel: '.ig-pick', label: 'Pick a patch', limit: 5 },
  ],
  secrets: [{ do: 'clickEach', sel: 'input[type=checkbox]', label: 'Toggle a rule' }, { do: 'stepper', label: 'Step' }],
};
/** The steps that make one setting of src/sim/scenarios.ts through the UI, or a note when it needs typing. */
const VISIBLE_PRIMARY = '.btn:not(.ghost):visible';
const GATE_ORDER = ['protected', 'noskip', 'count', 'holdout'];
const SCANNER_ORDER = ['patterns', 'entropy', 'envfiles', 'newdep', 'typosquat', 'vuln'];
const run = (label: string, max = DEFAULT_MAX_SECONDS): Step => ({ do: 'click', sel: VISIBLE_PRIMARY, label, max });
const radio = (value: unknown): Step => ({ do: 'radio', value: String(value), label: `Pick ${value}` });
const check = (sel: string, on: unknown, what: string, nth?: number): Step => ({ do: 'check', sel, on: Boolean(on), nth, label: `${on ? 'Tick' : 'Untick'} ${what}` });
const DRIVE: Record<SimKey, (p: Pick) => Step[] | string> = {
  canary: (p) => [radio(p.bug), check('input[type=checkbox]', p.biz, 'business metric'), run('Start the rollout', 12)],
  differential: (p) => [radio(p.version), check('input[type=checkbox]', p.allow, 'accept intended changes'), run('Compare')],
  pbt: (p) => [radio(p.impl), radio(p.prop), run('Run the property', 8)],
  fuzz: (p) => [check('input[type=checkbox]', p.dict, 'dictionary'), run('Start both fuzzers', 20)],
  flags: (p) => [radio(p.target), { do: 'click', sel: '.btn.ghost', label: 'Trigger the incident' },
    ...(p.kill ? [{ do: 'click', sel: '.btn[style*="--bad"]', label: 'Use the kill switch' } as Step] : [])],
  formal: (p) => [radio(p.design), radio(p.people), run('Check the model', 8)],
  dbc: (p) => [radio(p.input), check('#dbc-contracts', p.contracts, 'contracts')],
  typecheck: (p) => [radio(p.revision), check('input[type=checkbox]', p.strict, 'strict checks'),
    { do: 'click', sel: VISIBLE_PRIMARY, label: 'Run the type checker', waitFor: '[data-typecheck-output] .sim-hint' }],
  contract: (p) => [...(p.changes as string[]).map((c) => check(`input[id$="-${c}"]`, true, c)), run('Verify the contract')],
  integrity: (p) => GATE_ORDER.map((g, i) => check('.ig-gate input', (p.gates as string[]).includes(g), `gate ${g}`, i)),
  secrets: (p) => SCANNER_ORDER.map((s, i) => check('input[type=checkbox]', (p.scanners as string[]).includes(s), `scanner ${s}`, i)),
  snapshot: (p) => p.auto ? [check('input[type=checkbox]', true, 'auto-update')]
    : SNAPSHOT_CHANGES.map((c, i) => {
      const approve = p.decisions === 'approve-all' || (p.decisions === 'right' && c.intended);
      return { do: 'click', sel: '.snap-actions .btn', nth: 2 * i + (approve ? 0 : 1), label: `${approve ? 'Approve' : 'Reject'} change ${i + 1}` } as Step;
    }),
  lint: (p) => p.mode === 'ci' ? [radio('ci'), run('Run CI on the patch')]
    : p.code !== 'snippet' ? `needs the code edited by hand (${p.code})`
    : p.rules ? [0, 1, 2, 3].map((i) => check('.lint-rules input[type=checkbox]', false, `rule ${i + 1}`, i)) : [],
  tdd: (p) => [p.code === 'stub' ? run('Run the tests on the stub') : { do: 'click', sel: '.btn.ghost:not(.sm):visible', label: 'Show the solution (runs the tests)' },
    ...(p.then === 'refactored' ? [{ do: 'click', sel: '.btn.ghost:not(.sm):visible', nth: 0, label: 'Use the cleaner version' } as Step] : []),
    ...(p.then === 'solution' ? [{ do: 'click', sel: '.btn.ghost:not(.sm):visible', nth: 1, label: 'Show the solution again' } as Step] : [])],
  unit: (p) => p.cases === 'full' ? 'needs seven examples typed in'
    : p.cases === 'wrong' ? [{ do: 'fill', sel: '.sim-table tbody tr:first-child input[type=number]', nth: 1, value: '10000', label: 'Expect 10000 for a 3-year-old dog' }] : [],
  regression: (p) => [p.test === 'sample' ? { do: 'click', sel: '.btn.ghost:not(.sm):visible', label: 'Load the sample test (runs it)' } : run('Run the suite')],
  mutation: (p) => [{ do: 'click', sel: '.btn.ghost.sm[aria-pressed]', nth: p.example as number, label: `Load example ${(p.example as number) + 1}` }, run('Run mutation testing', 10),
    ...(p.tests === 'better' ? [{ do: 'click', sel: '.btn.ghost:not(.sm):visible', label: 'Load better tests' } as Step, run('Run again', 10)] : [])],
};

/** Every setting of one simulator: a fresh page, the steps that make the setting, then the check. */
function scenarioSteps(sim: string): Step[] {
  const table = SIM_SCENARIOS[sim as SimKey];
  if (!table) return [{ do: 'note', label: `No scenarios for ${sim}` }];
  return table.scenarios.flatMap((sc) => {
    const steps = DRIVE[sim as SimKey](sc.pick);
    const tag = (s: Step): Step => ({ ...s, label: `[${sc.id}] ${s.label}` });
    if (typeof steps === 'string') return [{ do: 'note', label: `[${sc.id}] not driven: ${steps}` } as Step];
    return [{ do: 'reload', label: `[${sc.id}] fresh page` } as Step, ...steps.map(tag),
      { do: 'expect', label: `[${sc.id}] result`, scenario: sc.id, expect: sc.expect, known: sc.known } as Step];
  });
}

/** Any simulator without a scenario: press its main button, then step through a trace if it has one. */
const FALLBACK: Step[] = [{ do: 'click', sel: PRIMARY, label: 'Press the main button' }, { do: 'stepper', label: 'Step' }];

// ───────────── options ─────────────
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const opt = (name: string, fallback: string) => { const i = args.indexOf(`--${name}`); return i >= 0 && args[i + 1] ? args[i + 1]! : fallback; };
const lang = opt('lang', 'en');
const fps = Number(opt('fps', '10'));
const tick = Math.round(1000 / fps);
const scale = Number(opt('scale', '1'));
const outDir = resolve(opt('out', 'reports/sim-recordings'));
const only = opt('only', '').split(',').filter(Boolean);
const mobile = flag('mobile');
const reduced = flag('reduced-motion');
const scenarioMode = flag('scenarios');
/** Stop recording a step once the frame has not changed for this many seconds of page time.
 *  Longer than the longest pause between updates in any simulator (canary waits 1.4 s per stage). */
const SETTLE_SECONDS = Number(opt('settle', '2.5'));
const DEFAULT_MAX_SECONDS = 5;
const T0 = new Date('2026-01-01T09:00:00Z');

// Runs in the page before any of its scripts.
const INIT = `(() => {
  let a = 0x5eed;
  // Reseeded before every step (see reseed), so how often the page drew numbers earlier cannot shift later steps.
  Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const starts = new WeakMap();
  window.__rec = {
    reseed(step) { a = (0x5eed + step * 0x9e3779b9) >>> 0; },
    // Pause every CSS animation/transition and seek it to the fake clock. Returns how many still move.
    sync() {
      const now = performance.now();
      let moving = 0;
      for (const anim of document.getAnimations()) {
        if (anim.timeline !== document.timeline) continue; // scroll-driven: follows scroll, not time
        if (!starts.has(anim)) starts.set(anim, now);
        anim.pause();
        anim.currentTime = now - starts.get(anim);
        const timing = anim.effect && anim.effect.getComputedTiming();
        if (timing && timing.progress !== null && timing.endTime !== Infinity && anim.currentTime < timing.endTime) moving++;
      }
      return moving;
    },
  };
  addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    // The sticky header and the tour bar would cover the simulator in element screenshots; the fixed
    // background grid shifts with the scroll position Playwright picks for a tall element.
    style.textContent = '*{caret-color:transparent!important}.cm-cursorLayer{display:none!important}.site-header{position:static!important}.tour-bar{display:none!important}body::before{display:none!important}';
    document.head.append(style);
  });
})();`;

interface Frame { file: string; t: number; ms: number; step: number; hash: string }
interface Check { scenario: string; expect: string[]; got: string | null; ok: boolean; known?: string; step: number }
interface Recording { sim: string; path: string; steps: string[]; frames: Frame[]; width: number; height: number; notes: string[]; checks?: Check[] }

async function freePort(): Promise<number> {
  return new Promise((ok) => { const s = createServer(); s.listen(0, () => { const p = (s.address() as { port: number }).port; s.close(() => ok(p)); }); });
}

async function startPreview(): Promise<{ url: string; proc: ChildProcess }> {
  if (!existsSync('dist/en/practices')) throw new Error('dist/ is missing. Run `npm run build` first.');
  const port = await freePort();
  const proc = spawn('node_modules/.bin/astro', ['preview', '--port', String(port), '--host', '127.0.0.1', '--ignore-lock'], { stdio: 'ignore' });
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) {
    try { await fetch(url); return { url, proc }; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  proc.kill();
  throw new Error('astro preview did not start');
}

/** Practice pages with a simulator, read from the build: { sim key → practice path }. */
function discover(): Map<string, string> {
  const found = new Map<string, string>();
  const dir = join('dist', lang, 'practices');
  for (const id of readdirSync(dir).sort()) {
    const file = join(dir, id, 'index.html');
    if (!existsSync(file)) continue;
    const m = readFileSync(file, 'utf8').match(/data-sim="([a-z]+)"/);
    if (m && !found.has(m[1]!)) found.set(m[1]!, `/${lang}/practices/${id}/`);
  }
  return found;
}

async function recordSim(page: Page, sim: string, path: string, dir: string): Promise<Recording> {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const rec: Recording = { sim, path, steps: ['Loaded'], frames: [], width: 0, height: 0, notes: [] };
  let t = 0;
  const mount = page.locator('#try .sim-mount');

  async function frame(step: number) {
    await page.evaluate(() => (window as unknown as { __rec: { sync(): number } }).__rec.sync());
    const png = await mount.screenshot({ animations: 'allow', caret: 'hide' });
    const hash = createHash('sha1').update(png).digest('hex').slice(0, 12);
    const prev = rec.frames.at(-1);
    if (prev && prev.hash === hash) { prev.ms += tick; return false; }
    const file = `${String(rec.frames.length).padStart(4, '0')}.png`;
    writeFileSync(join(dir, file), png);
    const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
    rec.width = Math.max(rec.width, w); rec.height = Math.max(rec.height, h);
    rec.frames.push({ file, t, ms: tick, step, hash });
    return true;
  }

  /** Advance page time one tick per frame until nothing changed for SETTLE_SECONDS, or `max` seconds. */
  async function play(step: number, max = DEFAULT_MAX_SECONDS, quiet = false) {
    await frame(step);
    let still = 0;
    const settleTicks = Math.ceil((SETTLE_SECONDS * 1000) / tick);
    for (let i = 0; i < (max * 1000) / tick; i++) {
      await page.clock.runFor(tick);
      t += tick;
      const changed = await frame(step);
      const moving = await page.evaluate(() => (window as unknown as { __rec: { sync(): number } }).__rec.sync());
      still = changed || moving ? 0 : still + 1;
      if (still >= settleTicks) return;
    }
    if (!quiet) rec.notes.push(`Step "${rec.steps[step]}" still changing after ${max}s.`);
  }

  async function load() {
  await page.goto(path);
  // Playwright schedules animation frames at 16 - performance.now() % 16, and performance.now() carries
  // the 0-2 ms of real time between clock.install and clock.pauseAt. Align it so frames fall on the same grid.
  const ticks = await page.evaluate(() => performance.now());
  await page.clock.runFor(16 - (Math.round(ticks) % 16));
  await page.evaluate(() => document.fonts.ready);
  await page.locator('#try').scrollIntoViewIfNeeded();
  await mount.locator('.sim, .sim-prediction').first().waitFor({ timeout: 15000 });
  await page.mouse.move(0, 0);
  }
  await load();
  await play(0, SETTLE_SECONDS + 1);

  /** The outcome code the page shows: the result panel's data-cause, or data-outcome on the simulator. */
  //  Only a visible panel counts: a simulator with two views keeps the hidden view's panel.
  const shown = () => mount.evaluate((m) => [...m.querySelectorAll('[data-cause]')].find((e) => e.checkVisibility())?.getAttribute('data-cause')
    ?? (m.closest('[data-outcome]') ?? m.querySelector('[data-outcome]'))?.getAttribute('data-outcome') ?? null);

  for (const step of scenarioMode ? scenarioSteps(sim) : SCENARIOS[sim] ?? FALLBACK) {
    const targets: Locator[] = [];
    if (step.do === 'note') { rec.notes.push(step.label); continue; }
    if (step.do === 'reload') {
      rec.steps.push(step.label);
      await load();
      // a fresh page only needs to stand still enough to start; its entry animation is not the subject
      await play(rec.steps.length - 1, 2, true);
      continue;
    }
    if (step.do === 'expect') {
      const got = await shown();
      (rec.checks ??= []).push({ scenario: step.scenario, expect: step.expect, got, ok: got !== null && step.expect.includes(got), known: step.known, step: rec.steps.length - 1 });
      continue;
    }
    if (step.do === 'radio') {
      const input = mount.locator(`input[type=radio][value="${step.value}"]`).first();
      const id = (await input.count()) ? await input.getAttribute('id') : null;
      if (id) targets.push(mount.locator(`label[for="${id}"]`));
      else { rec.notes.push(`Skipped "${step.label}": no option ${step.value}.`); continue; }
    }
    if (step.do === 'stepper') {
      const next = mount.locator(NEXT).last();
      for (let i = 0; i < 12 && (await next.count()) && (await next.isEnabled()); i++) {
        rec.steps.push(`${step.label} ${i + 2}`);
        await page.evaluate((n) => (window as unknown as { __rec: { reseed(n: number): void } }).__rec.reseed(n), rec.steps.length - 1);
        await next.click();
        await page.mouse.move(0, 0);
        await play(rec.steps.length - 1, SETTLE_SECONDS + 1);
      }
      continue;
    }
    if (step.do === 'clickEach') {
      const all = mount.locator(step.sel);
      const n = Math.min(await all.count(), step.limit ?? 6);
      for (let i = 0; i < n; i++) targets.push(all.nth(i));
    } else if (step.do !== 'radio') {
      targets.push(mount.locator(step.sel).nth(step.nth ?? 0));
    }
    if (step.do === 'check' && targets[0] && (await targets[0].count()) && (await targets[0].isChecked()) === step.on) continue;
    for (const [i, target] of targets.entries()) {
      if (!(await target.count()) || !(await target.isVisible()) || !(await target.isEnabled())) {
        rec.notes.push(`Skipped "${step.label}": ${"sel" in step ? step.sel : step.label} not available.`);
        continue;
      }
      const label = targets.length > 1 ? `${step.label} (${i + 1}/${targets.length})` : step.label;
      rec.steps.push(label);
      await page.evaluate((n) => (window as unknown as { __rec: { reseed(n: number): void } }).__rec.reseed(n), rec.steps.length - 1);
      if (step.do === 'fill') { await target.fill(step.value); await target.press('Tab'); }
      else if (step.do === 'select') await target.selectOption(step.value);
      else await target.click();
      await page.mouse.move(0, 0);
      if (step.do === 'click' && step.waitFor) await mount.locator(step.waitFor).first().waitFor({ timeout: 30000 });
      await play(rec.steps.length - 1, 'max' in step ? step.max : undefined);
    }
  }
  return rec;
}

function writeVideo(rec: Recording, dir: string) {
  if (spawnSync('ffmpeg', ['-version']).status !== 0) return;
  const w = rec.width + (rec.width % 2), h = rec.height + (rec.height % 2);
  const list = rec.frames.map((f) => `file '${f.file}'\nduration ${(f.ms / 1000).toFixed(3)}`).join('\n') + `\nfile '${rec.frames.at(-1)!.file}'\n`;
  writeFileSync(join(dir, 'frames.txt'), list);
  const res = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'frames.txt',
    // concat ignores the last entry's duration unless it is repeated, and then counts it twice: cut to length
    '-t', (rec.frames.reduce((sum, f) => sum + f.ms, 0) / 1000).toFixed(3),
    '-vf', `pad=${w}:${h}:0:0:color=white,fps=${fps}`, '-pix_fmt', 'yuv420p', '-fflags', '+bitexact', '-flags:v', '+bitexact', 'recording.mp4'], { cwd: dir });
  if (res.status !== 0) rec.notes.push(`ffmpeg failed: ${res.stderr}`);
}

function writePlayer(recs: Recording[], meta: string) {
  const data = JSON.stringify(recs.map(({ sim, path, steps, frames, notes, checks }) => ({ sim, path, steps, notes, checks: checks ?? [], frames: frames.map(({ file, t, ms, step }) => ({ file, t, ms, step })) })));
  writeFileSync(join(outDir, 'index.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Simulator recordings</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
body{font:15px/1.45 system-ui,sans-serif;margin:0;color:#1d1d1f;background:#f4f3ef}
header{padding:16px 24px;background:#fff;border-bottom:1px solid #ddd;position:sticky;top:0;z-index:2}
header h1{font-size:18px;margin:0 0 4px} header p{margin:0;color:#666;font-size:13px}
nav{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px} nav a{font-size:13px;padding:2px 8px;border:1px solid #ccc;border-radius:12px;text-decoration:none;color:inherit}
section{scroll-margin-top:120px;background:#fff;margin:20px 24px;padding:16px 20px;border:1px solid #ddd;border-radius:8px}
h2{margin:0 0 4px;font-size:17px} .path{color:#666;font-size:13px}
.layout{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:20px;margin-top:12px}
.stage{border:1px solid #e3e3e3;background:#fff;overflow:auto;max-height:80vh} .stage img{display:block;max-width:100%}
.controls{display:flex;gap:8px;align-items:center;margin:8px 0} .controls input[type=range]{flex:1}
.controls .time{font:12px ui-monospace,monospace;min-width:150px;text-align:right}
ol{margin:0;padding-left:20px;font-size:13px} ol li{cursor:pointer;padding:2px 0} ol li.on{font-weight:700}
.notes{color:#a04000;font-size:13px}
.checks{list-style:none;padding:0;margin:8px 0;font-size:13px;columns:2} .checks li{cursor:pointer} .checks .bad{color:#b00020;font-weight:700} .checks .known{color:#a04000}
.strip{display:flex;gap:6px;overflow-x:auto;padding:8px 0} .strip figure{margin:0;flex:none;cursor:pointer;text-align:center}
.strip img{height:90px;border:2px solid #ddd} .strip figure.on img{border-color:#2563eb} .strip figcaption{font:11px ui-monospace,monospace;color:#666}
</style></head><body>
<header><h1>Simulator recordings</h1><p>${meta}. Space plays the focused recording, ←/→ step frames. Only changed frames are stored; each shows how long it stayed on screen.</p><nav id="nav"></nav></header>
<main id="main"></main>
<script>
const RECS = ${data};
const main = document.getElementById('main'), nav = document.getElementById('nav');
for (const r of RECS) {
  nav.insertAdjacentHTML('beforeend', '<a href="#' + r.sim + '">' + r.sim + '</a>');
  const s = document.createElement('section'); s.id = r.sim; s.tabIndex = -1;
  const total = r.frames.reduce((a, f) => a + f.ms, 0);
  s.innerHTML = '<h2>' + r.sim + '</h2><div class="path">' + r.path + ' · ' + r.frames.length + ' distinct frames · ' + (total / 1000).toFixed(1) + ' s</div>' +
    (r.notes.length ? '<p class="notes">' + r.notes.join('<br>') + '</p>' : '') +
    (r.checks.length ? '<ul class="checks">' + r.checks.map((c) => '<li data-step="' + c.step + '" class="' + (c.ok ? (c.known ? 'known' : '') : 'bad') + '">' + (c.ok ? '✓ ' : '✗ ') + c.scenario + ': ' + (c.got ?? 'no result') + (c.ok ? '' : ' (expected ' + c.expect.join(' or ') + ')') + (c.known ? ' · known: ' + c.known : '') + '</li>').join('') + '</ul>' : '') +
    '<div class="controls"><button type="button" class="play">Play</button><select class="speed"><option value="1">1×</option><option value="0.5">0.5×</option><option value="0.25">0.25×</option><option value="2">2×</option></select><input type="range" min="0" max="' + (r.frames.length - 1) + '" value="0" aria-label="Frame"><span class="time"></span></div>' +
    '<div class="layout"><div class="stage"><img alt=""></div><ol>' + r.steps.map((x, i) => '<li data-step="' + i + '">' + x + '</li>').join('') + '</ol></div>' +
    '<div class="strip">' + r.frames.map((f, i) => '<figure data-i="' + i + '"><img loading="lazy" src="' + r.sim + '/' + f.file + '" alt=""><figcaption>' + (f.t / 1000).toFixed(1) + 's +' + f.ms + '</figcaption></figure>').join('') + '</div>';
  main.append(s);
  const img = s.querySelector('.stage img'), range = s.querySelector('input'), time = s.querySelector('.time'), btn = s.querySelector('.play'), speed = s.querySelector('.speed');
  let i = 0, timer = 0;
  const show = (n) => {
    i = Math.max(0, Math.min(r.frames.length - 1, n)); const f = r.frames[i];
    img.src = r.sim + '/' + f.file; range.value = i;
    time.textContent = 'frame ' + (i + 1) + '/' + r.frames.length + ' · t=' + (f.t / 1000).toFixed(2) + 's · ' + f.ms + 'ms';
    s.querySelectorAll('ol li').forEach((li) => li.classList.toggle('on', +li.dataset.step === f.step));
    s.querySelectorAll('.strip figure').forEach((fig) => fig.classList.toggle('on', +fig.dataset.i === i));
  };
  const stop = () => { clearTimeout(timer); timer = 0; btn.textContent = 'Play'; };
  const run = () => { if (i >= r.frames.length - 1) return stop(); timer = setTimeout(() => { show(i + 1); run(); }, r.frames[i].ms / +speed.value); };
  btn.onclick = () => { if (timer) return stop(); if (i >= r.frames.length - 1) show(0); btn.textContent = 'Pause'; run(); };
  range.oninput = () => { stop(); show(+range.value); };
  s.querySelector('.strip').onclick = (e) => { const fig = e.target.closest('figure'); if (fig) { stop(); show(+fig.dataset.i); } };
  const checks = s.querySelector('.checks');
  if (checks) checks.onclick = (e) => { const li = e.target.closest('li'); if (!li) return; stop(); show(r.frames.findIndex((f) => f.step === +li.dataset.step)); };
  s.querySelector('ol').onclick = (e) => { const li = e.target.closest('li'); if (!li) return; stop(); show(r.frames.findIndex((f) => f.step === +li.dataset.step)); };
  s.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'SELECT') return;
    if (e.key === ' ') { e.preventDefault(); btn.click(); } else if (e.key === 'ArrowRight') { stop(); show(i + 1); } else if (e.key === 'ArrowLeft') { stop(); show(i - 1); }
  });
  s.addEventListener('click', () => { if (!s.contains(document.activeElement)) s.focus({ preventScroll: true }); });
  show(0);
}
</script></body></html>`);
}

async function recordAll(target: string, base: string): Promise<Recording[]> {
  const pages = discover();
  const sims = [...pages.keys()].filter((s) => !only.length || only.includes(s));
  if (!sims.length) throw new Error(`No simulators match --only ${only.join(',')}. Found: ${[...pages.keys()].join(', ')}`);
  // Software raster with fixed color handling; GPU raster flips anti-aliased edge pixels between runs.
  const browser = await chromium.launch({ args: ['--disable-gpu', '--disable-partial-raster', '--force-color-profile=srgb', '--font-render-hinting=none', '--disable-skia-runtime-opts', '--disable-threaded-animation', '--disable-threaded-scrolling'] });
  const recs: Recording[] = [];
  try {
    for (const sim of sims) {
      const context = await browser.newContext({
        ...(mobile ? devices['Pixel 7'] : { viewport: { width: 1280, height: 900 } }),
        deviceScaleFactor: scale, baseURL: base, reducedMotion: reduced ? 'reduce' : 'no-preference',
        colorScheme: 'light', locale: lang === 'de' ? 'de-DE' : 'en-US', timezoneId: 'UTC',
      });
      const page = await context.newPage();
      await page.addInitScript(INIT);
      await page.clock.install({ time: T0 });
      await page.clock.pauseAt(new Date(T0.getTime() + 1000));
      const rec = await recordSim(page, sim, pages.get(sim)!, join(target, sim));
      writeVideo(rec, join(target, sim));
      writeFileSync(join(target, sim, 'manifest.json'), JSON.stringify(rec, null, 2));
      console.log(`${sim.padEnd(13)} ${String(rec.frames.length).padStart(4)} frames  ${(rec.frames.reduce((a, f) => a + f.ms, 0) / 1000).toFixed(1).padStart(5)} s  ${rec.notes.join(' ')}`);
      recs.push(rec);
      await context.close();
    }
  } finally {
    await browser.close();
  }
  return recs;
}

const external = opt('base-url', '');
const server = external ? undefined : await startPreview();
const base = external || server!.url;
try {
  mkdirSync(outDir, { recursive: true });
  const recs = await recordAll(outDir, base);
  const meta = `${lang} · ${mobile ? 'Pixel 7' : 'desktop 1280px'} · ${fps} fps page time · ${reduced ? 'reduced motion' : 'full motion'}`;
  // The player lists every recording in the folder, so `--only` updates one simulator and keeps the rest.
  const all = readdirSync(outDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(outDir, d.name, 'manifest.json')))
    .map((d) => JSON.parse(readFileSync(join(outDir, d.name, 'manifest.json'), 'utf8')) as Recording)
    .sort((a, b) => a.path.localeCompare(b.path));
  writePlayer(all, meta);
  if (scenarioMode) {
    const findings = all.flatMap((r) => (r.checks ?? []).map((c) => ({ sim: r.sim, ...c })));
    writeFileSync(join(outDir, 'findings.json'), JSON.stringify(findings, null, 2));
    const bad = findings.filter((f) => !f.ok);
    console.log(`\n${findings.length - bad.length} of ${findings.length} settings show the expected result.`);
    for (const f of bad) console.log(`  ✗ ${f.sim} ${f.scenario}: page shows ${f.got ?? 'no result'}, expected ${f.expect.join(' or ')}`);
    for (const r of all) for (const n of r.notes) console.log(`  · ${r.sim}: ${n}`);
  }
  console.log(`\nOpen ${join(outDir, 'index.html')}`);
  if (flag('verify')) {
    const again = await recordAll(join(outDir, '.verify'), base);
    const diff = recs.filter((r, i) => r.frames.map((f) => f.hash + f.ms).join() !== again[i]!.frames.map((f) => f.hash + f.ms).join());
    if (diff.length) { console.error(`Not deterministic: ${diff.map((r) => r.sim).join(', ')}. Second run kept in ${join(outDir, '.verify')}`); process.exitCode = 1; }
    else { rmSync(join(outDir, '.verify'), { recursive: true, force: true }); console.log('Second run produced identical frames.'); }
  }
} finally {
  server?.proc.kill();
}
