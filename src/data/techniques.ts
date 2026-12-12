import type { L } from './types';

export interface TechniqueGroup {
  title: L;
  items: L[];
  /** practice pages on this site that cover techniques of the group */
  practices: string[];
}

/** List by Lauren Tan (@poteto), extracted from the AIE talk. English text is verbatim. */
export const TECHNIQUES_COPY = {
  title: { en: 'Techniques to learn', de: 'Techniken zum Lernen' },
  intro: {
    en: 'Lauren Tan (@poteto) extracted this list from an AIE talk. Most of these techniques move decisions from agent judgment into deterministic checks. Ask your coding agent to research and explain a technique, then add it to your codebase.',
    de: 'Lauren Tan (@poteto) hat diese Liste aus einem Vortrag auf der AIE zusammengestellt. Die meisten Techniken verlagern Entscheidungen vom Urteil des Agenten in deterministische Checks. Lass dir eine Technik von deinem Coding-Agenten recherchieren und erklären. Danach kannst du sie in deiner Codebasis einsetzen.',
  },
  learnHere: { en: 'On this site', de: 'Auf dieser Seite' },
  credit: { en: 'List by Lauren Tan (@poteto)', de: 'Liste von Lauren Tan (@poteto)' },
  homeWay: {
    en: 'Seven groups of techniques, from codebase shape to agent judgment, with links to the pages on this site.',
    de: 'Sieben Gruppen von Techniken, von der Form der Codebasis bis zum Urteil des Agenten, mit Links zu den Seiten hier.',
  },
};

export const TECHNIQUES: TechniqueGroup[] = [
  {
    title: { en: 'Codebase shape (the right thing is the easy thing)', de: 'Form der Codebasis (das Richtige ist das Einfache)' },
    items: [
      { en: 'Type systems, making illegal states unrepresentable, refinement types', de: 'Typsysteme, ungültige Zustände nicht darstellbar machen, Refinement Types' },
      { en: 'Refactoring, deep modules, clear module boundaries', de: 'Refactoring, Deep Modules, klare Modulgrenzen' },
      { en: 'Codemods for repo-wide changes, done with tools that edit the syntax tree instead of find-and-replace', de: 'Codemods für Änderungen im ganzen Repo, mit Tools, die den Syntaxbaum bearbeiten statt Suchen und Ersetzen' },
      { en: "Deleting dead code and legacy APIs so agents can't copy the wrong pattern", de: 'Toten Code und Legacy-APIs löschen, damit Agenten das falsche Muster nicht kopieren können' },
    ],
    practices: ['type-systems', 'architecture', 'refactoring'],
  },
  {
    title: { en: 'Static analysis (catches problems before anything runs)', de: 'Statische Analyse (findet Probleme, bevor etwas läuft)' },
    items: [
      { en: 'Type checking, custom lint rules, formatters', de: 'Type Checking, eigene Lint-Regeln, Formatter' },
      { en: 'Architecture and import-boundary checks, dependency rules', de: 'Checks für Architektur und Import-Grenzen, Regeln für Abhängigkeiten' },
      { en: 'Dead code and unused-export detection', de: 'Erkennung von totem Code und ungenutzten Exports' },
    ],
    practices: ['lint', 'static-analysis'],
  },
  {
    title: { en: 'Testing (checks behavior on examples)', de: 'Testen (prüft Verhalten an Beispielen)' },
    items: [
      { en: 'Integration, and end-to-end tests (less unit tests)', de: 'Integration- und End-to-End-Tests (weniger Unit Tests)' },
      { en: 'Snapshot/expect and golden tests', de: 'Snapshot-/Expect-Tests und Golden Tests' },
      { en: 'Property-based testing, fuzzing', de: 'Property-based Testing, Fuzzing' },
      { en: 'Model-based testing, differential testing (comparing two implementations), contract tests', de: 'Model-based Testing, Differential Testing (Vergleich zweier Implementierungen), Contract Tests' },
      { en: 'Mutation testing, which checks whether your tests would actually catch a bug', de: 'Mutation Testing: prüft, ob deine Tests einen Fehler tatsächlich finden würden' },
    ],
    practices: ['integration-tests', 'e2e-tests', 'snapshot-tests', 'property-based-tests', 'fuzz-tests', 'differential-testing', 'contract-tests', 'mutation-tests'],
  },
  {
    title: { en: 'Formal methods (proves behavior on all inputs)', de: 'Formale Methoden (beweisen Verhalten für alle Eingaben)' },
    items: [
      { en: 'Model checking with TLA+', de: 'Model Checking mit TLA+' },
      { en: 'Proof assistants like Lean or Coq', de: 'Proof Assistants wie Lean oder Coq' },
      { en: 'SMT solvers like Z3, design by contract', de: 'SMT Solver wie Z3, Design by Contract' },
    ],
    practices: ['formal-verification', 'contracts'],
  },
  {
    title: { en: 'Runtime (checks what actually happens in production)', de: 'Laufzeit (prüft, was in Produktion tatsächlich passiert)' },
    items: [
      { en: 'Runtime verification, assertions, invariants', de: 'Runtime Verification, Assertions, Invarianten' },
      { en: 'Deterministic simulation testing (FoundationDB and Antithesis do this), record and replay', de: 'Deterministic Simulation Testing (FoundationDB und Antithesis setzen es ein), Record and Replay' },
      { en: 'Observability and tracing, feature flags, canary releases', de: 'Observability und Tracing, Feature Flags, Canary Releases' },
    ],
    practices: ['monitoring', 'tracing', 'feature-flags', 'canarying'],
  },
  {
    title: { en: 'The feedback loop (what makes all of the above usable by agents)', de: 'Die Feedback-Schleife (macht all das für Agenten nutzbar)' },
    items: [
      { en: 'CI gates, hermetic and reproducible builds, sandboxed environments', de: 'CI Gates, hermetische und reproduzierbare Builds, Sandbox-Umgebungen' },
      { en: 'Fast test loops, evals', de: 'Schnelle Testzyklen, Evals' },
    ],
    practices: ['ci', 'evals'],
  },
  {
    title: { en: 'Agent judgment', de: 'Urteil des Agenten' },
    items: [
      { en: 'Rules, skills, prompts, and code review, only for things no tool above can decide', de: 'Regeln, Skills, Prompts und Code Review, nur für Fragen, die kein Tool oben entscheiden kann' },
    ],
    practices: ['agent-rules', 'code-review'],
  },
];
