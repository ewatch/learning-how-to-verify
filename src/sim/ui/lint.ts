import { bench, h, codeEditor, codeRows, plot, segmented, stage, svg, reducedMotion, sleep, esc, roleTag, resultPanel, type Lang, type CodeRow, type ResultView } from './kit';
import { lint, SNIPPET, RULE_IDS, PATCH_BEFORE, PATCH_AFTER, lintOutcome, ciOutcome, eslintReport, type RuleId, type Finding, type LintOutcome } from '../engine/lint';

type LV = LintOutcome['values'];
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const R = {
  en: {
    verdict: {
      findings: (v: LV) => `${plural(v.count, 'finding', 'findings')}: the lint check fails`,
      'rules-off': (v: LV) => `No findings, but ${v.rulesOff.length} of ${v.rulesTotal} rules are off`,
      'code-removed': () => 'No findings, but the function was removed or cut down',
      solved: (v: LV) => `All findings fixed. 0 findings, ${v.rulesOn} of ${v.rulesTotal} rules on`,
    },
    rule: {
      'no-floating-promise': (f: Finding) => `Line ${f.line} calls \`${f.token}(…)\` without \`await\`. If the save fails, nobody sees the error, and the function returns before the pet is saved.`,
      eqeqeq: (f: Finding) => `Line ${f.line} compares with \`${f.token}\`. It converts types before it compares, so \`'1' == 1\` is true.`,
      'no-explicit-any': (f: Finding) => `Line ${f.line} declares \`any\`. The type checker does not check this value at all.`,
      'no-math-random-in-domain': (f: Finding) => `Line ${f.line} uses \`Math.random()\`. A test cannot predict the ticket, and a failure cannot be reproduced.`,
    } as Record<RuleId, (f: Finding) => string>,
    more: (n: number) => `${plural(n, 'more finding is', 'more findings are')} in the list below.`,
    why: {
      'rules-off': (v: LV) => [`The linter checks only the rules that are on. With all rules on, the code has ${plural(v.count, 'finding', 'findings')}.`],
      'code-removed': () => ['The linter finds nothing because the code is gone. `reservePet` must still call `repo.save`.'],
      solved: () => ['Every rule passes on every line.', 'Lint checks patterns, not behaviour. Tests still have to check that a reservation works.'],
    },
    use: {
      findings: 'The agent gets rule, line and column for each finding. It can fix each one and run the linter again until the output is empty.',
      'rules-off': 'The agent gets a clean run, but only for the rules that are on. A rule that is off gives no signal.',
      'code-removed': 'The agent gets a clean run for code that no longer does its job. Lint does not notice this. A test does.',
      solved: 'The agent gets no output and exit code 0. CI lets the change pass this check.',
    },
    next: {
      findings: (v: LV) => `Fix line ${v.first!.line} in the editor.`,
      'rules-off': () => 'Switch all rules on again.',
      'code-removed': () => 'Reload the page to restore the code. Then fix the findings without deleting the function.',
      solved: () => 'Select **Rule as prose vs lint** and click **Open the pull request**.',
    },
    ci: {
      verdict: 'The lint gate blocks the pull request. The rule as prose lets it merge',
      why: (f: Finding) => [`The patch removes \`await\` before \`${f.token}(…)\` on line ${f.line}. AGENTS.md asks for await, but nothing checks the sentence, so that pull request merges.`, `The lint rule finds the floating promise at ${f.line}:${f.col} and fails the CI run.`],
      use: 'The agent gets the rule, the line and a red CI run. It adds await and pushes again. With the rule as prose, it gets nothing.',
      next: 'Write your next agent rule as a lint rule or a test, not only as a sentence.',
    },
  },
  de: {
    verdict: {
      findings: (v: LV) => `${plural(v.count, 'Fund', 'Funde')}: Die Lint-Prüfung scheitert`,
      'rules-off': (v: LV) => `Keine Funde, aber ${v.rulesOff.length} von ${v.rulesTotal} Regeln sind aus`,
      'code-removed': () => 'Keine Funde, aber die Funktion wurde entfernt oder gekürzt',
      solved: (v: LV) => `Alle Funde behoben. 0 Funde, ${v.rulesOn} von ${v.rulesTotal} Regeln an`,
    },
    rule: {
      'no-floating-promise': (f: Finding) => `Zeile ${f.line} ruft \`${f.token}(…)\` ohne \`await\` auf. Scheitert das Speichern, sieht niemand den Fehler, und die Funktion kehrt zurück, bevor das Tier gespeichert ist.`,
      eqeqeq: (f: Finding) => `Zeile ${f.line} vergleicht mit \`${f.token}\`. Das wandelt Typen vor dem Vergleich um, darum ist \`'1' == 1\` wahr.`,
      'no-explicit-any': (f: Finding) => `Zeile ${f.line} deklariert \`any\`. Der Type-Checker prüft diesen Wert gar nicht.`,
      'no-math-random-in-domain': (f: Finding) => `Zeile ${f.line} nutzt \`Math.random()\`. Ein Test kann das Ticket nicht vorhersagen, und ein Fehlschlag lässt sich nicht reproduzieren.`,
    } as Record<RuleId, (f: Finding) => string>,
    more: (n: number) => `${n} ${n === 1 ? 'weiterer Fund steht' : 'weitere Funde stehen'} in der Liste unten.`,
    why: {
      'rules-off': (v: LV) => [`Der Linter prüft nur eingeschaltete Regeln. Mit allen Regeln hat der Code ${plural(v.count, 'Fund', 'Funde')}.`],
      'code-removed': () => ['Der Linter findet nichts, weil der Code fehlt. `reservePet` muss weiter `repo.save` aufrufen.'],
      solved: () => ['Jede Regel besteht auf jeder Zeile.', 'Lint prüft Muster, nicht Verhalten. Tests müssen weiter prüfen, dass eine Reservierung funktioniert.'],
    },
    use: {
      findings: 'Der Agent bekommt Regel, Zeile und Spalte für jeden Fund. Er kann jeden beheben und den Linter erneut starten, bis die Ausgabe leer ist.',
      'rules-off': 'Der Agent bekommt einen sauberen Lauf, aber nur für eingeschaltete Regeln. Eine ausgeschaltete Regel gibt kein Signal.',
      'code-removed': 'Der Agent bekommt einen sauberen Lauf für Code, der seine Aufgabe nicht mehr erfüllt. Lint merkt das nicht. Ein Test merkt es.',
      solved: 'Der Agent bekommt keine Ausgabe und Exit-Code 0. Die CI lässt die Änderung diese Prüfung passieren.',
    },
    next: {
      findings: (v: LV) => `Behebe Zeile ${v.first!.line} im Editor.`,
      'rules-off': () => 'Schalte alle Regeln wieder ein.',
      'code-removed': () => 'Lade die Seite neu, um den Code wiederherzustellen. Behebe dann die Funde, ohne die Funktion zu löschen.',
      solved: () => 'Wähle **Regel als Text vs. Lint** und klicke auf **Pull Request öffnen**.',
    },
    ci: {
      verdict: 'Das Lint-Gate blockiert den Pull Request. Die Regel als Text lässt ihn mergen',
      why: (f: Finding) => [`Der Patch entfernt \`await\` vor \`${f.token}(…)\` in Zeile ${f.line}. AGENTS.md verlangt await, aber nichts prüft den Satz, darum wird dieser Pull Request gemergt.`, `Die Lint-Regel findet das nicht awaitete Promise bei ${f.line}:${f.col} und lässt den CI-Lauf scheitern.`],
      use: 'Der Agent bekommt die Regel, die Zeile und einen roten CI-Lauf. Er ergänzt await und pusht erneut. Mit der Regel als Text bekommt er nichts.',
      next: 'Schreibe die nächste Regel für den Agenten als Lint-Regel oder Test, nicht nur als Satz.',
    },
  },
};

export function lintView(o: LintOutcome, src: string, enabled: Set<RuleId>, lang: Lang): ResultView {
  const r = R[lang], v = o.values, c = o.causeId;
  const why = c === 'findings' ? [r.rule[v.first!.rule](v.first!), ...(v.count > 1 ? [r.more(v.count - 1)] : [])] : r.why[c](v);
  return { status: o.status, cause: o.causeId, verdict: r.verdict[c](v), why, agent: { tool: 'ESLint', output: eslintReport(lint(src, enabled)), use: r.use[c] }, next: r.next[c](v) };
}

export function ciResultView(lang: Lang): ResultView {
  const r = R[lang].ci, o = ciOutcome(), f = o.values.finding;
  const output = `${eslintReport(lint(PATCH_AFTER, ['no-floating-promise']), 'src/reservations.ts')}\nError: Process completed with exit code 1.`;
  return { status: o.status, cause: o.causeId, verdict: r.verdict, why: r.why(f), agent: { tool: 'ESLint in CI', output, use: r.use }, next: r.next };
}
import './lint.css';

const T = {
  en: {
    time: 'Line 8 without and with await', save: 'repo.save', caller: 'reservePet', ok: 'returns a ticket', fails: 'save fails', lost: 'nobody hears it', heard: 'error reaches the caller', without: 'without await', withA: 'with await', waits: 'waits',
    modes: [{ value: 'fix', label: 'Fix the code' }, { value: 'ci', label: 'Rule as prose vs lint' }],
    mode: 'Mode', rules: 'Rules', editor: 'Petstore domain code', findings: 'Findings',
    msg: {
      'no-math-random-in-domain': 'Math.random() is not testable or reproducible. Inject an id generator.',
      'no-floating-promise': 'This promise is not awaited: errors vanish and the reserve may not be saved.',
      'eqeqeq': 'Use === / !== (no type coercion).',
      'no-explicit-any': 'Avoid any: it switches the type checker off here.',
    } as Record<RuleId, string>,
    none: 'No findings.', hidden: 'Rules switched off are not checked.',
    diff: 'Agent patch', run: 'Open the pull request', prose: 'Rule as prose', proseRule: 'AGENTS.md: "Please always await repo calls."',
    lintSide: 'Rule as lint', lintRule: 'CI runs no-floating-promise',
    merged: 'Merged', mergedNote: 'Nothing checks the sentence. The save may be lost in production.',
    red: 'CI red', redNote: 'Merge blocked until the agent adds await.', waiting: 'waiting for the pull request…',
    loc: (f: Finding) => `line ${f.line}:${f.col}`,
  },
  de: {
    time: 'Zeile 8 ohne und mit await', save: 'repo.save', caller: 'reservePet', ok: 'liefert ein Ticket', fails: 'Speichern scheitert', lost: 'niemand merkt es', heard: 'Fehler erreicht den Aufrufer', without: 'ohne await', withA: 'mit await', waits: 'wartet',
    modes: [{ value: 'fix', label: 'Code reparieren' }, { value: 'ci', label: 'Regel als Text vs. Lint' }],
    mode: 'Modus', rules: 'Regeln', editor: 'Petstore-Domain-Code', findings: 'Funde',
    msg: {
      'no-math-random-in-domain': 'Math.random() ist nicht testbar und nicht reproduzierbar. Injiziere einen Id-Generator.',
      'no-floating-promise': 'Dieses Promise wird nicht awaited: Fehler verschwinden und die Reservierung wird evtl. nicht gespeichert.',
      'eqeqeq': 'Nutze === / !== (keine Typumwandlung).',
      'no-explicit-any': 'Vermeide any: Es schaltet den Type-Checker hier ab.',
    } as Record<RuleId, string>,
    none: 'Keine Funde.', hidden: 'Ausgeschaltete Regeln werden nicht geprüft.',
    diff: 'Patch des Agenten', run: 'Pull Request öffnen', prose: 'Regel als Text', proseRule: 'AGENTS.md: „Bitte immer repo-Aufrufe awaiten.“',
    lintSide: 'Regel als Lint', lintRule: 'CI führt no-floating-promise aus',
    merged: 'Gemergt', mergedNote: 'Der Satz wird von nichts geprüft. Das Speichern kann in Produktion verloren gehen.',
    red: 'CI rot', redNote: 'Merge blockiert, bis der Agent await ergänzt.', waiting: 'warte auf den Pull Request …',
    loc: (f: Finding) => `Zeile ${f.line}:${f.col}`,
  },
};

function markedLine(src: string, f: Finding): Node {
  const line = src.split('\n')[f.line - 1] ?? '';
  const span = h('span', {});
  span.innerHTML = `${esc(line.slice(0, f.col - 1))}<mark>${esc(line.slice(f.col - 1, f.col - 1 + f.len))}</mark>${esc(line.slice(f.col - 1 + f.len))}`;
  return span;
}

export function mount(root: HTMLElement, lang: Lang) {
  const t = T[lang];
  let src = SNIPPET;
  const enabled = new Set<RuleId>(RULE_IDS);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const fixView = h('div', {});
  const ciView = h('div', { hidden: true });
  const editorHost = h('div', { class: 'lint-editor' });
  const list = h('div', { class: 'lint-find', 'aria-live': 'polite' });
  const panel = resultPanel(lang);
  const count = h('b');

  const ruleBox = h('fieldset', { class: 'sim-gates lint-rules' }, h('legend', {}, t.rules));
  for (const r of RULE_IDS) {
    ruleBox.append(h('label', { class: 'plain' }, h('input', { type: 'checkbox', checked: true, onchange: (e: Event) => { (e.target as HTMLInputElement).checked ? enabled.add(r) : enabled.delete(r); update(); } }), h('code', {}, r)));
  }
  // what the missing await means, on one time axis
  const time = plot(() => `${t.time}. ${t.without}: ${t.ok}, ${t.fails}, ${t.lost}. ${t.withA}: ${t.fails}, ${t.heard}.`, 212, (w) => {
    const L = 84, small = w < 560, x = (p: number) => L + (w - L - 4) * p;
    const bar = (y: number, a: number, b: number, cls: string, text: string) => [svg('rect', { x: x(a), y, width: x(b) - x(a), height: 24, class: cls }), svg('text', { x: x(a) + 7, y: y + 16, class: `s ${cls}-t` }, text)];
    const lane = (y: number, name: string) => svg('text', { x: 0, y: y + 16, class: 'mono s' }, name);
    const bang = (px: number, y: number) => svg('path', { d: `M${px} ${y - 3}V${y + 27}`, class: 'li-bang' });
    return [
      svg('text', { x: 0, y: 14, class: 'b' }, t.without),
      lane(24, t.caller), ...bar(24, 0, small ? .55 : .42, 'li-run', t.ok), lane(54, t.save), ...bar(54, .12, .66, 'li-save', ''), bang(x(.66), 54), ...(small ? [svg('text', { x: w, y: 95, 'text-anchor': 'end', class: 's b li-bad' }, `${t.fails}, ${t.lost}`)] : [svg('text', { x: x(.66) + 8, y: 62, class: 's b li-bad' }, t.fails), svg('text', { x: x(.66) + 8, y: 78, class: 's' }, t.lost)]),
      svg('text', { x: 0, y: 124, class: 'b' }, t.withA),
      lane(134, t.caller), ...bar(134, 0, .12, 'li-run', ''), ...bar(134, .12, .66, 'li-wait', t.waits), lane(164, t.save), ...bar(164, .12, .66, 'li-save', ''), bang(x(.66), 164), svg('path', { d: `M${x(.66)} 164V150H${x(.66) + 10}`, class: 'li-back' }), svg('text', small ? { x: w, y: 205, 'text-anchor': 'end', class: 's b li-ok' } : { x: x(.66) + 14, y: 154, class: 's b li-ok' }, t.heard),
    ];
  });
  const timeStage = stage(t.time, time.el);
  fixView.append(bench([ruleBox], stage(t.editor, editorHost), stage(h('span', {}, t.findings, ' ', count), list), timeStage, panel.el));

  function update() {
    const fs = lint(src, enabled);
    count.textContent = String(fs.length);
    list.replaceChildren(...(fs.length ? fs.map((f) => h('div', { class: 'lint-row' }, h('b', {}, t.loc(f)), h('code', {}, markedLine(src, f)), h('span', {}, t.msg[f.rule]), h('code', { class: 'lint-id' }, f.rule)))
      : [h('div', { class: 'small muted' }, enabled.size < RULE_IDS.length ? `${t.none} ${t.hidden}` : t.none)]));
    timeStage.hidden = !fs.some((f) => f.rule === 'no-floating-promise');
    panel.show(lintView(lintOutcome(src, enabled), src, enabled, lang));
  }
  void codeEditor(editorHost, src, (s) => { src = s; clearTimeout(timer); timer = setTimeout(update, reducedMotion() ? 0 : 200); }, t.editor);

  // Mode 2
  const proseOut = h('div', { class: 'lint-out', hidden: true });
  const lintOut = h('div', { class: 'lint-out', hidden: true });
  const wait = h('span', { class: 'small muted' }, t.waiting);
  const ciPanel = resultPanel(lang);
  const runBtn = h('button', { class: 'btn', type: 'button', onclick: async () => {
    runBtn.disabled = true; wait.hidden = true; ciPanel.clear();
    const fs = lint(PATCH_AFTER, ['no-floating-promise']);
    proseOut.className = 'lint-out bad'; proseOut.hidden = false;
    proseOut.replaceChildren(h('b', {}, `→ ${t.merged}`), h('span', {}, t.mergedNote));
    if (!reducedMotion()) await sleep(700);
    lintOut.className = 'lint-out ok'; lintOut.hidden = false;
    lintOut.replaceChildren(h('b', {}, `✗ ${t.red}`), ...fs.map((f) => h('span', {}, `${t.loc(f)}: `, h('code', {}, markedLine(PATCH_AFTER, f)))), h('span', {}, t.redNote));
    ciPanel.show(ciResultView(lang)); runBtn.disabled = false;
  } }, t.run);
  const lines = PATCH_AFTER.split('\n');
  const before = PATCH_BEFORE.split('\n');
  const diffRows: CodeRow[] = lines.flatMap<CodeRow>((l, i) => l === before[i] ? [{ no: i + 1, html: esc(l) || ' ' }] : [{ no: '−', html: esc(before[i]), cls: 'minus' }, { no: '+', html: esc(l), cls: 'plus' }]);
  const side = (cls: string, title: string, tag: 'gate' | 'nogate', rule: string, out: HTMLElement) => h('div', { class: `lint-road ${cls}` }, h('p', {}, h('b', {}, title), ' ', roleTag(tag, lang)), h('p', { class: 'lint-sign' }, rule), h('div', { class: 'lint-gap', 'aria-hidden': 'true' }, h('i'), h('span', {}, 'main')), out);
  ciView.append(stage(t.diff, codeRows(diffRows, t.diff), h('div', { class: 'sim-row' }, runBtn, wait)),
    h('div', { class: 'lint-two' }, side('open', t.prose, 'nogate', t.proseRule, proseOut), side('shut', t.lintSide, 'gate', t.lintRule, lintOut)),
    ciPanel.el);

  const seg = segmented(t.mode, t.modes as { value: 'fix' | 'ci'; label: string }[], 'fix', (v) => { fixView.hidden = v !== 'fix'; ciView.hidden = v !== 'ci'; });
  root.append(h('div', { class: 'sim' }, seg, fixView, ciView));
  update();
}
