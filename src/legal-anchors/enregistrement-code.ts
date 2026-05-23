/**
 * Enregistrement Code Anchors — Moroccan Droits d'Enregistrement
 * (registration / transfer tax) applied to real-estate sales.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * PRIMARY SOURCE
 *   Code Général des Impôts (CGI) — Livre III, Titre I "Droits
 *   d'Enregistrement et de Timbre", as updated by the Loi de Finances 2026.
 *
 *   DGI / TGR official compilation (canonical FR text):
 *     https://www.tgr.gov.ma/wps/wcm/connect/9856b6bb-dee8-4578-bfe8-ef1521dcc80f/CGI%2B2026%2BFR.pdf
 *
 *   Loi de Finances 2026 incorporates the rates currently in force. Article
 *   133 of the CGI sets the proportional rates applicable to acquisitions
 *   for valuable consideration of immovable property.
 *
 * SCOPE OF THIS FILE
 *   Rates relevant to the Notary Fees ("Frais de Notaire") calculator:
 *     • 1.5%  — Logement social (≤ 300,000 MAD VAT-inclusive, surface
 *               50-80 m², 1ère acquisition under the social-housing regime)
 *     • 4.0%  — Logement standard (immeubles bâtis à usage d'habitation)
 *     • 5.0%  — Terrains nus / urbains non bâtis
 *     • 6.0%  — Locaux à usage commercial, industriel ou professionnel
 *
 *   These are the buyer's registration-tax rates collected by the Receveur
 *   de l'Enregistrement at the time the notarial deed is registered. They
 *   are computed on the higher of the declared price or the administrative
 *   value (valeur vénale) — a complexity surfaced as a notary red zone.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * VERIFICATION LEDGER
 *   Last full re-verification: 2026-05-23
 *   Next scheduled review:     2026-11-23 (before LF 2027 vote)
 *
 *   The 1.5% / 4% / 5% / 6% schedule has been stable since LF 2018 with
 *   incremental adjustments to the social-housing ceiling. LF 2026 left
 *   the rates unchanged.
 * ═══════════════════════════════════════════════════════════════════════════
 */

import type { LegalAnchor } from './types';

const SOURCE_CGI_2026 = {
  sourceName: "CGI 2026 — Droits d'Enregistrement (Livre III)",
  sourceUrl:
    'https://www.tgr.gov.ma/wps/wcm/connect/9856b6bb-dee8-4578-bfe8-ef1521dcc80f/CGI%2B2026%2BFR.pdf',
  sourceYear: 2026,
} as const;

const TODAY = '2026-05-23';
const NEXT_REVIEW = '2026-11-23';
const LF_2026_EFFECTIVE = '2026-01-01';

/* ═════════════════════════════════════════════════════════════════════
 * DROITS D'ENREGISTREMENT — TAUX PROPORTIONNELS (CGI Art. 133)
 *
 * Assiette : prix exprimé dans l'acte ou valeur vénale (la plus élevée).
 * Redevable : l'acquéreur, sauf clause contraire de l'acte.
 * Lieu de paiement : Receveur de l'Enregistrement du ressort de l'immeuble.
 * Délai : 30 jours à compter de la date de l'acte.
 * ═════════════════════════════════════════════════════════════════════ */

export const DROITS_LOGEMENT_SOCIAL: LegalAnchor = {
  anchorId: 'enregistrement-code.droits.logement-social-1-5pct',
  legalCode: 'enregistrement-code',
  label:
    "Droits d'enregistrement — logement social (1,5%)",
  value: 0.015,
  unit: 'percent',
  ...SOURCE_CGI_2026,
  articleOrReference:
    "CGI Art. 133-I-B-2° — taux réduit logement social",
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: LF_2026_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'enregistrement-code.droits.logement-standard-4pct',
  ],
  notes:
    "Taux réduit de 1,5% applicable aux acquisitions de logements sociaux (prix ≤ 300 000 MAD TVA comprise, superficie 50-80 m², première acquisition au sens de la loi 27-90 sur le logement social). Au-delà de ces conditions, le taux standard 4% s'applique.",
};

export const DROITS_LOGEMENT_STANDARD: LegalAnchor = {
  anchorId: 'enregistrement-code.droits.logement-standard-4pct',
  legalCode: 'enregistrement-code',
  label: "Droits d'enregistrement — logement / habitation (4%)",
  value: 0.04,
  unit: 'percent',
  ...SOURCE_CGI_2026,
  articleOrReference:
    "CGI Art. 133-I-B-1° — immeubles bâtis à usage d'habitation",
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: LF_2026_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'enregistrement-code.droits.logement-social-1-5pct',
    'enregistrement-code.droits.terrain-nu-5pct',
  ],
  notes:
    "Taux de 4% applicable aux acquisitions à titre onéreux d'immeubles bâtis à usage d'habitation. L'assiette est le prix déclaré ou la valeur vénale, la plus élevée.",
};

export const DROITS_TERRAIN_NU: LegalAnchor = {
  anchorId: 'enregistrement-code.droits.terrain-nu-5pct',
  legalCode: 'enregistrement-code',
  label: "Droits d'enregistrement — terrain nu (5%)",
  value: 0.05,
  unit: 'percent',
  ...SOURCE_CGI_2026,
  articleOrReference:
    "CGI Art. 133-I-A — terrains nus / urbains non bâtis",
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: LF_2026_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'enregistrement-code.droits.logement-standard-4pct',
  ],
  notes:
    "Taux de 5% applicable aux terrains nus, urbains ou non, destinés à la construction ou à la spéculation. Une exonération conditionnelle existe lorsque l'acquéreur s'engage à bâtir dans un délai de 7 ans.",
};

export const DROITS_COMMERCIAL: LegalAnchor = {
  anchorId: 'enregistrement-code.droits.commercial-6pct',
  legalCode: 'enregistrement-code',
  label:
    "Droits d'enregistrement — local commercial / professionnel (6%)",
  value: 0.06,
  unit: 'percent',
  ...SOURCE_CGI_2026,
  articleOrReference:
    "CGI Art. 133-I-A — locaux à usage commercial, industriel ou professionnel",
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: LF_2026_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'enregistrement-code.droits.terrain-nu-5pct',
  ],
  notes:
    "Taux de 6% applicable aux acquisitions de locaux à usage commercial, industriel ou professionnel et aux fonds de commerce. La requalification fréquente d'un bien comme commercial par l'administration fiscale justifie de surfacer une zone d'alerte 'COMMERCIAL_PROPERTY'.",
};

/**
 * Lookup table indexed by property type — the math engine uses this to
 * resolve the right anchor when computing the registration tax.
 */
export const DROITS_BY_PROPERTY_TYPE = {
  logement_social: DROITS_LOGEMENT_SOCIAL,
  logement_standard: DROITS_LOGEMENT_STANDARD,
  terrain: DROITS_TERRAIN_NU,
  commercial: DROITS_COMMERCIAL,
} as const;

/* ═════════════════════════════════════════════════════════════════════
 * AGGREGATE EXPORT
 * ═════════════════════════════════════════════════════════════════════ */

export const ENREGISTREMENT_CODE_ANCHORS = {
  DROITS_LOGEMENT_SOCIAL,
  DROITS_LOGEMENT_STANDARD,
  DROITS_TERRAIN_NU,
  DROITS_COMMERCIAL,
} as const;
