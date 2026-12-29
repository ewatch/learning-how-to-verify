import { bench, h, codeView, segmented, markOutcome, stage, type Lang, type LineMark } from './kit';
import { run, INPUT_IDS, ALLOCATE_SRC, CLAUSE_LINE, type InputId, type Clause, type RunResult, type Anomaly } from '../engine/dbc';
import './dbc.css';

const T = {
  en: {
    input: 'Input', contracts: 'Contracts on', on: 'With contracts', off: 'Without contracts', title: 'One cart passes through three functions', cause: 'cause', visible: 'error visible', noticed: 'nobody notices', stopped: 'stopped here', same: 'Turn the contracts on to compare.',
    cart: 'cart', discount: 'discount', shares: 'shares', invoice: 'invoice',
    inputs: { normal: 'Normal cart', negDiscount: 'Negative discount', tooBig: 'Discount above total', empty: 'Empty cart', negWeight: 'Negative price' } as Record<InputId, string>,
    steps: ['checkout', 'allocate', 'renderInvoice'],
    skipped: 'not reached',
    anomaly: (a: Anomaly, r: RunResult) => ({
      negativeTotal: `Invoice total is ${fmt(r.invoice?.total)}: we pay the customer.`,
      surcharge: `Invoice total ${fmt(r.invoice?.total)} is above the subtotal ${fmt(r.invoice?.subtotal)}: the "discount" is a surcharge.`,
      negativeLine: 'One invoice line has a negative discount.',
      nan: 'Invoice shows NaN per item.',
    } as Record<string, string>)[a ?? ''] ?? '',
    clause: {
      weightsNonEmpty: 'weights is empty: there is nothing to split the discount over.',
      amountNonNeg: 'discount is negative.',
      weightsNonNeg: 'a weight (item price) is negative.',
      amountLeTotal: 'discount is larger than the cart total.',
      sumShares: 'shares do not add up to the discount.', sharesNonNeg: 'a share is negative.',
    } as Record<Clause, string>,
    code: 'allocate with its contracts', notChecked: 'Contracts are off: these lines are not checked.',
    lesson: 'Contracts move the error to its cause: allocate refuses bad input at once.',
    fine: 'Valid input: both modes agree, the contracts cost nothing.',
  },
  de: {
    input: 'Eingabe', contracts: 'Contracts an', on: 'Mit Contracts', off: 'Ohne Contracts', title: 'Ein Warenkorb läuft durch drei Funktionen', cause: 'Ursache', visible: 'Fehler sichtbar', noticed: 'niemand merkt es', stopped: 'hier gestoppt', same: 'Schalte die Contracts zum Vergleich ein.',
    cart: 'Warenkorb', discount: 'Rabatt', shares: 'Anteile', invoice: 'Rechnung',
    inputs: { normal: 'Normaler Warenkorb', negDiscount: 'Negativer Rabatt', tooBig: 'Rabatt über Summe', empty: 'Leerer Warenkorb', negWeight: 'Negativer Preis' } as Record<InputId, string>,
    steps: ['checkout', 'allocate', 'renderInvoice'],
    skipped: 'nicht erreicht',
    anomaly: (a: Anomaly, r: RunResult) => ({
      negativeTotal: `Rechnungssumme ist ${fmt(r.invoice?.total)}: Wir zahlen dem Kunden Geld.`,
      surcharge: `Rechnungssumme ${fmt(r.invoice?.total)} liegt über der Zwischensumme ${fmt(r.invoice?.subtotal)}: Der „Rabatt“ ist ein Aufschlag.`,
      negativeLine: 'Eine Rechnungszeile hat einen negativen Rabatt.',
      nan: 'Die Rechnung zeigt NaN pro Artikel.',
    } as Record<string, string>)[a ?? ''] ?? '',
    clause: {
      weightsNonEmpty: 'weights ist leer: Es gibt nichts, worauf der Rabatt verteilt werden kann.',
      amountNonNeg: 'der Rabatt ist negativ.',
      weightsNonNeg: 'ein Gewicht (Artikelpreis) ist negativ.',
      amountLeTotal: 'der Rabatt ist größer als die Warenkorbsumme.',
      sumShares: 'die Anteile ergeben nicht den Rabatt.', sharesNonNeg: 'ein Anteil ist negativ.',
    } as Record<Clause, string>,
    code: 'allocate mit seinen Contracts', notChecked: 'Contracts sind aus: Diese Zeilen werden nicht geprüft.',
    lesson: 'Contracts verschieben den Fehler an seine Ursache: allocate weist schlechte Eingaben sofort ab.',
    fine: 'Gültige Eingabe: Beide Modi stimmen überein, die Contracts kosten nichts.',
  },
};

const fmt = (c?: number) => (c === undefined || Number.isNaN(c) ? 'NaN' : `${c < 0 ? '−' : ''}${(Math.abs(c) / 100).toFixed(2)} €`);

export function mount(root: HTMLElement, lang: Lang) {
  const t = T[lang];
  let input: InputId = 'negDiscount';
  let contracts = false;
  const lanes = h('div', { class: 'dbc-lanes', 'aria-live': 'polite' });
  const codeHost = h('div');
  const toggle = h('input', { type: 'checkbox', id: 'dbc-contracts', onchange: (e: Event) => { contracts = (e.target as HTMLInputElement).checked; render(); } });

  root.append(h('div', { class: 'sim' }, bench([
    segmented(t.input, INPUT_IDS.map((v) => ({ value: v, label: t.inputs[v] })), input, (v) => { input = v; render(); }),
    h('label', { class: 'dbc-toggle', for: 'dbc-contracts' }, toggle, t.contracts),
  ], stage(t.title, lanes), codeHost)));

  /** One run through the three functions, with the real values that each one hands on. */
  function lane(r: RunResult) {
    const { prices, discount } = r.scenario;
    const list = (xs: number[]) => (xs.length ? xs.map(fmt).join(' · ') : '–');
    const values = [
      [`${t.cart}: ${list(prices)}`, `${t.discount}: ${fmt(discount)}`],
      r.steps[1] === 'bad' ? [t.clause[r.cause!]] : r.steps[1] === 'skipped' ? [] : [`${t.shares}: ${list(r.shares ?? [])}`],
      r.steps[2] === 'skipped' ? [t.skipped] : [`${t.invoice}: ${fmt(r.invoice?.total)}`],
    ];
    const badge = (i: number) => (r.failingStep === null ? null : r.contracts ? (i === 1 ? `✗ ${t.stopped}` : null) : i === 1 ? `${t.cause}: ${t.noticed}` : i === 2 ? `✗ ${t.visible}` : null);
    return h('section', { class: 'dbc-lane' },
      h('p', {}, h('b', {}, r.contracts ? t.on : t.off)),
      h('ol', { class: 'sim-pipe' }, ...r.steps.map((s, i) => h('li', { class: `sim-box ${s}` }, h('code', {}, t.steps[i]!), ...values[i]!.map((v) => h('span', {}, v)), badge(i) ? h('b', {}, badge(i)) : null))),
      h('p', { class: 'dbc-say' }, r.failingStep === null ? t.fine : r.contracts ? t.lesson : t.anomaly(r.anomaly, r)));
  }

  function render() {
    const r = run(input, contracts);
    markOutcome(root, r.failingStep === null ? 'ok' : r.failingStep === 1 ? 'stopped-at-cause' : 'fails-later');
    lanes.replaceChildren(lane(run(input, false)), contracts ? lane(r) : h('p', { class: 'dbc-same' }, t.same));
    const marks: LineMark[] = contracts && r.cause ? [{ line: CLAUSE_LINE[r.cause], cls: 'err hl' }] : [];
    codeHost.className = contracts ? '' : 'dbc-off';
    codeHost.replaceChildren(h('p', { class: 'small muted', style: 'margin:0 0 6px' }, contracts ? t.code : t.notChecked), codeView(ALLOCATE_SRC, marks));
  }
  render();
}
