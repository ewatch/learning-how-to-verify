import { describe, expect, it } from 'vitest';
import { allocationComparison, proportionalShares } from '../../src/sim/engine/pbt';
import { loopFrames, VARIANTS } from '../../src/sim/engine/invariant';
import { NEW, breakdown, priceSteps } from '../../src/sim/engine/differential';
import { incidentReplay } from '../../src/sim/engine/regression';
import { priceProgress } from '../../src/sim/engine/fuzz';
import { thresholds, simulate } from '../../src/sim/engine/canary';
import { analyse, exampleRun, makeSearch } from '../../src/sim/engine/wp';

describe('simulation illustrations', () => {
  it('distinguishes lost, duplicated and conserved cents on one cart', () => {
    expect(allocationComparison({ amount: 1, weights: [1,1] }).map(x => x.delta)).toEqual([1,-1,0]);
  });
  it('distinguishes missing knowledge, wrong output and a stalled index', () => {
    const trace = (id: string) => loopFrames(VARIANTS.find(v => v.id === id)!);
    expect(trace('correct').map(f => f.m)).toEqual([-2,1,1,2]);
    expect(trace('weak').at(-1)).toMatchObject({ upper: undefined, maximum: true });
    expect(trace('noincr').at(-1)?.stalled).toBe(true);
    expect(trace('offbyone').at(-1)?.maximum).toBe(false);
    expect(trace('init')[0]?.member).toBe(false);
    expect(trace('compare').at(-1)?.upper).toBe(false);
  });
  it('keeps accepted differences separate from identical prices', () => {
    const a = breakdown(NEW[2]!, 8, 2000);
    expect([a.identical, a.expected.length, a.unexpected.length]).toEqual([1495,505,0]);
    expect(priceSteps(NEW[0]!, {cents:106, voucher:'TIER10', old:96, neu:95, intended:false})).toEqual({original:'106 − floor(10.6)', revised:'round(95.4)', delta:-1});
  });
  it('replays the trailing space incident with both versions', () => {
    expect(incidentReplay().map(r => r[1])).toEqual([{ accepted:true, keys:['rex','rex '] }, { accepted:false, keys:['rex'] }]);
  });
  it('only credits the first discovery of a parser branch', () => {
    expect(priceProgress(['p','p','pri','price<%']).map(b => b.added)).toEqual([['p0'],['p1','p2'],['p3','p4','lt','pct']]);
  });
  it('matches rollout decisions and omits the limit without a baseline', () => {
    for (const bug of ['none','errors','silent'] as const) {
      for (const s of simulate({bug, seed:1001, businessMetric:true})) {
        expect(thresholds(s,true).some(t => t.crossed)).toBe(s.decision === 'rollback');
        if (s.weight === 100) expect(thresholds(s,true)).toEqual([]);
      }
    }
  });
  it('executes a concrete input satisfying the precondition', () => {
    const a = analyse('y := x + 1;\nz := y * 2;', 'x >= 0', 'z > 0');
    expect(exampleRun(a,makeSearch(a.VC))).toMatchObject({input:{x:0}, trace:[{value:1},{value:2}], q:true});
  });
});

it('shows amounts before rounding, including zero-weight carts', () => {
  expect(proportionalShares({amount:3,weights:[5,1]})).toEqual([2.5,0.5]);
  expect(proportionalShares({amount:0,weights:[0,0]})).toEqual([0,0]);
});
