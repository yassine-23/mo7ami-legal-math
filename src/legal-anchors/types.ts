/**
 * Legal Anchors — Mo7ami's canonical registry of Moroccan legal rates,
 * articles, thresholds, and effective dates.
 *
 * Why this module exists:
 *   - Every calculator on Mo7ami (tax, severance, notary fees, future ones)
 *     imports its numeric inputs from here.
 *   - When a Loi de Finances or a Décret updates a rate, ONE file changes
 *     and the change propagates to every calculator + the chat + the RAG
 *     current-values injection.
 *   - Each anchor carries enough provenance metadata that the calculator's
 *     PDF passport, the citation footnotes, and the planned public Moroccan
 *     Legal Rates Registry (open-data export) can be auto-generated from it.
 *
 * Design tenets:
 *   1. Source of truth — calculators must NEVER hardcode a rate locally.
 *   2. Time-bounded — every anchor has an effectiveFrom; we record when a
 *      rate STARTED applying, not just when we last verified it.
 *   3. Drift-detected — scripts/verify-legal-sources.ts re-fetches sourceUrl
 *      monthly and alerts on 404 or content drift.
 *   4. Citable — anchorId is stable across versions so the PDF passport,
 *      the `<CitedValue>` UI component, and any open-data export reference
 *      the same identifier.
 */

import type { RateMetadata } from '../tax/types';

/**
 * Extended set of measurement units supported by legal anchors.
 * The base RateMetadata only supports percent/mad/count units; severance
 * brackets use hours_per_year, preavis uses months/days, etc.
 */
export type LegalAnchorUnit =
  | 'percent'             // 0.0448 → "4.48%"
  | 'mad'                 // absolute currency amount
  | 'mad_per_year'        // recurring annual amount
  | 'mad_per_month'       // recurring monthly amount
  | 'count'               // dependents, parcels, etc.
  | 'hours_per_year'      // severance bracket rates (Art. 53)
  | 'hours_per_month'     // base working hours (Art. 184 → 191h/mo)
  | 'months'              // preavis duration
  | 'days'                // preavis duration for short-tenure non-cadres
  | 'years'               // service thresholds
  | 'multiplier';         // damages multiplier (1.5×)

/**
 * Which body of Moroccan law the anchor belongs to.
 * Used by the citation UI to group sources, and by the open-data export
 * to namespace the registry.
 */
export type LegalCodeId =
  | 'labor-code'              // Loi 65-99 — Code du Travail
  | 'cgi'                     // Code Général des Impôts (updated annually by LF)
  | 'enregistrement-code'     // Code des Droits d'Enregistrement
  | 'conservation-fonciere'   // Conservation Foncière + ANCFCC barème
  | 'notaire'                 // Conseil National de l'Ordre des Notaires — barème
  | 'cnss-amo'                // CNSS + AMO regulations
  | 'family-code'             // Moudawana — Loi 70-03
  | 'commercial-code'         // Loi 15-95
  | 'penal-code'              // Dahir 1-59-413
  | 'civil-code'              // DOC 1913
  | 'procedure-civile'
  | 'procedure-penale';

/**
 * A LegalAnchor is the unit of provenance for any numeric or textual rate
 * we cite. Each anchor has a stable id and full citation metadata.
 *
 * The interface extends RateMetadata so existing tax-calc code keeps
 * working during the refactor (Phase A.0 lifts the tax constants into
 * lib/legal-anchors/cgi.ts without behavioral changes).
 */
export interface LegalAnchor extends Omit<RateMetadata, 'unit'> {
  /**
   * Stable identifier across versions. Format: <code>.<article>.<concept>
   *
   *   "labor-code.art-53.indemnite-bracket-1-5"
   *   "labor-code.art-184.working-hours-per-month"
   *   "cgi.art-73.ir-bracket-0-40k"
   *
   * Used by:
   *   - the `<CitedValue anchor={LABOR_CODE.ART_53_BRACKET_1}>` UI footnote
   *   - the open-data export (one anchor = one row)
   *   - drift-detection comparisons across releases
   */
  anchorId: string;

  /**
   * Which Moroccan legal code/source this anchor belongs to.
   */
  legalCode: LegalCodeId;

  /**
   * Override the RateMetadata.unit with our extended union.
   */
  unit: LegalAnchorUnit;

  /**
   * When this rate STARTED applying. For LF-tied rates this is typically
   * 2026-01-01. For long-standing labor-code articles it's the original
   * promulgation date (Loi 65-99 → 2003-09-11).
   */
  effectiveFrom: string;        // ISO date

  /**
   * When this rate stopped applying. Set when superseded by a newer LF
   * or amendment. Open-ended (null/undefined) means "currently in force".
   */
  effectiveTo?: string;         // ISO date

  /**
   * When to re-verify this anchor against its primary source. Default
   * convention: lastVerified + 6 months, or before next predicted LF
   * cycle. Drives the verify-legal-sources.ts cron alert.
   */
  nextReviewDate: string;       // ISO date

  /**
   * Other anchorIds referenced by this rate's article body. Used by the
   * citation UI to surface related articles ("This rate also applies via
   * Art. 41 — see [link]").
   */
  relatedArticles?: string[];

  /**
   * If this anchor was retired and replaced, the anchorId of the
   * replacement. Lets us serve historical PDFs with a banner explaining
   * the rate has since changed.
   */
  supersededBy?: string;

  /**
   * Optional direct deep-link to the article body on the official portal
   * (e.g. a PDF anchor like `...code-travail.pdf#page=21`). Falls back to
   * sourceUrl if not provided.
   */
  articleAccessUrl?: string;
}

/**
 * A bracket-style anchor where the rate is one entry in a stepped scale
 * (IR brackets, severance hours brackets, notary honoraires barème).
 * Carries its own from/to threshold so the math engine can walk the scale.
 */
export interface BracketAnchor extends LegalAnchor {
  fromThreshold: number;         // inclusive lower bound of the bracket
  toThreshold: number | null;    // exclusive upper bound; null = +infinity
  thresholdUnit: 'mad_annual' | 'mad_purchase' | 'years_of_service';
}

/**
 * Type guard for bracket anchors (handy in tests and verification scripts).
 */
export function isBracketAnchor(a: LegalAnchor): a is BracketAnchor {
  return (
    'fromThreshold' in a &&
    'toThreshold' in a &&
    'thresholdUnit' in a
  );
}
