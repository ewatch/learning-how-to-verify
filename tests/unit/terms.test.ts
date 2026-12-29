import { describe, expect, it } from 'vitest';
import { PRACTICES } from '../../src/data/practices';
import { TERMS, termAnchor } from '../../src/data/terms';
import { practiceMarkdown } from '../../src/lib/markdown';
import { glossaryMarkdown } from '../../src/lib/page-markdown';
import { buildSearchIndex } from '../../src/lib/search-index';

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

describe('vocabulary per practice', () => {
  it('covers exactly the practices of the site', () => {
    expect(Object.keys(TERMS).sort()).toEqual(PRACTICES.map((p) => p.id).sort());
  });
  it('gives each practice 4 to 5 distinct terms in both languages, each with a short meaning', () => {
    for (const [id, terms] of Object.entries(TERMS)) {
      expect(terms.length, id).toBeGreaterThanOrEqual(4);
      expect(terms.length, id).toBeLessThanOrEqual(5);
      for (const loc of ['en', 'de'] as const) {
        expect(new Set(terms.map((t) => t.term[loc])).size, `${id} ${loc}`).toBe(terms.length);
        for (const t of terms) {
          expect(t.term[loc].trim(), id).not.toBe('');
          expect(t.def[loc], `${id}: ${t.term[loc]}`).toMatch(/[.]$/);
          expect(words(t.def[loc]), `${id}: ${t.term[loc]} (${loc})`).toBeLessThanOrEqual(18);
        }
      }
    }
  });
  it('has unique anchors', () => {
    const anchors = Object.entries(TERMS).flatMap(([id, ts]) => ts.map((_, i) => termAnchor(id, i)));
    expect(new Set(anchors).size).toBe(anchors.length);
  });
  it('appears in the Markdown twins and in search', () => {
    for (const loc of ['en', 'de'] as const) {
      const p = PRACTICES.find((x) => x.id === 'canarying')!;
      const term = TERMS.canarying![2]!;
      expect(practiceMarkdown(p, loc)).toContain(`- **${term.term[loc]}:** ${term.def[loc]}`);
      expect(glossaryMarkdown(loc)).toContain(term.def[loc]);
      expect(buildSearchIndex(loc).find((d) => d.id === 'practice:canarying')!.body).toContain(term.term[loc]);
    }
  });
});
