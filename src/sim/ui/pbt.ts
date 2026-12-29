import { simulationCopy } from '../../data/simulation-copy';
import { stepper } from './trace';
import { IMPL_LABEL, PBT_COPY } from '../../data/pbt-copy';
import { bench, h, codeView, plot, stage, svg, segmented, sleep, reducedMotion, roleTag, resultPanel, type Lang, type ResultView } from './kit';
import './pbt.css';
import { proportionalShares, allocationComparison, IMPLS, PROPERTIES, check, pbtOutcome, fastCheckReport, type Input, type PbtOutcome } from '../engine/pbt';

/** Reference example for the shared result panel: see the comment block in kit.ts. */

// arrays join with a no-break space: a narrow log wraps between the parts of a line, not inside a cart
const arr = (xs: number[]) => `[${xs.join(',\u00a0')}]`;
const fmt = (i: Input) => `amount=${i.amount}  weights=${arr(i.weights)}`;

/** Map the engine outcome to panel text. Pure apart from reading the copy table. */
export function pbtView(o: PbtOutcome, propId: string, report: string, lang: Lang): ResultView {
  const t = PBT_COPY[lang];
  const next = o.status === 'fail' ? t.next.fail
    : o.causeId === 'holds-weak' ? t.next['holds-weak']
    : o.causeId === 'holds-missed' ? t.next['holds-missed']
    : propId === 'sum' ? t.next.holdsSum : t.next.holdsOther;
  return {
    status: o.status, cause: o.causeId,
    tone: o.tone,
    verdict: t.verdict[o.status](o.values),
    why: t.why[o.causeId](o.values, lang, propId),
    agent: { tool: 'fast-check', output: report, use: t.use[o.status] },
    next,
    // green on correct code means "no counterexample in this sample", not proof
    held: o.status === 'pass',
  };
}

const TOTAL = 200;
const EXAMPLE: Input = { amount: 10, weights: [8, 5, 5] };

/** Two bars on one scale: the discount, and the shares laid end to end. A gap or an overhang is the lost or extra cent. */
interface ShareRow { name: string; shares: number[]; amount: number }
/** `rows` is read on every redraw, so one drawing can follow a changing cart. */
function shareRows(rows: () => ShareRow[], count: number, lang: Lang, label: string | (() => string)) {
  const t = PBT_COPY[lang], ROW = 44, TOP = 40;
  return plot(label, TOP + count * ROW + 4, (w) => {
    const list = rows();
    const amount = list[0]!.amount, L = Math.min(104, w * 0.28), R = 62;
    const max = Math.max(1, amount, ...list.map((r) => r.shares.reduce((a, b) => a + b, 0)));
    const x = (v: number) => L + ((w - L - R) * v) / max;
    const out: SVGElement[] = [svg('text', { x: 0, y: 23, class: 'b' }, t.discount), svg('rect', { x: L, y: 8, width: x(amount) - L, height: 20, class: 'pb-target' }), svg('text', { x: x(amount) + 8, y: 23, class: 'b' }, `${amount} ct`)];
    list.forEach((r, k) => {
      const y = TOP + k * ROW, total = r.shares.reduce((a, b) => a + b, 0), delta = total - amount;
      let at = 0;
      out.push(svg('text', { x: 0, y: y + 20 }, r.name));
      r.shares.forEach((v, i) => {
        const a = x(at), b = x(at + v);
        at += v;
        if (v <= 0) return;
        out.push(svg('rect', { x: a, y, width: Math.max(1, b - a - 1.5), height: 30, class: `pb-share s${i % 2}` }));
        if (b - a > 24) out.push(svg('text', { x: (a + b) / 2, y: y + 20, 'text-anchor': 'middle', class: 'b' }, String(v)));
      });
      if (delta) out.push(svg('rect', { x: x(Math.min(total, amount)), y: y - 3, width: Math.max(3, Math.abs(x(total) - x(amount))), height: 36, class: delta < 0 ? 'pb-gap' : 'pb-over' }));
      out.push(svg('text', { x: Math.max(x(total), x(amount)) + 8, y: y + 20, class: `b ${delta ? 'pb-bad' : 'pb-ok'}` }, delta ? `${delta > 0 ? '+' : '−'}${Math.abs(delta)} ct` : '✓'));
    });
    out.push(svg('line', { x1: x(amount), x2: x(amount), y1: 4, y2: TOP + count * ROW - 8, class: 'limit' }));
    return out;
  });
}

export function mount(root: HTMLElement, lang: Lang) {
  const t = PBT_COPY[lang];
  const S = { impl: 'round' as keyof typeof IMPLS, prop: 'sum', seed: 42, run: 0 };
  const codeBox = h('div');
  const log = h('ul', { tabindex: 0, class: 'sim-log', 'aria-label': t.tried });
  const shrinkLog = h('ul', { tabindex: 0, class: 'sim-log', 'aria-label': t.shrink });
  const illustration = h('div');
  const label = simulationCopy[lang];
  const panel = resultPanel(lang);
  const seedInput = h('input', { type: 'number', value: S.seed, 'aria-label': t.seed, onchange: (e: Event) => { S.seed = Number((e.target as HTMLInputElement).value) || 1; clear(); } });
  const runBtn = h('button', { class: 'btn', type: 'button', onclick: () => run() }, t.run);
  const implOptions = (Object.keys(IMPLS) as (keyof typeof IMPLS)[]).map((k) => ({ value: k, label: IMPL_LABEL[lang][k], tag: roleTag(IMPLS[k].correct ? 'correct' : 'bug', lang) }));

  // 200 squares, one per cart, and the cart that is being checked
  let done = 0, failed = false, view: Input = EXAMPLE;
  const cols = (w: number) => (w < 480 ? 20 : 40);
  const grid = plot(() => `${t.tried}: ${done} / ${TOTAL}`, (w) => Math.ceil(TOTAL / cols(w)) * Math.floor(w / cols(w)), (w) => {
    const n = cols(w), c = Math.floor(w / n);
    return Array.from({ length: TOTAL }, (_, i) => svg('rect', { x: (i % n) * c, y: Math.floor(i / n) * c, width: c - 2, height: c - 2, class: i >= done ? 'pb-0' : failed && i === done - 1 ? 'pb-fail' : 'pb-1' }));
  });
  const cart = shareRows(() => [{ name: IMPL_LABEL[lang][S.impl]!, shares: IMPLS[S.impl]!.fn(view.amount, view.weights), amount: view.amount }], 1, lang, () => fmt(view));
  const count = h('span', { class: 'pb-count' });
  function draw() {
    count.textContent = `${done} / ${TOTAL}`;
    grid.redraw();
    cart.redraw();
  }

  root.append(h('div', { class: 'sim' }, bench([
    segmented(t.impl, implOptions, S.impl, (v) => { S.impl = v; renderCode(); clear(); }),
    segmented(t.prop, PROPERTIES.map((p) => ({ value: p.id, label: t.props[p.id as keyof typeof t.props] })), S.prop, (v) => { S.prop = v; clear(); }),
    h('div', { class: 'sim-row' }, runBtn),
    h('div', { class: 'sim-row' }, h('label', { class: 'inline' }, t.seed, seedInput), h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { S.seed = Math.floor(Math.random() * 1e6); seedInput.value = String(S.seed); clear(); } }, t.newSeed)),
  ],
  stage(h('span', { class: 'pb-head' }, t.stage, count), grid.el, cart.el),
  h('div', { class: 'sim-cols' },
    h('div', { class: 'sim-card' }, h('div', { class: 'sim-card-title' }, t.tried), log),
    h('div', { class: 'sim-card' }, h('div', { class: 'sim-card-title' }, t.shrink), shrinkLog)),
  // the verdict concludes the logs: below them, so showing or hiding it never moves what is being watched
  panel.el, illustration),
  h('details', { class: 'disclose' }, h('summary', {}, t.codeOf), h('div', { class: 'body' }, codeBox)),
  ));

  function renderCode() { codeBox.replaceChildren(codeView(IMPLS[S.impl].code)); }
  // a rerun empties both logs before refilling them: hold their height until the run ends,
  // so stacked log cards (phones) do not collapse and jump back
  const hold = (on: boolean) => { for (const l of [log, shrinkLog]) l.style.minHeight = on ? `${l.offsetHeight}px` : ''; };
  function clear(keepHeight = false) { S.run++; runBtn.disabled = false; hold(keepHeight); illustration.replaceChildren(); log.replaceChildren(); shrinkLog.replaceChildren(); panel.clear(); done = 0; failed = false; view = EXAMPLE; draw(); }

  async function run() {
    clear(true);
    const id = S.run;
    runBtn.disabled = true;
    const prop = PROPERTIES.find((p) => p.id === S.prop)!;
    const r = check(IMPLS[S.impl].fn, prop, S.seed);
    const fast = reducedMotion();
    const show = r.tried.slice(-40), before = r.tried.length - show.length;
    for (const [i, x] of show.entries()) {
      if (id !== S.run) return;
      // the squares count every cart; the log keeps the last 40
      done = Math.max(done, Math.round(((i + 1) / show.length) * r.tried.length), i + 1 + (i === show.length - 1 ? before : 0));
      failed = !x.ok; view = x.input;
      if (i % 2 === 0 || i === show.length - 1) draw();
      log.append(h('li', { class: x.ok ? '' : 'bad' }, `${x.ok ? '✓' : '✗'} ${fmt(x.input)} → ${arr(x.out)}`));
      log.scrollTop = log.scrollHeight;
      if (!fast && i % 2 === 0) await sleep(25);
    }
    if (id !== S.run) return;
    if (r.failure) {
      const steps = r.failure.steps;
      // about 3 s in total, at most 300 ms a step: slow enough to follow how each step makes the input smaller
      const delay = fast ? 0 : Math.max(80, Math.min(300, 3000 / steps.length));
      for (const [i, s] of steps.entries()) {
        if (id !== S.run) return;
        view = s; draw();
        shrinkLog.append(h('li', {}, `${t.step} ${i}: ${fmt(s)}`));
        shrinkLog.scrollTop = shrinkLog.scrollHeight;
        if (delay) await sleep(delay);
      }
      if (id !== S.run) return;
      illustration.replaceChildren(stepper(lang, label.allocation, steps.length, (i) => {
        const input = steps[i]!;
        const rows = allocationComparison(input).map((row) => ({ name: IMPL_LABEL[lang][row.id]!, shares: row.shares, amount: input.amount }));
        const exact = proportionalShares(input).map((x) => x.toLocaleString(lang, { maximumFractionDigits: 2 }));
        return h('div', {}, h('p', { class: 'small muted' }, `${label.weights} ${arr(input.weights)}, ${t.exact} ${exact.join(' + ')}`),
          shareRows(() => rows, rows.length, lang, label.allocation).el);
      }, steps.length - 1));
      const m = r.failure.minimal;
      shrinkLog.append(h('li', { class: 'bad min' }, `✗ ${t.minimal}: ${fmt(m)} → ${arr(r.failure.out)}`));
      shrinkLog.scrollTop = shrinkLog.scrollHeight;
    } else shrinkLog.append(h('li', { class: 'empty' }, t.noShrink));
    hold(false);
    panel.show(pbtView(pbtOutcome(S.impl, S.prop, r), S.prop, fastCheckReport(S.prop, r), lang));
    runBtn.disabled = false;
  }
  renderCode();
  draw();
}
