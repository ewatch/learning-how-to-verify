import { bench, h, codeView, plot, stage, svg, roleTag, resultPanel, reducedMotion, type Lang, type ResultView, type TagKind } from './kit';
import './fuzz.css';
import { simulationCopy } from '../../data/simulation-copy';
import { priceProgress, createFuzzer, step, BUDGET, fuzzOutcome, jazzerReport, PARSER_SOURCE, TOTAL_BRANCHES, type FuzzState, type FuzzOutcome } from '../engine/fuzz';

type FV = FuzzOutcome['values'];
const n = (x: number, lang: Lang) => x.toLocaleString(lang);
const R = {
  en: {
    verdict: {
      'guided-only': (v: FV, l: Lang) => `Crash found by the coverage-guided fuzzer after ${n(v.guided.crashAt!, l)} inputs. The blind fuzzer found none in ${n(v.blind.iterations, l)}`,
      'blind-only': (v: FV, l: Lang) => `Crash found by the blind fuzzer after ${n(v.blind.crashAt!, l)} inputs`,
      both: (v: FV, l: Lang) => `Crash found by both fuzzers: guided after ${n(v.guided.crashAt!, l)}, blind after ${n(v.blind.crashAt!, l)} inputs`,
      none: (v: FV, l: Lang) => `No crash found in ${n(v.guided.iterations, l)} inputs`,
    },
    cause: (v: FV) => v.crash!.errorName === 'URIError'
      ? `The minimal input \`${v.crash!.minimal}\` reaches \`decodeURIComponent\` on line ${v.line} with a lone \`%\`. That throws \`URIError\`, and the parser lets it escape: it only expects \`SearchSyntaxError\`.`
      : `The minimal input \`${v.crash!.minimal}\` throws \`${v.crash!.error}\`. The parser does not handle this error.`,
    how: {
      'guided-only': (v: FV) => `The guided fuzzer kept ${v.guided.corpus} inputs that reached new code and changed those further. The blind fuzzer only changes the start example, so it reached ${v.blind.branches} of ${v.total} branches.`,
      'blind-only': () => 'The blind fuzzer was lucky this time: it hit the right characters in one change.',
      both: (v: FV) => `Both found it. The guided fuzzer reached ${v.guided.branches} of ${v.total} branches, the blind one ${v.blind.branches}.`,
      none: (v: FV) => `The guided fuzzer reached ${v.guided.branches} of ${v.total} branches, the blind one ${v.blind.branches}. The crash needs \`price<\` or \`price>\` followed by \`%\`. No crash is not proof that there is no bug.`,
    },
    use: {
      crash: 'The agent gets the exception, the line and a minimal crashing input. It can add the input as a regression test and handle the bad escape.',
      none: 'The agent gets a run without a crash. It cannot tell if the code is safe or if the fuzzer did not get deep enough.',
    },
    next: { dictOn: 'Tick **Use a dictionary of keywords** and start again. Compare how fast the crash comes.', dictOff: 'Untick the dictionary and start again. Compare how fast the crash comes.', none: 'Choose **New inputs** or enable the dictionary, then start both fuzzers.' },
  },
  de: {
    verdict: {
      'guided-only': (v: FV, l: Lang) => `Absturz gefunden vom coverage-gelenkten Fuzzer nach ${n(v.guided.crashAt!, l)} Eingaben. Der blinde fand keinen in ${n(v.blind.iterations, l)}`,
      'blind-only': (v: FV, l: Lang) => `Absturz gefunden vom blinden Fuzzer nach ${n(v.blind.crashAt!, l)} Eingaben`,
      both: (v: FV, l: Lang) => `Absturz von beiden Fuzzern gefunden: gelenkt nach ${n(v.guided.crashAt!, l)}, blind nach ${n(v.blind.crashAt!, l)} Eingaben`,
      none: (v: FV, l: Lang) => `Kein Absturz in ${n(v.guided.iterations, l)} Eingaben gefunden`,
    },
    cause: (v: FV) => v.crash!.errorName === 'URIError'
      ? `Die minimale Eingabe \`${v.crash!.minimal}\` erreicht \`decodeURIComponent\` in Zeile ${v.line} mit einem einzelnen \`%\`. Das wirft \`URIError\`, und der Parser lässt den Fehler durch: Er erwartet nur \`SearchSyntaxError\`.`
      : `Die minimale Eingabe \`${v.crash!.minimal}\` wirft \`${v.crash!.error}\`. Der Parser behandelt diesen Fehler nicht.`,
    how: {
      'guided-only': (v: FV) => `Der gelenkte Fuzzer behielt ${v.guided.corpus} Eingaben, die neuen Code erreichten, und änderte diese weiter. Der blinde ändert nur das Startbeispiel und erreichte so ${v.blind.branches} von ${v.total} Zweigen.`,
      'blind-only': () => 'Der blinde Fuzzer hatte diesmal Glück: Er traf die richtigen Zeichen mit einer Änderung.',
      both: (v: FV) => `Beide fanden ihn. Der gelenkte Fuzzer erreichte ${v.guided.branches} von ${v.total} Zweigen, der blinde ${v.blind.branches}.`,
      none: (v: FV) => `Der gelenkte Fuzzer erreichte ${v.guided.branches} von ${v.total} Zweigen, der blinde ${v.blind.branches}. Der Absturz braucht \`price<\` oder \`price>\` gefolgt von \`%\`. Kein Absturz ist kein Beweis, dass es keinen Bug gibt.`,
    },
    use: {
      crash: 'Der Agent bekommt die Exception, die Zeile und eine minimale Eingabe, die abstürzt. Er kann die Eingabe als Regressionstest ergänzen und das fehlerhafte Escape behandeln.',
      none: 'Der Agent bekommt einen Lauf ohne Absturz. Er kann nicht unterscheiden, ob der Code sicher ist oder der Fuzzer nicht tief genug kam.',
    },
    next: { dictOn: 'Kreuze **Wörterbuch mit Schlüsselwörtern nutzen** an und starte erneut. Vergleiche, wie schnell der Absturz kommt.', dictOff: 'Wähle das Wörterbuch ab und starte erneut. Vergleiche, wie schnell der Absturz kommt.', none: 'Wähle **Neue Eingaben** oder aktiviere das Wörterbuch. Starte dann beide Fuzzer.' },
  },
};

export function fuzzView(o: FuzzOutcome, lang: Lang): ResultView {
  const r = R[lang], v = o.values, c = o.causeId;
  return {
    status: o.status, cause: o.causeId,
    verdict: r.verdict[c](v, lang),
    why: c === 'none' ? [r.how.none(v)] : [r.cause(v), r.how[c](v)],
    agent: { tool: 'Jazzer.js', output: jazzerReport(o), use: c === 'none' ? r.use.none : r.use.crash },
    next: c === 'none' ? r.next.none : v.dictionary ? r.next.dictOff : r.next.dictOn,
  };
}

const T = {
  en: {
    start: 'Start both fuzzers', stop: 'Stop', reset: 'Reset', dict: 'Use a dictionary of keywords', blind: 'Blind', guided: 'Coverage-guided',
    title: 'The crash is behind seven correct characters', its: 'inputs', branches: 'branches', last: 'last step forward', nothing: 'no step yet', kept: 'Inputs that found new code',
    crash: 'Crash', minimal: 'smallest input', parser: 'Show the parser', chart: 'Branches covered over time', reached: 'reached',
  },
  de: {
    start: 'Beide Fuzzer starten', stop: 'Stopp', reset: 'Zurücksetzen', dict: 'Wörterbuch mit Schlüsselwörtern nutzen', blind: 'Blind', guided: 'Coverage-gelenkt',
    title: 'Der Absturz liegt hinter sieben richtigen Zeichen', its: 'Eingaben', branches: 'Zweige', last: 'letzter Fortschritt', nothing: 'noch kein Fortschritt', kept: 'Eingaben, die neuen Code fanden',
    crash: 'Absturz', minimal: 'kleinste Eingabe', parser: 'Parser ansehen', chart: 'Abgedeckte Zweige über die Zeit', reached: 'erreicht',
  },
};

/** The way to the crash: every correct character opens the next branch of the parser. */
const LADDER: { key: string; ids: string[] }[] = [
  { key: 'p', ids: ['p0'] }, { key: 'r', ids: ['p1'] }, { key: 'i', ids: ['p2'] }, { key: 'c', ids: ['p3'] }, { key: 'e', ids: ['p4'] }, { key: '< >', ids: ['lt', 'gt'] }, { key: '%', ids: ['pct'] },
];
const MAX_IT = BUDGET;
/** The guided fuzzer's climb to its crash takes about CLIMB_MS whatever the seed (its crash comes after
 *  2,000 to 100,000 inputs), so each new branch can be watched. Then the blind one fast-forwards to show it stays stuck. */
const CLIMB_MS = 4000, MIN_RATE = 1500, FAST_RATE = 24000, CHUNK = 400;

export function mount(root: HTMLElement, lang: Lang) {
  const t = T[lang];
  let seed = 1 + Math.floor(Math.random() * 1000);
  let useDict = false;
  let running = false;
  let A: FuzzState, B: FuzzState;
  const startBtn = h('button', { class: 'btn', type: 'button' }, t.start);
  const resetBtn = h('button', { class: 'btn ghost', type: 'button' }, t.reset);
  const dict = h('label', { class: 'inline' }, h('input', { type: 'checkbox', onchange: (e: Event) => { useDict = (e.target as HTMLInputElement).checked; reset(); } }), t.dict);
  const panel = resultPanel(lang);

  const lane = (title: string, tag: TagKind) => {
    const stats = h('span', { class: 'fz-stats' });
    const steps = h('ol', { class: 'fz-ladder', 'aria-label': title });
    const last = h('p', { class: 'fz-last' });
    const list = h('ul', { tabindex: 0, class: 'sim-log', 'aria-label': `${t.kept}: ${title}` });
    const el = h('section', { class: 'fz-lane' }, h('div', { class: 'fz-head' }, h('b', {}, title), roleTag(tag, lang), stats), steps, last);
    return { el, stats, steps, last, list };
  };
  const pb = lane(t.blind, 'blind'), pg = lane(t.guided, 'guided');

  const chart = plot(() => `${t.chart}. ${t.blind}: ${A.seen.size}, ${t.guided}: ${B.seen.size} / ${TOTAL_BRANCHES}`, 150, (w, H) => {
    const L = 26, R = 8, max = Math.max(4000, A.iterations, B.iterations);
    const x = (it: number) => L + ((w - L - R) * it) / max, y = (c: number) => H - 22 - ((H - 38) * c) / TOTAL_BRANCHES;
    const line = (s: FuzzState) => [...s.history, { it: s.iterations, cov: s.seen.size }].map((p, i) => `${i ? `H${x(p.it).toFixed(1)} V` : `M${x(p.it).toFixed(1)} `}${y(p.cov).toFixed(1)}`).join(' ');
    const end = (s: FuzzState, name: string, cls: string, dy: number) => svg('text', { x: Math.min(x(s.iterations), w - R) - 4, y: y(s.seen.size) + dy, 'text-anchor': 'end', class: cls }, name);
    return [
      svg('line', { x1: L, x2: w - R, y1: y(TOTAL_BRANCHES), y2: y(TOTAL_BRANCHES), class: 'axis', 'stroke-dasharray': '3 3' }), svg('line', { x1: L, x2: w - R, y1: y(0), y2: y(0), class: 'axis' }),
      svg('text', { x: L - 6, y: y(TOTAL_BRANCHES) + 4, 'text-anchor': 'end', class: 's' }, String(TOTAL_BRANCHES)), svg('text', { x: L - 6, y: y(0) + 4, 'text-anchor': 'end', class: 's' }, '0'),
      svg('text', { x: w - R, y: H - 6, 'text-anchor': 'end', class: 's' }, `${max.toLocaleString(lang)} ${t.its}`),
      svg('path', { d: line(A), class: 'fz-a' }), svg('path', { d: line(B), class: 'fz-b' }),
      A.iterations ? end(A, t.blind, 's', 16) : null, B.iterations ? end(B, t.guided, 'b s', -8) : null,
      B.crash ? svg('circle', { cx: x(B.crash.at), cy: y(B.seen.size), r: 6, class: 'fz-boom' }) : null,
      A.crash ? svg('circle', { cx: x(A.crash.at), cy: y(A.seen.size), r: 6, class: 'fz-boom' }) : null,
    ];
  });

  root.append(h('div', { class: 'sim' }, bench([
    dict,
    h('div', { class: 'sim-row' }, startBtn, resetBtn),
    h('button', { type: 'button', class: 'btn ghost', onclick: () => { seed++; reset(); } }, simulationCopy[lang].new),
  ],
  stage(t.title, pb.el, pg.el), stage(t.chart, chart.el),
  // the verdict concludes the race: below it, so it never pushes the drawing away while it is watched
  panel.el),
  h('details', { class: 'disclose' }, h('summary', {}, t.kept), h('div', { class: 'body sim-cols' }, h('div', {}, h('b', {}, t.blind), pb.list), h('div', {}, h('b', {}, t.guided), pg.list))),
  h('details', { class: 'disclose' }, h('summary', {}, t.parser), h('div', { class: 'body' }, codeView(PARSER_SOURCE))),
  ));
  const drawChart = () => chart.redraw();

  function renderPanel(p: ReturnType<typeof lane>, s: FuzzState) {
    p.stats.replaceChildren(h('b', {}, s.iterations.toLocaleString(lang)), ` ${t.its}, `, h('b', {}, `${s.seen.size}/${TOTAL_BRANCHES}`), ` ${t.branches}`);
    const progress = priceProgress(s.crash ? [...s.corpus, s.crash.input] : s.corpus);
    const got = new Set(progress.flatMap((b) => b.added));
    p.steps.replaceChildren(
      ...LADDER.map(({ key, ids }) => { const on = ids.some((id) => got.has(id)); return h('li', { class: on ? 'on' : '' }, h('code', {}, key), on ? h('span', { class: 'visually-hidden' }, t.reached) : null); }),
      h('li', { class: `boom${s.crash ? ' on' : ''}` }, t.crash));
    p.last.replaceChildren(...(s.crash ? [`${t.minimal}: `, h('code', {}, JSON.stringify(s.crash.minimal))] : progress.length ? [`${t.last}: `, h('code', {}, JSON.stringify(progress.at(-1)!.input))] : [t.nothing]));
    p.list.replaceChildren(...s.corpus.slice(-12).map((c) => h('li', { class: 'new' }, JSON.stringify(c))));
  }

  function reset() {
    running = false; startBtn.textContent = t.start;

    A = createFuzzer('blind', seed, useDict); B = createFuzzer('guided', seed, useDict);
    panel.clear();
    renderPanel(pb, A); renderPanel(pg, B); drawChart();
  }

  // the blind fuzzer runs until MAX_IT, or to 3x the inputs the guided one needed for its crash
  const blindLimit = () => (B.crash ? Math.min(MAX_IT, B.crash.at * 3) : MAX_IT);
  const advance = (n: number) => {
    if (!A.crash && A.iterations < blindLimit()) step(A, Math.min(n, blindLimit() - A.iterations));
    if (!B.crash && B.iterations < MAX_IT) step(B, Math.min(n, MAX_IT - B.iterations));
    return (A.crash || A.iterations >= blindLimit()) && (B.crash || B.iterations >= MAX_IT);
  };
  const finish = () => { running = false; startBtn.textContent = t.start; panel.show(fuzzView(fuzzOutcome(A, B), lang)); };

  let last = 0, rate = MIN_RATE;
  function tick(now: number) {
    if (!running) return;
    // paced by elapsed time, not per frame, so a 120 Hz screen does not run twice as fast
    const dt = last ? Math.min(100, now - last) : 16;
    last = now;
    const done = advance(Math.max(1, Math.round(((B.crash ? FAST_RATE : rate) * dt) / 1000)));
    renderPanel(pb, A); renderPanel(pg, B); drawChart();
    if (done) { finish(); return; }
    requestAnimationFrame(tick);
  }

  startBtn.addEventListener('click', () => {
    if (running) { running = false; startBtn.textContent = t.start; panel.show(fuzzView(fuzzOutcome(A, B), lang)); return; }
    if (A.crash || B.crash || A.iterations >= MAX_IT) reset();
    panel.clear();
    running = true;
    if (reducedMotion()) {
      // no race to watch: same chunks as before, so the chart has the same detail
      while (!advance(CHUNK)) { /* run to the end */ }
      renderPanel(pb, A); renderPanel(pg, B); drawChart(); finish(); return;
    }
    // a copy of the guided fuzzer, same seed, shows where it will crash: pick the speed from that
    if (!B.iterations) {
      const probe = createFuzzer('guided', seed, useDict);
      while (!probe.crash && probe.iterations < MAX_IT) step(probe, CHUNK);
      rate = Math.min(FAST_RATE, Math.max(MIN_RATE, (probe.crash?.at ?? MAX_IT) / (CLIMB_MS / 1000)));
    }
    startBtn.textContent = t.stop; last = 0; requestAnimationFrame(tick);
  });
  resetBtn.addEventListener('click', reset);
  reset();
}
