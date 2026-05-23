/**
 * Tax calculator — public barrel.
 *
 * Computes Moroccan private-sector salary tax (IR Maroc 2026):
 *   • CNSS + AMO employee contributions
 *   • Frais professionnels (35% / 25% with 35,000 MAD annual cap)
 *   • Progressive IR brackets (LF 2026)
 *   • Family reduction (per dependent, capped at 6)
 *   • Marginal-rate snapshot and breakdown slices
 *   • Red-zone detection (e.g. multi-employer, expatriate split)
 *
 * All numeric rates come from `./constants`, which itself sources from
 * the central `../legal-anchors` registry (CGI module). Pure functions.
 *
 * @example
 *   import { tax } from '@numen-labs/mo7ami-legal-math';
 *
 *   const passport = tax.buildTaxPassport({
 *     monthlyGross: 25_000,
 *     dependents: 2,
 *     sector: 'private',
 *   });
 */

export * from './calculate';
export * from './passport';
export * from './red-zones';
export * from './constants';
export * from './types';
export * from './mcp';
