import { bench, h, pill, plot, codeRows, markOutcome, stage, svg, type Lang } from './kit';
import { verify, CHANGES, CONTRACT, applyChanges, contractLine, describeRule, jsonLines, violationPaths, verifyEach, verifyAll, type Verdict, type Violation } from '../engine/contract';
import './contract.css';

const T = {
  en: {
    contract: 'Contract: the fields the screen uses', response: 'Show the full response', changes: 'The agent changes the provider', provider: 'Provider sends', needs: 'Consumer needs', screen: 'Reservation screen', ignored: 'ignored', wires: 'Which fields reach the screen?', verify: 'Verify contract',
    compatible: 'compatible', breaking: 'breaking', fails: 'fails', missing: 'field missing', type: 'wrong type', enum: 'value not allowed', range: 'out of range',
    stale: 'Changes edited. Verify again.', none: 'Switch on at least one change.',
    allOk: 'Every selected change is compatible.', someBad: 'Breaking changes found.',
  },
  de: {
    contract: 'Contract: die Felder, die die Ansicht nutzt', response: 'Ganze Antwort ansehen', changes: 'Der Agent ändert den Provider', provider: 'Provider sendet', needs: 'Consumer braucht', screen: 'Reservierungsansicht', ignored: 'ignoriert', wires: 'Welche Felder kommen in der Ansicht an?', verify: 'Contract verifizieren',
    compatible: 'kompatibel', breaking: 'Breaking', fails: 'scheitert', missing: 'Feld fehlt', type: 'falscher Typ', enum: 'Wert nicht erlaubt', range: 'außerhalb des Bereichs',
    stale: 'Änderungen angepasst. Erneut verifizieren.', none: 'Schalte mindestens eine Änderung ein.',
    allOk: 'Alle gewählten Änderungen sind kompatibel.', someBad: 'Breaking Changes gefunden.',
  },
};

export function mount(root: HTMLElement, lang: Lang) {
  const t = T[lang];
  const on = new Set<string>();
  let verified: { ids: string[]; each: Verdict[]; all: Violation[] } | null = null;
  const uid = Math.random().toString(36).slice(2);

  const toggles = h('div', { class: 'ct-toggles' });
  const screen = h('div', { class: 'ct-screen', role: 'group', 'aria-label': t.screen });
  const jsonBox = h('div');
  const results = h('div', { class: 'ct-res', 'aria-live': 'polite' });
  let pets = applyChanges([]);
  let shown = null as { ids: string[]; each: Verdict[]; all: Violation[] } | null;

  // one wire per field: the second pet, because every change touches it
  const wires = plot(() => `${t.wires} ${CONTRACT.map((f) => `${f.name}: ${shown ? (shown.all.some((v) => v.field === f.name) ? t.fails : '✓') : '?'}`).join(', ')}`, 6 * 34 + 26, (w) => {
    const pet = pets[1]!, keys = Object.keys(pet), narrow = w < 520;
    const x1 = narrow ? w * .44 : w * .36, x2 = narrow ? w * .66 : w * .6, y = (i: number) => 26 + i * 34 + 17;
    const out: SVGElement[] = [svg('text', { x: 0, y: 14, class: 'b' }, t.provider), svg('text', { x: narrow ? w : x2, y: 14, class: 'b', 'text-anchor': narrow ? 'end' : 'start' }, t.needs)];
    keys.forEach((k, i) => {
      const used = CONTRACT.some((f) => f.name === k);
      out.push(svg('rect', { x: 0, y: y(i) - 14, width: x1, height: 28, class: `ct-field${used ? '' : ' extra'}` }), svg('text', { x: 8, y: y(i) + 4, class: 'mono s' }, narrow ? k : `${k}: ${JSON.stringify(pet[k])}`));
      if (!used) out.push(svg('text', { x: x1 + 8, y: y(i) + 4, class: 's' }, narrow ? '' : t.ignored));
    });
    CONTRACT.forEach((f, j) => {
      const i = keys.indexOf(f.name), bad = shown?.all.find((v) => v.field === f.name);
      const cls = !shown ? 'idle' : bad ? 'bad' : 'ok', yj = y(j), mid = (x1 + x2) / 2;
      if (i >= 0) out.push(svg('path', { d: `M${x1} ${y(i)} C${mid} ${y(i)} ${mid} ${yj} ${x2} ${yj}`, class: `ct-wire ${cls}` }));
      else out.push(svg('path', { d: `M${x2 - 26} ${yj} H${x2}`, class: `ct-wire ${cls}` }));
      if (bad) out.push(svg('circle', { cx: i >= 0 ? mid : x2 - 34, cy: i >= 0 ? (y(i) + yj) / 2 : yj, r: 10, class: 'ct-x' }), svg('text', { x: i >= 0 ? mid : x2 - 34, y: (i >= 0 ? (y(i) + yj) / 2 : yj) + 4.5, 'text-anchor': 'middle', class: 'ct-xt' }, '✗'));
      out.push(svg('rect', { x: x2, y: yj - 14, width: w - x2, height: 28, class: `ct-need ${cls}` }), svg('text', { x: x2 + 8, y: yj + 4, class: 'mono s b' }, f.name),
        ...(narrow ? [] : [svg('text', { x: x2 + 96, y: yj + 4, class: 's' }, f.rule.type === 'enum' ? f.rule.values.join(' | ') : describeRule(f.rule))]));
    });
    return out;
  });
  const runBtn = h('button', { class: 'btn', type: 'button', onclick: () => {
    const ids = CHANGES.filter((c) => on.has(c.id)).map((c) => c.id);
    verified = { ids, each: verifyEach(ids), all: verifyAll(ids) };
    render();
  } }, t.verify);

  root.append(h('div', { class: 'sim' }, bench([
    h('p', { class: 'sim-stage-title' }, t.changes), toggles, runBtn,
  ], stage(t.wires, wires.el), h('div', { class: 'ct-cols' }, stage(t.screen, screen), results),
  h('details', { class: 'disclose' }, h('summary', {}, t.response), h('div', { class: 'body' }, jsonBox)))));

  const reasonText = (v: Violation) => `${t[v.reason]}${v.reason === 'missing' ? '' : `: ${JSON.stringify(v.got)}`}`;

  function render() {
    const ids = CHANGES.filter((c) => on.has(c.id)).map((c) => c.id);
    const stale = verified && verified.ids.join() !== ids.join();
    shown = verified && !stale ? verified : null;
    const bad = shown ? shown.all : [];
    const paths = violationPaths(bad);

    toggles.replaceChildren(...CHANGES.map((c) => {
      const id = `ct-${uid}-${c.id}`;
      return h('label', { for: id }, h('input', { type: 'checkbox', id, checked: on.has(c.id), onchange: (e: Event) => { if ((e.target as HTMLInputElement).checked) on.add(c.id); else on.delete(c.id); render(); } }), c.title[lang]);
    }));
    pets = applyChanges(ids);
    const violations = verify(pets);
    screen.replaceChildren(...pets.map((pet, i) => {
      const field = (name: string, value: string, cls: string) => (violations.some((v) => v.index === i && v.field === name) ? h('span', { class: `${cls} broken` }, `✗ ${name}`) : h('span', { class: cls }, value));
      return h('div', { class: 'ct-pet' }, field('name', String(pet.name), 'n'), field('priceCents', (Number(pet.priceCents) / 100).toLocaleString(lang, { style: 'currency', currency: 'EUR' }), 'p'), field('status', String(pet.status), 's'));
    }));
    wires.redraw();
    jsonBox.replaceChildren(codeRows(jsonLines(pets).map((l) => ({ html: l.text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/ /g, ' ') || ' ', cls: paths.has(l.path) ? 'err' : '' })), t.response));

    results.replaceChildren();
    markOutcome(root, shown ? (bad.length ? 'breaking' : 'compatible') : null);
    if (stale) results.append(h('span', { class: 'small muted' }, t.stale));
    else if (shown) {
      if (!shown.ids.length) results.append(h('span', { class: 'small muted' }, t.none));
      for (const e of shown.each) {
        const c = CHANGES.find((x) => x.id === e.id)!;
        const lines = [...new Map(e.violations.map((v) => [v.field, v])).values()];
        results.append(h('div', {}, e.compatible ? pill('ok', `✓ ${t.compatible}`) : pill('bad', `✗ ${t.breaking}`), h('b', {}, c.title[lang]),
          ...lines.map((v) => h('span', {}, `${t.fails}: `, h('code', {}, contractLine(CONTRACT.find((f) => f.name === v.field)!)), ` (${reasonText(v)})`))));
      }
      if (shown.ids.length) results.prepend(h('p', { class: `ct-verdict ${bad.length ? 'bad' : 'ok'}` }, bad.length ? t.someBad : t.allOk));
    }
  }
  render();
}
