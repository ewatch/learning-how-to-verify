import { simulationCopy } from '../../data/simulation-copy';
import { bench, h, key, keyItem, plot, segmented, sleep, stage, svg, reducedMotion, markOutcome, type Lang } from './kit';
import './formal.css';
import { init, next, onlyOneOwner, modelCheck, type Step } from '../engine/modelcheck';
import adopt from '../../../guides-src/tla/Adopt.tla?raw';
import adoptFixed from '../../../guides-src/tla/AdoptFixed.tla?raw';

const NAMES = ['Anna', 'Ben', 'Cem', 'Dana'];
const T = {
  en: {
    design: 'Design', twoSteps: 'Check, then reserve (two requests)', atomic: 'Check and reserve in one step (server-side)', people: 'People',
    run: 'Check all interleavings', spec: 'The same model in TLA+', states: 'Every state the model can reach', explored: (d: number, g: number) => `${d} distinct states explored (${g} generated)`, notRun: 'The checker has not run yet.',
    ok: (d: number) => `✓ In all ${d} reachable states, Rex has at most one owner. This holds for every order of steps.`,
    bad: '✗ Rex is reserved by two people. This is the shortest way to the bug. A test finds it only if it hits exactly this order.',
    actions: { check: 'is Rex free?', reserve: 'reserve Rex', checkAndReserve: 'reserve if free' }, answer: { free: 'free', taken: 'taken' },
    db: 'Rex', owner: 'owners', none: 'free', start: 'Choose who moves first.', bug: 'broken state', state: 'state',
  },
  de: {
    design: 'Entwurf', twoSteps: 'Prüfen, dann reservieren (zwei Anfragen)', atomic: 'Prüfen und reservieren in einem Schritt (Server)', people: 'Personen',
    run: 'Alle Reihenfolgen prüfen', spec: 'Dasselbe Modell in TLA+', states: 'Jeder Zustand, den das Modell erreichen kann', explored: (d: number, g: number) => `${d} verschiedene Zustände erkundet (${g} erzeugt)`, notRun: 'Der Checker ist noch nicht gelaufen.',
    ok: (d: number) => `✓ In allen ${d} erreichbaren Zuständen hat Rex höchstens einen Besitzer. Das gilt für jede Reihenfolge der Schritte.`,
    bad: '✗ Zwei Personen haben Rex reserviert. Das ist der kürzeste Weg zum Fehler. Ein Test findet ihn nur, wenn er genau diese Reihenfolge trifft.',
    actions: { check: 'ist Rex frei?', reserve: 'Rex reservieren', checkAndReserve: 'reservieren, falls frei' }, answer: { free: 'frei', taken: 'vergeben' },
    db: 'Rex', owner: 'Besitzer', none: 'frei', start: 'Wähle, wer zuerst handelt.', bug: 'kaputter Zustand', state: 'Zustand',
  },
};

function mountModelCheck(root: HTMLElement, lang: Lang) {
  const t = T[lang];
  const S = { atomic: false, people: 2, run: 0 };
  const label = simulationCopy[lang];
  let path: Step[] = [];
  let explored: { n: number; total: number; bad: boolean } = { n: 0, total: 0, bad: false };
  const spec = h('pre', { tabindex: 0, class: 'sim-code', style: 'padding:8px 12px;max-height:320px' });
  const counter = h('p', { class: 'small', style: 'margin:0', 'aria-live': 'polite' }, t.notRun);
  const out = h('div');
  const moves = h('div', { class: 'fm-moves' });
  const runBtn = h('button', { class: 'btn', type: 'button', onclick: () => run() }, t.run);
  const denied = (s: Step) => s.state.pc[s.actor] === 'done' && !s.state.owners.includes(s.actor);
  const describe = (s: Step) => `${NAMES[s.actor]}: ${s.action === 'check' && denied(s) ? label.busy : t.actions[s.action]}`;
  const ownersOf = (s: Step) => s.state.owners.map((o) => NAMES[o]).join(' + ') || t.none;

  // people on the left, the stored reservation on the right, time downwards
  const ROW = 52;
  const sequence = plot(() => path.map((s) => `${describe(s)}, ${t.owner}: ${ownersOf(s)}`).join('; ') || t.start, () => 44 + Math.max(S.atomic ? S.people : 4, path.length) * ROW, (w, H) => {
    const db = w - Math.min(74, w * .16), step = db / (S.people + .35), x = (p: number) => step * (p + .5);
    const marks: SVGElement[] = [];
    for (let p = 0; p < S.people; p++) marks.push(svg('line', { x1: x(p), x2: x(p), y1: 26, y2: H, class: 'fm-life' }), svg('text', { x: x(p), y: 16, 'text-anchor': 'middle', class: 'b' }, NAMES[p]!));
    marks.push(svg('line', { x1: db, x2: db, y1: 26, y2: H, class: 'fm-life db' }), svg('text', { x: db, y: 16, 'text-anchor': 'middle', class: 'b' }, t.db));
    path.forEach((s, i) => {
      const y = 44 + i * ROW, from = x(s.actor), bad = s.state.owners.length > 1, end = db - 9;
      marks.push(svg('line', { x1: from, x2: end, y1: y, y2: y, class: `fm-go${bad ? ' bad' : ''}` }), svg('path', { d: `M${end} ${y - 6}L${db - 1} ${y}L${end} ${y + 6}Z`, class: `fm-tip${bad ? ' bad' : ''}` }), svg('circle', { cx: from, cy: y, r: 5, class: 'fm-dot' }),
        svg('text', from + 14 + t.actions[s.action].length * 6.6 > db - 34 ? { x: from - 8, y: y - 7, 'text-anchor': 'end', class: 's b fm-label' } : { x: from + 10, y: y - 7, class: 's b fm-label' }, t.actions[s.action]));
      if (s.action !== 'reserve') marks.push(svg('path', { d: `M${db} ${y + 17}H${from + 9}`, class: 'fm-back' }), svg('path', { d: `M${from + 9} ${y + 12}L${from + 1} ${y + 17}L${from + 9} ${y + 22}Z`, class: 'fm-tip back' }),
        svg('text', { x: from + 14, y: y + 13, class: `s fm-label${denied(s) ? ' no' : ''}` }, denied(s) ? t.answer.taken : t.answer.free));
      const names = s.state.owners.map((o) => NAMES[o]!);
      if (names.length && s.action !== 'check') names.forEach((n, k) => marks.push(svg('rect', { x: db - 32, y: y - 10 + k * 20, width: 64, height: 20, class: `fm-own${bad ? ' bad' : ''}` }), svg('text', { x: db, y: y + 4 + k * 20, 'text-anchor': 'middle', class: 's fm-own-t' }, n)));
    });
    return marks;
  });
  const cells = plot(() => counter.textContent ?? '', (w) => Math.max(1, Math.ceil(Math.max(explored.total, 1) / Math.floor(w / 18))) * 18, (w) => {
    const cols = Math.floor(w / 18);
    return Array.from({ length: explored.total }, (_, i) => svg('rect', { x: (i % cols) * 18, y: Math.floor(i / cols) * 18, width: 15, height: 15, class: i >= explored.n ? 'fm-s0' : explored.bad && i === explored.total - 1 ? 'fm-bad' : 'fm-s1' }));
  });

  const people = segmented(t.people, ['2', '3', '4'].map((x) => ({ value: x, label: x })), '2', (v) => { S.people = Number(v); render(); });
  people.classList.add('inline');
  root.append(h('div', { class: 'sim' }, bench([
    segmented(t.design, [{ value: 'two', label: t.twoSteps }, { value: 'atomic', label: t.atomic }], 'two', (v) => { S.atomic = v === 'atomic'; render(); }),
    people, runBtn,
  ], stage(t.states, cells.el, counter, key(keyItem('fm-k', t.state), keyItem('k-bad', t.bug))), out,
  stage(label.paths, sequence.el, moves)),
  h('details', { class: 'disclose' }, h('summary', {}, t.spec), h('div', { class: 'body' }, spec)),
  ));

  /** The reader walks through the same model: every button is one possible next step. */
  function branches(focus = false) {
    const state = path.at(-1)?.state ?? init(S);
    const broken = !onlyOneOwner(state), choices = broken ? [] : next(state, S);
    moves.replaceChildren(
      h('p', { role: 'status', class: broken ? 'bad' : '' }, `${t.owner}: ${state.owners.map((o) => NAMES[o]).join(' + ') || t.none} ${broken ? '✗' : choices.length ? '' : '✓'}`),
      ...choices.map((s) => h('button', { type: 'button', class: 'btn ghost sm', onclick: () => { path.push(s); branches(true); } }, describe(s))),
      h('button', { type: 'button', class: 'btn ghost sm fm-undo', disabled: !path.length, onclick: () => { path.pop(); branches(true); } }, label.undo));
    sequence.redraw();
    if (focus) moves.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  }

  function render() {
    S.run++; runBtn.disabled = false; out.replaceChildren(); markOutcome(root, null); counter.textContent = t.notRun; path = [];
    explored = { n: 0, total: 0, bad: false }; cells.redraw(); branches();
    spec.textContent = (S.atomic ? adoptFixed : adopt).trim();
  }

  async function run() {
    S.run++;
    const id = S.run;
    runBtn.disabled = true;
    out.replaceChildren();
    const r = modelCheck({ people: S.people, atomic: S.atomic });
    explored = { n: 0, total: r.order.length, bad: Boolean(r.violation) };
    if (!reducedMotion()) {
      for (let i = 1; i <= r.order.length; i += Math.max(1, Math.floor(r.order.length / 25))) {
        if (id !== S.run) return;
        explored.n = i; cells.redraw();
        counter.textContent = t.explored(i, i);
        await sleep(30);
      }
    }
    if (id !== S.run) return;
    explored.n = r.order.length; cells.redraw();
    counter.textContent = t.explored(r.distinct, r.generated);
    markOutcome(root, r.violation ? 'violation' : 'holds');
    out.replaceChildren(h('div', { class: `sim-callout ${r.violation ? 'bad' : 'ok'}` }, r.violation ? t.bad : t.ok(r.distinct)));
    path = r.violation?.trace.slice() ?? [];
    branches();
    runBtn.disabled = false;
  }
  render();
}

const TABS = {
  en: { label: 'Formal verification simulators', names: ['Model checking', 'wp calculus', 'Loop invariants (Dafny)', 'Lean 4 proof'] },
  de: { label: 'Simulatoren zur formalen Verifikation', names: ['Model Checking', 'wp-Kalkül', 'Schleifeninvarianten (Dafny)', 'Lean-4-Beweis'] },
};
const LOADERS: ((el: HTMLElement, lang: Lang) => void | Promise<void>)[] = [
  mountModelCheck,
  async (el, lang) => (await import('./wp')).mount(el, lang),
  async (el, lang) => (await import('./invariant')).mount(el, lang),
  async (el, lang) => (await import('./lean')).mount(el, lang),
];

export function mount(root: HTMLElement, lang: Lang) {
  const names = TABS[lang].names;
  const uid = Math.random().toString(36).slice(2);
  const mounted = new Set<number>();
  const tabs: HTMLElement[] = [];
  const panels: HTMLElement[] = [];
  const list = h('div', { class: 'sim-tabs', role: 'tablist', 'aria-label': TABS[lang].label });

  function select(i: number, focus = false, reveal = true) {
    tabs.forEach((tab, k) => {
      tab.setAttribute('aria-selected', String(k === i));
      tab.tabIndex = k === i ? 0 : -1;
      // Inactive panels stay findable (Ctrl+F reveals them via beforematch); browsers without until-found just hide them.
      if (k === i) panels[k]!.removeAttribute('hidden'); else panels[k]!.setAttribute('hidden', 'until-found');
    });
    if (focus) tabs[i]!.focus();
    // keep the selected tab visible in the scrolling tablist, without scrolling the page
    if (reveal) tabs[i]!.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' } as ScrollIntoViewOptions);
    if (!mounted.has(i)) { mounted.add(i); void LOADERS[i]!(panels[i]!, lang); }
  }
  names.forEach((name, i) => {
    const tab = h('button', {
      class: 'sim-tab', type: 'button', role: 'tab', id: `${uid}-tab-${i}`, 'aria-selected': 'false', tabindex: -1,
      onclick: () => select(i),
      onkeydown: (ev: Event) => {
        const k = (ev as KeyboardEvent).key;
        const to = k === 'ArrowRight' ? (i + 1) % names.length : k === 'ArrowLeft' ? (i + names.length - 1) % names.length : k === 'Home' ? 0 : k === 'End' ? names.length - 1 : -1;
        if (to >= 0) { ev.preventDefault(); select(to, true); }
      },
    }, name);
    tabs.push(tab);
    panels.push(h('div', { role: 'tabpanel', id: `${uid}-panel-${i}`, 'aria-labelledby': `${uid}-tab-${i}`, hidden: 'until-found', onbeforematch: () => select(i) }));
    list.append(tab);
  });
  root.append(list, ...panels);
  select(0, false, false);
}
