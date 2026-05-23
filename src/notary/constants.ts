/**
 * Notary calculator constants — thin re-export layer.
 *
 * ALL numeric rates, article references, and effective dates live in
 * `lib/legal-anchors/` (the canonical Moroccan Legal Rates Registry).
 * This file exists to provide a stable notary-calc-local import path
 * and to define a few derived helpers (version string, soft-fee ranges,
 * lead-gen threshold).
 *
 * When LF 2027 or a future ANCFCC barème revision changes any rate, the
 * change happens in `lib/legal-anchors/` ONLY — every calculator + the
 * chat + the RAG current-values injection picks it up automatically.
 */

import {
  // Droits d'enregistrement (CGI Art. 133)
  DROITS_BY_PROPERTY_TYPE,
  DROITS_LOGEMENT_SOCIAL,
  DROITS_LOGEMENT_STANDARD,
  DROITS_TERRAIN_NU,
  DROITS_COMMERCIAL,

  // Conservation Foncière (ANCFCC barème)
  CONSERVATION_FONCIERE_RATE,
  CONSERVATION_FONCIERE_FIXED_FEE,
  HYPOTHEQUE_INSCRIPTION_RATE,
  HYPOTHEQUE_INSCRIPTION_FIXED_FEE,

  // Honoraires (Conseil National des Notaires barème)
  HONORAIRES_BRACKETS,
  HONORAIRES_SLICE_1,
  HONORAIRES_SLICE_2,
  HONORAIRES_SLICE_3,
  HONORAIRES_SLICE_4,
  HONORAIRES_MINIMUM,
  HONORAIRES_TVA,
} from '../legal-anchors';

/* ─── Re-exports for notary-calculator consumers ────────────────────── */

// Direct re-export form — see severance/constants.ts header note re:
// ts-jest barrel-re-export quirk with isolatedModules.
export {
  DROITS_BY_PROPERTY_TYPE,
  DROITS_LOGEMENT_SOCIAL,
  DROITS_LOGEMENT_STANDARD,
  DROITS_TERRAIN_NU,
  DROITS_COMMERCIAL,
  CONSERVATION_FONCIERE_RATE,
  CONSERVATION_FONCIERE_FIXED_FEE,
  HYPOTHEQUE_INSCRIPTION_RATE,
  HYPOTHEQUE_INSCRIPTION_FIXED_FEE,
  HONORAIRES_BRACKETS,
  HONORAIRES_SLICE_1,
  HONORAIRES_SLICE_2,
  HONORAIRES_SLICE_3,
  HONORAIRES_SLICE_4,
  HONORAIRES_MINIMUM,
  HONORAIRES_TVA,
} from '../legal-anchors';

/* ─── Derived constants used by the math engine ─────────────────────── */

/**
 * Notary fees minimum (MAD HT) — materialized as a plain number for math
 * convenience. Source anchor: HONORAIRES_MINIMUM.
 */
export const HONORAIRES_MIN_HT = HONORAIRES_MINIMUM.value; // 2,000

/**
 * TVA rate applied to honoraires (10% — CGI Art. 99-2°). Materialized
 * for math; the anchor carries the citation metadata.
 */
export const HONORAIRES_TVA_RATE = HONORAIRES_TVA.value; // 0.10

/**
 * Conservation Foncière mutation rate (1.5%) as a plain number.
 */
export const CONSERVATION_RATE = CONSERVATION_FONCIERE_RATE.value; // 0.015

/**
 * Conservation Foncière fixed administrative fee per parcel (150 MAD).
 */
export const CONSERVATION_FIXED_FEE = CONSERVATION_FONCIERE_FIXED_FEE.value; // 150

/**
 * Hypothèque inscription rate (1% on the mortgage amount).
 */
export const HYPOTHEQUE_RATE = HYPOTHEQUE_INSCRIPTION_RATE.value; // 0.01

/**
 * Approximate fixed admin fee accompanying the mortgage-inscription duty.
 */
export const HYPOTHEQUE_FIXED_FEE = HYPOTHEQUE_INSCRIPTION_FIXED_FEE.value; // 200

/* ─── Soft fees — modelled as RANGES, not point estimates ────────────── */

/**
 * Typical floor for timbres fiscaux + frais de dossier + copies + certificats.
 * Source: empirical observation across études notariales 2024-2026.
 */
export const TIMBRES_AMOUNT_LOW_MAD = 700;

/**
 * Typical ceiling for the same line. Modelled as a fourchette because
 * the real-world variance between études is material — a single point
 * estimate would mislead users.
 */
export const TIMBRES_AMOUNT_HIGH_MAD = 1_800;

/* ─── Passport metadata ──────────────────────────────────────────────── */

/**
 * Notary calculator version. Baked into every passport so historical
 * shared URLs / PDFs are traceable. Bump on any math behavioral change.
 */
export const NOTARY_PASSPORT_VERSION = '1.0.0';

/**
 * Rates edition label (rendered in the passport's "Sources" header).
 * Bump when LF amendments or ANCFCC barème revisions cause any constant
 * to change.
 */
export const NOTARY_RATES_EDITION = '2026';

/* ─── Lead-gen thresholds ────────────────────────────────────────────── */

/**
 * High-value notary threshold (MAD) for lead-gen CTA surfacing. When the
 * propertyValue exceeds this, the LawyerHandoffCard renders with a
 * VERY_HIGH_VALUE red-zone explainer. Aligned with the strategic plan's
 * Tier-E threshold logic and the regressive honoraires barème (4th slice
 * starts exactly here).
 */
export const HIGH_VALUE_NOTARY_THRESHOLD_MAD = 1_000_000;

/**
 * Mortgage amount above which we surface a MORTGAGE_LARGE_THRESHOLD warn
 * red zone — covers the typical band where banks add their own legal
 * review fees and where mainlevée complexity grows.
 */
export const LARGE_MORTGAGE_THRESHOLD_MAD = 500_000;
