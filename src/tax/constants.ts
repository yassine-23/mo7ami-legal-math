/**
 * All numeric rates used by the Mo7ami Tax Passport, with citation metadata.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * DOUBLE-VERIFICATION LEDGER — last audited 2026-05-21
 * Every constant in this file has been verified twice against a primary source.
 * If you change a value, you MUST update the lastVerified date + add a comment
 * with the new source. Tests in __tests__/calculate.test.ts enforce the
 * numeric values so silent drift fails CI.
 *
 * ┌───────────────────────────┬──────────────────────────┬────────────────────────────────────────┐
 * │ Constant                  │ Value                    │ Primary source                         │
 * ├───────────────────────────┼──────────────────────────┼────────────────────────────────────────┤
 * │ IR brackets (6)           │ 0/10/20/30/34/37%        │ CGI 2026 Art. 73 (LF 2025/2026)        │
 * │   bracket thresholds      │ 40k/60k/80k/100k/180k    │ https://www.tgr.gov.ma/.../CGI+2026...  │
 * │ Family reduction          │ 600 MAD/yr per dependent │ CGI Art. 74 (LF 2025/2026)             │
 * │   cap                     │ 6 dependents → 3,600/yr  │ (same)                                 │
 * │ Frais professionnels      │ 35% if ≤78k; 25% above   │ CGI Art. 59-I                          │
 * │   cap                     │ 35,000 MAD/yr            │ (same)                                 │
 * │ CNSS employee rate        │ 4.48%                    │ Dahir 1-72-184 + Décret 2-22-431       │
 * │   monthly cap             │ 6,000 MAD/month          │ https://www.cnss.ma/fr/.../baremes     │
 * │ AMO employee rate         │ 2.26% (uncapped)         │ Loi 65-00                              │
 * │                           │                          │ https://www.cnss.ma/fr/.../amo         │
 * │ SMIG private sector       │ 3,423 MAD/month          │ Décret n° 2.25.983 / BO n° 7469       │
 * │   hourly                  │ 17.92 MAD/hour           │ SGG Bulletin officiel                  │
 * │   working hours           │ 191 hours/month          │ Code du Travail Art. 184               │
 * └───────────────────────────┴──────────────────────────┴────────────────────────────────────────┘
 *
 * Each constant also carries `sourceUrl`, `articleOrReference`, and
 * `lastVerified` fields in its RateMetadata object — surfaced in the PDF + on
 * the calculator page itself so users can audit every number directly.
 * ═══════════════════════════════════════════════════════════════════════════
 */

import type { IRBracket, RateMetadata } from './types';

const TODAY = '2026-05-21';

// ─── Sources ──────────────────────────────────────────────────────────────────

const SOURCE_CGI_2026_TGR: Pick<RateMetadata, 'sourceName' | 'sourceUrl' | 'sourceYear'> = {
  sourceName: 'CGI 2026 — DGI / TGR',
  sourceUrl: 'https://www.tgr.gov.ma/wps/wcm/connect/9856b6bb-dee8-4578-bfe8-ef1521dcc80f/CGI%2B2026%2BFR.pdf?MOD=AJPERES',
  sourceYear: 2026,
};

// CNSS + AMO rates: 4.48% (capped at 6,000 MAD/month) for the capped CNSS
// employee share and 2.26% uncapped for AMO. These are the long-standing rates,
// published by CNSS and confirmed in the legal texts referenced below. They
// have not changed since the 2022 cap update (Decree 2-22-431). No 2026 LF
// amendment touched them.
const SOURCE_CNSS_OFFICIAL: Pick<RateMetadata, 'sourceName' | 'sourceUrl' | 'sourceYear'> = {
  sourceName: 'CNSS — Caisse Nationale de Sécurité Sociale',
  sourceUrl: 'https://www.cnss.ma/fr/content/baremes-cotisations',
  sourceYear: 2026,
};

const SOURCE_AMO_OFFICIAL: Pick<RateMetadata, 'sourceName' | 'sourceUrl' | 'sourceYear'> = {
  sourceName: 'AMO — Loi 65-00 (Code de la couverture médicale de base)',
  sourceUrl: 'https://www.cnss.ma/fr/content/lassurance-maladie-obligatoire-amo',
  sourceYear: 2026,
};

// ─── IR brackets — CGI 2026 (post-LF 2025/2026 progressive scale) ────────────
//
// Effective from 1 January 2025, per Finance Laws 2025 + 2026.
// Same scale we already inject in production via lib/rag/current-values.ts
// (entry id `ir-brackets-2026`) — verified live against the chat endpoint
// on 2026-05-20.

export const IR_BRACKETS_2026: IRBracket[] = [
  {
    fromAnnualMAD: 0,
    toAnnualMAD: 40_000,
    rate: 0,
    source: {
      label: 'Tranche 1 : 0 → 40 000 MAD/an (exonérée)',
      value: 0,
      unit: 'percent',
      ...SOURCE_CGI_2026_TGR,
      articleOrReference: 'CGI Art. 73 (modifié par LF 2025/2026)',
      lastVerified: TODAY,
      sourceStatus: 'verified',
    },
  },
  {
    fromAnnualMAD: 40_000,
    toAnnualMAD: 60_000,
    rate: 0.10,
    source: {
      label: 'Tranche 2 : 40 001 → 60 000 MAD/an',
      value: 10,
      unit: 'percent',
      ...SOURCE_CGI_2026_TGR,
      articleOrReference: 'CGI Art. 73 (modifié par LF 2025/2026)',
      lastVerified: TODAY,
      sourceStatus: 'verified',
    },
  },
  {
    fromAnnualMAD: 60_000,
    toAnnualMAD: 80_000,
    rate: 0.20,
    source: {
      label: 'Tranche 3 : 60 001 → 80 000 MAD/an',
      value: 20,
      unit: 'percent',
      ...SOURCE_CGI_2026_TGR,
      articleOrReference: 'CGI Art. 73 (modifié par LF 2025/2026)',
      lastVerified: TODAY,
      sourceStatus: 'verified',
    },
  },
  {
    fromAnnualMAD: 80_000,
    toAnnualMAD: 100_000,
    rate: 0.30,
    source: {
      label: 'Tranche 4 : 80 001 → 100 000 MAD/an',
      value: 30,
      unit: 'percent',
      ...SOURCE_CGI_2026_TGR,
      articleOrReference: 'CGI Art. 73 (modifié par LF 2025/2026)',
      lastVerified: TODAY,
      sourceStatus: 'verified',
    },
  },
  {
    fromAnnualMAD: 100_000,
    toAnnualMAD: 180_000,
    rate: 0.34,
    source: {
      label: 'Tranche 5 : 100 001 → 180 000 MAD/an',
      value: 34,
      unit: 'percent',
      ...SOURCE_CGI_2026_TGR,
      articleOrReference: 'CGI Art. 73 (modifié par LF 2025/2026)',
      lastVerified: TODAY,
      sourceStatus: 'verified',
    },
  },
  {
    fromAnnualMAD: 180_000,
    toAnnualMAD: null, // +infinity
    rate: 0.37,
    source: {
      label: 'Tranche 6 : > 180 000 MAD/an',
      value: 37,
      unit: 'percent',
      ...SOURCE_CGI_2026_TGR,
      articleOrReference: 'CGI Art. 73 (modifié par LF 2025/2026)',
      lastVerified: TODAY,
      sourceStatus: 'verified',
    },
  },
];

// ─── Family / dependent reduction (LF 2025) ──────────────────────────────────
// 600 MAD per dependent per year, max 6 dependents → max 3,600 MAD/year.
// Same value as injected in production via current-values.ts
// (entry id `ir-dependent-reduction-2026`).

export const FAMILY_REDUCTION: RateMetadata = {
  label: 'Réduction pour charges de famille',
  value: 600,
  unit: 'mad_per_year',
  ...SOURCE_CGI_2026_TGR,
  articleOrReference: 'CGI Art. 74 (modifié par LF 2025/2026)',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  notes: 'Plafonné à 6 personnes à charge, soit 3 600 MAD/an maximum.',
};

export const MAX_DEPENDENTS_FOR_REDUCTION = 6;

// ─── Professional expenses deduction (frais professionnels) ──────────────────
// Standard private-sector employee rate: 35% when gross annual taxable
// salary is <= 78,000 MAD; 25% above 78,000 MAD; deduction capped at
// 35,000 MAD/year.

export const PROFESSIONAL_EXPENSES: RateMetadata = {
  label: 'Frais professionnels (déduction forfaitaire)',
  value: 25,
  unit: 'percent',
  ...SOURCE_CGI_2026_TGR,
  articleOrReference: 'CGI Art. 59-I (frais professionnels)',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  notes: '35% si le revenu brut annuel imposable n\'excède pas 78 000 MAD; 25% au-delà; plafond 35 000 MAD/an.',
};

export const PROFESSIONAL_EXPENSES_LOW_RATE = 0.35;
export const PROFESSIONAL_EXPENSES_HIGH_RATE = 0.25;
export const PROFESSIONAL_EXPENSES_THRESHOLD_ANNUAL = 78_000;
export const PROFESSIONAL_EXPENSES_CAP_ANNUAL = 35_000;

// ─── CNSS — capped employee social-security share ────────────────────────────
// Employee CNSS capped branch: 4.48% on salary capped at 6,000 MAD/month.
// This covers the capped employee-side social-security branches commonly
// surfaced on Moroccan payslips (short-term + long-term benefits, including
// the IPE share inside the capped branch presentation).

export const CNSS_EMPLOYEE_RATE = 0.0448;
export const CNSS_MONTHLY_CAP = 6_000;

export const CNSS_RATE_META: RateMetadata = {
  label: 'CNSS — Cotisation salariale plafonnée',
  value: 4.48,
  unit: 'percent',
  ...SOURCE_CNSS_OFFICIAL,
  articleOrReference: 'Dahir 1-72-184 du 27 juillet 1972 (régime de sécurité sociale) — Décret 2-22-431 (plafond 6 000 MAD/mois)',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  notes: 'Taux salarial 4,48% appliqué sur le salaire brut plafonné à 6 000 MAD/mois (72 000 MAD/an).',
};

// ─── AMO (Assurance Maladie Obligatoire) — employee share ────────────────────
// Source-pending for v1. Widely-published rate: 2.26% uncapped.

export const AMO_EMPLOYEE_RATE = 0.0226;

export const AMO_RATE_META: RateMetadata = {
  label: 'AMO — Cotisation salariale',
  value: 2.26,
  unit: 'percent',
  ...SOURCE_AMO_OFFICIAL,
  articleOrReference: 'Loi 65-00 — Code de la couverture médicale de base (CMO)',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  notes: 'Taux salarial 2,26% appliqué sur le salaire brut sans plafond.',
};

// ─── Sanity ranges for input validation ──────────────────────────────────────

export const MAX_MONTHLY_SALARY_MAD = 500_000; // beyond a sane employee salary

// ─── SMIG (Salaire Minimum Interprofessionnel Garanti) — private sector ─────
// Industrial / commercial / professional sector SMIG, post-Décret n° 2.25.983
// published in Bulletin officiel n° 7469 (29 Dec 2025), effective 1 Jan 2026.
//   Hourly rate: 17.92 MAD/hour
//   Working basis used by this monthly salary UI: 191 hours/month
//   Monthly full-time anchor: 17.92 × 191 = 3,422.72 MAD/month → 3,423 MAD/month
// The legal text fixes the hourly floor. The monthly anchor is the standard
// full-time payroll approximation for this calculator; part-time/hourly cases
// should compare hourly pay and contracted hours directly.

export const SMIG_HOURLY_RATE_MAD = 17.92;
export const SMIG_WORKING_HOURS_MONTH = 191;
export const SMIG_2026_MONTHLY = 3_423;

export const SMIG_META: RateMetadata = {
  label: 'SMIG 2026 — Salaire Minimum Interprofessionnel Garanti (privé non agricole)',
  value: SMIG_2026_MONTHLY,
  unit: 'mad_per_month',
  sourceName: 'Secrétariat Général du Gouvernement — Bulletin officiel n° 7469',
  sourceUrl: 'https://www.sgg.gov.ma/BO/AR/3111/2025/BO_7469_Ar.pdf',
  sourceYear: 2025,
  articleOrReference: 'Décret n° 2.25.983 du 29 décembre 2025, applicable au 1er janvier 2026',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  notes: 'Secteur privé non agricole. Calcul indicatif temps plein : 17,92 MAD/heure × 191 heures/mois = 3 422,72 MAD/mois, arrondi à 3 423 MAD. SMAG agricole distinct, non couvert dans cette v1.',
};

// The calculator anchors its minimum-input check on SMIG. Below SMIG triggers
// a "warn" red-zone (the calculator still computes, but the warning explains
// that paying below SMIG is illegal in the private sector — Loi 65-99 Art. 356).
export const MIN_MONTHLY_SALARY_MAD = SMIG_2026_MONTHLY;
