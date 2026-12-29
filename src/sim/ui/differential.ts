import { simulationCopy } from '../../data/simulation-copy';
import { stepper } from './trace';
import { bench, codeView, h, key, keyItem, plot, resultPanel, roleTag, segmented, stage, svg, type Lang, type ResultView } from './kit';
import './differential.css';
import { OLD, NEW, VOUCHERS, priceSteps, samples, differentialOutcome, differentialReport, type Diff, type DiffOutcome, type Sample } from '../engine/differential';

type DV = DiffOutcome['values'];
const nf = (x: number, l: Lang) => x.toLocaleString(l);
const dec = (s: string | undefined, l: Lang) => (l === 'de' ? (s ?? '').replace('.', ',') : s ?? '');
const withV = (v: DV, l: Lang) => (v.minimal!.voucher ? `${l === 'en' ? 'with' : 'mit'} \`${v.minimal!.voucher}\`` : l === 'en' ? 'without a voucher' : 'ohne Gutschein');
const R = {
  en: {
    name: (v: DV) => `Refactor ${NEW.findIndex((n) => n.id === v.version) + 1}`,
    verdict: {
      equivalent: () => simulationCopy.en.accepted,
      'intended-only': (v: DV, l: Lang) => `${nf(v.diffs, l)} of ${nf(v.runs, l)} inputs differ, all with lower-case voucher codes`,
      diff: (v: DV, l: Lang) => `${nf(v.diffs, l)} of ${nf(v.runs, l)} inputs have a reported difference`,
    },
    why: {
      rounding: (v: DV, l: Lang) => [`${R.en.name(v)} rounds the price to the nearest cent. The old code rounds the discount down, so it keeps the higher price.`, `For ${v.minimal!.cents} cents ${withV(v, 'en')} the exact price is ${dec(v.exact, l)}: the old code gives ${v.minimal!.old}, the new one ${v.minimal!.neu}.`],
      float: (v: DV, l: Lang) => [`${R.en.name(v)} computes in euros with floating point. For ${v.minimal!.cents} cents ${withV(v, 'en')}, \`${v.minimal!.cents / 100} * ${v.factor}\` is \`${v.raw}\`, not ${dec(v.exact, l)}. \`Math.ceil\` makes ${v.minimal!.neu} from it, the old code gives ${v.minimal!.old}.`, 'Never compute money in floating point.'],
      other: (v: DV) => [`For ${v.minimal!.cents} cents ${withV(v, 'en')} the old code gives ${v.minimal!.old}, the new one ${v.minimal!.neu}.`],
      equivalent: (v: DV, l: Lang) => [`No change falls outside the comparison policy.${v.allow ? ' Lower-case codes are not reported, because you accepted that change.' : ''}`, `This is ${nf(v.runs, l)} random inputs (prices up to 199.99 €), not proof for all inputs.`],
      'intended-only': (v: DV) => [`All differences use a lower-case code such as \`${v.minimal!.voucher}\`. The old code ignores it, the new one gives the discount. This is the intended change.`, 'Without an allow-list for intended changes, the check reports them as failures.'],
    },
    use: {
      rounding: 'The agent gets the smallest input where old and new differ. It can restore the old rounding, or ask if the change is wanted.',
      float: 'The agent gets the smallest input where old and new differ. It can go back to integer cents.',
      other: 'The agent gets the smallest input where old and new differ. It can compare both versions on this input.',
      pass: 'The agent gets a green run. It can merge the refactoring with more confidence. Random inputs are not proof.',
      warn: 'The agent gets a failure for a wanted change. Without an allow-list it may undo the new feature.',
    },
    next: { fail: 'Select **Refactor 3** (tag: correct) and compare again.', pass: 'Untick **Accept intended change** and compare again.', warn: 'Tick **Accept intended change**.' },
  },
  de: {
    name: (v: DV) => `Refactor ${NEW.findIndex((n) => n.id === v.version) + 1}`,
    verdict: {
      equivalent: () => simulationCopy.de.accepted,
      'intended-only': (v: DV, l: Lang) => `${nf(v.diffs, l)} von ${nf(v.runs, l)} Eingaben weichen ab, alle mit Gutscheincodes in Kleinbuchstaben`,
      diff: (v: DV, l: Lang) => `${nf(v.diffs, l)} von ${nf(v.runs, l)} Eingaben haben eine gemeldete Abweichung`,
    },
    why: {
      rounding: (v: DV, l: Lang) => [`${R.de.name(v)} rundet den Preis auf den nächsten Cent. Der alte Code rundet den Rabatt ab und behält so den höheren Preis.`, `Für ${v.minimal!.cents} Cent ${withV(v, 'de')} ist der exakte Preis ${dec(v.exact, l)}: Der alte Code liefert ${v.minimal!.old}, der neue ${v.minimal!.neu}.`],
      float: (v: DV, l: Lang) => [`${R.de.name(v)} rechnet in Euro mit Gleitkomma. Für ${v.minimal!.cents} Cent ${withV(v, 'de')} ergibt \`${v.minimal!.cents / 100} * ${v.factor}\` den Wert \`${v.raw}\`, nicht ${dec(v.exact, l)}. \`Math.ceil\` macht daraus ${v.minimal!.neu}, der alte Code liefert ${v.minimal!.old}.`, 'Geld nie in Gleitkomma rechnen.'],
      other: (v: DV) => [`Für ${v.minimal!.cents} Cent ${withV(v, 'de')} liefert der alte Code ${v.minimal!.old}, der neue ${v.minimal!.neu}.`],
      equivalent: (v: DV, l: Lang) => [`Alle Änderungen entsprechen der Vergleichsregel.${v.allow ? ' Codes in Kleinbuchstaben werden nicht gemeldet, weil du diese Änderung akzeptiert hast.' : ''}`, `Das sind ${nf(v.runs, l)} zufällige Eingaben (Preise bis 199,99 €), kein Beweis für alle Eingaben.`],
      'intended-only': (v: DV) => [`Alle Unterschiede nutzen einen Code in Kleinbuchstaben wie \`${v.minimal!.voucher}\`. Der alte Code ignoriert ihn, der neue gibt den Rabatt. Das ist die gewollte Änderung.`, 'Ohne Allow-List für gewollte Änderungen meldet die Prüfung sie als Fehlschläge.'],
    },
    use: {
      rounding: 'Der Agent bekommt die kleinste Eingabe, bei der alt und neu abweichen. Er kann die alte Rundung wiederherstellen oder fragen, ob die Änderung gewollt ist.',
      float: 'Der Agent bekommt die kleinste Eingabe, bei der alt und neu abweichen. Er kann zu ganzzahligen Cent zurückkehren.',
      other: 'Der Agent bekommt die kleinste Eingabe, bei der alt und neu abweichen. Er kann beide Versionen mit dieser Eingabe vergleichen.',
      pass: 'Der Agent bekommt einen grünen Lauf. Er kann das Refactoring mit mehr Sicherheit mergen. Zufällige Eingaben sind kein Beweis.',
      warn: 'Der Agent bekommt einen Fehlschlag für eine gewollte Änderung. Ohne Allow-List macht er das neue Feature vielleicht rückgängig.',
    },
    next: { fail: 'Wähle **Refactor 3** (Tag: korrekt) und vergleiche erneut.', pass: 'Wähle **Gewollte Änderung akzeptieren** ab und vergleiche erneut.', warn: 'Kreuze **Gewollte Änderung akzeptieren** an.' },
  },
};

export function differentialView(o: DiffOutcome, lang: Lang): ResultView {
  const r = R[lang], v = o.values, c = o.causeId;
  const verdict = c === 'equivalent' || c === 'intended-only' ? r.verdict[c](v, lang) : r.verdict.diff(v, lang);
  return { status: o.status, cause: o.causeId, verdict, why: r.why[c](v, lang), agent: { tool: 'fast-check', output: differentialReport(o), use: o.status === 'fail' ? r.use[c as 'rounding' | 'float' | 'other'] : r.use[o.status] }, next: r.next[o.status] };
}

const T = {
  en: {
    old: 'Old (reference)', neu: 'New version', run: 'Compare 2,000 inputs', allow: 'Accept the intended change: lower-case codes now work',
    versions: { round: 'Refactor 1', ceil: 'Refactor 2', integer: 'Refactor 3' },
    title: 'Each dot is one input: a price and a voucher code', none: 'no code', same: 'same price', intended: 'different, intended', unexpected: 'different, unexpected',
    empty: 'Old and new version have not run yet.', code: 'Show both versions of the code', price: 'price',
  },
  de: {
    old: 'Alt (Referenz)', neu: 'Neue Version', run: '2.000 Eingaben vergleichen', allow: 'Gewollte Änderung akzeptieren: Codes in Kleinbuchstaben gelten jetzt',
    versions: { round: 'Refactor 1', ceil: 'Refactor 2', integer: 'Refactor 3' },
    title: 'Jeder Punkt ist eine Eingabe: ein Preis und ein Gutscheincode', none: 'kein Code', same: 'gleicher Preis', intended: 'anders, gewollt', unexpected: 'anders, unerwartet',
    empty: 'Alte und neue Version sind noch nicht gelaufen.', code: 'Beide Versionen des Codes ansehen', price: 'Preis',
  },
};

const RUNS = 2000, MAX = 20000;

export function mount(root: HTMLElement, lang: Lang) {
  const t = T[lang], label = simulationCopy[lang];
  const S = { v: 'round', allow: true, seed: 8 };
  let points: Sample[] = [], current: Diff | null = null;
  const newCode = h('div');
  const inspect = h('div');
  const panel = resultPanel(lang);
  const keyBox = h('div');
  const summary = () => (points.length ? (['same', 'intended', 'unexpected'] as const).map((k) => `${t[k]}: ${points.filter((p) => p.kind === k).length}`).join(', ') : t.empty);

  const chart = plot(() => `${t.title}. ${summary()}`, 4 * 58 + 26, (w) => {
    const L = 74, LANE = 58;
    const x = (cents: number) => L + ((w - L - 8) * cents) / MAX;
    const out: SVGElement[] = [];
    VOUCHERS.forEach((v, k) => out.push(
      svg('rect', { x: L, y: k * LANE + 2, width: w - L, height: LANE - 6, class: 'df-lane' }),
      svg('text', { x: L - 8, y: k * LANE + LANE / 2 + 3, 'text-anchor': 'end', class: v ? 'mono s' : 's' }, v || t.none)));
    for (const e of [0, 50, 100, 150, 200]) out.push(svg('text', { x: x(e * 100), y: 4 * LANE + 16, class: 's', 'text-anchor': e === 200 ? 'end' : e ? 'middle' : 'start' }, `${e} €`));
    // a fixed spread inside the lane, so the dots do not lie on one line; differences are drawn last
    const y = (p: { cents: number; voucher: string }, i: number) => VOUCHERS.indexOf(p.voucher) * LANE + 9 + ((i * 37) % 40);
    const order = { same: 0, intended: 1, unexpected: 2 };
    points.map((p, i) => ({ p, i })).sort((a, b) => order[a.p.kind] - order[b.p.kind]).forEach(({ p, i }) => out.push(svg('circle', { cx: x(p.cents), cy: y(p, i), r: p.kind === 'same' ? 1.8 : 2.8, class: `df-${p.kind}${p.kind === 'intended' && !S.allow ? ' block' : ''}` })));
    if (current) {
      const i = points.findIndex((p) => p.cents === current!.cents && p.voucher === current!.voucher);
      if (i >= 0) out.push(svg('circle', { cx: x(current.cents), cy: y(points[i]!, i), r: 9, class: 'df-cur' }));
    }
    return out;
  });

  root.append(h('div', { class: 'sim' }, bench([
    segmented(t.neu, NEW.map((n) => ({ value: n.id, label: t.versions[n.id as keyof typeof t.versions], tag: roleTag(n.kind === 'integer' ? 'correct' : 'bug', lang) })), S.v, (v) => { S.v = v; reset(); }),
    h('label', { class: 'inline' }, h('input', { type: 'checkbox', checked: true, onchange: (e: Event) => { S.allow = (e.target as HTMLInputElement).checked; run(); } }), h('span', {}, t.allow)),
    h('div', { class: 'sim-row' },
      h('button', { class: 'btn', type: 'button', onclick: () => run() }, t.run),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => { S.seed++; run(); } }, label.new)),
  ], stage(t.title, chart.el, keyBox), panel.el, inspect),
  h('details', { class: 'disclose' }, h('summary', {}, t.code), h('div', { class: 'body sim-cols' },
    h('div', {}, h('div', { class: 'sim-card-title' }, t.old), codeView(OLD.code)),
    h('div', {}, h('div', { class: 'sim-card-title' }, t.neu), newCode))),
  ));

  function draw() {
    const n = (k: Sample['kind']) => (points.length ? ` (${points.filter((p) => p.kind === k).length.toLocaleString(lang)})` : '');
    keyBox.replaceChildren(key(keyItem('k-idle k-dot', t.same + n('same')), keyItem('df-k k-dot', t.intended + n('intended')), keyItem('k-bad k-dot', t.unexpected + n('unexpected'))));
    chart.redraw();
  }
  function reset() { points = []; current = null; inspect.replaceChildren(); panel.clear(); newCode.replaceChildren(codeView(NEW.find((n) => n.id === S.v)!.code)); draw(); }

  function run() {
    const v = NEW.find((n) => n.id === S.v)!;
    points = samples(v, S.seed, RUNS);
    const pick = (kind: Sample['kind']) => points.filter((p) => p.kind === kind).slice(0, 4).map((p): Diff => ({ cents: p.cents, voucher: p.voucher, old: OLD.fn(p.cents, p.voucher), neu: v.fn(p.cents, p.voucher), intended: kind === 'intended' }));
    const examples = [...pick('unexpected'), ...pick('intended')];
    current = null;
    inspect.replaceChildren(...(examples.length ? [stepper(lang, label.inspect, examples.length, (i) => {
      const d = examples[i]!, math = priceSteps(v, d);
      current = d;
      chart.redraw();
      const side = (name: string, formula: string, result: number) => h('div', { class: 'df-side' }, h('span', { class: 'small' }, name), h('code', {}, formula), h('b', {}, `${result} ct`));
      return h('div', {}, h('p', { class: 'small' }, `${t.price} ${d.cents} ct, ${d.voucher || t.none}: ${d.intended ? t.intended : t.unexpected}`),
        h('div', { class: 'df-math' }, side(t.old, math.original, d.old), h('span', { class: `df-delta ${d.intended ? '' : 'bad'}` }, `${math.delta > 0 ? '+' : '−'}${Math.abs(math.delta)} ct`), side(t.neu, math.revised, d.neu)));
    })] : []));
    draw();
    panel.show(differentialView(differentialOutcome(S.v, S.seed, RUNS, S.allow), lang));
  }
  reset();
}
