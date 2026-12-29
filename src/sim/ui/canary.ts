import { illustrations } from '../../data/simulation-copy';
import { bench, h, key, keyItem, plot, segmented, stage, svg, sleep, reducedMotion, rng, roleTag, resultPanel, type Lang, type ResultView, type TagKind } from './kit';
import { thresholds, STAGES, MIN_HITS, runStage, canaryOutcome, canaryReport, type Bug, type StageResult, type CanaryOutcome } from '../engine/canary';
import './canary.css';

type CV = CanaryOutcome['values'];
const BUG_TAG: Record<Bug, TagKind> = { none: 'correct', errors: 'bug', silent: 'bug' };
const p1 = (x: number | undefined, lang: Lang) => `${(x ?? 0).toFixed(1).replace('.', lang === 'de' ? ',' : '.')}${lang === 'de' ? ' %' : '%'}`;
const n = (x: number, lang: Lang) => x.toLocaleString(lang);
const R = {
  en: {
    verdict: {
      'rollback-errors': (v: CV) => `Rolled back automatically at ${v.weight}%. The error rate of v2 crossed its limit`,
      'rollback-business': (v: CV) => `Rolled back automatically at ${v.weight}%. The wrong-price rate of v2 crossed its limit`,
      'false-alarm': (v: CV) => `Rolled back automatically at ${v.weight}%, but not because of a bug in v2`,
      promoted: () => 'Promoted to 100%. Every analysis step passed',
      'silent-missed': () => 'Promoted to 100%, but v2 has a silent bug',
      missed: () => 'Promoted to 100%, but v2 has a bug',
    } as Record<CanaryOutcome['causeId'], (v: CV) => string>,
    why: {
      'rollback-errors': (v: CV, l: Lang) => [`At ${v.weight}%, ${v.v2Hits} of ${v.v2Req} requests to v2 failed. That is an error rate of ${p1(v.v2Rate, l)}. The limit is ${p1(v.limit, l)}: v1 had ${p1(v.v1Rate, l)}, plus 1 point. The rule also needs at least ${MIN_HITS} failed requests.`, `The rollout stopped at step ${v.stage} of ${STAGES.length}. ${n(v.affected, l)} requests hit the bug, not all users.`],
      'rollback-business': (v: CV, l: Lang) => [`At ${v.weight}%, ${v.v2Hits} of ${v.v2Req} reservations on v2 had a wrong price. That is ${p1(v.v2Rate, l)}. The limit is ${p1(v.limit, l)}: v1 had ${p1(v.v1Rate, l)}, plus 1 point. The rule also needs at least ${MIN_HITS} wrong prices.`, `All of these requests returned status 200. Only the business metric shows the bug. ${n(v.affected, l)} requests hit it before the rollback.`],
      'false-alarm': (v: CV, l: Lang) => [`At ${v.weight}%, only ${v.v2Req} requests reached v2. ${v.v2Hits} of them failed by chance: ${p1(v.v2Rate, l)}, above the limit of ${p1(v.limit, l)} and at the minimum of ${MIN_HITS} errors.`, 'This is rare, but chance can still meet the rule. Real analyses also measure more than once before they roll back.'],
      promoted: (v: CV, l: Lang) => [`v2 has no bug. No step met the rollback rule. Error rate of v2: ${v.stages.filter((s) => s.weight < 100).map((s) => `${s.weight}%: ${p1(s.v2Err, l)}`).join(', ')}.`, `At 5%, v2 gets only about ${n(v.stages[0]!.v2Req, l)} requests, so two or three chance errors can cross the 1-point limit. That is why the rule also needs at least ${MIN_HITS} failed requests.`, 'At 100%, all requests reach v2. The last comparison with v1 was at 50%.'],
      'silent-missed': (v: CV, l: Lang) => [`v2 returned a wrong price on ${n(v.wrong, l)} of ${n(v.v2Total, l)} requests. Each of them had status 200, so the error rate of v2 stayed near the rate of v1.`, 'The analysis did not measure prices. A canary only finds what it measures.'],
      missed: () => ['v2 has a bug, but no step met the rollback rule. This is chance: with few requests per step, the rates vary.'],
    } as Record<CanaryOutcome['causeId'], (v: CV, l: Lang) => string[]>,
    use: {
      'rollback-errors': 'The agent gets the step, the metric, the measured rate and the limit. It can reproduce the failing requests against v2 and fix the crash before the next rollout.',
      'rollback-business': 'The agent gets the wrong-price rate, although every request was a success. It can compare v2 prices with v1 prices and find the wrong calculation.',
      'false-alarm': 'The agent gets a failed step for a version without this bug. It must look at the request count before it changes code.',
      promoted: 'The agent gets a promoted rollout. Promoted means "no watched metric crossed its limit", not "no bug".',
      'silent-missed': 'The agent gets a promoted rollout and no signal. It cannot fix a bug that no metric shows.',
      missed: 'The agent gets a promoted rollout. The bug ships, because no step crossed the limit.',
    } as Record<CanaryOutcome['causeId'], string>,
    next: {
      'rollback-errors': 'Select **a silent bug** and start the rollout again.',
      'rollback-business': 'Select **no bug** and start the rollout again.',
      'false-alarm': 'Choose **New traffic** to repeat the rollout with another sample.',
      promoted: 'Select **a crash bug** and start the rollout again.',
      'silent-missed': 'Switch on the business metric and start the rollout again.',
      missed: 'Choose **New traffic** to repeat the rollout with another sample.',
    } as Record<CanaryOutcome['causeId'], string>,
  },
  de: {
    verdict: {
      'rollback-errors': (v: CV) => `Bei ${v.weight} % automatisch zurückgerollt. Die Fehlerrate von v2 hat ihre Grenze überschritten`,
      'rollback-business': (v: CV) => `Bei ${v.weight} % automatisch zurückgerollt. Die Falschpreis-Rate von v2 hat ihre Grenze überschritten`,
      'false-alarm': (v: CV) => `Bei ${v.weight} % automatisch zurückgerollt, aber nicht wegen eines Fehlers in v2`,
      promoted: () => 'Auf 100 % ausgerollt. Jeder Analyseschritt hat bestanden',
      'silent-missed': () => 'Auf 100 % ausgerollt, aber v2 hat einen stillen Fehler',
      missed: () => 'Auf 100 % ausgerollt, aber v2 hat einen Fehler',
    } as Record<CanaryOutcome['causeId'], (v: CV) => string>,
    why: {
      'rollback-errors': (v: CV, l: Lang) => [`Bei ${v.weight} % sind ${v.v2Hits} von ${v.v2Req} Anfragen an v2 gescheitert. Das ist eine Fehlerrate von ${p1(v.v2Rate, l)}. Die Grenze ist ${p1(v.limit, l)}: v1 hatte ${p1(v.v1Rate, l)}, plus 1 Punkt. Die Regel verlangt außerdem mindestens ${MIN_HITS} gescheiterte Anfragen.`, `Der Rollout stoppte bei Schritt ${v.stage} von ${STAGES.length}. ${n(v.affected, l)} Anfragen trafen den Fehler, nicht alle Nutzer.`],
      'rollback-business': (v: CV, l: Lang) => [`Bei ${v.weight} % hatten ${v.v2Hits} von ${v.v2Req} Reservierungen auf v2 einen falschen Preis. Das sind ${p1(v.v2Rate, l)}. Die Grenze ist ${p1(v.limit, l)}: v1 hatte ${p1(v.v1Rate, l)}, plus 1 Punkt. Die Regel verlangt außerdem mindestens ${MIN_HITS} falsche Preise.`, `Alle diese Anfragen lieferten Status 200. Nur die Geschäftsmetrik zeigt den Fehler. ${n(v.affected, l)} Anfragen trafen ihn vor dem Rollback.`],
      'false-alarm': (v: CV, l: Lang) => [`Bei ${v.weight} % erreichten nur ${v.v2Req} Anfragen v2. ${v.v2Hits} davon scheiterten zufällig: ${p1(v.v2Rate, l)}, über der Grenze von ${p1(v.limit, l)} und mit der Mindestzahl von ${MIN_HITS} Fehlern.`, 'Das ist selten, aber der Zufall kann die Regel trotzdem erfüllen. Echte Analysen messen außerdem mehrmals, bevor sie zurückrollen.'],
      promoted: (v: CV, l: Lang) => [`v2 hat keinen Fehler. Kein Schritt erfüllte die Rollback-Regel. Fehlerrate von v2: ${v.stages.filter((s) => s.weight < 100).map((s) => `${s.weight} %: ${p1(s.v2Err, l)}`).join(', ')}.`, `Bei 5 % bekommt v2 nur etwa ${n(v.stages[0]!.v2Req, l)} Anfragen, also können zwei oder drei zufällige Fehler die Grenze von 1 Punkt überschreiten. Darum verlangt die Regel außerdem mindestens ${MIN_HITS} gescheiterte Anfragen.`, 'Bei 100 % gehen alle Requests an v2. Der letzte Vergleich mit v1 fand bei 50 % statt.'],
      'silent-missed': (v: CV, l: Lang) => [`v2 lieferte bei ${n(v.wrong, l)} von ${n(v.v2Total, l)} Anfragen einen falschen Preis. Jede davon hatte Status 200, darum blieb die Fehlerrate von v2 nahe bei der von v1.`, 'Die Analyse hat keine Preise gemessen. Ein Canary findet nur, was er misst.'],
      missed: () => ['v2 hat einen Fehler, aber kein Schritt hat die Rollback-Regel erfüllt. Das ist Zufall: Bei wenigen Anfragen pro Schritt schwanken die Raten.'],
    } as Record<CanaryOutcome['causeId'], (v: CV, l: Lang) => string[]>,
    use: {
      'rollback-errors': 'Der Agent bekommt den Schritt, die Metrik, die gemessene Rate und die Grenze. Er kann die scheiternden Anfragen gegen v2 reproduzieren und den Absturz vor dem nächsten Rollout beheben.',
      'rollback-business': 'Der Agent bekommt die Falschpreis-Rate, obwohl jede Anfrage erfolgreich war. Er kann die Preise von v2 mit denen von v1 vergleichen und die falsche Berechnung finden.',
      'false-alarm': 'Der Agent bekommt einen gescheiterten Schritt für eine Version ohne diesen Fehler. Er muss die Zahl der Anfragen prüfen, bevor er Code ändert.',
      promoted: 'Der Agent bekommt einen erfolgreichen Rollout. Erfolgreich heißt „keine beobachtete Metrik hat ihre Grenze überschritten“, nicht „kein Fehler“.',
      'silent-missed': 'Der Agent bekommt einen erfolgreichen Rollout und kein Signal. Er kann keinen Fehler beheben, den keine Metrik zeigt.',
      missed: 'Der Agent bekommt einen erfolgreichen Rollout. Der Fehler wird ausgeliefert, weil kein Schritt die Grenze überschritten hat.',
    } as Record<CanaryOutcome['causeId'], string>,
    next: {
      'rollback-errors': 'Wähle bei „Version 2 hat …“ **einen stillen Fehler** und starte den Rollout erneut.',
      'rollback-business': 'Wähle bei „Version 2 hat …“ **keinen Fehler** und starte den Rollout erneut.',
      'false-alarm': 'Wähle **Neuer Traffic** für einen weiteren Rollout mit anderen Anfragen.',
      promoted: 'Wähle bei „Version 2 hat …“ **einen Absturzfehler** und starte den Rollout erneut.',
      'silent-missed': 'Schalte die Geschäftsmetrik ein und starte den Rollout erneut.',
      missed: 'Wähle **Neuer Traffic** für einen weiteren Rollout mit anderen Anfragen.',
    } as Record<CanaryOutcome['causeId'], string>,
  },
};

/** Map the engine outcome to panel text. */
export function canaryView(o: CanaryOutcome, report: string, lang: Lang): ResultView {
  const r = R[lang], c = o.causeId;
  return { status: o.status, cause: o.causeId, verdict: r.verdict[c](o.values), why: r.why[c](o.values, lang), agent: { tool: lang === 'en' ? 'canary analysis (neutral format)' : 'Canary-Analyse (neutrales Format)', output: report, use: r.use[c] }, next: r.next[c] };
}

const T = {
  en: {
    bug: 'Version 2 has …', bugs: { none: 'no bug', errors: 'a crash bug (8% errors)', silent: 'a silent bug (wrong price, status 200)' },
    biz: 'Also measure the share of wrong prices',
    start: 'Start rollout', title: 'Each square is 10 requests', v1: 'v1', v2: 'v2', hit: 'request with the bug',
    err: 'Errors', wrong: 'Wrong prices', limit: 'limit', notMeasured: 'not measured', noBase: 'no v1 left to compare with', few: (n: number) => `only ${n} requests, needs ${MIN_HITS}`,
    promote: 'Continue', rollback: 'Roll back', complete: 'Rollout complete', wait: 'waiting', stage: 'Stage',
  },
  de: {
    bug: 'Version 2 hat …', bugs: { none: 'keinen Fehler', errors: 'einen Absturzfehler (8 % Fehler)', silent: 'einen stillen Fehler (falscher Preis, Status 200)' },
    biz: 'Auch den Anteil falscher Preise messen',
    start: 'Rollout starten', title: 'Jedes Quadrat steht für 10 Requests', v1: 'v1', v2: 'v2', hit: 'Request mit Fehler',
    err: 'Fehler', wrong: 'Falsche Preise', limit: 'Grenze', notMeasured: 'nicht gemessen', noBase: 'kein v1 mehr zum Vergleichen', few: (n: number) => `nur ${n} Requests, nötig sind ${MIN_HITS}`,
    promote: 'Weiter', rollback: 'Rollback', complete: 'Rollout abgeschlossen', wait: 'wartet', stage: 'Stufe',
  },
};

const SIDE = 20; // 20 × 20 squares = one analysis window of 4,000 requests

export function mount(root: HTMLElement, lang: Lang) {
  const t = T[lang];
  const label = illustrations[lang];
  const S = { bug: 'errors' as Bug, biz: false, run: 0 };
  let seed = 1001;
  let stages: StageResult[] = [];
  const panel = resultPanel(lang);
  const cols = h('ol', { class: 'cn-stages' });
  const startBtn = h('button', { class: 'btn', type: 'button', onclick: () => start() }, t.start);

  root.append(h('div', { class: 'sim' }, bench([
    segmented(t.bug, (['none', 'errors', 'silent'] as Bug[]).map((b) => ({ value: b, label: t.bugs[b], tag: roleTag(BUG_TAG[b], lang) })), S.bug, (v) => { S.bug = v; reset(); }),
    h('label', { class: 'inline' }, h('input', { type: 'checkbox', onchange: (e: Event) => { S.biz = (e.target as HTMLInputElement).checked; reset(); } }), h('span', {}, t.biz, ' ', roleTag('gate', lang))),
    h('div', { class: 'sim-row' }, startBtn, h('button', { type: 'button', class: 'btn ghost', onclick: () => { seed++; start(); } }, label.traffic)),
  ],
  stage(t.title, cols, key(keyItem('cn-k1', t.v1), keyItem('cn-k2', t.v2), keyItem('k-bad', t.hit))),
  panel.el)));

  /** The window as squares: v2 fills up from the bottom, requests that hit the bug are red. */
  const squares = (weight: number, s?: StageResult) => plot(`${weight}% v2`, (w) => w, (w) => {
    const step = w / SIDE, size = Math.max(2, step - 1.5);
    const total = SIDE * SIDE, v2 = s ? Math.round(s.v2.req / 10) : 0, bad = s ? s.v2.err + s.v2.wrong : 0, hits = bad ? Math.max(1, Math.round(bad / 10)) : 0;
    return Array.from({ length: total }, (_, i) => {
      const fromEnd = total - 1 - i; // 0 = last square
      // spread the hits over the v2 area instead of drawing one red block
      const isV2 = fromEnd < v2, hit = isV2 && hits > 0 && Math.floor((fromEnd * hits) / v2) !== Math.floor(((fromEnd - 1) * hits) / v2);
      return svg('rect', { x: (i % SIDE) * step, y: Math.floor(i / SIDE) * step, width: size, height: size, class: !s ? 'cn-0' : hit ? 'cn-hit' : isV2 ? 'cn-2' : 'cn-1' });
    });
  });

  function gauge(name: string, x: ReturnType<typeof thresholds>[number] | null, why: string) {
    if (!x) return h('div', { class: 'cn-gauge off' }, h('b', {}, name), h('div', { class: 'cn-bar' }), h('span', {}, why));
    const scale = Math.max(0.02, x.limit, x.observed) * 1.12;
    const bar = h('div', { class: 'cn-bar' }, h('i', { style: `width:${(100 * x.observed) / scale}%`, class: x.crossed ? 'bad' : '' }), h('u', { style: `left:${(100 * x.limit) / scale}%` }));
    return h('div', { class: `cn-gauge${x.crossed ? ' crossed' : ''}` }, h('b', {}, `${name} ${p1(x.observed * 100, lang)}`), bar,
      h('span', {}, `${t.limit} ${p1(x.limit * 100, lang)}${x.observed > x.limit && !x.crossed ? `, ${t.few(x.hits)}` : ''}`));
  }

  function column(weight: number, i: number) {
    const s = stages[i];
    const stopped = !s && stages.at(-1)?.decision === 'rollback';
    const checks = s ? thresholds(s, S.biz) : [];
    const none = s?.weight === 100 ? t.noBase : '';
    return h('li', { class: `cn-stage${s ? ` ${s.decision}` : stopped ? ' never' : ''}`, 'data-weight': weight },
      h('strong', { class: 'cn-w' }, `${weight}${lang === 'de' ? ' %' : '%'} v2`), squares(weight, s).el,
      s ? gauge(t.err, checks.find((c) => c.metric === 'err') ?? null, none) : null,
      s ? gauge(t.wrong, checks.find((c) => c.metric === 'wrong') ?? null, S.biz ? none : t.notMeasured) : null,
      h('p', { class: 'cn-decision' }, !s ? (stopped ? '' : t.wait) : s.decision === 'rollback' ? `↩ ${t.rollback}` : s.weight === 100 ? t.complete : `${t.promote} →`));
  }
  const render = () => cols.replaceChildren(...STAGES.map(column));

  function reset() { S.run++; stages = []; panel.clear(); render(); startBtn.disabled = false; }

  async function start() {
    reset();
    const id = S.run;
    startBtn.disabled = true;
    const r = rng(seed);
    for (const [i, w] of STAGES.entries()) {
      if (i && !reducedMotion()) await sleep(700);
      if (id !== S.run) return;
      const s = runStage(w, { bug: S.bug, businessMetric: S.biz, seed: 0 }, r);
      stages.push(s);
      cols.children[i]!.replaceWith(column(w, i));
      if (s.decision === 'rollback') break;
    }
    if (!reducedMotion()) await sleep(400);
    if (id !== S.run) return;
    render();
    const opts = { bug: S.bug, businessMetric: S.biz };
    panel.show(canaryView(canaryOutcome(opts, stages), canaryReport(opts, stages), lang));
    startBtn.disabled = false;
  }
  render();
}
