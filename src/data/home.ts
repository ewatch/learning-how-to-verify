export const HOME = {
  headline: {
    en: 'Verification of code from coding agents',
    de: 'Code von Coding-Agenten prüfen',
  },
  lead: {
    en: 'Different checks find different bugs. See what each one finds, try it in your browser, take the open-source tool with you.',
    de: 'Verschiedene Checks finden verschiedene Fehler. Sieh, was jeder findet, probiere ihn im Browser aus und nimm das passende Open-Source-Tool mit.',
  },
  start: {
    en: (steps: number) => `Start with ${steps} steps`,
    de: (steps: number) => `In ${steps} Schritten einsteigen`,
  },
  overview: { en: 'Find checks in the funnel', de: 'Alle Checks ansehen' },
  facts: {
    en: (n: number, sims: number) => `${n} practices · ${sims} simulators in your browser · English and Deutsch`,
    de: (n: number, sims: number) => `${n} Praktiken · ${sims} Simulatoren im Browser · Deutsch und English`,
  },
  funnelTitle: {
    en: 'The verification funnel',
    de: 'Welche Checks kommen zuerst?',
  },
  funnelIntro: {
    en: 'Twelve bugs fall through five layers. Switch a layer off and see where its bugs land. The top layers usually cost least.',
    de: 'Zwölf Fehler fallen durch fünf Schichten. Schalte eine Schicht ab und sieh, wo ihre Fehler landen. Die oberen Schichten kosten meist am wenigsten.',
  },
  markdownStart: {
    en: 'Select a page for your task.',
    de: 'Beginne mit den ersten Schritten oder wähle einen Einstieg für dein Projekt.',
  },
  markdownCore: {
    en: 'Start with the checks that have the *core* label.',
    de: 'Die Markierung *Kern* zeigt dir, mit welchen Checks du anfangen kannst.',
  },
  sieve: {
    start: { en: 'Changes from the coding agent', de: 'Änderungen vom Coding-Agenten' },
    production: { en: 'Production', de: 'Produktion' },
    reaches: { en: 'reaches users', de: 'erreicht die Nutzer' },
    empty: { en: 'No bug reaches users', de: 'Kein Fehler erreicht die Nutzer' },
    checks: { en: 'found by checks', de: 'von Checks gefunden' },
    review: { en: 'left for review', de: 'bleiben fürs Review' },
    users: { en: 'reach users', de: 'erreichen die Nutzer' },
    toggle: { en: 'use this layer', de: 'Schicht verwenden' },
    bugs: { en: 'The twelve bugs', de: 'Die zwölf Fehler' },
    back: { en: 'Back to the bugs', de: 'Zurück zu den Fehlern' },
    note: {
      en: 'An illustration of how the layers complement each other. It does not measure how often a check finds a bug.',
      de: 'Eine Illustration, wie sich die Schichten ergänzen. Sie misst nicht, wie oft ein Check einen Fehler findet.',
    },
  },
  waysTitle: { en: 'Other starting points', de: 'Weitere Einstiege' },
  diagnoseTitle: { en: 'Find a check for your project', de: 'Einen Check für dein Projekt finden' },
  diagnose: {
    en: 'Select a problem. Get a check, an exercise and a task for your agent.',
    de: 'Wähle ein Problem. Du bekommst Check, Übung und Aufgabe für deinen Agenten.',
  },
  lifecycle: {
    en: 'All checks by phase, from the first commit to on-call.',
    de: 'Alle Checks nach Phase, vom ersten Commit bis zum On-Call.',
  },
  stack: {
    en: 'Open-source tools for your programming language.',
    de: 'Open-Source-Tools für deine Programmiersprache.',
  },
  evidenceTitle: { en: 'Research on the checks', de: 'Forschung zu den Checks' },
  evidence: {
    en: 'The order of the funnel comes from practice, not from a study. The evidence is clearest for tests as feedback, mutation testing, fuzzing and formal methods. For files such as AGENTS.md it is mixed. Each practice page gives its sources.',
    de: 'Die Reihenfolge im Trichter beruht auf Erfahrung, nicht auf einer Studie. Am klarsten sind die Belege für Tests als Feedback, Mutation Testing, Fuzzing und formale Methoden. Für Dateien wie AGENTS.md sind sie gemischt. Jede Praktik nennt ihre Quellen.',
  },
  markdownCredit: {
    en: 'The funnel comes from a talk by Lauren Tan (@poteto).',
    de: 'Der Trichter geht auf einen Vortrag von Lauren Tan (@poteto) zurück.',
  },
  whyLayers: {
    en: 'Why different checks are necessary',
    de: 'Warum sich die Checks ergänzen',
  },
  forAgents: { en: 'For coding agents', de: 'Für Coding-Agenten' },
  giveAgent: { en: 'Give your coding agent', de: 'Gib deinem Coding-Agenten' },
  appendMarkdown: {
    en: '. To open the Markdown version of a page, add',
    de: '. Füge für die Markdown-Fassung einer Seite',
  },
  markdownEnd: { en: 'to the end of its URL.', de: 'am Ende der URL hinzu.' },
};
