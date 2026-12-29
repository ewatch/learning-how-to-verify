import { bench, codeView, h, key, keyItem, plot, resultPanel, stage, svg, type Lang, type ResultView } from './kit';
import './unit.css';
import { IMPLS, SPEC, BUG_LABEL, evaluate, toVitest, unitOutcome, type Case, type Species, type UnitOutcome } from '../engine/unitsim';

type V = UnitOutcome['values'];
const SP = { en: { dog: 'dog', cat: 'cat' }, de: { dog: 'Hund', cat: 'Katze' } };
const fee = (x: number | 'throws', lang: Lang) => (x === 'throws' ? (lang === 'en' ? 'an error' : 'einen Fehler') : String(x));

const R = {
  en: {
    verdict: {
      'no-examples': () => 'No examples: no bug can be caught',
      'wrong-example': (v: V) => `Example ${v.wrong!.index} is wrong: it fails on the correct implementation`,
      'bugs-missed': (v: V) => `${v.caught} of ${v.total} bugs caught. ${v.total - v.caught} still pass your examples`,
      'all-caught': (v: V) => `All bugs caught. ${v.caught} of ${v.total}, with ${v.examples} examples`,
    },
    why: {
      'no-examples': () => ['Without examples, every implementation passes.'],
      'wrong-example': (v: V) => [`Example ${v.wrong!.index} expects ${fee(v.wrong!.expected, 'en')} for a ${SP.en[v.wrong!.species]} of age ${v.wrong!.age}. The correct implementation returns ${fee(v.wrong!.correct, 'en')}, as the requirement says.`, 'A wrong expectation makes correct code fail.'],
      'bugs-missed': (v: V) => [`Implementation ${v.missed!.no} returns the same results as the correct one for all your examples. Your examples use ${v.species.map((s) => SP.en[s]).join(' and ')}, ages ${v.ages.join(', ')}.`, 'The bug changes the result only for inputs that your examples do not use.'],
      'all-caught': (v: V) => [`Every buggy implementation fails at least one of your ${v.examples} examples, and the correct one passes all of them.`, `This shows that your examples catch these ${v.total} known bugs. Other bugs can still pass. Mutation tests measure this.`],
    },
    use: {
      'no-examples': 'The agent gets no tests, so it gets no signal.',
      'wrong-example': 'The agent gets a red run for correct code. It may change correct code to match the wrong test. Check the expectation against the requirement first.',
      'bugs-missed': 'The agent gets a green run for buggy code. It has no signal, so it stops, and the bug ships.',
      'all-caught': (label: string) => `If the agent writes this bug (${label.replace(/^Bug: /, '')}), it gets the input, the expected value and the actual value. It can fix the condition at once.`,
    },
    next: {
      'no-examples': () => 'Click **+ Add example**.',
      'wrong-example': (v: V) => v.wrong!.correct === 'throws' ? `Tick **error** for example ${v.wrong!.index}.` : `Change the expected value of example ${v.wrong!.index} to ${v.wrong!.correct}.`,
      'bugs-missed': (v: V) => `Add an example for a ${SP.en[v.missed!.witness.species]} of age ${v.missed!.witness.age}. Take the expected value from the requirement.`,
      'all-caught': () => 'Remove one example and see which bug is no longer caught.',
    },
  },
  de: {
    verdict: {
      'no-examples': () => 'Keine Beispiele: Kein Bug kann gefangen werden',
      'wrong-example': (v: V) => `Beispiel ${v.wrong!.index} ist falsch: Es scheitert an der korrekten Implementierung`,
      'bugs-missed': (v: V) => `${v.caught} von ${v.total} Bugs gefangen. ${v.total - v.caught} bestehen deine Beispiele noch`,
      'all-caught': (v: V) => `Alle Bugs gefangen. ${v.caught} von ${v.total}, mit ${v.examples} Beispielen`,
    },
    why: {
      'no-examples': () => ['Ohne Beispiele besteht jede Implementierung.'],
      'wrong-example': (v: V) => [`Beispiel ${v.wrong!.index} erwartet ${fee(v.wrong!.expected, 'de')} für ${v.wrong!.species === 'dog' ? 'einen Hund' : 'eine Katze'} im Alter ${v.wrong!.age}. Die korrekte Implementierung liefert ${fee(v.wrong!.correct, 'de')}, wie die Anforderung sagt.`, 'Eine falsche Erwartung lässt korrekten Code scheitern.'],
      'bugs-missed': (v: V) => [`Implementierung ${v.missed!.no} liefert für alle deine Beispiele dieselben Ergebnisse wie die korrekte. Deine Beispiele nutzen ${v.species.map((s) => SP.de[s]).join(' und ')}, Alter ${v.ages.join(', ')}.`, 'Der Bug ändert das Ergebnis nur für Eingaben, die deine Beispiele nicht nutzen.'],
      'all-caught': (v: V) => [`Jede Implementierung mit Bug scheitert an mindestens einem deiner ${v.examples} Beispiele, und die korrekte besteht alle.`, `Das zeigt: Deine Beispiele fangen diese ${v.total} bekannten Bugs. Andere Bugs können trotzdem bestehen. Mutation Tests messen das.`],
    },
    use: {
      'no-examples': 'Der Agent bekommt keine Tests und darum kein Signal.',
      'wrong-example': 'Der Agent bekommt einen roten Lauf für korrekten Code. Er ändert vielleicht korrekten Code, bis er zum falschen Test passt. Vergleiche die Erwartung zuerst mit der Anforderung.',
      'bugs-missed': 'Der Agent bekommt einen grünen Lauf für Code mit Bug. Er hat kein Signal, hört auf, und der Bug wird ausgeliefert.',
      'all-caught': (label: string) => `Schreibt der Agent diesen Bug (${label.replace(/^Bug: /, '')}), bekommt er Eingabe, erwarteten und tatsächlichen Wert. Er kann die Bedingung sofort korrigieren.`,
    },
    next: {
      'no-examples': () => 'Klicke auf **+ Beispiel hinzufügen**.',
      'wrong-example': (v: V) => v.wrong!.correct === 'throws' ? `Kreuze bei Beispiel ${v.wrong!.index} **Fehler** an.` : `Ändere den erwarteten Wert von Beispiel ${v.wrong!.index} auf ${v.wrong!.correct}.`,
      'bugs-missed': (v: V) => `Ergänze ein Beispiel für ${v.missed!.witness.species === 'dog' ? 'einen Hund' : 'eine Katze'} im Alter ${v.missed!.witness.age}. Nimm den erwarteten Wert aus der Anforderung.`,
      'all-caught': () => 'Entferne ein Beispiel und sieh nach, welcher Bug nicht mehr gefangen wird.',
    },
  },
};

/** Map the engine outcome to panel text. */
export function unitView(o: UnitOutcome, lang: Lang): ResultView {
  const r = R[lang];
  const c = o.causeId;
  const firstBug = IMPLS.find((i) => i.buggy)!;
  // the Vitest output runs against one implementation: name it, so "FAIL" in a success state reads right
  const against = c === 'wrong-example' ? BUG_LABEL.correct[lang]
    : c === 'bugs-missed' ? `${lang === 'en' ? 'Implementation' : 'Implementierung'} ${o.values.missed!.no}`
    : c === 'all-caught' ? BUG_LABEL[firstBug.id][lang] : undefined;
  return {
    status: o.status, cause: o.causeId,
    tone: o.tone,
    verdict: r.verdict[c](o.values),
    why: r.why[c](o.values),
    agent: { tool: 'Vitest', output: o.values.report, use: c === 'all-caught' ? r.use['all-caught'](BUG_LABEL[firstBug.id][lang]) : r.use[c], against },
    next: r.next[c](o.values),
  };
}

const T = {
  en: {
    spec: 'The requirement', examples: 'Your examples', species: 'Species', age: 'Age (years)', expected: 'Expected (cents)', throws: 'error', add: 'Add example', remove: 'Remove',
    impls: 'Compare with', impl: 'Implementation', correct: 'Correct', plot: 'Fee by age', tested: 'age you test', right: 'correct fee', other: 'different result', error: 'error', years: 'years',
    same: 'Same result for every age that you test.', caughtShort: 'caught', openShort: 'not caught', codeOf: 'Show the code',
     caught: (n: number, t: number) => `${n} of ${t} bugs caught`, wrong: 'This example fails on the correct implementation, so the expectation is wrong. Check the requirement.',
    code: 'As a Vitest file', dog: 'dog', cat: 'cat',
    example: 'Example', got: 'returns',
  },
  de: {
    spec: 'Die Anforderung', examples: 'Deine Beispiele', species: 'Tierart', age: 'Alter (Jahre)', expected: 'Erwartet (Cent)', throws: 'Fehler', add: 'Beispiel hinzufügen', remove: 'Entfernen',
    impls: 'Vergleichen mit', impl: 'Implementierung', correct: 'Korrekt', plot: 'Gebühr nach Alter', tested: 'geprüftes Alter', right: 'korrekte Gebühr', other: 'anderes Ergebnis', error: 'Fehler', years: 'Jahre',
    same: 'Gleiches Ergebnis für jedes geprüfte Alter.', caughtShort: 'gefangen', openShort: 'nicht gefangen', codeOf: 'Code ansehen',
     caught: (n: number, t: number) => `${n} von ${t} Bugs gefangen`, wrong: 'Dieses Beispiel scheitert an der korrekten Implementierung; die Erwartung ist also falsch. Prüfe die Anforderung.',
    code: 'Als Vitest-Datei', dog: 'Hund', cat: 'Katze',
    example: 'Beispiel', got: 'liefert',
  },
};

const feeOf = (impl: number, sp: Species, age: number): number | 'throws' => { try { return IMPLS[impl]!.fn(sp, age); } catch { return 'throws'; } };

export function mount(root: HTMLElement, lang: Lang) {
  const t = T[lang];
  let cases: Case[] = [{ species: 'dog', age: 3, expect: 12000 }, { species: 'dog', age: 10, expect: 6000 }];
  const tbody = h('tbody');
  const panel = resultPanel(lang);
  const counter = h('b');
  const vitest = h('pre', { tabindex: 0, class: 'sim-code', style: 'padding:8px 12px; white-space:pre' });

  const addBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => { cases.push({ species: 'dog', age: 8, expect: 6000 }); render(); } }, `+ ${t.add}`);

  /** The implementation drawn over the correct one: 0 = none. */
  let shown = 0;
  const chips = h('div', { class: 'un-chips', role: 'group', 'aria-label': t.impls });
  const note = h('p', { class: 'un-note' });
  const code = h('div', { class: 'body' });
  const chart = plot(() => `${t.plot}: ${SP[lang].dog}, ${SP[lang].cat}. ${counter.textContent}`, (w) => (w < 560 ? 430 : 262), draw);

  root.append(h('div', { class: 'sim' },
    bench([
      h('div', { class: 'sim-card' }, h('div', { class: 'sim-card-title' }, t.examples, counter),
        h('table', { class: 'sim-table' }, h('thead', {}, h('tr', {}, h('th', {}, t.species), h('th', {}, t.age), h('th', {}, t.expected), h('th', {}, h('span', { class: 'visually-hidden' }, t.remove)))), tbody),
        h('div', { class: 'sim-row', style: 'margin-top:10px' }, addBtn)),
      h('div', {}, h('div', { class: 'sim-card-title' }, t.spec), h('ul', { class: 'un-spec' }, ...SPEC[lang].map((s) => h('li', {}, s)))),
    ],
    stage(t.plot, chart.el, key(keyItem('k-hi', t.tested), keyItem('k-line', t.right), keyItem('k-line k-bad', t.other))),
    h('div', {}, h('p', { class: 'sim-stage-title' }, t.impls), chips, note),
    panel.el),
    h('details', { class: 'disclose' }, h('summary', {}, t.codeOf), code),
    h('details', { class: 'disclose' }, h('summary', {}, t.code), h('div', { class: 'body' }, vitest)),
  ));

  /** Two small charts, dog and cat: the fee as a step per year. Column −1 stands for all invalid ages. */
  function draw(w: number, H: number) {
    const stacked = w < 560, pw = stacked ? w : (w - 28) / 2, ph = stacked ? (H - 12) / 2 : H;
    const MAX = 12, L = 46, TOP = 26, B = 34;
    const out: SVGElement[] = [];
    (['dog', 'cat'] as Species[]).forEach((sp, k) => {
      const ox = stacked ? 0 : k * (pw + 28), oy = stacked ? k * (ph + 12) : 0;
      const cw = (pw - L - 4) / (MAX + 2), base = ph - B;
      const x = (age: number) => L + (Math.max(-1, Math.min(MAX, age)) + 1) * cw;
      const y = (fee: number | 'throws') => (fee === 'throws' ? base - 9 : base - 26 - ((Math.max(0, Math.min(15000, fee)) / 15000) * (base - 26 - TOP)));
      const g = svg('g', { transform: `translate(${ox} ${oy})` });
      const mine = cases.map((c, i) => ({ c, i })).filter(({ c }) => c.species === sp);
      const col = (age: number) => (age < 0 ? -1 : Math.min(MAX, Math.floor(age)));
      for (const age of new Set(mine.map(({ c }) => col(c.age)))) g.append(svg('rect', { x: x(age), y: TOP - 6, width: cw, height: base - TOP + 6, class: 'un-tested' }));
      for (const fee of [0, 6000, 12000]) g.append(svg('line', { x1: L, x2: pw, y1: y(fee), y2: y(fee), class: 'un-grid' }), svg('text', { x: L - 6, y: y(fee) + 4, 'text-anchor': 'end', class: 's' }, `${fee / 100} €`));
      g.append(svg('text', { x: L - 6, y: y('throws') + 4, 'text-anchor': 'end', class: 's' }, t.error));
      for (let a = -1; a <= MAX; a++) if (a < 1 || a % 2 === 0 || cw > 26) g.append(svg('text', { x: x(a) + cw / 2, y: base + 15, 'text-anchor': 'middle', class: 's' }, a < 0 ? '<0' : a === MAX ? `${a}+` : String(a)));
      g.append(svg('line', { x1: L, x2: pw, y1: base, y2: base, class: 'axis' }), svg('text', { x: L, y: 13, class: 'b' }, sp === 'dog' ? t.dog : t.cat), svg('text', { x: pw, y: base + 30, 'text-anchor': 'end', class: 's' }, t.years));
      const line = (impl: number, cls: string, only?: number) => {
        for (let a = -1; a <= MAX; a++) {
          const v = feeOf(impl, sp, a);
          if (only !== undefined && v === feeOf(only, sp, a)) continue;
          g.append(svg('line', { x1: x(a) + 1.5, x2: x(a) + cw - 1.5, y1: y(v), y2: y(v), class: cls }));
        }
      };
      line(0, 'un-right');
      if (shown) line(shown, 'un-other', 0);
      // one pin per example, at the value it expects; pins on the same spot sit beside each other
      const taken = new Map<string, number>();
      for (const { c, i } of mine) {
        const spot = `${col(c.age)}/${c.expect}`, n = taken.get(spot) ?? 0;
        taken.set(spot, n + 1);
        const cx = x(col(c.age)) + cw / 2 + n * 7, cy = y(c.expect);
        const wrong = evaluate(cases).wrongCases[i];
        g.append(svg('g', { class: `un-pin${wrong ? ' wrong' : ''}` }, svg('circle', { cx, cy, r: 10 }), svg('text', { x: cx, y: cy + 4.5, 'text-anchor': 'middle' }, String(i + 1))));
      }
      out.push(g);
    });
    return out;
  }

  // Rows are created once per example and patched in place: rebuilding them on every change
  // would drop keyboard focus to <body> each time a value is committed.
  type Row = { tr: HTMLTableRowElement; sp: HTMLSelectElement; age: HTMLInputElement; exp: HTMLInputElement; chk: HTMLInputElement; hint: HTMLElement; rm: HTMLButtonElement };
  const rows = new Map<Case, Row>();

  function makeRow(c: Case): Row {
    const sp = h('select', { 'aria-label': t.species, onchange: () => { c.species = sp.value as Species; render(); } },
      h('option', { value: 'dog' }, t.dog), h('option', { value: 'cat' }, t.cat));
    const age = h('input', { type: 'number', step: '1', 'aria-label': t.age, onchange: () => { c.age = Number(age.value); render(); } });
    const exp = h('input', { type: 'number', step: '100', 'aria-label': t.expected, onchange: () => { c.expect = Number(exp.value); render(); } });
    const chk = h('input', { type: 'checkbox', onchange: () => { c.expect = chk.checked ? 'throws' : 0; render(); } });
    const hint = h('div', { class: 'sim-hint', style: 'color:var(--bad)', hidden: true }, t.wrong);
    const rm = h('button', { class: 'btn ghost sm', type: 'button', onclick: () => remove(c) }, '×');
    const tr = h('tr', {},
      h('td', {}, sp), h('td', {}, age), h('td', {}, h('div', { class: 'sim-row', style: 'gap:6px' }, exp, h('label', { class: 'inline small' }, chk, t.throws)), hint),
      h('td', {}, rm));
    return { tr, sp, age, exp, chk, hint, rm };
  }

  // Assigning a value only when it differs keeps the caret where it is in the field being edited.
  const set = (el: HTMLInputElement | HTMLSelectElement, v: string) => { if (el.value !== v) el.value = v; };

  function syncRow(row: Row, c: Case, i: number, wrong: boolean) {
    const throws = c.expect === 'throws';
    set(row.sp, c.species);
    set(row.age, String(c.age));
    set(row.exp, throws ? '' : String(c.expect));
    row.exp.disabled = throws;
    row.chk.checked = throws;
    row.tr.classList.toggle('cur', wrong);
    row.hint.hidden = !wrong;
    row.rm.setAttribute('aria-label', `${t.remove} ${i + 1}`);
  }

  // After a removal, focus goes to the remove button of the row that moved up, or to "Add example".
  function remove(c: Case) {
    const i = cases.indexOf(c);
    cases.splice(i, 1);
    rows.get(c)?.tr.remove();
    rows.delete(c);
    render();
    const next = cases[i];
    (next ? rows.get(next)!.rm : addBtn).focus();
  }

  function render() {
    const r = evaluate(cases);
    // examples are only appended or removed, never reordered, so new rows go at the end
    cases.forEach((c, i) => {
      let row = rows.get(c);
      if (!row) { row = makeRow(c); rows.set(c, row); tbody.append(row.tr); }
      syncRow(row, c, i, r.wrongCases[i]);
    });
    counter.textContent = t.caught(r.caught.length, r.total);
    // chips: which bugs are caught, and which implementation is drawn over the correct one
    chips.replaceChildren(...r.rows.map(({ impl }, i) => {
      const caught = r.caught.includes(impl.id);
      const name = !impl.buggy ? t.correct : caught ? BUG_LABEL[impl.id]![lang] : `${t.impl} ${i}`;
      return h('button', { type: 'button', class: `un-chip${impl.buggy ? (caught ? ' caught' : ' open') : ''}`, 'aria-pressed': String(shown === i), 'data-impl': impl.id, onclick: () => { shown = i; render(); chips.querySelectorAll('button')[i]!.focus(); } },
        impl.buggy ? h('span', { class: 'mark', 'aria-hidden': 'true' }, caught ? '✓' : '?') : null, name,
        impl.buggy ? h('span', { class: 'visually-hidden' }, ` (${caught ? t.caughtShort : t.openShort})`) : null);
    }));
    const row = r.rows[shown]!;
    const hits = row.results.map((x, i) => ({ x, i })).filter(({ x, i }) => x.outcome === 'fail' && !(row.impl.buggy && r.wrongCases[i]));
    note.replaceChildren(...(shown === 0 ? [] : hits.length
      ? hits.map(({ x, i }) => h('span', {}, `${t.example} ${i + 1}: ${t.expected} ${cases[i]!.expect === 'throws' ? t.throws : cases[i]!.expect}, ${t.got} ${x.got === 'throws' ? t.throws : x.got}. `))
      : [t.same]));
    code.replaceChildren(codeView(row.impl.code));
    chart.redraw();
    panel.show(unitView(unitOutcome(cases), lang));
    vitest.textContent = toVitest(cases);
  }
  render();
}
