/**
 * Severance calculator — public barrel.
 *
 * Computes Moroccan dismissal indemnities under the Code du Travail 65-99:
 *   • Indemnité légale de licenciement (Art. 53)
 *   • Indemnité de préavis (Art. 43)
 *   • Dommages-intérêts ceiling (Art. 41)
 *   • Solde de tout compte
 *
 * All numeric rates come from `../legal-anchors` (the Canonical Moroccan
 * Legal Rates Registry). The functions here are pure — no I/O, no LLM —
 * which makes them safe to call on either the browser (live preview) or
 * the server (PDF passport generation).
 *
 * @example
 *   import { severance } from '@numen-labs/mo7ami-legal-math';
 *
 *   const result = severance.computeSeverance({
 *     hireDateISO: '2018-01-15',
 *     dismissalDateISO: '2026-06-30',
 *     dismissalType: 'sans-cause-reelle-et-serieuse',
 *     grossMonthlySalary: 12_000,
 *     category: 'employe',
 *     conventionCollective: 'no',
 *   });
 */

export * from './calculate';
export * from './types';
export * from './constants';
export * from './ai-prompt';
