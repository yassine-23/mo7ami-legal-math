/**
 * Types for the Mo7ami Notary Fees Passport — Frais de Notaire calculator
 * anchored on the DGI / TGR registration tax schedule (CGI Art. 133),
 * the ANCFCC Conservation Foncière barème, and the Conseil National de
 * l'Ordre des Notaires honoraires dégressifs.
 *
 * Design rules baked in:
 *   - Every numeric rate comes from `lib/legal-anchors/` (NEVER hardcoded
 *     locally). The Notary calculator imports its inputs from three modules:
 *       • enregistrement-code  → droits d'enregistrement (1.5/4/5/6 %)
 *       • conservation-fonciere → ANCFCC barème
 *       • notaire              → honoraires dégressifs + plancher + TVA 10%
 *   - Soft fees (timbres, frais de dossier) are modelled as RANGES, not
 *     point estimates, because the real-world variance between études
 *     notariales is material (~700-1,800 MAD).
 *   - Inputs that signal a complex case (commercial property, mortgage
 *     > threshold, new-construction TVA exposure, foreign buyer, unknown
 *     property type) trigger red zones and a lawyer-handoff CTA.
 *   - No PII fields. No name, no email, no employer identity. Just the
 *     facts of the transaction.
 *   - Outputs include FULL citation trail per line so the PDF passport
 *     can render a Sources page automatically.
 */

import type { LegalAnchor } from '../legal-anchors';

/* ─── Inputs ─────────────────────────────────────────────────────────── */

/**
 * Property classification — drives the registration-tax rate (CGI Art. 133)
 * resolution and a few red zones (commercial, unknown).
 *
 *   - logement_social   → 1.5% (≤ 300,000 MAD VAT-inclusive, surface
 *                         50-80 m², 1ère acquisition au sens de la loi 27-90)
 *   - logement_standard → 4%   (immeubles bâtis à usage d'habitation)
 *   - terrain           → 5%   (terrains nus / urbains non bâtis)
 *   - commercial        → 6%   (locaux à usage commercial / industriel /
 *                         professionnel; surfaces a red zone — administration
 *                         often requalifies marginal cases)
 *   - unknown           → blocks the calc (red zone)
 */
export type PropertyType =
  | 'logement_social'
  | 'logement_standard'
  | 'terrain'
  | 'commercial'
  | 'unknown';

/** Supported UI languages — mirrors the severance calculator. */
export type NotaryLang = 'fr' | 'ar' | 'en';

export interface NotaryInputs {
  /** Property value in MAD (prix déclaré ou valeur vénale, la plus élevée). */
  propertyValue: number;

  /** Property classification — see PropertyType for rate mapping. */
  propertyType: PropertyType;

  /**
   * Is this a new construction (VEFA / promotion immobilière) sold under
   * the TVA regime ? If true, the registration-tax base may differ and a
   * red zone is surfaced for lawyer review.
   */
  isNewConstruction: boolean;

  /**
   * Amount of mortgage in MAD ; 0 means cash purchase. When > 0 the
   * Conservation Foncière hypothèque-inscription duty (1%) applies on top
   * of the standard 1.5% mutation duty.
   */
  mortgageAmount: number;

  /**
   * Optional region (Casa, Rabat, Tanger, Marrakech, …). Reserved for
   * future regional adjustments (currently no regional variance in the
   * national barème; preserved for forward-compat).
   */
  region?: string;

  /** UI language — used to render the right red-zone copy. */
  lang: NotaryLang;
}

/* ─── Outputs — fee components ───────────────────────────────────────── */

/**
 * Droits d'enregistrement — CGI Art. 133 proportional duty paid to DGI.
 */
export interface DroitsEnregistrementBreakdown {
  rate: number;             // 0.015 / 0.04 / 0.05 / 0.06
  anchor: LegalAnchor;      // the legal anchor that resolved this rate
  amount: number;           // propertyValue × rate
}

/**
 * Conservation Foncière — ANCFCC mutation duty (1.5%) + droit fixe (150 MAD).
 */
export interface ConservationFonciereBreakdown {
  rate: number;             // 0.015
  fixedFee: number;         // 150 MAD per parcel
  totalAmount: number;      // (propertyValue × rate) + fixedFee
  anchors: LegalAnchor[];   // [rate anchor, fixed-fee anchor]
}

/**
 * One slice of the dégressif honoraires walk — mirrors the severance
 * bracket-detail shape so the PDF passport can render a uniform table.
 */
export interface HonorairesBracketWalkEntry {
  slice: '0-250k' | '250k-500k' | '500k-1M' | '1M+';
  rate: number;             // 0.015 / 0.0125 / 0.01 / 0.0075
  sliceAmount: number;      // portion of propertyValue inside this slice
  contribution: number;     // sliceAmount × rate
  anchor: LegalAnchor;      // the BracketAnchor for this slice
}

/**
 * Honoraires de notaire — full dégressif walk + 2,000 MAD minimum + TVA 10%.
 */
export interface HonorairesBreakdown {
  bracketWalk: HonorairesBracketWalkEntry[];
  rawTotal: number;         // sum of bracket contributions (BEFORE minimum)
  totalHT: number;          // max(rawTotal, 2000 MAD)
  minimumApplied: boolean;  // true if the 2,000 floor lifted totalHT
  tvaRate: number;          // 0.10
  tva: number;              // totalHT × tvaRate
  totalTTC: number;         // totalHT + tva
  anchors: LegalAnchor[];   // [bracket anchors used, minimum anchor, tva anchor]
}

/**
 * Soft fees — modeled as a fourchette because real-world variance between
 * études is material. Includes timbres fiscaux, copies, certificats,
 * frais de dossier and similar petty disbursements.
 */
export interface TimbresEtDiversBreakdown {
  amountLow: number;        // typical floor (≈ 700 MAD)
  amountHigh: number;       // typical ceiling (≈ 1,800 MAD)
  note: string;             // explainer (FR) — surfaced in passport
}

/**
 * Mortgage-inscription duty (ANCFCC) — applies only when mortgageAmount > 0.
 */
export interface HypothequeBreakdown {
  applicable: boolean;      // false when mortgageAmount === 0
  rate: number;             // 0.01
  fixedFee: number;         // ≈ 200 MAD admin fee
  amount: number;           // (mortgage × rate) + fixedFee
  rateAnchor: LegalAnchor;  // 1% rate anchor
  fixedFeeAnchor: LegalAnchor; // 200 MAD admin-fee anchor
}

/* ─── Red zones (mirror severance pattern) ──────────────────────────── */

export type NotaryRedZoneCode =
  | 'PROPERTY_TYPE_UNKNOWN'              // block — can't resolve droits rate
  | 'VERY_HIGH_VALUE'                    // warn — lead-gen handoff CTA
  | 'COMMERCIAL_PROPERTY'                // warn — admin fiscale often requalifies
  | 'FOREIGN_BUYER'                      // warn — currency control + Office des Changes
  | 'NEW_CONSTRUCTION_TVA_COMPLEXITY'    // warn — VEFA / promotion regime
  | 'MORTGAGE_LARGE_THRESHOLD';          // warn — mortgage > 500k complexity

export interface NotaryRedZone {
  code: NotaryRedZoneCode;
  severity: 'block' | 'warn';
  titleFr: string;
  titleAr: string;
  titleEn: string;
  explainerFr: string;
  explainerAr: string;
  explainerEn: string;
  recommendationFr: string;
  recommendationAr: string;
  recommendationEn: string;
  /** Anchor(s) cited in the explainer — for the Sources block. */
  citationAnchors: LegalAnchor[];
}

/* ─── Combined breakdown ────────────────────────────────────────────── */

export interface NotaryBreakdown {
  // Inputs echo (no PII)
  propertyValue: number;
  propertyType: PropertyType;

  // Sub-blocks
  droitsEnregistrement: DroitsEnregistrementBreakdown;
  conservationFonciere: ConservationFonciereBreakdown;
  honoraires: HonorairesBreakdown;
  timbresEtDivers: TimbresEtDiversBreakdown;
  hypotheque: HypothequeBreakdown;

  // Totals
  /**
   * Sum of all deterministic line items :
   *   droits + conservationFonciere.total + honoraires.totalTTC
   *   + timbres.midpoint + hypotheque.amount (if applicable)
   */
  total: number;
  /**
   * Lower bound including the timbres floor instead of the midpoint —
   * used to render a "fourchette" on the passport ("entre X et Y MAD").
   */
  totalLow: number;
  /** Upper bound including the timbres ceiling. */
  totalHigh: number;
  /** Total expressed as a percentage of propertyValue (defensive UX figure). */
  totalAsPctOfValue: number;

  // Provenance
  citations: LegalAnchor[];
  redZones: NotaryRedZone[];
}

/* ─── Passport (full citation-backed artifact) ───────────────────────── */

export interface NotaryPassport {
  /** Calculator version baked into the result for forward-compat. */
  version: string;
  /** ISO timestamp when generated. */
  generatedAt: string;
  /** Rates edition (e.g. "2026" — for the Sources page header). */
  ratesEdition: string;
  /** Effective-from / effective-to range for the rates used. */
  effectiveRange: {
    from: string;          // earliest effectiveFrom across cited anchors
    to: string | null;     // earliest effectiveTo, or null if all open-ended
  };

  /** Inputs summary (no PII). */
  inputsSummary: {
    propertyValue: number;
    propertyType: PropertyType;
    isNewConstruction: boolean;
    mortgageAmount: number;
    region?: string;
  };

  /** True if any redZone is severity='block'. */
  isBlocked: boolean;

  /** Null when isBlocked is true (we don't compute optimistic numbers). */
  calculation: NotaryBreakdown | null;

  /** Human-readable assumptions baked into the calc. */
  assumptions: string[];

  /** Things the user should verify with the notaire / banque. */
  warnings: string[];

  /** Full deduplicated list of cited anchors for the Sources page. */
  citations: LegalAnchor[];

  /** Suggested questions the user should ask their notaire. */
  questionsForNotary: string[];

  /** Privacy + disclaimer (rendered in PDF footer). */
  privacyNotice: string;
  disclaimer: string;
}
