export const simulationCopy = {
  en: {
    back: 'Previous', next: 'Next', step: 'Step', loop: 'One execution', seen: 'Scanned', remaining: 'Remaining',
    upper: 'Every scanned value is ≤ m', member: 'm occurs in the scanned part', missing: 'Missing invariant. The verifier cannot use this fact.',
    stuck: 'The index did not advance. The loop repeats.', exit: 'Loop ended. Is m the maximum?',
    sample: 'All four obligations hold in the checked range.', passed: '✓ in range',
    allocation: 'Same cart, three ways to divide the discount', target: 'Discount', total: 'Sum', weights: 'Weights',
    new: 'New inputs', same: 'Identical', expected: 'Expected changes', unexpected: 'Unexpected changes', inspect: 'Inspect a difference',
    accepted: 'All inputs satisfy the comparison policy', paths: 'Explore a different order', busy: 'finds Rex taken', undo: 'Back one step',
  },
  de: {
    back: 'Zurück', next: 'Weiter', step: 'Schritt', loop: 'Ein Durchlauf', seen: 'Geprüft', remaining: 'Übrig',
    upper: 'Alle geprüften Werte sind ≤ m', member: 'm kommt im geprüften Teil vor', missing: 'Invariant fehlt. Der Verifier kann diese Aussage nicht verwenden.',
    stuck: 'Der Index bleibt gleich. Die Schleife wiederholt sich.', exit: 'Schleife beendet. Ist m das Maximum?',
    sample: 'Alle vier Proof Obligations gelten im geprüften Bereich.', passed: '✓ im Bereich',
    allocation: 'Derselbe Warenkorb, drei Verteilungen des Rabatts', target: 'Rabatt', total: 'Summe', weights: 'Gewichte',
    new: 'Neue Eingaben', same: 'Identisch', expected: 'Gewollte Änderungen', unexpected: 'Unerwartete Änderungen', inspect: 'Abweichung ansehen',
    accepted: 'Alle Eingaben erfüllen die Vergleichsregel', paths: 'Andere Reihenfolge ausprobieren', busy: 'findet Rex bereits reserviert', undo: 'Einen Schritt zurück',
  },
};

export const illustrations = {
  en: {
    matrix: 'Which tests detect each mutant?', key: '✓ detected   /   · missed   /   — unavailable', traffic: 'New traffic',
    earlier: 'Previous goal',
    equality: 'No counterexample in this range. A symbolic proof would need to rule out every assignment satisfying P and violating wp.',
  },
  de: {
    matrix: 'Welche Tests erkennen die einzelnen Mutanten?', key: '✓ erkannt   /   · übersehen   /   — nicht verfügbar', traffic: 'Neuer Traffic',
    earlier: 'Vorheriges Ziel',
    equality: 'Kein Gegenbeispiel im geprüften Bereich. Ein symbolischer Beweis müsste jede Belegung ausschließen, die P erfüllt und wp verletzt.',
  },
};

export const prompts: Record<string, [string,string]> = {
  pbt: ['Can rounding each share create an extra cent?', 'Kann das Runden der Anteile einen zusätzlichen Cent erzeugen?'],
  differential: ['Which differences should block the change?', 'Welche Abweichungen sollten die Änderung blockieren?'],
  formal: ['Can both people see Rex as available?', 'Können beide Personen Rex als verfügbar sehen?'],
  mutation: ['Which change will survive these tests?', 'Welche Änderung übersteht diese Tests?'],
  regression: ['What must fail before the fix?', 'Was muss vor der Korrektur fehlschlagen?'],
  fuzz: ['Which input lets the parser reach the next branch?', 'Welche Eingabe führt zum nächsten Zweig im Parser?'],
  canary: ['Will a wrong price trigger a rollback?', 'Löst ein falscher Preis einen Rollback aus?'],
  flags: ['Who still uses v2 after the flag is turned off?', 'Wer nutzt v2 nach dem Abschalten des Flags noch?'],
  unit: ['Which examples catch all five bugs?', 'Welche Beispiele fangen alle fünf Bugs?'],
  typecheck: ['What can still fail after compilation?', 'Was kann nach dem Kompilieren noch fehlschlagen?'],
  tdd: ['Which test will fail first?', 'Welcher Test schlägt zuerst fehl?'],
  contract: ['Which provider change breaks the reservation screen?', 'Welche Änderung am Provider stört die Reservierungsansicht?'],
  dbc: ['Where will the error first become visible?', 'Wo wird der Fehler zuerst sichtbar?'],
  lint: ['What can happen before the save finishes?', 'Was kann passieren, bevor das Speichern abgeschlossen ist?'],
  integrity: ['Which patch passes visible tests but fails a hidden test?', 'Welcher Patch besteht sichtbare Tests und scheitert an einem versteckten Test?'],
  secrets: ['Which issue will the selected scanners miss?', 'Welches Problem übersehen die ausgewählten Scanner?'],
  snapshot: ['Which change would you approve?', 'Welche Änderung würdest du freigeben?'],
};

export const details = {
  en: { holdout: 'Visible tests pass. A hidden test still finds a failure.' },
  de: { holdout: 'Die sichtbaren Tests bestehen. Ein versteckter Test findet noch einen Fehler.' },
};
