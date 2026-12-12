import { describe, expect, it } from 'vitest';
import { TECHNIQUES } from '../../src/data/techniques';
import { PRACTICE_BY_ID } from '../../src/data/practices';

describe('techniques list on the home page', () => {
  it('has the seven groups with text in both languages', () => {
    expect(TECHNIQUES).toHaveLength(7);
    for (const g of TECHNIQUES) {
      for (const l of [g.title, ...g.items]) {
        expect(l.en.trim()).not.toBe('');
        expect(l.de.trim()).not.toBe('');
      }
    }
  });

  it('links only to practices that exist', () => {
    for (const g of TECHNIQUES) {
      expect(g.practices.length).toBeGreaterThan(0);
      for (const id of g.practices) expect(PRACTICE_BY_ID.has(id), id).toBe(true);
    }
  });
});
