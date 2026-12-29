import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { SIEVE_BUGS } from '../../src/data/sieve';
import { PRACTICE_BY_ID } from '../../src/data/practices';
import { LAYERS } from '../../src/data/taxonomy';
import { SIEVE_ORDER, route, sieve } from '../../src/sim/engine/sieve';
import type { LayerId } from '../../src/data/types';

const all = new Set<LayerId>(SIEVE_ORDER);

describe('sieve on the home page', () => {
  it('uses the layer order of the funnel', () => {
    expect(SIEVE_ORDER).toEqual(LAYERS.map((l) => l.id));
  });
  it('names for each bug only practices of the layer that catches it', () => {
    for (const bug of SIEVE_BUGS) {
      expect(Object.keys(bug.caughtBy).length, bug.id).toBeGreaterThan(0);
      for (const [layer, practice] of Object.entries(bug.caughtBy)) expect(PRACTICE_BY_ID.get(practice)?.layer, `${bug.id}: ${practice}`).toBe(layer);
    }
  });
  it('shows at least one bug in each layer, and none in production, when all layers are on', () => {
    const r = sieve(SIEVE_BUGS, all);
    for (const l of SIEVE_ORDER) expect([...r.stops.values()].some((s) => s.layer === l), l).toBe(true);
    expect(r.production).toBe(0);
    expect(r).toMatchObject({ checks: 10, review: 2 });
  });
  it('sends every bug to production when all layers are off', () => {
    expect(sieve(SIEVE_BUGS, new Set())).toMatchObject({ checks: 0, review: 0, production: SIEVE_BUGS.length });
  });
  it('without static analysis, review gets more bugs and some reach users', () => {
    const r = sieve(SIEVE_BUGS, new Set<LayerId>(['codebase', 'verification', 'prose', 'review']));
    expect(r.review).toBe(4);
    expect(r.stops.get('age-boundary')).toEqual({ layer: 'production', practice: null });
    expect(r.stops.get('null-owner')).toEqual({ layer: 'verification', practice: 'exception-tracking' });
  });
  it('never sends more bugs to production when a layer is switched on', () => {
    fc.assert(fc.property(fc.subarray(SIEVE_ORDER), fc.constantFrom(...SIEVE_ORDER), (on, extra) => {
      const before = sieve(SIEVE_BUGS, new Set(on)), after = sieve(SIEVE_BUGS, new Set([...on, extra]));
      expect(after.production).toBeLessThanOrEqual(before.production);
      expect(after.checks + after.review + after.production).toBe(SIEVE_BUGS.length);
    }));
  });
  it('stops at the first layer, not at a later one', () => {
    expect(route({ id: 'x', caughtBy: { review: 'code-review', static: 'lint' } }, all)).toEqual({ layer: 'static', practice: 'lint' });
  });
});
