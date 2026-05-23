/**
 * Code Général des Impôts (CGI) — Anchors directly relevant to other
 * calculators (currently severance). The full CGI refactor (lifting the
 * tax-calc IR brackets, CNSS rates, frais professionnels caps, etc. from
 * `lib/case-passport/tax/constants.ts` into here) will land in a
 * follow-up commit so the diff stays surgical.
 *
 * PRIMARY SOURCE
 *   Code Général des Impôts 2026 — DGI / TGR official compilation
 *   https://www.tgr.gov.ma/wps/wcm/connect/9856b6bb-dee8-4578-bfe8-ef1521dcc80f/CGI%2B2026%2BFR.pdf
 *
 *   Loi de Finances 2025 + 2026 amendments incorporated.
 *
 * VERIFICATION LEDGER
 *   Last full re-verification: 2026-05-23
 *   Next scheduled review:     2026-11-23 (before LF 2027 vote)
 */

import type { LegalAnchor } from './types';

const SOURCE_CGI_2026 = {
  sourceName: 'CGI 2026 — DGI / TGR',
  sourceUrl:
    'https://www.tgr.gov.ma/wps/wcm/connect/9856b6bb-dee8-4578-bfe8-ef1521dcc80f/CGI%2B2026%2BFR.pdf',
  sourceYear: 2026,
} as const;

const TODAY = '2026-05-23';
const NEXT_REVIEW = '2026-11-23';
const CGI_EFFECTIVE_FROM = '2026-01-01'; // LF 2026 effective date

/* ═════════════════════════════════════════════════════════════════════
 * ART. 57-7° — EXEMPTION IR DES INDEMNITÉS DE LICENCIEMENT
 *
 * Text (verbatim):
 *   "Sont exonérées de l'impôt sur le revenu : (...)
 *    7°) les indemnités de licenciement, de départ volontaire et toutes
 *    indemnités pour dommages et intérêts accordées en cas de
 *    licenciement, dans la limite d'un montant cumulé de 1.000.000 de
 *    dirhams."
 *
 * SIGNIFICANCE:
 *   The Mo7ami Severance Passport surfaces this exemption as a first-class
 *   output line. Most users (and most online calculators) miss it. Severance
 *   + damages aggregated up to 1,000,000 MAD are EXEMPT from income tax.
 *   Amounts above that cumulative cap are subject to IR via the standard
 *   progressive scale.
 *
 *   This is one of the most under-known clauses in Moroccan tax law and
 *   one of the strongest reasons users will share the Mo7ami Passport
 *   with their HR/accountant — it materially changes the net amount.
 * ═════════════════════════════════════════════════════════════════════ */

export const SEVERANCE_IR_EXEMPTION_CAP: LegalAnchor = {
  anchorId: 'cgi.art-57-7.severance-exemption-cap',
  legalCode: 'cgi',
  label:
    "Exemption IR — indemnités de licenciement et dommages : 1 000 000 MAD cumulés",
  value: 1_000_000,
  unit: 'mad',
  ...SOURCE_CGI_2026,
  articleOrReference: 'CGI 2026, Art. 57-7°',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: CGI_EFFECTIVE_FROM,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'labor-code.art-53.bracket-1-5',
    'labor-code.art-41.damages-multiplier',
  ],
  notes:
    "L'exonération couvre le cumul indemnité légale (Art. 53 CT) + indemnité de licenciement abusif (Art. 41 CT) + indemnité de départ volontaire. Au-delà de 1 000 000 MAD cumulés, l'excédent est soumis à l'IR via le barème progressif standard (CGI Art. 73). À surfacer comme ligne de premier ordre dans le passport — la plupart des calculateurs concurrents l'omettent.",
};

/* ═════════════════════════════════════════════════════════════════════
 * AGGREGATE EXPORT
 * ═════════════════════════════════════════════════════════════════════ */

export const CGI_ANCHORS = {
  SEVERANCE_IR_EXEMPTION_CAP,
} as const;
