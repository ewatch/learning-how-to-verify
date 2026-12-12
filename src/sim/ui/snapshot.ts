import { illustrations, details } from '../../data/simulation-copy';
import { EXERCISE_DE } from '../../data/exercise-copy';
import { h, pill, codeRows, rich, resultPanel, type Lang, type ResultView } from './kit';
import { SNAPSHOT, outputFor, CHANGES, diffFor, diffAfterAutoUpdate, changed, score, snapshotOutcome, vitestSnapshotReport, vitestUpdatedReport, type Verdict, type DiffLine, type SnapshotOutcome } from '../engine/snapshot';
import './snapshot.css';

const T = {
  en: {
    intro: 'An agent changed `renderInvoice`. The snapshot test fails on each change. Approve the diff if the change is wanted, reject it if it is a bug.',
    auto: 'Agent updates snapshots automatically', code: 'Agent\'s code change', diff: 'Output vs. snapshot', approve: 'Approve', reject: 'Reject',
    right: 'Correct', wrong: 'Wrong', progress: (n: number, t: number) => `${n} of ${t} decided`, score: (n: number, t: number) => `${n} of ${t} correct`,
    pass: 'test green', fail: 'test red', updated: 'snapshot silently re-recorded, so the test passes',
    trap: 'All five tests are green, including the two bugs. The agent re-recorded the snapshot with the change that broke it, so nothing was left to compare.',
    lesson: 'A snapshot only says something changed. A human decides whether it is right, and the change that broke the test must never be the one that updates the snapshot.',
    reset: 'Start over', snapshotLabel: 'Snapshot (recorded)',
  },
  de: {
    intro: EXERCISE_DE.snapshot.intro,
    auto: 'Agent aktualisiert Snapshots automatisch', code: 'Code-Änderung des Agents', diff: 'Ausgabe vs. Snapshot', approve: 'Approve', reject: 'Reject',
    right: 'Richtig', wrong: 'Falsch', progress: (n: number, t: number) => `${n} von ${t} entschieden`, score: (n: number, t: number) => `${n} von ${t} richtig`,
    pass: 'Test grün', fail: 'Test rot', updated: 'Snapshot stillschweigend neu aufgezeichnet, der Test besteht',
    trap: 'Alle fünf Tests sind grün, auch die zwei Bugs. Der Agent hat den Snapshot mit der Änderung neu aufgezeichnet, die ihn gebrochen hat. Es gab nichts mehr zu vergleichen.',
    lesson: 'Ein Snapshot sagt nur, dass sich etwas geändert hat. Ein Mensch entscheidet, ob es stimmt, und die Änderung, die den Test gebrochen hat, darf den Snapshot nie selbst aktualisieren.',
    reset: 'Neu starten', snapshotLabel: 'Snapshot (aufgezeichnet)',
  },
};

type SC = SnapshotOutcome['causeId'];
type SV = SnapshotOutcome['values'];
const title = (id: string | undefined, lang: Lang) => CHANGES.find((c) => c.id === id)?.title[lang] ?? '';
const why = (id: string | undefined, lang: Lang) => CHANGES.find((c) => c.id === id)?.why[lang] ?? '';
const quote = (text: string, lang: Lang) => (lang === 'en' ? `"${text}"` : `„${text}“`);
const bugTitles = (lang: Lang) => CHANGES.filter((c) => !c.intended).map((c) => quote(c.title[lang], lang)).join(lang === 'en' ? ' and ' : ' und ');
const R = {
  en: {
    verdict: {
      'all-correct': (v: SV) => `${v.correct} of ${v.total} correct: both bugs rejected, every wanted change approved`,
      'approved-bug': (v: SV) => `${v.correct} of ${v.total} correct: you approved a bug, so the snapshot now records it`,
      'rejected-wanted': (v: SV) => `${v.correct} of ${v.total} correct: no bug ships, but you rejected a wanted change`,
      'auto-updated': () => 'All five tests are green, and both bugs ship',
    } as Record<SC, (v: SV) => string>,
    why: {
      'all-correct': (_: SV, l: Lang) => [`The bugs were ${bugTitles(l)}: they change an amount or remove a line. The wanted changes touch only what the task asked for.`, T.en.lesson],
      'approved-bug': (v: SV, l: Lang) => [`You approved "${title(v.focus?.id, l)}". ${why(v.focus?.id, l)}`, 'The snapshot is now the wrong output. The next run compares against it and stays green, so no test will report this bug again.'],
      'rejected-wanted': (v: SV, l: Lang) => [`You rejected "${title(v.focus?.id, l)}". ${why(v.focus?.id, l)}`, 'No bug ships, but the agent has to undo work the task asked for.'],
      'auto-updated': () => [T.en.trap, T.en.lesson],
    } as Record<SC, (v: SV, l: Lang) => string[]>,
    use: {
      'all-correct': 'The agent gets a mismatch for each change and your decision. Only the approved changes update the snapshot.',
      'approved-bug': 'The agent gets this mismatch. Your approval tells it that the new output is right, so the bug becomes the expected value.',
      'rejected-wanted': 'The agent gets the same kind of mismatch for a wanted change. Your rejection sends it back to undo it.',
      'auto-updated': 'The agent gets a green run. It ran `vitest -u` itself, so each snapshot now shows its own change.',
    } as Record<SC, string>,
    next: {
      'all-correct': 'Tick **Agent updates snapshots automatically** and see what ships.',
      'approved-bug': 'Open **View invoices** on the approved bug and compare the amounts. Then choose **Start over**.',
      'rejected-wanted': 'The task asked for a footer, a German date and a label fix. Choose **Start over** and approve those.',
      'auto-updated': 'Untick **Agent updates snapshots automatically** and decide each change yourself.',
    } as Record<SC, string>,
  },
  de: {
    verdict: {
      'all-correct': (v: SV) => `${v.correct} von ${v.total} richtig: beide Bugs abgelehnt, jede gewollte Änderung angenommen`,
      'approved-bug': (v: SV) => `${v.correct} von ${v.total} richtig: Du hast einen Bug angenommen, der Snapshot zeichnet ihn jetzt auf`,
      'rejected-wanted': (v: SV) => `${v.correct} von ${v.total} richtig: Kein Bug wird ausgeliefert, aber du hast eine gewollte Änderung abgelehnt`,
      'auto-updated': () => 'Alle fünf Tests sind grün, und beide Bugs werden ausgeliefert',
    } as Record<SC, (v: SV) => string>,
    why: {
      'all-correct': (_: SV, l: Lang) => [`Die Bugs waren ${bugTitles(l)}: Sie ändern einen Betrag oder entfernen eine Zeile. Die gewollten Änderungen betreffen nur, was die Aufgabe verlangte.`, T.de.lesson],
      'approved-bug': (v: SV, l: Lang) => [`Du hast „${title(v.focus?.id, l)}“ angenommen. ${why(v.focus?.id, l)}`, 'Der Snapshot ist jetzt die falsche Ausgabe. Der nächste Lauf vergleicht damit und bleibt grün, kein Test meldet diesen Bug mehr.'],
      'rejected-wanted': (v: SV, l: Lang) => [`Du hast „${title(v.focus?.id, l)}“ abgelehnt. ${why(v.focus?.id, l)}`, 'Kein Bug wird ausgeliefert, aber der Agent muss Arbeit zurücknehmen, die die Aufgabe verlangte.'],
      'auto-updated': () => [T.de.trap, T.de.lesson],
    } as Record<SC, (v: SV, l: Lang) => string[]>,
    use: {
      'all-correct': 'Der Agent bekommt für jede Änderung einen Mismatch und deine Entscheidung. Nur die angenommenen Änderungen aktualisieren den Snapshot.',
      'approved-bug': 'Der Agent bekommt diesen Mismatch. Dein Approve sagt ihm, dass die neue Ausgabe stimmt, also wird der Bug zum erwarteten Wert.',
      'rejected-wanted': 'Der Agent bekommt denselben Mismatch für eine gewollte Änderung. Dein Reject schickt ihn zurück, sie rückgängig zu machen.',
      'auto-updated': 'Der Agent bekommt einen grünen Lauf. Er hat `vitest -u` selbst ausgeführt, also zeigt jeder Snapshot jetzt seine eigene Änderung.',
    } as Record<SC, string>,
    next: {
      'all-correct': 'Setze den Haken bei **Agent aktualisiert Snapshots automatisch** und sieh, was ausgeliefert wird.',
      'approved-bug': 'Öffne **Rechnungen ansehen** beim angenommenen Bug und vergleiche die Beträge. Wähle dann **Neu starten**.',
      'rejected-wanted': 'Die Aufgabe verlangte eine Fußzeile, ein deutsches Datum und eine Label-Korrektur. Wähle **Neu starten** und nimm diese an.',
      'auto-updated': 'Entferne den Haken bei **Agent aktualisiert Snapshots automatisch** und entscheide jede Änderung selbst.',
    } as Record<SC, string>,
  },
};

/** Map the engine outcome to panel text. */
export function snapshotView(o: SnapshotOutcome, lang: Lang): ResultView {
  const r = R[lang], c = o.causeId, focus = CHANGES.find((x) => x.id === o.values.focus?.id);
  const output = c === 'auto-updated' ? vitestUpdatedReport(o.values.total) : focus ? vitestSnapshotReport(focus) : vitestUpdatedReport(o.values.total);
  return { status: o.status, cause: c, verdict: r.verdict[c](o.values), why: r.why[c](o.values, lang), agent: { tool: 'Vitest', output, use: r.use[c] }, next: r.next[c] };
}

function diffView(d: DiffLine[]) {
  return codeRows(d.map((l) => ({ no: l.op === 'add' ? '+' : l.op === 'del' ? '−' : '', html: l.text.replace(/&/g, '&amp;').replace(/</g, '&lt;') || ' ', cls: l.op === 'add' ? 'plus' : l.op === 'del' ? 'minus' : '' })), 'diff');
}

export function mount(root: HTMLElement, lang: Lang) {
  const t = T[lang];
  let auto = false;
  let decisions: Record<string, Verdict | undefined> = {};
  const list = h('div', { class: 'grid', style: 'gap:10px' });
  const progress = h('span', { class: 'small muted', 'aria-live': 'polite' });
  const panel = resultPanel(lang);
  const cb = h('input', { type: 'checkbox', id: `snap-auto-${Math.random().toString(36).slice(2)}`, onchange: (e: Event) => { auto = (e.target as HTMLInputElement).checked; render(); } });
  const reset = h('button', { class: 'btn ghost', type: 'button', onclick: () => { decisions = {}; render(); } }, t.reset);

  root.append(h('div', { class: 'sim' },
    h('p', { class: 'sim-intro' }, ...rich(t.intro)),
    h('div', { class: 'sim-row', style: 'justify-content:space-between' },
      h('label', { class: 'inline snap-toggle', for: cb.id }, cb, t.auto), progress),
    list, panel.el, h('div', { class: 'sim-row' }, reset)));

  function render() {
    const s = score(decisions);
    list.replaceChildren(...CHANGES.map((c, i) => {
      const d = decisions[c.id];
      const r = s.results[i];
      const diff = auto ? diffAfterAutoUpdate(c) : diffFor(c);
      const fb = !auto && d ? (r.correct ? pill('ok', `✓ ${t.right}`) : pill('bad', `✗ ${t.wrong}`)) : null;
      const status = auto ? pill('ok', `✓ ${t.pass}`) : pill(d ? 'idle' : 'bad', d ? t.fail : `✗ ${t.fail}`);
      const btn = (v: Verdict, label: string) => h('button', {
        // filled only when chosen, so the decision is visible for Reject as well as Approve
        class: `btn ${d === v ? '' : 'ghost'}`, type: 'button', 'aria-pressed': d === v ? 'true' : 'false',
        onclick: () => { decisions[c.id] = v; render(); },
      }, label);
      return h('div', { class: `snap-card ${!auto && d ? (r.correct ? 'ok' : 'bad') : ''}` },
        h('div', { class: 'snap-head' }, h('b', {}, `${i + 1}. ${c.title[lang]}`), h('span', { class: 'sim-row', style: 'gap:6px' }, fb, status)),
        h('div', { class: 'small muted' }, t.code),
        diffView([...c.before.split('\n').map((x) => ({ op: 'del' as const, text: x })), ...c.after.split('\n').map((x) => ({ op: 'add' as const, text: x }))]),
        h('div', { class: 'small muted' }, auto ? t.updated : `${t.diff} · ${t.snapshotLabel}`),
        h('details', { class:'disclose' }, h('summary', {}, illustrations[lang].invoice),
          h('div', {class:'sim-cols'}, ...[SNAPSHOT, outputFor(c)].map((text,i) => h('div', {class:'sim-card'},
            h('strong', {}, i ? details[lang].after : details[lang].before), h('pre', {style:'white-space:pre-wrap;overflow-wrap:anywhere'}, text))))),
        auto && !changed(diff) ? diffView(diff.slice(0, 3)) : diffView(diff),
        auto ? null : h('div', { class: 'snap-actions' }, btn('approve', t.approve), btn('reject', t.reject)),
        !auto && d ? h('p', { class: 'snap-why' }, c.why[lang]) : null);
    }));
    progress.textContent = auto ? '' : t.progress(s.decided, s.total);
    const o = snapshotOutcome(decisions, auto);
    if (o) panel.show(snapshotView(o, lang)); else panel.clear();
  }
  render();
}
