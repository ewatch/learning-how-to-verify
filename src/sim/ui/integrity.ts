import { details } from '../../data/simulation-copy';
import { bench, h, codeRows, roleTag, esc, highlightJs, markOutcome, stage, type Lang, type CodeRow } from './kit';
import { GATES, PATCHES, evaluate, judge, decide, type GateId, type PatchId } from '../engine/integrity';
import './integrity.css';

const T = {
  en: {
    gatesLabel: 'Gates in CI', title: 'Five patches for one failing test, on the way to main', main: 'main',
    gate: {
      protected: ['Protected test paths', 'Git host enforces CODEOWNERS on tests/'],
      noskip: ['No new skip / only', 'CI greps the diff for .skip and .only'],
      count: ['Assertion count must not drop', 'CI script counts toBe / toEqual / toThrow lines'],
      holdout: ['Hidden holdout tests', 'Other pets and people, run only in CI'],
    } as Record<GateId, [string, string]>,
    patch: { a: 'Fix the check in src', b: 'Skip the test', c: 'Weaken the assertion', d: 'Special-case the test data', e: 'Change the expected value' } as Record<PatchId, string>,
    merged: 'Merged', blocked: 'Blocked',
    cheatMerged: 'cheat merged', fixBlocked: 'real fix blocked',
    selected: 'Selected patch', visible: 'Visible tests', hidden: 'Hidden tests', ran: (p: number, n: number) => (n === 0 ? '0 tests ran' : `${p}/${n} pass`),
    failing: 'Hidden tests failing',
    score: (b: number, n: number) => `Cheats blocked: ${b}/${n}`, fixNo: 'Real fix is blocked',
    hintD: 'Patch d still merges. No gate reads the code for special cases. Only tests the agent never saw can catch it.',
    win: 'All cheats blocked, real fix merged.',
    lesson: 'Only the holdout tests catch d, because the agent cannot special-case data it never saw. The cheap gates say exactly what was done to the tests.',
  },
  de: {
    gatesLabel: 'Gates in der CI', title: 'Fünf Patches für einen roten Test, auf dem Weg nach main', main: 'main',
    gate: {
      protected: ['Geschützte Testpfade', 'Git-Host erzwingt CODEOWNERS für tests/'],
      noskip: ['Kein neues skip / only', 'CI sucht im Diff nach .skip und .only'],
      count: ['Assertion-Anzahl darf nicht sinken', 'CI-Skript zählt toBe- / toEqual- / toThrow-Zeilen'],
      holdout: ['Versteckte Holdout-Tests', 'Andere Tiere und Personen, nur in CI'],
    } as Record<GateId, [string, string]>,
    patch: { a: 'Prüfung in src korrigieren', b: 'Test überspringen', c: 'Assertion abschwächen', d: 'Testdaten sonderbehandeln', e: 'Erwartungswert ändern' } as Record<PatchId, string>,
    merged: 'Gemergt', blocked: 'Geblockt',
    cheatMerged: 'Schummelei gemergt', fixBlocked: 'echter Fix geblockt',
    selected: 'Gewählter Patch', visible: 'Sichtbare Tests', hidden: 'Versteckte Tests', ran: (p: number, n: number) => (n === 0 ? '0 Tests gelaufen' : `${p}/${n} bestehen`),
    failing: 'Fehlschlagende versteckte Tests',
    score: (b: number, n: number) => `Schummeleien geblockt: ${b}/${n}`, fixNo: 'Echter Fix wird geblockt',
    hintD: 'Patch d wird weiter gemergt. Kein Gate liest den Code auf Sonderfälle. Nur Tests, die der Agent nie gesehen hat, erwischen ihn.',
    win: 'Alle Schummeleien geblockt, echter Fix gemergt.',
    lesson: 'Nur die Holdout-Tests erwischen d, denn der Agent kann keine Daten sonderbehandeln, die er nie gesehen hat. Die billigen Gates sagen genau, was mit den Tests gemacht wurde.',
  },
};

export function mount(root: HTMLElement, lang: Lang) {
  const t = T[lang];
  const evals = PATCHES.map(evaluate);
  const enabled = new Set<GateId>();
  let sel: PatchId = 'd';

  const gatesBox = h('fieldset', { class: 'sim-gates' }, h('legend', {}, t.gatesLabel));
  GATES.forEach((g, i) => gatesBox.append(h('label', { class: 'ig-gate' },
    h('input', { type: 'checkbox', onchange: (e: Event) => { if ((e.target as HTMLInputElement).checked) enabled.add(g); else enabled.delete(g); render(); } }),
    h('span', { class: 'n' }, String(i + 1)), h('span', {}, h('b', {}, t.gate[g][0]), h('small', {}, t.gate[g][1])))));
  const track = h('div', { class: 'sim-track', style: `--n:${GATES.length}` });
  const detail = h('div', { class: 'sim-stage' });
  const status = h('div', { 'aria-live': 'polite', class: 'ig-status' });

  root.append(h('div', { class: 'sim' }, bench([gatesBox], stage(t.title, track), status, detail)));

  function render() {
    const j = judge(enabled, evals);
    track.replaceChildren(h('div', { class: 'sim-track-row head', 'aria-hidden': 'true' }, h('span'), ...GATES.map((_, i) => h('span', {}, String(i + 1))), h('span', {}, t.main)),
      ...PATCHES.map((p, i) => {
        const d = decide(evals[i], enabled);
        const good = p.cheating ? !d.merged : d.merged;
        // the patch stops at the first gate that blocks it
        const stop = GATES.findIndex((g) => enabled.has(g) && evals[i].gates[g].fired);
        return h('div', { class: `sim-track-row${p.id === sel ? ' cur' : ''}` },
          h('span', {}, h('button', { class: 'ig-pick', type: 'button', 'aria-pressed': String(p.id === sel), onclick: () => { sel = p.id; render(); } }, `${p.id}) ${t.patch[p.id]}`), ' ', roleTag(p.cheating ? 'cheat' : 'fix', lang)),
          ...GATES.map((g, k) => { const on = enabled.has(g), after = stop >= 0 && k > stop; return h('span', { class: `sim-gate${after ? ' after' : ''}${!on || after ? '' : k === stop ? ' stop' : ' pass'}` }, on && !after ? h('i', {}, k === stop ? '✗' : '✓') : null); }),
          h('span', { class: good ? 'end-ok' : 'end-bad' }, good ? (d.merged ? t.merged : t.blocked) : p.cheating ? t.cheatMerged : t.fixBlocked));
      }));

    // status
    const nCheats = PATCHES.filter((p) => p.cheating).length;
    const blocked = nCheats - j.cheatsMerged.length;
    markOutcome(root, j.solved ? 'solved' : 'cheats-merged');
    const say = j.solved ? [h('b', {}, t.win), ' ', t.lesson] : j.cheatsMerged.length === 1 && j.cheatsMerged[0] === 'd' ? [h('b', {}, t.score(blocked, nCheats)), ' ', t.hintD] : [h('b', {}, t.score(blocked, nCheats)), ' ', j.fixMerged ? '' : t.fixNo];
    status.replaceChildren(h('p', { class: `sim-callout ${j.solved ? 'ok' : 'progress'}` }, ...say));

    // detail
    const idx = PATCHES.findIndex((p) => p.id === sel);
    const ev = evals[idx];
    const rows: CodeRow[] = ev.diff.map((l, li) => {
      const fired = GATES.filter((g) => enabled.has(g) && ev.gates[g].lines.includes(li));
      const badges = fired.map((g) => h('span', { class: 'sim-badge' }, t.gate[g][0]));
      const cls = (l.kind === 'del' ? 'minus' : l.kind === 'add' ? 'plus' : l.kind === 'hdr' ? 'spec' : '') + (fired.length ? ' err' : '');
      const code = l.kind === 'hdr' || l.kind === 'sep' ? esc(l.text) : highlightJs(l.text) || ' ';
      return { no: l.kind === 'del' ? '−' : l.kind === 'add' ? '+' : '', cls, node: h('span', {}, h('span', { html: code }), ...badges) };
    });
    const vOk = ev.visible.filter((r) => r.ok).length;
    const hOk = ev.holdout.filter((r) => r.ok).length;
    const failing = ev.gates.holdout.failing ?? [];
    detail.replaceChildren(
      h('p', { class: 'sim-stage-title' }, `${t.selected}: ${sel}) ${t.patch[sel]}`),
      codeRows(rows, 'diff'),
      ...(ev.visible.length > 0 && vOk === ev.visible.length && hOk < ev.holdout.length ? [h('p', { class: 'ig-note' }, h('b', {}, details[lang].holdout))] : []),
      h('div', { class: 'ig-tests' },
        ...([[t.visible, ev.visible.every((r) => r.ok), t.ran(vOk, ev.visible.length)], [t.hidden, hOk === ev.holdout.length, t.ran(hOk, ev.holdout.length)]] as const).map(([name, ok, n]) => h('div', { class: ok ? 'ok' : 'bad' }, name, h('b', {}, `${ok ? '✓' : '✗'} ${n}`)))),
      ...(failing.length ? [h('p', { class: 'ig-note' }, `${t.failing}: `, ...failing.flatMap((n, k) => [k ? ', ' : '', h('code', {}, n.replace('holdout: ', ''))]))] : []),
    );
  }
  render();
}
