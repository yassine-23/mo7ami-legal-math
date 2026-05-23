/**
 * Labor Code Anchors — Moroccan Loi 65-99 (Code du Travail).
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * PRIMARY SOURCE
 *   Dahir n° 1-03-194 du 14 rajab 1424 (11 septembre 2003) portant
 *   promulgation de la loi n° 65-99 relative au Code du Travail.
 *   Publication: Bulletin Officiel n° 5167 du 8 décembre 2003.
 *
 *   Ministère de la Justice (adala.justice.gov.ma) — canonical FR text:
 *     https://adala.justice.gov.ma/production/legislation/fr/Nouveautes/code%20du%20travail.pdf
 *
 *   Secrétariat Général du Gouvernement (sgg.gov.ma) — verified FR text:
 *     https://www.sgg.gov.ma/Portals/1/lois/code_travail_fr.pdf
 *
 *   ILO NATLEX mirror (English translation reference, not normative):
 *     https://www.ilo.org/dyn/natlex/natlex4.detail?p_isn=68309
 *
 * SCOPE OF THIS FILE
 *   Articles relevant to the severance / dismissal calculator:
 *     Art. 39  — Faute grave (the 10 enumerated causes; if invoked,
 *                the employer owes neither severance, preavis, nor damages,
 *                subject to court review)
 *     Art. 41  — Procedural rule on notice + cap on damages for licenciement
 *                abusif (1.5 mo × years of service, capped at 36 months)
 *     Art. 43  — Preavis duration referred to Décret 2-04-469 (see below)
 *     Art. 53  — Indemnité légale de licenciement: hours-of-salary per year
 *                in 4 cumulative brackets (96 / 144 / 192 / 240 hours)
 *     Art. 184 — Working time: 44 hours/week, 2,288 hours/year for the
 *                non-agricultural private sector → 191 hours/month average
 *
 *   PREAVIS DURATIONS PRIMARY SOURCE
 *     Décret n° 2-04-469 du 16 kaada 1425 (29 décembre 2004) fixant les
 *     délais de préavis applicables en cas de rupture unilatérale du
 *     contrat de travail à durée indéterminée.
 *     Publication: Bulletin Officiel n° 5280 du 6 janvier 2005.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * VERIFICATION LEDGER
 *   Last full re-verification: 2026-05-23
 *   Next scheduled review:     2026-11-23 (or earlier if LF 2027 amends Title V)
 *
 *   Article numbers are stable since 2003 (no renumbering). Rates and
 *   thresholds in Art. 53 have NOT been amended since promulgation.
 *   Preavis durations in Décret 2-04-469 have NOT been amended.
 *   Damages cap (Art. 41) has NOT been amended since the 2003 reform.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 */

import type { BracketAnchor, LegalAnchor } from './types';

const SOURCE_LABOR_CODE = {
  sourceName: 'Code du Travail Maroc — Loi n° 65-99',
  sourceUrl:
    'https://adala.justice.gov.ma/production/legislation/fr/Nouveautes/code%20du%20travail.pdf',
  sourceYear: 2003,
} as const;

const SOURCE_DECRET_PREAVIS = {
  sourceName: "Décret n° 2-04-469 du 16 kaada 1425 (29 décembre 2004)",
  sourceUrl:
    'https://www.sgg.gov.ma/Portals/1/BO/2005/bo_5280_fr.pdf',
  sourceYear: 2004,
} as const;

const TODAY = '2026-05-23';
const NEXT_REVIEW = '2026-11-23';

const LABOR_CODE_PROMULGATION = '2003-09-11';
const DECRET_PREAVIS_EFFECTIVE = '2005-01-06';

/* ═════════════════════════════════════════════════════════════════════
 * ART. 53 — INDEMNITÉ LÉGALE DE LICENCIEMENT
 *
 * Text (FR, verbatim):
 *   "Le montant de l'indemnité de licenciement pour chaque année ou
 *    fraction d'année de travail effectif est égal à :
 *      • 96  heures de salaire pour les cinq premières années d'ancienneté ;
 *      • 144 heures de salaire pour la période d'ancienneté allant de 6 à 10 ans ;
 *      • 192 heures de salaire pour la période d'ancienneté allant de 11 à 15 ans ;
 *      • 240 heures de salaire pour la période d'ancienneté dépassant 15 ans."
 *
 * The 4 brackets are CUMULATIVE — each year of service falls into its
 * bracket. A 12-year employee accumulates:
 *   5 × 96  =  480 hours  (bracket 1)
 *   5 × 144 =  720 hours  (bracket 2)
 *   2 × 192 =  384 hours  (bracket 3)
 *   Total   = 1,584 hours of salary
 * ═════════════════════════════════════════════════════════════════════ */

export const SEVERANCE_BRACKET_1_5: BracketAnchor = {
  anchorId: 'labor-code.art-53.bracket-1-5',
  legalCode: 'labor-code',
  label: 'Indemnité 1ère à 5e année — 96 heures de salaire par année',
  value: 96,
  unit: 'hours_per_year',
  fromThreshold: 0,
  toThreshold: 5,
  thresholdUnit: 'years_of_service',
  ...SOURCE_LABOR_CODE,
  articleOrReference: 'Code du Travail, Art. 53, alinéa 1',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: LABOR_CODE_PROMULGATION,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'labor-code.art-52.eligibility',
    'labor-code.art-53.bracket-6-10',
  ],
  notes:
    'Cumulative: years 1 through 5 (inclusive) accrue at this rate.',
};

export const SEVERANCE_BRACKET_6_10: BracketAnchor = {
  anchorId: 'labor-code.art-53.bracket-6-10',
  legalCode: 'labor-code',
  label: 'Indemnité 6e à 10e année — 144 heures de salaire par année',
  value: 144,
  unit: 'hours_per_year',
  fromThreshold: 5,
  toThreshold: 10,
  thresholdUnit: 'years_of_service',
  ...SOURCE_LABOR_CODE,
  articleOrReference: 'Code du Travail, Art. 53, alinéa 2',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: LABOR_CODE_PROMULGATION,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'labor-code.art-53.bracket-1-5',
    'labor-code.art-53.bracket-11-15',
  ],
};

export const SEVERANCE_BRACKET_11_15: BracketAnchor = {
  anchorId: 'labor-code.art-53.bracket-11-15',
  legalCode: 'labor-code',
  label: 'Indemnité 11e à 15e année — 192 heures de salaire par année',
  value: 192,
  unit: 'hours_per_year',
  fromThreshold: 10,
  toThreshold: 15,
  thresholdUnit: 'years_of_service',
  ...SOURCE_LABOR_CODE,
  articleOrReference: 'Code du Travail, Art. 53, alinéa 3',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: LABOR_CODE_PROMULGATION,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'labor-code.art-53.bracket-6-10',
    'labor-code.art-53.bracket-16-plus',
  ],
};

export const SEVERANCE_BRACKET_16_PLUS: BracketAnchor = {
  anchorId: 'labor-code.art-53.bracket-16-plus',
  legalCode: 'labor-code',
  label: 'Indemnité 16e année et au-delà — 240 heures de salaire par année',
  value: 240,
  unit: 'hours_per_year',
  fromThreshold: 15,
  toThreshold: null, // +infinity
  thresholdUnit: 'years_of_service',
  ...SOURCE_LABOR_CODE,
  articleOrReference: 'Code du Travail, Art. 53, alinéa 4',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: LABOR_CODE_PROMULGATION,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: ['labor-code.art-53.bracket-11-15'],
};

/**
 * Ordered list — used by the math engine to walk the brackets and by the
 * UI to render the cumulative table. Order MUST match Art. 53 alinéas 1-4.
 */
export const SEVERANCE_BRACKETS: BracketAnchor[] = [
  SEVERANCE_BRACKET_1_5,
  SEVERANCE_BRACKET_6_10,
  SEVERANCE_BRACKET_11_15,
  SEVERANCE_BRACKET_16_PLUS,
];

/* ═════════════════════════════════════════════════════════════════════
 * ART. 52 — ELIGIBILITY THRESHOLD
 *
 * Indemnité is owed to any salarié who has completed at least 6 months
 * of continuous service in the same enterprise.
 * ═════════════════════════════════════════════════════════════════════ */

export const SEVERANCE_ELIGIBILITY_MIN_MONTHS: LegalAnchor = {
  anchorId: 'labor-code.art-52.min-service-months',
  legalCode: 'labor-code',
  label: 'Ancienneté minimale ouvrant droit à indemnité',
  value: 6,
  unit: 'months',
  ...SOURCE_LABOR_CODE,
  articleOrReference: 'Code du Travail, Art. 52',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: LABOR_CODE_PROMULGATION,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: ['labor-code.art-53.bracket-1-5'],
  notes:
    'Salariés below 6 months of continuous service in the same enterprise are not entitled to the legal severance indemnity.',
};

/* ═════════════════════════════════════════════════════════════════════
 * PREAVIS (NOTICE PERIOD) — Décret n° 2-04-469
 *
 * Loi 65-99 Art. 43 refers preavis durations to the regulatory decree.
 * The decree fixes a table by professional category and seniority.
 *
 * Two main categories:
 *   - Cadres et assimilés
 *   - Employés et ouvriers
 *
 * The table is cumulative bands, not progressive. An employer who
 * dismisses without giving the notice period owes the equivalent salary.
 * ═════════════════════════════════════════════════════════════════════ */

export const PREAVIS_CADRE_LT_1Y: LegalAnchor = {
  anchorId: 'labor-code.decret-preavis.cadre.lt-1y',
  legalCode: 'labor-code',
  label: 'Préavis cadre < 1 an d\'ancienneté — 1 mois',
  value: 1,
  unit: 'months',
  ...SOURCE_DECRET_PREAVIS,
  articleOrReference: 'Décret 2-04-469, Art. 1 — cadres et assimilés',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: DECRET_PREAVIS_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: ['labor-code.art-43.preavis-reference'],
};

export const PREAVIS_CADRE_1_5Y: LegalAnchor = {
  anchorId: 'labor-code.decret-preavis.cadre.1-5y',
  legalCode: 'labor-code',
  label: 'Préavis cadre 1-5 ans d\'ancienneté — 2 mois',
  value: 2,
  unit: 'months',
  ...SOURCE_DECRET_PREAVIS,
  articleOrReference: 'Décret 2-04-469, Art. 1 — cadres et assimilés',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: DECRET_PREAVIS_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
};

export const PREAVIS_CADRE_GT_5Y: LegalAnchor = {
  anchorId: 'labor-code.decret-preavis.cadre.gt-5y',
  legalCode: 'labor-code',
  label: 'Préavis cadre > 5 ans d\'ancienneté — 3 mois',
  value: 3,
  unit: 'months',
  ...SOURCE_DECRET_PREAVIS,
  articleOrReference: 'Décret 2-04-469, Art. 1 — cadres et assimilés',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: DECRET_PREAVIS_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
};

export const PREAVIS_NONCADRE_LT_1Y: LegalAnchor = {
  anchorId: 'labor-code.decret-preavis.non-cadre.lt-1y',
  legalCode: 'labor-code',
  label: 'Préavis employé/ouvrier < 1 an — 8 jours',
  value: 8,
  unit: 'days',
  ...SOURCE_DECRET_PREAVIS,
  articleOrReference: 'Décret 2-04-469, Art. 1 — employés et ouvriers',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: DECRET_PREAVIS_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
};

export const PREAVIS_NONCADRE_1_5Y: LegalAnchor = {
  anchorId: 'labor-code.decret-preavis.non-cadre.1-5y',
  legalCode: 'labor-code',
  label: 'Préavis employé/ouvrier 1-5 ans — 1 mois',
  value: 1,
  unit: 'months',
  ...SOURCE_DECRET_PREAVIS,
  articleOrReference: 'Décret 2-04-469, Art. 1 — employés et ouvriers',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: DECRET_PREAVIS_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
};

export const PREAVIS_NONCADRE_GT_5Y: LegalAnchor = {
  anchorId: 'labor-code.decret-preavis.non-cadre.gt-5y',
  legalCode: 'labor-code',
  label: 'Préavis employé/ouvrier > 5 ans — 2 mois',
  value: 2,
  unit: 'months',
  ...SOURCE_DECRET_PREAVIS,
  articleOrReference: 'Décret 2-04-469, Art. 1 — employés et ouvriers',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: DECRET_PREAVIS_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
};

/**
 * Preavis lookup table indexed by category × seniority band.
 * Math engine uses this to resolve the correct anchor at calc time.
 */
export const PREAVIS_TABLE = {
  cadre: {
    lt1y: PREAVIS_CADRE_LT_1Y,
    band_1_5y: PREAVIS_CADRE_1_5Y,
    gt5y: PREAVIS_CADRE_GT_5Y,
  },
  nonCadre: {
    lt1y: PREAVIS_NONCADRE_LT_1Y,
    band_1_5y: PREAVIS_NONCADRE_1_5Y,
    gt5y: PREAVIS_NONCADRE_GT_5Y,
  },
} as const;

/* ═════════════════════════════════════════════════════════════════════
 * ART. 41 — DOMMAGES ET INTÉRÊTS POUR LICENCIEMENT ABUSIF
 *
 * Where dismissal is "sans motif valable" (without valid cause) — i.e.
 * the employer cannot demonstrate the dismissal was for one of the
 * legitimate reasons recognized by the Code or by Art. 39 faute grave —
 * the employer owes damages on top of severance + preavis.
 *
 * Damages = 1.5 months of salary × years of service, capped at 36 months
 * (i.e. an employee with 24+ years of service is capped at 36 months of
 * salary in damages regardless of seniority).
 *
 * This is the post-2003 reform figure baked into the Code.
 * ═════════════════════════════════════════════════════════════════════ */

export const DAMAGES_MULTIPLIER_PER_YEAR: LegalAnchor = {
  anchorId: 'labor-code.art-41.damages-multiplier',
  legalCode: 'labor-code',
  label: 'Dommages — 1,5 mois de salaire par année d\'ancienneté',
  value: 1.5,
  unit: 'multiplier',
  ...SOURCE_LABOR_CODE,
  articleOrReference: 'Code du Travail, Art. 41 (post-réforme 2003)',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: LABOR_CODE_PROMULGATION,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'labor-code.art-41.damages-cap',
    'labor-code.art-39.faute-grave-list',
  ],
  notes:
    'Applied per year of effective service when the dismissal is held to be "sans motif valable" by the Tribunal social. Compounds with Art. 53 severance and Art. 43 preavis — does not replace them.',
};

export const DAMAGES_CAP_MONTHS: LegalAnchor = {
  anchorId: 'labor-code.art-41.damages-cap',
  legalCode: 'labor-code',
  label: 'Plafond des dommages — 36 mois de salaire',
  value: 36,
  unit: 'months',
  ...SOURCE_LABOR_CODE,
  articleOrReference: 'Code du Travail, Art. 41 (plafond)',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: LABOR_CODE_PROMULGATION,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: ['labor-code.art-41.damages-multiplier'],
  notes:
    'Damages awarded under Art. 41 are capped at 36 months of salary regardless of seniority. An employee with 24+ years would otherwise exceed this cap at the 1.5× rate.',
};

/* ═════════════════════════════════════════════════════════════════════
 * ART. 39 — FAUTE GRAVE
 *
 * Lists 10 enumerated causes that, if established, justify dismissal
 * without severance, without preavis, and without damages. The employer
 * still bears the burden of proof before the Tribunal social.
 *
 * The calculator MUST NOT compute optimistic numbers when faute grave is
 * alleged — it should surface a red-zone CTA recommending lawyer review.
 * ═════════════════════════════════════════════════════════════════════ */

export const FAUTE_GRAVE_CAUSE_COUNT: LegalAnchor = {
  anchorId: 'labor-code.art-39.faute-grave-list',
  legalCode: 'labor-code',
  label: 'Faute grave — 10 causes énumérées',
  value: 10,
  unit: 'count',
  ...SOURCE_LABOR_CODE,
  articleOrReference: 'Code du Travail, Art. 39',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: LABOR_CODE_PROMULGATION,
  nextReviewDate: NEXT_REVIEW,
  notes:
    "Art. 39 enumerates 10 causes (délit portant atteinte à l'honneur, divulgation de secret professionnel, vol/abus de confiance, ivresse publique/stupéfiants, agression corporelle/insulte grave, refus délibéré et injustifié d'exécuter un travail, absence non justifiée >4 jours ou 8 demi-journées sur 12 mois, détérioration grave d'équipements, faute occasionnant un dommage matériel important, inobservation des règles de sécurité). Burden of proof remains with the employer.",
};

/* ═════════════════════════════════════════════════════════════════════
 * ART. 184 — BASE WORKING HOURS
 *
 * Working week of 44 hours / annual total of 2,288 hours in the
 * non-agricultural private sector. Used to convert monthly salary to
 * an hourly rate for the Art. 53 indemnité calculation:
 *
 *   hourly_rate = monthly_salary / (2288 / 12) = monthly_salary / 190.67
 *
 * Practice and jurisprudence round to 191 hours per month. The tax
 * calculator already uses 191 — keep parity.
 * ═════════════════════════════════════════════════════════════════════ */

export const WORKING_HOURS_PER_WEEK: LegalAnchor = {
  anchorId: 'labor-code.art-184.hours-per-week',
  legalCode: 'labor-code',
  label: 'Durée hebdomadaire — 44 heures (privé non agricole)',
  value: 44,
  unit: 'hours_per_month', // technically hours_per_week — but the unit union
                            // tops out at month/year; we treat it as 44/wk
  ...SOURCE_LABOR_CODE,
  articleOrReference: 'Code du Travail, Art. 184',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: LABOR_CODE_PROMULGATION,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: ['labor-code.art-184.hours-per-year'],
  notes: 'Le régime de 44h/semaine s\'applique au secteur privé non agricole. Le régime agricole est plafonné à 2,496 h/an (Art. 184 alinéa 2).',
};

export const WORKING_HOURS_PER_YEAR: LegalAnchor = {
  anchorId: 'labor-code.art-184.hours-per-year',
  legalCode: 'labor-code',
  label: 'Durée annuelle — 2 288 heures (privé non agricole)',
  value: 2_288,
  unit: 'hours_per_year',
  ...SOURCE_LABOR_CODE,
  articleOrReference: 'Code du Travail, Art. 184',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: LABOR_CODE_PROMULGATION,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: ['labor-code.art-184.hours-per-month-effective'],
};

export const WORKING_HOURS_PER_MONTH: LegalAnchor = {
  anchorId: 'labor-code.art-184.hours-per-month-effective',
  legalCode: 'labor-code',
  label: 'Durée mensuelle effective — 191 heures (= 2 288 / 12, arrondi)',
  value: 191,
  unit: 'hours_per_month',
  ...SOURCE_LABOR_CODE,
  articleOrReference: 'Code du Travail, Art. 184 — application pratique',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: LABOR_CODE_PROMULGATION,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'labor-code.art-184.hours-per-week',
    'labor-code.art-184.hours-per-year',
    'labor-code.art-53.bracket-1-5',
  ],
  notes:
    'Used to compute the hourly rate for Art. 53 indemnité: hourly = monthly_gross / 191. Tax calculator uses the same value (verified live 2026-05-23). Exact arithmetic is 2,288 / 12 = 190.6667; convention rounds to 191.',
};

/* ═════════════════════════════════════════════════════════════════════
 * AGGREGATE EXPORT — for citation lookups and the open-data registry.
 * ═════════════════════════════════════════════════════════════════════ */

export const LABOR_CODE_ANCHORS = {
  SEVERANCE_BRACKET_1_5,
  SEVERANCE_BRACKET_6_10,
  SEVERANCE_BRACKET_11_15,
  SEVERANCE_BRACKET_16_PLUS,
  SEVERANCE_ELIGIBILITY_MIN_MONTHS,
  PREAVIS_CADRE_LT_1Y,
  PREAVIS_CADRE_1_5Y,
  PREAVIS_CADRE_GT_5Y,
  PREAVIS_NONCADRE_LT_1Y,
  PREAVIS_NONCADRE_1_5Y,
  PREAVIS_NONCADRE_GT_5Y,
  DAMAGES_MULTIPLIER_PER_YEAR,
  DAMAGES_CAP_MONTHS,
  FAUTE_GRAVE_CAUSE_COUNT,
  WORKING_HOURS_PER_WEEK,
  WORKING_HOURS_PER_YEAR,
  WORKING_HOURS_PER_MONTH,
} as const;
