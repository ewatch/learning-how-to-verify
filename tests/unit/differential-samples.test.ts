import { describe, expect, it } from 'vitest';
import { NEW, breakdown, samples } from '../../src/sim/engine/differential';

describe('samples for the drawing', () => {
  it('shows the same inputs and the same result as the comparison', () => {
    for (const v of NEW) for (const seed of [1, 8, 42]) {
      const s = samples(v, seed, 500), b = breakdown(v, seed, 500);
      const of = (k: string) => s.filter((x) => x.kind === k).map(({ cents, voucher }) => ({ cents, voucher }));
      expect(of('same')).toHaveLength(b.identical);
      expect(of('intended')).toEqual(b.expected.map(({ cents, voucher }) => ({ cents, voucher })));
      expect(of('unexpected')).toEqual(b.unexpected.map(({ cents, voucher }) => ({ cents, voucher })));
    }
  });
});
