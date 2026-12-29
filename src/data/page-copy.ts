const l = (en: string, de: string) => ({ en, de });

export const LIFECYCLE_COPY = {
  heading: l('When to run each check', 'Wann laufen die Checks?'),
  intro: l(
    'The lifecycle groups checks by when they run. The phases are before production, during deployment, at release and after release.',
    'Die Übersicht gruppiert Checks nach der Phase. Die Phasen sind vor dem Deploy, beim Deploy, beim Release und nach dem Release.',
  ),
  details: l(
    'A check can appear in several phases. The *core* label identifies a check to start with. The *added* label identifies a check that this site added to the original overview.',
    'Ein Check kann in mehreren Phasen vorkommen. Die Markierung *Kern* zeigt einen Check für den Einstieg. *ergänzt* markiert einen Check, den diese Seite zur ursprünglichen Übersicht hinzugefügt hat.',
  ),
};

export const GLOSSARY_COPY = {
  description: l('Definitions of technical terms on this site.', 'Kurze Definitionen der Begriffe auf dieser Seite.'),
  intro: l(
    'The words that specialists use, grouped by practice.',
    'Die Wörter, die Fachleute verwenden, geordnet nach Praktik.',
  ),
  general: l('Terms for all areas', 'Begriffe für alle Bereiche'),
  byPractice: l('Terms by practice', 'Begriffe nach Praktik'),
};

export const GUIDES_INDEX_COPY = {
  heading: l('Verification guides', 'Anleitungen zur Verifikation'),
  intro: l('Start with a failure your team has seen. Use your existing test runner and CI to protect the next change.', 'Wähle einen Fehler, der in deinem Projekt schon aufgetreten ist. Sichere die nächste Änderung mit dem vorhandenen Test Runner und der CI ab.'),
  first: l('Turn a recent bug into a required pull-request check', 'Einen früheren Bug mit einem Pflicht-Check im Pull Request abdecken'),
  steps: [
    l('Choose a bug and agree on the expected result before the agent writes the fix. For example, Ben’s attempt to cancel Anna’s reservation must be denied and Anna must keep the reservation.', 'Wähle einen Bug und lege das erwartete Ergebnis fest, bevor der Agent den Fix schreibt. Beispiel: Bens Versuch, Annas Reservierung zu stornieren, muss abgelehnt werden. Annas Reservierung muss bestehen bleiben.'),
    l('On an affected revision, arrange the smallest repeatable example using isolated test data. Run the test and inspect the failure. It should report the broken rule. Resolve setup errors first.', 'Stelle den Fehler auf einer betroffenen Revision mit isolierten Testdaten nach. Führe den Test aus und prüfe die Fehlermeldung. Sie soll die verletzte Regel zeigen. Behebe zuerst Fehler im Testaufbau.'),
    l('Give the agent the failing result and the approved rule. Run the same test after the fix, then run the full required suite. Review changes to assertions, fixtures, permissions and CI settings.', 'Gib dem Agenten das Ergebnis und die vereinbarte Regel. Führe nach dem Fix denselben Test und danach alle Pflicht-Checks aus. Prüfe Änderungen an Assertions, Fixtures, Berechtigungen und CI-Konfiguration.'),
    l('Run the test in a CI job on pull requests and require that job for merge. On a test pull request, verify that the broken revision fails the job and blocks merge. Push the fix and confirm the job passes.', 'Führe den Test in einem CI-Job für Pull Requests aus und mache den Job zur Merge-Voraussetzung. Prüfe in einem Test-Pull-Request, dass der Job mit der fehlerhaften Revision fehlschlägt und die Merge-Regel greift. Pushe den Fix und prüfe, dass der Job besteht.'),
  ],
  next: l('Which failure could still pass?', 'Welcher Fehler könnte noch unentdeckt bleiben?'),
  deeper: l('If two requests can race, use the TLA+ guide to explore their possible execution orders. If a calculation must satisfy a rule for every permitted input, use the Dafny guide to express and prove that contract.', 'Wenn zwei Requests konkurrieren, untersuche mit der TLA+-Anleitung ihre möglichen Ausführungsreihenfolgen. Muss eine Berechnung für jede zulässige Eingabe eine Regel erfüllen, formuliere und beweise den Contract mit der Dafny-Anleitung.'),
};

export const STACK_COPY = {
  heading: l('Tools by programming language', 'Tools nach Programmiersprache'),
  intro: l(
    'Select a programming language to find its open-source tools. Each page also gives tools that work with any language, such as TLA+, k6 and OpenTelemetry.',
    'Wähle eine Programmiersprache, um passende Open-Source-Tools zu finden. Jede Seite nennt auch sprachunabhängige Tools wie TLA+, k6 und OpenTelemetry.',
  ),
  languageIntro: l(
    'Tools in bold are specific to this language. The other tools work with any language.',
    'Fett gedruckte Tools gelten für diese Sprache. Die anderen Tools sind sprachunabhängig.',
  ),
  coreIntro: l(
    'The core checks follow the order of the funnel. Each check also appears in its layer below.',
    'Die wichtigsten Checks folgen der Reihenfolge im Trichter. Jeder Check steht auch in seiner Schicht.',
  ),
};

export const ABOUT_COPY = {
  description: l(
    'This page gives the sources, the checks for this site and information about browser storage.',
    'Diese Seite nennt die Quellen, die Checks für diese Website und Informationen zum Datenschutz.',
  ),
  diagrams: l(
    'This site uses new versions of the original diagrams. The site authors wrote the practice pages.',
    'Diese Website zeichnet die ursprünglichen Diagramme neu. Die Autoren der Website haben die Seiten zu den Checks geschrieben.',
  ),
  checksIntro: l('This site uses the following checks.', 'Diese Seite nutzt die folgenden Checks.'),
  checks: (practices: number, tools: number) => [
    l('Run `astro check` with TypeScript in strict mode.', 'Führe `astro check` mit TypeScript im Strict Mode aus.'),
    l(
      `Data tests check that all ${practices} practices have complete entries in English and German. The tests also check tool, practice and source references.`,
      `Datentests prüfen, ob alle ${practices} Praktiken auf Englisch und Deutsch vollständig sind. Sie prüfen auch Verweise auf Tools, Praktiken und Quellen.`,
    ),
    l(
      `The license check compares the licenses of all ${tools} tools with the licenses on GitHub.`,
      `Der License Check vergleicht die Lizenzen aller ${tools} Tools mit den Angaben auf GitHub.`,
    ),
    l('Unit tests and fast-check property-based tests check the simulator engines.', 'Unit Tests und Property-Based Tests mit fast-check prüfen die Simulator-Engines.'),
    l('StrykerJS runs mutation tests on the simulator engines.', 'StrykerJS führt Mutation Tests für die Simulator-Engines aus.'),
    l(
      'Playwright runs smoke tests and axe accessibility checks in English and German.',
      'Playwright führt Smoke Tests und axe-Checks zur Barrierefreiheit auf Englisch und Deutsch aus.',
    ),
    l(
      'CI runs the TLA+ and Dafny examples again. CI fails if the output differs from the output in the guides.',
      'CI führt die TLA+- und Dafny-Beispiele erneut aus. CI schlägt fehl, wenn die Ausgabe von der in den Guides abweicht.',
    ),
  ],
  privacy: l(
    'The site uses no cookies or analytics. It loads fonts and scripts from this site. Your browser stores your theme and language choices. The simulators run in your browser.',
    'Die Website verwendet keine Cookies und keine Analytics. Sie lädt Schriftarten und Skripte von dieser Website. Dein Browser speichert die Darstellungs- und Sprachwahl. Die Simulatoren laufen im Browser.',
  ),
  sourcesNote: l(
    'The site authors checked each source against the publisher, DOI or arXiv page. The list marks preprints.',
    'Die Autoren prüfen die Quellen anhand der Verlagsseite, der DOI-Seite oder auf arXiv. Die Liste markiert Preprints.',
  ),
};
