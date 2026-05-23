/**
 * Notary calculator — public barrel.
 *
 * Computes Moroccan real-estate transaction costs:
 *   • Droits d'enregistrement (CGI Art. 133)
 *   • Conservation foncière + hypothèque (ANCFCC barème)
 *   • Honoraires du notaire (Conseil National des Notaires)
 *   • Timbres et frais divers
 *
 * All rates come from the Legal Anchors Registry. Pure functions — no
 * I/O, no LLM. Safe for client-side live preview and server-side passport
 * PDF generation.
 *
 * @example
 *   import { notary } from '@numen-labs/mo7ami-legal-math';
 *
 *   const result = notary.computeNotaryFees({
 *     propertyValue: 1_500_000,
 *     propertyType: 'logement-standard',
 *     hasMortgage: true,
 *   });
 */

export * from './calculate';
export * from './types';
export * from './constants';
export * from './red-zones';
export * from './ai-prompt';
