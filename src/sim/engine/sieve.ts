import type { LayerId } from '../../data/types';

/** Order in which a change meets the layers: cheapest first. */
export const SIEVE_ORDER: LayerId[] = ['codebase', 'static', 'verification', 'prose', 'review'];

export interface Sievable { id: string; caughtBy: Partial<Record<LayerId, string>> }
/** Where a bug stops: a layer with the practice that found it, or production. */
export type Stop = { layer: LayerId; practice: string } | { layer: 'production'; practice: null };

/** The first enabled layer that has a check for this bug stops it. Nothing found: users meet the bug. */
export function route(bug: Sievable, enabled: ReadonlySet<LayerId>): Stop {
  for (const layer of SIEVE_ORDER) {
    const practice = bug.caughtBy[layer];
    if (practice && enabled.has(layer)) return { layer, practice };
  }
  return { layer: 'production', practice: null };
}

export interface SieveResult { stops: Map<string, Stop>; checks: number; review: number; production: number }

/** All bugs at once, with the three totals: found by checks, left to people, reached users. */
export function sieve(bugs: Sievable[], enabled: ReadonlySet<LayerId>): SieveResult {
  const stops = new Map(bugs.map((bug) => [bug.id, route(bug, enabled)] as const));
  const all = [...stops.values()];
  const review = all.filter((s) => s.layer === 'review').length;
  const production = all.filter((s) => s.layer === 'production').length;
  return { stops, review, production, checks: all.length - review - production };
}
