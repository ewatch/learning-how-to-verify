import { describe, expect, it } from 'vitest';
import { simulate, canaryReport } from '../../src/sim/engine/canary';

describe('canary report', () => {
  const opts = { bug: 'none', businessMetric: true, seed: 1 } as const;
  const report = canaryReport(opts, simulate(opts));
  const partial = report.slice(0, report.indexOf('step 4'));
  const full = report.slice(report.indexOf('step 4'));

  it('shows request counts for both versions at every stage', () => {
    for (const step of ['step 1', 'step 2', 'step 3', 'step 4']) expect(report).toContain(step);
    expect(partial).toMatch(/\(\d+ requests to v1, \d+ to v2\)/);
  });
  it('does not compare v2 with an empty v1 at full rollout', () => {
    expect(full).toMatch(/\(0 requests to v1, \d+ to v2\)/);
    expect(full).toContain('no v1 control traffic');
    expect(full).not.toMatch(/above limit|FAILED|v1 0\.0%/);
  });
});
