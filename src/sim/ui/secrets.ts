import { bench, h, codeRows, esc, highlightJs, markOutcome, stage, type Lang, type CodeRow } from './kit';
import { PR, SCANNERS, ISSUES, analyse, type IssueId, type ScannerId } from '../engine/secrets';
import './secrets.css';

const T = {
  en: {
    title: 'Five problems in one pull request', pr: 'The pull request',
    scanners: 'Scanners',
    sc: {
      patterns: ['Secret patterns', 'known key formats, such as AKIA…'],
      entropy: ['Entropy check', 'random-looking strings'],
      envfiles: ['.env files', 'committed env files'],
      newdep: ['New-dependency gate', 'a human approves each new package'],
      typosquat: ['Typosquat check', 'name within edit distance 2 of a popular package'],
      vuln: ['Known-vulnerability check', 'versions with a known CVE'],
    } as Record<ScannerId, [string, string]>,
    issue: {
      apikey: 'Hard-coded API key', aws: 'AWS access key id', envfile: 'Committed .env file',
      typosquat: 'New package left-padd (typosquat of left-pad)', cve: 'lodash 4.17.15 has a known CVE',
    } as Record<IssueId, string>,
    summary: (c: number, n: number) => `${c} of ${n} problems caught`,
    slips: 'slips through', caught: 'caught',
    sample: 'Sample data: all keys and packages are fake; the advisory list is a tiny built-in sample, not a live feed.',
    win: 'Everything caught.',
    lesson: 'Each scanner is cheap and catches one class of problem. A brand-new malicious package has no CVE yet, so only the new-dependency gate and the typosquat check can help there.',
    hint: 'The vulnerability check alone cannot see left-padd: nothing is known about it yet.',
  },
  de: {
    title: 'Fünf Probleme in einem Pull Request', pr: 'Der Pull Request',
    scanners: 'Scanner',
    sc: {
      patterns: ['Secret-Muster', 'bekannte Schlüsselformate, z. B. AKIA…'],
      entropy: ['Entropie-Check', 'zufällig aussehende Strings'],
      envfiles: ['.env-Dateien', 'eingecheckte env-Dateien'],
      newdep: ['Gate für neue Abhängigkeiten', 'ein Mensch gibt jedes neue Paket frei'],
      typosquat: ['Typosquat-Check', 'Name mit Edit-Distanz ≤ 2 zu einem beliebten Paket'],
      vuln: ['Check auf bekannte Schwachstellen', 'Versionen mit bekannter CVE'],
    } as Record<ScannerId, [string, string]>,
    issue: {
      apikey: 'Fest kodierter API-Key', aws: 'AWS Access Key ID', envfile: 'Eingecheckte .env-Datei',
      typosquat: 'Neues Paket left-padd (Typosquat von left-pad)', cve: 'lodash 4.17.15 hat eine bekannte CVE',
    } as Record<IssueId, string>,
    summary: (c: number, n: number) => `${c} von ${n} Problemen gefunden`,
    slips: 'rutscht durch', caught: 'gefunden',
    sample: 'Beispieldaten: Alle Schlüssel und Pakete sind erfunden; die Advisory-Liste ist ein winziges eingebautes Beispiel, kein Live-Feed.',
    win: 'Alles gefunden.',
    lesson: 'Jeder Scanner ist billig und findet eine Problemklasse. Ein brandneues bösartiges Paket hat noch keine CVE, deshalb helfen dort nur das Gate für neue Abhängigkeiten und der Typosquat-Check.',
    hint: 'Der Schwachstellen-Check allein sieht left-padd nicht: Darüber ist noch nichts bekannt.',
  },
};

export function mount(root: HTMLElement, lang: Lang) {
  const t = T[lang];
  const enabled = new Set<ScannerId>();

  const box = h('fieldset', { class: 'sim-gates' }, h('legend', {}, t.scanners));
  SCANNERS.forEach((s, i) => box.append(h('label', {},
    h('input', { type: 'checkbox', onchange: (e: Event) => { if ((e.target as HTMLInputElement).checked) enabled.add(s); else enabled.delete(s); render(); } }),
    h('span', { class: 'n' }, String(i + 1)), h('span', {}, h('b', {}, t.sc[s][0]), h('small', {}, t.sc[s][1])))));
  const track = h('div', { class: 'sim-track', style: `--n:${SCANNERS.length}` });
  const files = h('div', { class: 'sc-files' });
  const status = h('div', { 'aria-live': 'polite', class: 'sc-status' });
  root.append(h('div', { class: 'sim' }, bench([box], stage(t.title, track), status, stage(t.pr, files), h('p', { class: 'small muted', style: 'margin:0' }, t.sample))));

  function render() {
    const a = analyse(PR, enabled);
    track.replaceChildren(h('div', { class: 'sim-track-row head', 'aria-hidden': 'true' }, h('span'), ...SCANNERS.map((_, i) => h('span', {}, String(i + 1))), h('span')),
      ...a.issues.map((issue) => h('div', { class: 'sim-track-row' }, h('span', {}, t.issue[issue.id]),
        ...SCANNERS.map((s) => { const hit = issue.caughtBy.includes(s); return h('span', { class: `sim-gate ${hit ? 'found' : enabled.has(s) ? 'pass' : ''}` }, hit ? h('i', {}, '✓') : enabled.has(s) ? h('i', { class: 'blind' }) : null); }),
        h('span', { class: issue.caughtBy.length ? 'end-ok' : 'end-bad' }, issue.caughtBy.length ? t.caught : t.slips))));
    files.replaceChildren(...PR.map((f, fi) => {
      const rows: CodeRow[] = f.lines.map((l, li) => {
        const hits = a.findings.filter((x) => x.file === fi && x.line === li);
        const badges = hits.map((x) => h('span', { class: 'sim-badge' }, t.sc[x.scanner][0]));
        return { no: l.kind === 'add' ? '+' : '', cls: hits.length ? 'err' : '', node: h('span', {}, h('span', { html: highlightJs(l.text) || esc(' ') }), ...badges) };
      });
      return h('div', {}, h('p', { class: 'small', style: 'margin:0 0 4px' }, h('b', {}, f.path)), codeRows(rows, f.path));
    }));

    const caught = a.issues.length - a.slipping.length;
    markOutcome(root, a.solved ? 'solved' : 'slipping');
    const vulnOnly = enabled.has('vuln') && a.slipping.includes('typosquat') && !enabled.has('newdep') && !enabled.has('typosquat');
    status.replaceChildren(h('p', { class: `sim-callout ${a.solved ? 'ok' : 'progress'}` }, h('b', {}, a.solved ? t.win : t.summary(caught, ISSUES.length)), ' ', a.solved ? t.lesson : vulnOnly ? t.hint : ''));
  }
  render();
}
