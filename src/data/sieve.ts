import type { L, LayerId } from './types';

/**
 * The bugs that fall through the funnel on the home page. Each one names, per layer, the practice that can find it.
 * Illustration, not a measurement: it shows how the layers complement each other, not how often a check succeeds.
 */
export interface SieveBug { id: string; text: L; caughtBy: Partial<Record<LayerId, string>> }

const b = (id: string, en: string, de: string, caughtBy: SieveBug['caughtBy']): SieveBug => ({ id, text: { en, de }, caughtBy });

export const SIEVE_BUGS: SieveBug[] = [
  b('ui-writes-db', 'The web page writes to the database directly', 'Die Webseite schreibt direkt in die Datenbank', { codebase: 'architecture', review: 'code-review' }),
  b('spoofed-owner', 'The server trusts the user id from the request', 'Der Server vertraut der User-ID aus dem Request', { codebase: 'threat-modeling', review: 'penetration-tests' }),
  b('null-owner', 'Code reads the owner of a pet that nobody reserved', 'Der Code liest den Besitzer eines Tiers, das niemand reserviert hat', { static: 'type-systems', verification: 'exception-tracking' }),
  b('missing-await', '“Reserved” appears before the save is complete', '„Reserviert“ erscheint, bevor gespeichert ist', { static: 'lint', review: 'code-review' }),
  b('age-boundary', 'A pet of exactly 8 years costs the wrong fee', 'Ein Tier mit genau 8 Jahren kostet die falsche Gebühr', { static: 'unit-tests' }),
  b('extra-cent', 'A divided discount creates one extra cent', 'Ein aufgeteilter Rabatt erzeugt einen Cent zu viel', { static: 'property-based-tests', verification: 'contracts' }),
  b('leaked-key', 'The payment key is in the commit', 'Der Payment-Key steht im Commit', { static: 'security-scanning', review: 'code-review' }),
  b('double-reservation', 'Anna and Ben reserve Rex at the same moment', 'Anna und Ben reservieren Rex im selben Moment', { verification: 'formal-verification' }),
  b('wrong-total', 'With live data, the new version charges wrong totals', 'Mit echten Daten berechnet die neue Version falsche Summen', { verification: 'canarying' }),
  b('second-helper', 'The agent writes a second price helper', 'Der Agent schreibt eine zweite Preisfunktion', { prose: 'agent-rules', review: 'code-review' }),
  b('wrong-requirement', 'The code does what nobody asked for', 'Der Code tut etwas, das niemand wollte', { review: 'code-review' }),
  b('unclear-button', 'People do not find the “Cancel” button', 'Niemand findet den Button „Stornieren“', { review: 'usability-tests' }),
];
