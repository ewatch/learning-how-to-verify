import { EXERCISE_DE } from '../../data/exercise-copy';
import { h, codeView, roleTag, resultPanel, reducedMotion, type Lang, type ResultView, type TagKind } from './kit';
import { illustrations, simulationCopy } from '../../data/simulation-copy';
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
    intro: 'Two fuzzers mutate inputs for the petstore search parser (e.g. flat -category:fish price<50). The blind one guesses randomly; the coverage-guided one keeps every input that reaches new code. A crash hides deep inside.',
    start: 'Start both fuzzers', stop: 'Stop', reset: 'Reset', dict: 'Use a dictionary of keywords', blind: 'Blind', guided: 'Coverage-guided',
    its: 'inputs tried', branches: 'branches covered', corpus: 'corpus size', newInputs: 'Inputs that found new code', crash: 'Crash found', minimal: 'minimised to', after: (n: number) => `after ${n.toLocaleString('en')} inputs`,
    noCrash: 'No crash yet.', parser: 'Show the parser', chart: 'Branches covered over time',
    lesson: 'The blind fuzzer almost never gets past "p", "pr", "pri"…: hitting "price<" by chance is like rolling the right 6 characters at once. The guided fuzzer keeps each small step that reached new code, so it walks in one character at a time.',
  },
  de: {
    intro: EXERCISE_DE.fuzz.intro,
    start: 'Beide Fuzzer starten', stop: 'Stopp', reset: 'Zurücksetzen', dict: 'Wörterbuch mit Schlüsselwörtern nutzen', blind: 'Blind', guided: 'Coverage-gelenkt',
    its: 'Eingaben probiert', branches: 'Zweige abgedeckt', corpus: 'Korpusgröße', newInputs: 'Eingaben, die neuen Code fanden', crash: 'Absturz gefunden', minimal: 'minimiert zu', after: (n: number) => `nach ${n.toLocaleString('de')} Eingaben`,
    noCrash: 'Noch kein Absturz.', parser: 'Parser zeigen', chart: 'Abgedeckte Zweige über die Zeit',
    lesson: EXERCISE_DE.fuzz.lesson,
  },
};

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
  const chart = h('div');
  const lesson = h('p', { class: 'sim-hint', hidden: true }, t.lesson);
  const panel = resultPanel(lang);

  const fuzzerCard = (title: string, tag: TagKind) => {
    const progress = h('div', { class:'sim-trace' });
    const stats = h('div', { class: 'sim-row small' });
    const crash = h('div', { class: 'small muted' }, t.noCrash);
    const list = h('ul', { tabindex: 0, class: 'sim-log', style: 'max-height:160px' });
    const el = h('div', { class: 'sim-card' }, h('div', { class: 'sim-card-title' }, h('span', {}, title, ' ', roleTag(tag, lang))), stats, progress, crash, h('div', { class: 'small muted', style: 'margin-top:6px' }, t.newInputs), list);
    return { el, stats, crash, list, progress };
  };
  const pb = fuzzerCard(t.blind, 'blind'), pg = fuzzerCard(t.guided, 'guided');

  root.append(h('div', { class: 'sim' },
    h('p', { class: 'sim-intro' }, t.intro),
    h('details', { class: 'disclose' }, h('summary', {}, t.parser), h('div', { class: 'body' }, codeView(PARSER_SOURCE))),
    h('div', { class: 'sim-row' }, startBtn, resetBtn, h('button', { type:'button', class:'btn ghost sm', onclick: () => { seed++; reset(); } }, simulationCopy[lang].new), dict),
    h('div', { class: 'sim-card' }, h('div', { class: 'sim-card-title' }, t.chart), chart),
    h('div', { class: 'sim-cols' }, pb.el, pg.el),
    // the verdict concludes the race: below it, so it never pushes the chart away while it is watched
    panel.el,
    lesson,
  ));

  function drawChart() {
    const W = 600, H = 150, P = 28;
    const x = (it: number) => P + ((W - P - 6) * it) / MAX_IT;
    const y = (c: number) => H - 18 - ((H - 30) * c) / TOTAL_BRANCHES;
    const line = (s: FuzzState) => s.history.map((p, i) => `${i ? 'L' : 'M'}${x(p.it).toFixed(1)} ${y(p.cov).toFixed(1)}`).join(' ');
    const mark = (s: FuzzState, c: string) => s.crash ? `<circle cx="${x(s.crash.at)}" cy="${y(s.seen.size)}" r="5" fill="${c}"/><text x="${x(s.crash.at) + 8}" y="${y(s.seen.size) + 4}">💥</text>` : '';
    chart.innerHTML = `<svg class="sim-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t.chart}">
      <line x1="${P}" y1="${y(TOTAL_BRANCHES)}" x2="${W - 6}" y2="${y(TOTAL_BRANCHES)}" stroke="var(--rule)" stroke-dasharray="3 3"/>
      <text x="2" y="${y(TOTAL_BRANCHES) + 4}">${TOTAL_BRANCHES}</text><text x="8" y="${y(0) + 4}">0</text>
      <text x="${W - 6}" y="${H - 2}" text-anchor="end">${MAX_IT.toLocaleString(lang)}</text>
      <path d="${line(A)}" fill="none" stroke="var(--ink-3)" stroke-width="2"/>
      <path d="${line(B)}" fill="none" stroke="var(--l-static)" stroke-width="2.5"/>
      ${mark(A, 'var(--ink-3)')}${mark(B, 'var(--bad)')}
      <text x="${W - 10}" y="${y(A.seen.size) + 14}" text-anchor="end">${t.blind}</text>
      <text x="${W - 10}" y="${y(B.seen.size) - 6}" text-anchor="end" style="fill:var(--l-static)">${t.guided}</text>
    </svg>`;
  }

  function renderPanel(p: ReturnType<typeof fuzzerCard>, s: FuzzState) {
    p.stats.replaceChildren(
      h('span', {}, h('b', {}, s.iterations.toLocaleString(lang)), ` ${t.its}`), ' · ',
      h('span', {}, h('b', {}, String(s.seen.size)), `/${TOTAL_BRANCHES} ${t.branches}`), ' · ',
      h('span', {}, h('b', {}, String(s.corpus.length)), ` ${t.corpus}`));
    if (s.crash) {
      p.crash.className = 'sim-callout bad';
      p.crash.replaceChildren(h('p', {}, h('strong', {}, `💥 ${t.crash} `), t.after(s.crash.at)), h('p', {}, h('code', {}, JSON.stringify(s.crash.input)), ` → ${t.minimal} `, h('code', {}, JSON.stringify(s.crash.minimal))), h('p', { class: 'small' }, s.crash.error));
    }
    const branches = priceProgress(s.crash ? [...s.corpus, s.crash.input] : s.corpus);
    const symbols: Record<string,string> = { p0:'p', p1:'r', p2:'i', p3:'c', p4:'e', lt:'<', gt:'>', pct:'%' };
    p.progress.replaceChildren(...(branches.length ? [h('strong', {}, illustrations[lang].price),
      ...branches.map(b => h('div', { class:'branch small' }, h('code', {}, JSON.stringify(b.input)), ' → ', h('strong', {}, b.added.map(id => symbols[id]).join(' '))))] : []));
    p.list.replaceChildren(...s.corpus.slice(-12).map((c) => h('li', { class: 'new' }, JSON.stringify(c))));
  }

  function reset() {
    running = false; startBtn.textContent = t.start;

    A = createFuzzer('blind', seed, useDict); B = createFuzzer('guided', seed, useDict);
    pb.crash.className = 'small muted'; pb.crash.textContent = t.noCrash;
    pg.crash.className = 'small muted'; pg.crash.textContent = t.noCrash;
    lesson.hidden = true; panel.clear();
    renderPanel(pb, A); renderPanel(pg, B); drawChart();
  }

  // the blind fuzzer runs until MAX_IT, or to 3x the inputs the guided one needed for its crash
  const blindLimit = () => (B.crash ? Math.min(MAX_IT, B.crash.at * 3) : MAX_IT);
  const advance = (n: number) => {
    if (!A.crash && A.iterations < blindLimit()) step(A, Math.min(n, blindLimit() - A.iterations));
    if (!B.crash && B.iterations < MAX_IT) step(B, Math.min(n, MAX_IT - B.iterations));
    return (A.crash || A.iterations >= blindLimit()) && (B.crash || B.iterations >= MAX_IT);
  };
  const finish = () => { running = false; startBtn.textContent = t.start; lesson.hidden = false; panel.show(fuzzView(fuzzOutcome(A, B), lang)); };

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
