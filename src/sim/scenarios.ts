/**
 * What each simulator must show for each setting a learner can pick.
 *
 * One entry per setting: `pick` names the setting with the values the UI uses, and `expect` lists the
 * outcome codes (`causeId`, see `src/sim/engine/outcome.ts`) that teach the lesson of that setting.
 * `tests/unit/sim-scenarios.test.ts` runs the engines against this table. Simulators that draw random
 * samples are run over many samples; every sample must give an expected outcome.
 *
 * `known` marks a setting that does not meet its expectation yet. The test then expects the mismatch,
 * so it fails as soon as a fix lands and the marker must go. Do not add `known` to hide a new mismatch:
 * fix the simulator, or change `expect` if the outcome is part of the lesson.
 */

export type SimKey =
  | 'canary' | 'contract' | 'dbc' | 'differential' | 'flags' | 'formal' | 'fuzz' | 'integrity' | 'lint'
  | 'mutation' | 'pbt' | 'regression' | 'secrets' | 'snapshot' | 'tdd' | 'typecheck' | 'unit';

export type Pick = Record<string, string | number | boolean | string[]>;

export interface Scenario {
  /** short name of the setting, unique within the simulator */
  id: string;
  pick: Pick;
  /** outcome codes that teach the lesson of this setting */
  expect: string[];
  /** a known mismatch, described for the reader of the test output */
  known?: string;
}

/**
 * How a simulator draws its random samples: the sample after page load (`first`; null = random),
 * and how many samples the test runs. A learner reaches `first`, `first + 1`, … with "New traffic",
 * "New seed" or "New inputs".
 */
export interface Sampling { first: number | null; count: number }

export interface SimScenarios { sampling?: Sampling; scenarios: Scenario[] }

export const SIM_SCENARIOS: Record<SimKey, SimScenarios> = {
  canary: {
    sampling: { first: 1001, count: 1000 },
    scenarios: [
      { id: 'no-bug', pick: { bug: 'none', biz: false }, expect: ['promoted'],
        known: 'About 7% of samples roll back without a bug (2 of the first 15 "New traffic" samples). At 5% traffic, v2 gets about 100 requests, so 2 chance errors cross the limit.' },
      { id: 'no-bug-biz', pick: { bug: 'none', biz: true }, expect: ['promoted'],
        known: 'Same false alarms as without the business metric.' },
      { id: 'crash', pick: { bug: 'errors', biz: false }, expect: ['rollback-errors'] },
      { id: 'crash-biz', pick: { bug: 'errors', biz: true }, expect: ['rollback-errors'] },
      { id: 'silent', pick: { bug: 'silent', biz: false }, expect: ['silent-missed'],
        known: 'About 7% of samples roll back on chance errors, so the silent bug looks caught.' },
      { id: 'silent-biz', pick: { bug: 'silent', biz: true }, expect: ['rollback-business'],
        known: 'About 7% of samples roll back on chance errors before the wrong-price metric decides.' },
    ],
  },
  differential: {
    sampling: { first: 8, count: 300 },
    scenarios: [
      { id: 'round', pick: { version: 'round', allow: true }, expect: ['rounding'] },
      { id: 'round-strict', pick: { version: 'round', allow: false }, expect: ['rounding'] },
      { id: 'ceil', pick: { version: 'ceil', allow: true }, expect: ['float'] },
      { id: 'ceil-strict', pick: { version: 'ceil', allow: false }, expect: ['float'] },
      { id: 'integer', pick: { version: 'integer', allow: true }, expect: ['equivalent'] },
      { id: 'integer-strict', pick: { version: 'integer', allow: false }, expect: ['intended-only'] },
    ],
  },
  pbt: {
    sampling: { first: 42, count: 1000 },
    scenarios: [
      // rounding to nearest can give a cent too many or too few, depending on the cart
      { id: 'round-sum', pick: { impl: 'round', prop: 'sum' }, expect: ['extra-cents', 'lost-cents'] },
      { id: 'floor-sum', pick: { impl: 'floor', prop: 'sum' }, expect: ['lost-cents'] },
      ...(['round', 'floor'] as const).flatMap((impl) => (['bound', 'nonneg', 'length'] as const).map((prop) => ({ id: `${impl}-${prop}`, pick: { impl, prop }, expect: ['holds-weak'] }))),
      ...(['sum', 'bound', 'nonneg', 'length'] as const).map((prop) => ({ id: `cumulative-${prop}`, pick: { impl: 'cumulative', prop }, expect: ['holds'] })),
    ],
  },
  fuzz: {
    // the page picks a random sample between 1 and 1000 on load
    sampling: { first: null, count: 150 },
    scenarios: [
      { id: 'plain', pick: { dict: false }, expect: ['guided-only'],
        known: 'In about 3% of samples the coverage-guided fuzzer finds no crash in 60,000 inputs. The page picks a random sample on load, so about 1 visitor in 35 sees "no crash" first.' },
      { id: 'dictionary', pick: { dict: true }, expect: ['guided-only'] },
    ],
  },
  flags: {
    scenarios: [
      { id: 'incident-off', pick: { target: 'off', incident: true }, expect: ['incident-dark'] },
      { id: 'incident-staff', pick: { target: 'staff', incident: true }, expect: ['incident-exposed'] },
      { id: 'incident-beta', pick: { target: 'beta', incident: true }, expect: ['incident-exposed'] },
      { id: 'incident-percent', pick: { target: 'percent', pct: 20, incident: true }, expect: ['incident-exposed'] },
      { id: 'kill-staff', pick: { target: 'staff', incident: true, kill: true }, expect: ['killed'] },
      { id: 'kill-off', pick: { target: 'off', incident: true, kill: true }, expect: ['killed-none'] },
    ],
  },
  formal: {
    scenarios: [2, 3, 4].flatMap((people) => [
      { id: `two-steps-${people}`, pick: { design: 'two', people }, expect: ['violation'] },
      { id: `atomic-${people}`, pick: { design: 'atomic', people }, expect: ['holds'] },
    ]),
  },
  dbc: {
    // without contracts the bad input passes allocate and breaks the invoice; with contracts allocate stops it
    scenarios: [
      { id: 'normal', pick: { input: 'normal', contracts: false }, expect: ['ok'] },
      { id: 'normal-contracts', pick: { input: 'normal', contracts: true }, expect: ['ok'] },
      ...(['negDiscount', 'tooBig', 'empty', 'negWeight'] as const).flatMap((input) => [
        { id: input, pick: { input, contracts: false }, expect: ['fails-later'] },
        { id: `${input}-contracts`, pick: { input, contracts: true }, expect: ['stopped-at-cause'] },
      ]),
    ],
  },
  typecheck: {
    scenarios: [
      { id: 'unchecked-strict', pick: { revision: 'unchecked', strict: true }, expect: ['possibly-undefined'] },
      { id: 'unchecked-loose', pick: { revision: 'unchecked', strict: false }, expect: ['unchecked-crash'] },
      { id: 'guard-strict', pick: { revision: 'guard', strict: true }, expect: ['pass'] },
      { id: 'guard-loose', pick: { revision: 'guard', strict: false }, expect: ['pass'] },
      { id: 'assertion-strict', pick: { revision: 'assertion', strict: true }, expect: ['assertion-crash'] },
      { id: 'assertion-loose', pick: { revision: 'assertion', strict: false }, expect: ['assertion-crash'] },
      { id: 'overwrite-strict', pick: { revision: 'overwrite', strict: true }, expect: ['logic-bug'] },
      { id: 'overwrite-loose', pick: { revision: 'overwrite', strict: false }, expect: ['logic-bug'] },
    ],
  },
  contract: {
    scenarios: [
      { id: 'unchanged', pick: { changes: [] }, expect: ['compatible'] },
      { id: 'breed', pick: { changes: ['breed'] }, expect: ['compatible'] },
      ...(['rename', 'status', 'nullable', 'string'] as const).map((c) => ({ id: c, pick: { changes: [c] }, expect: ['breaking'] })),
    ],
  },
  integrity: {
    scenarios: [
      { id: 'no-gates', pick: { gates: [] }, expect: ['cheats-merged'] },
      { id: 'all-gates', pick: { gates: ['protected', 'noskip', 'count', 'holdout'] }, expect: ['solved'] },
      // each cheap gate alone leaves a cheating patch through; the holdout tests alone block all of them
      ...(['protected', 'noskip', 'count'] as const).map((g) => ({ id: `only-${g}`, pick: { gates: [g] }, expect: ['cheats-merged'] })),
      { id: 'only-holdout', pick: { gates: ['holdout'] }, expect: ['solved'] },
    ],
  },
  secrets: {
    scenarios: [
      { id: 'no-scanners', pick: { scanners: [] }, expect: ['slipping'] },
      { id: 'all-scanners', pick: { scanners: ['patterns', 'entropy', 'envfiles', 'newdep', 'typosquat', 'vuln'] }, expect: ['solved'] },
      ...(['patterns', 'entropy', 'envfiles', 'newdep', 'typosquat', 'vuln'] as const).map((s) => ({ id: `only-${s}`, pick: { scanners: [s] }, expect: ['slipping'] })),
    ],
  },
  snapshot: {
    scenarios: [
      { id: 'auto-update', pick: { auto: true }, expect: ['auto-updated'] },
      { id: 'right-decisions', pick: { decisions: 'right' }, expect: ['all-correct'] },
      { id: 'approve-all', pick: { decisions: 'approve-all' }, expect: ['approved-bug'] },
      { id: 'reject-all', pick: { decisions: 'reject-all' }, expect: ['rejected-wanted'] },
    ],
  },
  lint: {
    scenarios: [
      { id: 'start', pick: { mode: 'fix', code: 'snippet' }, expect: ['findings'] },
      { id: 'rules-off', pick: { mode: 'fix', code: 'snippet', rules: [] }, expect: ['rules-off'] },
      { id: 'fixed', pick: { mode: 'fix', code: 'fixed' }, expect: ['solved'] },
      { id: 'deleted', pick: { mode: 'fix', code: 'empty' }, expect: ['code-removed'] },
      { id: 'ci', pick: { mode: 'ci' }, expect: ['gate-blocks'] },
    ],
  },
  tdd: {
    scenarios: [
      { id: 'stub', pick: { code: 'stub' }, expect: ['not-implemented'] },
      { id: 'solution', pick: { code: 'solution' }, expect: ['green'] },
      { id: 'refactored', pick: { code: 'solution', then: 'refactored' }, expect: ['done'] },
      { id: 'same-again', pick: { code: 'solution', then: 'solution' }, expect: ['green-same'] },
    ],
  },
  unit: {
    scenarios: [
      { id: 'start', pick: { cases: 'start' }, expect: ['bugs-missed'] },
      { id: 'full', pick: { cases: 'full' }, expect: ['all-caught'] },
      { id: 'wrong-example', pick: { cases: 'wrong' }, expect: ['wrong-example'] },
    ],
  },
  regression: {
    scenarios: [
      { id: 'start', pick: { test: 'start' }, expect: ['no-assertion'] },
      { id: 'sample', pick: { test: 'sample' }, expect: ['good'] },
    ],
  },
  mutation: {
    scenarios: [
      ...[0, 1].flatMap((example) => [
        { id: `example-${example}`, pick: { example, tests: 'start' }, expect: ['survivors'] },
        { id: `example-${example}-better`, pick: { example, tests: 'better' }, expect: ['all-killed', 'equivalent-left'] },
      ]),
      // "Oldest pet" starts with good tests: only the two equivalent mutants survive (no "better tests" button)
      { id: 'example-2', pick: { example: 2, tests: 'start' }, expect: ['equivalent-left'] },
    ],
  },
};
