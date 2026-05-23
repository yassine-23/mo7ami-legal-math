/**
 * Severance calculator constants — thin re-export layer.
 *
 * ALL numeric rates, article references, and effective dates live in
 * `lib/legal-anchors/` (the canonical Moroccan Legal Rates Registry).
 * This file exists to provide a stable severance-calc-local import path
 * and to define a few derived helpers (working-days-per-month convention,
 * the version string baked into every passport).
 *
 * When Loi de Finances 2027 or a future Décret amends any rate, the
 * change happens in `lib/legal-anchors/` ONLY — every calculator + the
 * chat + the RAG current-values injection picks it up automatically.
 */

import {
  // Indemnité brackets (Art. 53 — Loi 65-99)
  SEVERANCE_BRACKETS,
  SEVERANCE_BRACKET_1_5,
  SEVERANCE_BRACKET_6_10,
  SEVERANCE_BRACKET_11_15,
  SEVERANCE_BRACKET_16_PLUS,

  // Eligibility (Art. 52)
  SEVERANCE_ELIGIBILITY_MIN_MONTHS,

  // Preavis (Décret 2-04-469)
  PREAVIS_TABLE,
  PREAVIS_CADRE_LT_1Y,
  PREAVIS_CADRE_1_5Y,
  PREAVIS_CADRE_GT_5Y,
  PREAVIS_NONCADRE_LT_1Y,
  PREAVIS_NONCADRE_1_5Y,
  PREAVIS_NONCADRE_GT_5Y,

  // Damages (Art. 41 — post-2003 reform)
  DAMAGES_MULTIPLIER_PER_YEAR,
  DAMAGES_CAP_MONTHS,

  // Faute grave (Art. 39)
  FAUTE_GRAVE_CAUSE_COUNT,

  // Working hours basis (Art. 184)
  WORKING_HOURS_PER_MONTH,
  WORKING_HOURS_PER_YEAR,
  WORKING_HOURS_PER_WEEK,

  // CGI tax exemption (Art. 57-7°) — surfaced on every result
  SEVERANCE_IR_EXEMPTION_CAP,
} from '../legal-anchors';

/* ─── Re-exports for severance-calculator consumers ─────────────────── */

// Direct re-export form (`export { X } from 'Y'`) avoids a ts-jest
// barrel-re-export quirk where the `import { X }; export { X };` pattern
// can produce `undefined` at test-runtime when isolatedModules elides
// value bindings as type-only. The built tsup output (dist/) handles
// both forms identically — this change is purely for the test runner.
export {
  SEVERANCE_BRACKETS,
  SEVERANCE_BRACKET_1_5,
  SEVERANCE_BRACKET_6_10,
  SEVERANCE_BRACKET_11_15,
  SEVERANCE_BRACKET_16_PLUS,
  SEVERANCE_ELIGIBILITY_MIN_MONTHS,
  PREAVIS_TABLE,
  PREAVIS_CADRE_LT_1Y,
  PREAVIS_CADRE_1_5Y,
  PREAVIS_CADRE_GT_5Y,
  PREAVIS_NONCADRE_LT_1Y,
  PREAVIS_NONCADRE_1_5Y,
  PREAVIS_NONCADRE_GT_5Y,
  DAMAGES_MULTIPLIER_PER_YEAR,
  DAMAGES_CAP_MONTHS,
  FAUTE_GRAVE_CAUSE_COUNT,
  WORKING_HOURS_PER_MONTH,
  WORKING_HOURS_PER_YEAR,
  WORKING_HOURS_PER_WEEK,
  SEVERANCE_IR_EXEMPTION_CAP,
} from '../legal-anchors';

/* ─── Derived constants used by the math engine ─────────────────────── */

/**
 * Hours per month used as divisor for the hourly-rate calc.
 * Resolved from the labor-code anchor (Art. 184) so any future
 * jurisprudential update lands in one place.
 *
 *   hourly_rate = monthly_salary / LEGAL_MONTHLY_HOURS
 */
export const LEGAL_MONTHLY_HOURS = WORKING_HOURS_PER_MONTH.value; // 191

/**
 * Conventional working days per month for daily-rate derivations
 * (unused paid leave, preavis-in-days for non-cadre <1y). This is a
 * practice convention, not a hardcoded statute. The tax calculator uses
 * the same value.
 */
export const WORKING_DAYS_PER_MONTH = 26;

/**
 * Damages multiplier and cap, materialized as plain numbers for math
 * convenience (the anchor objects carry the citation metadata).
 */
export const DAMAGES_MULTIPLIER = DAMAGES_MULTIPLIER_PER_YEAR.value; // 1.5
export const DAMAGES_CAP = DAMAGES_CAP_MONTHS.value;                  // 36
export const ELIGIBILITY_MIN_MONTHS = SEVERANCE_ELIGIBILITY_MIN_MONTHS.value; // 6

/**
 * Severance calculator version. Baked into every passport so historical
 * shared URLs / PDFs are traceable. Bump on any math behavioral change.
 */
export const SEVERANCE_PASSPORT_VERSION = '1.0.0';

/**
 * Rates edition label (rendered in the passport's "Sources" header).
 * Bump when LF amendments cause any constant to change.
 */
export const SEVERANCE_RATES_EDITION = '2026';

/**
 * High-value threshold (MAD) for lead-gen CTA surfacing. When the
 * combined grand-total exceeds this, the LawyerHandoffCard renders.
 * Aligned with the May 23 strategic plan's Tier-E threshold logic.
 */
export const HIGH_VALUE_LEAD_GEN_THRESHOLD_MAD = 100_000;
