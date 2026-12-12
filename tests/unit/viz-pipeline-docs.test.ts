import { describe, expect, it } from 'vitest';
import { SPECS, catchingGate } from '../../src/viz/pipeline/spec';

describe('pipeline docs-checks mode', () => {
  const sp = SPECS['docs-checks'];

  it('stops stale examples and removed commands at the docs gate', () => {
    expect(catchingGate('stale-example')).toBe('docs');
    expect(catchingGate('missing-script')).toBe('docs');
  });

  it('lets an external link failure reach merge, because only a scheduled report sees it', () => {
    expect(catchingGate('external-429')).toBe('merge');
    expect(sp.commits.find((c) => c.bug === 'external-429')?.expect).toBe('merge');
  });

  it('is complete and checks docs after the build', () => {
    expect(sp.gates).toContain(sp.focus);
    expect(sp.gates.indexOf('docs')).toBeGreaterThan(sp.gates.indexOf('build'));
    for (const c of sp.commits) {
      expect(c.expect).toBe(catchingGate(c.bug));
      expect(sp.gates).toContain(c.expect);
    }
    for (const l of ['en', 'de'] as const) {
      expect(sp.caption[l].match(/[.!?](\s|$)/g)).toHaveLength(1);
      expect(sp.takeaway[l].length).toBeGreaterThan(10);
    }
  });
});
