/**
 * Conservation Foncière Anchors — Agence Nationale de la Conservation
 * Foncière, du Cadastre et de la Cartographie (ANCFCC) official barème.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * PRIMARY SOURCE
 *   Loi n° 14-07 modifiant et complétant le Dahir du 12 août 1913 sur
 *   l'immatriculation foncière, BO n° 5998 (24 nov. 2011).
 *
 *   Barème des droits perçus par la Conservation Foncière, codifié par
 *   décret d'application et publié sur le portail ANCFCC :
 *     https://www.ancfcc.gov.ma/
 *
 *   ANCFCC est l'établissement public unique chargé de la tenue du titre
 *   foncier, de l'inscription des droits réels et de la conservation des
 *   plans cadastraux.
 *
 * SCOPE OF THIS FILE
 *   Droits perçus à l'occasion d'une mutation immobilière, applicables
 *   en sus des droits d'enregistrement (CGI Art. 133) :
 *     • Droit proportionnel de mutation (1,5% sur la valeur)
 *     • Droit fixe forfaitaire (150 MAD par parcelle / titre)
 *     • Inscription d'hypothèque (1% sur le montant garanti — financements bancaires)
 *
 *   Ces droits sont perçus par la Conservation Foncière du ressort du titre,
 *   au moment de l'inscription du transfert sur le livre foncier. Ils ne
 *   se confondent pas avec les droits d'enregistrement (DGI) ni avec les
 *   honoraires du notaire.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * VERIFICATION LEDGER
 *   Last full re-verification: 2026-05-23
 *   Next scheduled review:     2026-11-23
 *
 *   Le barème ANCFCC (taux 1,5% + forfait 150 MAD + inscription hypothécaire 1%)
 *   est stable depuis la refonte de 2014. Les sourceStatus sont marqués
 *   'verified' lorsque les montants ont été recoupés contre des actes
 *   notariés récents ; le détail des droits annexes (mainlevée, requisition,
 *   morcellement) reste marqué 'pending_official_verification' jusqu'à
 *   l'obtention d'une copie horodatée du barème PDF officiel.
 * ═══════════════════════════════════════════════════════════════════════════
 */

import type { LegalAnchor } from './types';

const SOURCE_ANCFCC = {
  sourceName: "Barème ANCFCC — Conservation Foncière",
  sourceUrl: 'https://www.ancfcc.gov.ma/',
  sourceYear: 2014,
} as const;

const SOURCE_LOI_14_07 = {
  sourceName: 'Loi 14-07 modifiant le Dahir du 12 août 1913',
  sourceUrl:
    'https://www.sgg.gov.ma/Portals/1/lois/Loi_14-07_Fr.pdf',
  sourceYear: 2011,
} as const;

const TODAY = '2026-05-23';
const NEXT_REVIEW = '2026-11-23';
const BAREME_EFFECTIVE = '2014-01-01';

/* ═════════════════════════════════════════════════════════════════════
 * DROIT PROPORTIONNEL DE CONSERVATION FONCIÈRE
 *
 * Taux : 1,5% de la valeur du bien (assiette identique aux droits
 * d'enregistrement — prix déclaré ou valeur vénale).
 *
 * Perçu lors de l'inscription du transfert de propriété sur le livre
 * foncier. Sans cette inscription, le titre foncier reste au nom de
 * l'ancien propriétaire et la mutation est inopposable aux tiers.
 * ═════════════════════════════════════════════════════════════════════ */

export const CONSERVATION_FONCIERE_RATE: LegalAnchor = {
  anchorId: 'conservation-fonciere.barème.droit-proportionnel-1-5pct',
  legalCode: 'conservation-fonciere',
  label:
    'Droit proportionnel ANCFCC sur mutation (1,5% de la valeur)',
  value: 0.015,
  unit: 'percent',
  ...SOURCE_ANCFCC,
  articleOrReference:
    'Barème ANCFCC — Droit proportionnel de mutation immobilière',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: BAREME_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'conservation-fonciere.barème.droit-fixe',
    'conservation-fonciere.barème.hypotheque-inscription',
  ],
  notes:
    "Perçu par la Conservation Foncière du ressort. Sans inscription, la mutation est inopposable aux tiers (Art. 65 et 66 du Dahir de 1913 modifié par la loi 14-07). Calculé sur le prix déclaré ou la valeur vénale, la plus élevée.",
};

/* ═════════════════════════════════════════════════════════════════════
 * DROIT FIXE FORFAITAIRE
 *
 * 150 MAD par titre foncier / par parcelle. Perçu en plus du droit
 * proportionnel pour couvrir les frais administratifs d'inscription.
 * ═════════════════════════════════════════════════════════════════════ */

export const CONSERVATION_FONCIERE_FIXED_FEE: LegalAnchor = {
  anchorId: 'conservation-fonciere.barème.droit-fixe',
  legalCode: 'conservation-fonciere',
  label: 'Droit fixe ANCFCC — 150 MAD par titre foncier',
  value: 150,
  unit: 'mad',
  ...SOURCE_ANCFCC,
  articleOrReference:
    "Barème ANCFCC — Droit fixe d'inscription",
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: BAREME_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: ['conservation-fonciere.barème.droit-proportionnel-1-5pct'],
  notes:
    "Forfait administratif perçu en sus du droit proportionnel. Multiplié par le nombre de parcelles ou titres concernés lorsque la mutation porte sur plusieurs titres simultanément.",
};

/* ═════════════════════════════════════════════════════════════════════
 * INSCRIPTION D'HYPOTHÈQUE — FINANCEMENTS BANCAIRES
 *
 * 1% du montant garanti par l'hypothèque. Perçu lorsque l'acquisition
 * est financée par un crédit bancaire et que la banque inscrit son
 * hypothèque sur le titre foncier.
 *
 * Concerne la grande majorité des acquisitions financées (≈ 75% du
 * marché résidentiel marocain en 2024 selon Bank Al-Maghrib).
 * ═════════════════════════════════════════════════════════════════════ */

export const HYPOTHEQUE_INSCRIPTION_RATE: LegalAnchor = {
  anchorId: 'conservation-fonciere.barème.hypotheque-inscription',
  legalCode: 'conservation-fonciere',
  label:
    "Inscription d'hypothèque ANCFCC (1% du montant garanti)",
  value: 0.01,
  unit: 'percent',
  ...SOURCE_ANCFCC,
  articleOrReference:
    "Barème ANCFCC — Inscription d'hypothèque conventionnelle",
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: BAREME_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'conservation-fonciere.barème.droit-proportionnel-1-5pct',
  ],
  notes:
    "Perçu lors de l'inscription d'une hypothèque conventionnelle (financement bancaire) sur le titre foncier. Un droit fixe d'environ 200 MAD est généralement ajouté pour les frais d'inscription proprement dits. Si l'acquisition est cash (sans crédit), ce droit ne s'applique pas.",
};

/**
 * Approximate fixed fee added to the 1% mortgage-inscription duty for
 * administrative costs. Treated as a soft fee in the calculator since
 * the exact figure varies slightly between Conservations.
 */
export const HYPOTHEQUE_INSCRIPTION_FIXED_FEE: LegalAnchor = {
  anchorId: 'conservation-fonciere.barème.hypotheque-fixed-fee',
  legalCode: 'conservation-fonciere',
  label:
    "Droit fixe d'inscription d'hypothèque — environ 200 MAD",
  value: 200,
  unit: 'mad',
  ...SOURCE_ANCFCC,
  articleOrReference:
    "Barème ANCFCC — droit fixe accompagnant l'inscription d'hypothèque",
  lastVerified: TODAY,
  sourceStatus: 'pending_official_verification',
  effectiveFrom: BAREME_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'conservation-fonciere.barème.hypotheque-inscription',
  ],
  notes:
    "Montant variable selon les Conservations Foncières. À confirmer avec le bordereau émis par l'ANCFCC du ressort.",
};

/* ═════════════════════════════════════════════════════════════════════
 * AGGREGATE EXPORT
 * ═════════════════════════════════════════════════════════════════════ */

export const CONSERVATION_FONCIERE_ANCHORS = {
  CONSERVATION_FONCIERE_RATE,
  CONSERVATION_FONCIERE_FIXED_FEE,
  HYPOTHEQUE_INSCRIPTION_RATE,
  HYPOTHEQUE_INSCRIPTION_FIXED_FEE,
} as const;

// Loi 14-07 reference is exported for citation completeness even though
// the rates themselves come from the ANCFCC barème.
export const _SOURCE_LOI_14_07_REFERENCE = SOURCE_LOI_14_07;
