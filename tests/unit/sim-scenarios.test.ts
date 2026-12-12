/**
 * Runs every simulator engine against the scenario table in src/sim/scenarios.ts:
 * each setting a learner can pick must give an outcome that teaches its lesson.
 * Simulators with random samples are checked over many samples, not one.
 */
import { describe, expect, it } from 'vitest';
import { SIM_SCENARIOS, type Pick, type SimKey } from '../../src/sim/scenarios';
import { simulate, canaryOutcome, type Bug } from '../../src/sim/engine/canary';
import { differentialOutcome } from '../../src/sim/engine/differential';
import { IMPLS, PROPERTIES, check, pbtOutcome } from '../../src/sim/engine/pbt';
import { createFuzzer, step, fuzzOutcome, BUDGET } from '../../src/sim/engine/fuzz';
import { flagsOutcome, type Target } from '../../src/sim/engine/flags';
import { modelCheck } from '../../src/sim/engine/modelcheck';
import { run as dbcRun, type InputId } from '../../src/sim/engine/dbc';
import { checkRevision } from '../../src/sim/engine/typecheck';
import { typecheckOutcome } from '../../src/sim/engine/typecheck-outcome';
import { TYPE_REVISIONS, type TypeRevision } from '../../src/data/typecheck';
import { verifyAll } from '../../src/sim/engine/contract';
import { judge, type GateId } from '../../src/sim/engine/integrity';
import { analyse, PR, type ScannerId } from '../../src/sim/engine/secrets';
import { CHANGES, snapshotOutcome, type Verdict } from '../../src/sim/engine/snapshot';
import { lintOutcome, ciOutcome, SNIPPET, SNIPPET_FIXED, RULE_IDS, type RuleId } from '../../src/sim/engine/lint';
import { STUB, SOLUTION, REFACTORED, runTdd, advance, tddOutcome, type TddState } from '../../src/sim/engine/tdd';
import { unitOutcome, type Case } from '../../src/sim/engine/unitsim';
import { checkRegression, regressionOutcome, START_TEST, SAMPLE_TEST } from '../../src/sim/engine/regression';
import { generateMutants, runMutant, mutationOutcome } from '../../src/sim/engine/mutate';
import { EXAMPLES } from '../../src/sim/ui/mutation';

/** Same limits as the fuzz page: the blind fuzzer gets 3× the guided fuzzer's inputs, at most the budget. */
const FUZZ_MAX = BUDGET;

const fakeRepo = () => ({ saved: [] as unknown[], save(x: unknown) { this.saved.push(x); } });
const fakeMailer = () => ({ sent: [] as unknown[], send(to: string, text: string) { this.sent.push({ to, text }); } });

const UNIT_START: Case[] = [{ species: 'dog', age: 3, expect: 12000 }, { species: 'dog', age: 10, expect: 6000 }];
const UNIT_FULL: Case[] = [...UNIT_START, { species: 'dog', age: 8, expect: 6000 }, { species: 'dog', age: 1, expect: 12000 }, { species: 'dog', age: 0, expect: 14000 }, { species: 'dog', age: -1, expect: 'throws' }, { species: 'cat', age: 3, expect: 8000 }];

const tddStep = (s: TddState, code: string) => { const res = runTdd(code, 'en'); return { next: advance(s, code, res), cause: tddOutcome(s, advance(s, code, res), res).causeId }; };
const TDD_CODE: Record<string, string> = { stub: STUB, solution: SOLUTION, refactored: REFACTORED };

/** The outcome code of one run of a simulator with the given setting (and sample, for random simulators). */
const RUN: Record<SimKey, (p: Pick, seed: number) => string> = {
  canary: (p, seed) => { const o = { bug: p.bug as Bug, businessMetric: p.biz as boolean }; return canaryOutcome(o, simulate({ ...o, seed })).causeId; },
  differential: (p, seed) => differentialOutcome(p.version as string, seed, 2000, p.allow as boolean).causeId,
  pbt: (p, seed) => { const prop = PROPERTIES.find((x) => x.id === p.prop)!; return pbtOutcome(p.impl as string, prop.id, check(IMPLS[p.impl as string]!.fn, prop, seed)).causeId; },
  fuzz: (p, seed) => {
    const blind = createFuzzer('blind', seed, p.dict as boolean), guided = createFuzzer('guided', seed, p.dict as boolean);
    step(guided, FUZZ_MAX);
    step(blind, guided.crash ? Math.min(FUZZ_MAX, guided.crash.at * 3) : FUZZ_MAX);
    return fuzzOutcome(blind, guided).causeId;
  },
  flags: (p) => {
    const target = p.target as Target, pct = 10; // the page's default percentage
    const o = p.kill ? flagsOutcome({ target: 'off', pct, incident: false, killedFrom: { target, pct } }) : flagsOutcome({ target, pct, incident: Boolean(p.incident), killedFrom: null });
    return o?.causeId ?? 'nothing';
  },
  formal: (p) => (modelCheck({ atomic: p.design === 'atomic', people: p.people as number }).violation ? 'violation' : 'holds'),
  dbc: (p) => { const r = dbcRun(p.input as InputId, p.contracts as boolean); return r.failingStep === null ? 'ok' : r.failingStep === 1 ? 'stopped-at-cause' : 'fails-later'; },
  typecheck: (p) => { const id = p.revision as TypeRevision; return typecheckOutcome(id, p.strict as boolean, checkRevision(id, p.strict as boolean), TYPE_REVISIONS.find((r) => r.id === id)!.code).causeId; },
  contract: (p) => (verifyAll(p.changes as string[]).length ? 'breaking' : 'compatible'),
  integrity: (p) => (judge(p.gates as GateId[]).solved ? 'solved' : 'cheats-merged'),
  secrets: (p) => (analyse(PR, p.scanners as ScannerId[]).solved ? 'solved' : 'slipping'),
  snapshot: (p) => {
    const pickVerdict = (intended: boolean): Verdict => (p.decisions === 'approve-all' ? 'approve' : p.decisions === 'reject-all' ? 'reject' : intended ? 'approve' : 'reject');
    const decisions = Object.fromEntries(CHANGES.map((c) => [c.id, pickVerdict(c.intended)]));
    return snapshotOutcome(p.auto ? {} : decisions, Boolean(p.auto))?.causeId ?? 'undecided';
  },
  lint: (p) => {
    if (p.mode === 'ci') return ciOutcome().causeId;
    const src = p.code === 'fixed' ? SNIPPET_FIXED : p.code === 'empty' ? '' : SNIPPET;
    return lintOutcome(src, (p.rules as RuleId[] | undefined) ?? RULE_IDS).causeId;
  },
  tdd: (p) => {
    const first = tddStep({ phase: 'red' }, TDD_CODE[p.code as string]!);
    return p.then ? tddStep(first.next, TDD_CODE[p.then as string]!).cause : first.cause;
  },
  unit: (p) => unitOutcome(p.cases === 'full' ? UNIT_FULL : p.cases === 'wrong' ? [{ species: 'dog', age: 3, expect: 10000 }, ...UNIT_FULL.slice(1)] : UNIT_START).causeId,
  regression: (p) => { const t = p.test === 'sample' ? SAMPLE_TEST : START_TEST; return regressionOutcome(t, checkRegression(t, 'en')).causeId; },
  mutation: (p) => {
    const ex = EXAMPLES[p.example as number]!;
    const tests = p.tests === 'better' ? ex.better! : ex.tests;
    const results = generateMutants(ex.code).map((m) => runMutant(m, tests, 'en', { fakeRepo, fakeMailer }));
    // as on the page: survivors the example explains as equivalent count as known equivalents
    const knownEquivalent = new Set(results.filter((r) => ex.equivalent?.[`${r.mutant.line + 1}:${r.mutant.desc.replace(/\s/g, '')}`]).map((r) => r.mutant.id));
    return mutationOutcome({ results, marked: new Set(), knownEquivalent, coverage: 100, tests: 2 }).causeId;
  },
};

/** Outcomes over the samples a learner can reach: the first `count` from `first` on (or from 1 when the page picks at random). */
function survey(sim: SimKey, pick: Pick) {
  const s = SIM_SCENARIOS[sim].sampling;
  const seeds = s ? Array.from({ length: s.count }, (_, i) => (s.first ?? 1) + i) : [0];
  return seeds.map((seed) => ({ seed, cause: RUN[sim](pick, seed) }));
}

/** "promoted 929 · false-alarm 71 (first at sample 1003)" */
function describeMisses(runs: { seed: number; cause: string }[], expected: string[]) {
  const misses = runs.filter((r) => !expected.includes(r.cause));
  const byCause = new Map<string, number[]>();
  for (const m of misses) byCause.set(m.cause, [...(byCause.get(m.cause) ?? []), m.seed]);
  return [...byCause].map(([cause, seeds]) => `${cause} in ${seeds.length} of ${runs.length} (first at sample ${seeds[0]})`).join('; ');
}

describe('every simulator setting teaches its lesson', () => {
  for (const [sim, { scenarios }] of Object.entries(SIM_SCENARIOS) as [SimKey, (typeof SIM_SCENARIOS)[SimKey]][]) {
    describe(sim, () => {
      for (const sc of scenarios) {
        const name = `${sc.id}: ${sc.expect.join(' or ')}`;
        if (sc.known) {
          // a known mismatch: this fails once the simulator is fixed, so the `known` marker gets removed
          it(`${name} [known: ${sc.known}]`, () => {
            expect(describeMisses(survey(sim, sc.pick), sc.expect)).not.toBe('');
          }, 120_000);
        } else {
          it(name, () => {
            expect(describeMisses(survey(sim, sc.pick), sc.expect)).toBe('');
          }, 120_000);
        }
      }
    });
  }
});
