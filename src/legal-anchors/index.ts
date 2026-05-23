/**
 * Legal Anchors — public barrel.
 *
 * The Canonical Moroccan Legal Rates Registry. Every numeric rate in the
 * severance, tax, and notary calculators is sourced from one of the
 * modules re-exported here. Hard-coding a rate inside a calculator is a
 * lint-level offense in the original Mo7ami codebase, and we keep the
 * same discipline in this open-source release.
 *
 * Import path discipline:
 *   ✅ import { SEVERANCE_BRACKETS } from '@numen-labs/mo7ami-legal-math';
 *   ❌ import { SEVERANCE_BRACKETS } from '@numen-labs/mo7ami-legal-math/dist/legal-anchors/labor-code';
 *
 * Going through the barrel keeps the registry pluggable: when Loi de
 * Finances 2027 reshuffles tax rates in December 2026, the only file
 * that changes is the corresponding code module (cgi.ts), and every
 * calculator picks it up via the barrel.
 *
 * Modules included in v1.0.0:
 *   • `types`                  — {@link LegalAnchor}, {@link BracketAnchor} core types
 *   • `labor-code`             — Code du Travail 65-99 (severance, working hours, SMIG)
 *   • `cgi`                    — Code Général des Impôts (IR, exemptions)
 *   • `enregistrement-code`    — Droits d'enregistrement (CGI Art. 133)
 *   • `conservation-fonciere`  — ANCFCC barème
 *   • `notaire`                — Conseil National des Notaires barème d'honoraires
 *
 * Future modules (registered here so the import surface stays stable):
 *   • `cnss-amo`               — Phase A.0 refactor target
 *   • `family-code`            — Phase G — inheritance / Faraid (Moudawana 70-03)
 */

export * from './types';
export * from './labor-code';
export * from './cgi';
export * from './enregistrement-code';
export * from './conservation-fonciere';
export * from './notaire';
