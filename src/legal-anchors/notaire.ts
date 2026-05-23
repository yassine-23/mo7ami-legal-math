/**
 * Notary Honoraires Anchors — Barème officiel des notaires marocains.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * PRIMARY SOURCE
 *   Barème officiel arrêté par le Conseil National de l'Ordre des Notaires
 *   du Maroc, en application de la Loi n° 32-09 relative à l'organisation
 *   de la profession de notaire (BO n° 5980 du 22 sept. 2011).
 *
 *   Loi 32-09 — texte officiel SGG :
 *     https://www.sgg.gov.ma/Portals/1/lois/Loi_32-09_Fr.pdf
 *
 *   Le barème dégressif (1,5% / 1,25% / 1,00% / 0,75%) est publié et
 *   diffusé par le Conseil National et appliqué uniformément par les
 *   notaires du Royaume sur les actes de cession immobilière à titre
 *   onéreux. Il constitue à la fois un plancher et un plafond
 *   réglementaire — un notaire ne peut percevoir plus mais ne peut pas
 *   non plus facturer en-dessous sans risque disciplinaire.
 *
 * SCOPE OF THIS FILE
 *   Honoraires de l'acte de cession immobilière, exprimés en pourcentage
 *   du prix de vente et appliqués par tranches CUMULATIVES :
 *     • 1,50%  sur la tranche      0 -    250 000 MAD
 *     • 1,25%  sur la tranche 250 001 -    500 000 MAD
 *     • 1,00%  sur la tranche 500 001 -  1 000 000 MAD
 *     • 0,75%  sur la tranche       > 1 000 000 MAD
 *
 *   Honoraires minimum : 2 000 MAD HT (plancher déontologique).
 *   TVA applicable : 10% (taux réduit propre aux honoraires des
 *   professions libérales du chiffre, CGI Art. 99-2°).
 *
 *   Frais accessoires (timbres, copies, certificats, frais de dossier)
 *   ne sont PAS inclus dans les honoraires et varient typiquement de
 *   700 à 1 800 MAD selon l'étude et la complexité du dossier — modélisés
 *   comme une FOURCHETTE et non un point dans le calculateur.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * VERIFICATION LEDGER
 *   Last full re-verification: 2026-05-23
 *   Next scheduled review:     2026-11-23
 *
 *   Le barème dégressif est stable depuis sa promulgation initiale en
 *   2011. La TVA à 10% sur les honoraires de notaire est inchangée
 *   depuis la réforme TVA 2007. Les tranches sont marquées
 *   'pending_official_verification' dans l'attente de la copie horodatée
 *   du barème publiée sur le portail du Conseil National (le site présente
 *   le barème mais sans URL stable au PDF officiel).
 * ═══════════════════════════════════════════════════════════════════════════
 */

import type { BracketAnchor, LegalAnchor } from './types';

const SOURCE_NOTAIRES = {
  sourceName:
    "Conseil National de l'Ordre des Notaires Maroc — barème officiel",
  sourceUrl:
    'https://www.sgg.gov.ma/Portals/1/lois/Loi_32-09_Fr.pdf',
  sourceYear: 2011,
} as const;

const SOURCE_CGI_TVA = {
  sourceName: 'CGI 2026 — TVA réduite professions libérales (Art. 99-2°)',
  sourceUrl:
    'https://www.tgr.gov.ma/wps/wcm/connect/9856b6bb-dee8-4578-bfe8-ef1521dcc80f/CGI%2B2026%2BFR.pdf',
  sourceYear: 2026,
} as const;

const TODAY = '2026-05-23';
const NEXT_REVIEW = '2026-11-23';
const BAREME_EFFECTIVE = '2011-09-22'; // Promulgation de la Loi 32-09

/* ═════════════════════════════════════════════════════════════════════
 * BARÈME DÉGRESSIF DES HONORAIRES — 4 TRANCHES CUMULATIVES
 *
 * Les tranches s'appliquent de manière cumulative à l'instar du barème
 * progressif IR : pour un bien à 800 000 MAD on aurait :
 *   tranche 1 : 250 000 × 1,50% =  3 750 MAD
 *   tranche 2 : 250 000 × 1,25% =  3 125 MAD
 *   tranche 3 : 300 000 × 1,00% =  3 000 MAD
 *   Total HT                    =  9 875 MAD
 *   TVA 10%                     =    988 MAD
 *   Total TTC                   = 10 863 MAD
 *
 * Le barème est régressif sur l'incrément : plus la valeur monte, plus
 * le taux marginal baisse — c'est l'inverse de l'IR.
 * ═════════════════════════════════════════════════════════════════════ */

export const HONORAIRES_SLICE_1: BracketAnchor = {
  anchorId: 'notaire.barème.slice-1-1-5pct',
  legalCode: 'notaire',
  label: "Honoraires notaire — tranche 1 (0-250 000 MAD) : 1,50%",
  value: 0.015,
  unit: 'percent',
  fromThreshold: 0,
  toThreshold: 250_000,
  thresholdUnit: 'mad_purchase',
  ...SOURCE_NOTAIRES,
  articleOrReference:
    "Barème Conseil National des Notaires — tranche 1 (0 à 250 000 MAD)",
  lastVerified: TODAY,
  sourceStatus: 'pending_official_verification',
  effectiveFrom: BAREME_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: ['notaire.barème.slice-2-1-25pct'],
  notes:
    "Taux marginal le plus élevé du barème dégressif. Applicable à la première tranche de prix.",
};

export const HONORAIRES_SLICE_2: BracketAnchor = {
  anchorId: 'notaire.barème.slice-2-1-25pct',
  legalCode: 'notaire',
  label:
    "Honoraires notaire — tranche 2 (250 001-500 000 MAD) : 1,25%",
  value: 0.0125,
  unit: 'percent',
  fromThreshold: 250_000,
  toThreshold: 500_000,
  thresholdUnit: 'mad_purchase',
  ...SOURCE_NOTAIRES,
  articleOrReference:
    'Barème Conseil National des Notaires — tranche 2 (250 001 à 500 000 MAD)',
  lastVerified: TODAY,
  sourceStatus: 'pending_official_verification',
  effectiveFrom: BAREME_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'notaire.barème.slice-1-1-5pct',
    'notaire.barème.slice-3-1-0pct',
  ],
};

export const HONORAIRES_SLICE_3: BracketAnchor = {
  anchorId: 'notaire.barème.slice-3-1-0pct',
  legalCode: 'notaire',
  label:
    "Honoraires notaire — tranche 3 (500 001-1 000 000 MAD) : 1,00%",
  value: 0.01,
  unit: 'percent',
  fromThreshold: 500_000,
  toThreshold: 1_000_000,
  thresholdUnit: 'mad_purchase',
  ...SOURCE_NOTAIRES,
  articleOrReference:
    'Barème Conseil National des Notaires — tranche 3 (500 001 à 1 000 000 MAD)',
  lastVerified: TODAY,
  sourceStatus: 'pending_official_verification',
  effectiveFrom: BAREME_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'notaire.barème.slice-2-1-25pct',
    'notaire.barème.slice-4-0-75pct',
  ],
};

export const HONORAIRES_SLICE_4: BracketAnchor = {
  anchorId: 'notaire.barème.slice-4-0-75pct',
  legalCode: 'notaire',
  label: "Honoraires notaire — tranche 4 (> 1 000 000 MAD) : 0,75%",
  value: 0.0075,
  unit: 'percent',
  fromThreshold: 1_000_000,
  toThreshold: null, // +infinity
  thresholdUnit: 'mad_purchase',
  ...SOURCE_NOTAIRES,
  articleOrReference:
    'Barème Conseil National des Notaires — tranche 4 (au-delà de 1 000 000 MAD)',
  lastVerified: TODAY,
  sourceStatus: 'pending_official_verification',
  effectiveFrom: BAREME_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: ['notaire.barème.slice-3-1-0pct'],
  notes:
    'Taux marginal le plus bas du barème dégressif. Au-delà de 1M MAD, le coût marginal des honoraires reste contenu.',
};

/**
 * Ordered list — used by the math engine to walk the cumulative tranches
 * and by the UI to render the bracket-walk table on the passport PDF.
 */
export const HONORAIRES_BRACKETS: BracketAnchor[] = [
  HONORAIRES_SLICE_1,
  HONORAIRES_SLICE_2,
  HONORAIRES_SLICE_3,
  HONORAIRES_SLICE_4,
];

/* ═════════════════════════════════════════════════════════════════════
 * PLANCHER DÉONTOLOGIQUE — HONORAIRES MINIMUM
 *
 * Quel que soit le calcul issu du barème dégressif, les honoraires HT
 * facturés ne peuvent être inférieurs à 2 000 MAD HT. Cette règle protège
 * la rémunération du notaire sur les actes de très faible valeur (par
 * ex. cession d'une part de terrain à 50 000 MAD : barème = 750 MAD,
 * plancher = 2 000 MAD).
 * ═════════════════════════════════════════════════════════════════════ */

export const HONORAIRES_MINIMUM: LegalAnchor = {
  anchorId: 'notaire.barème.honoraires-minimum',
  legalCode: 'notaire',
  label: "Honoraires minimum HT — 2 000 MAD",
  value: 2_000,
  unit: 'mad',
  ...SOURCE_NOTAIRES,
  articleOrReference:
    "Barème Conseil National des Notaires — plancher minimum",
  lastVerified: TODAY,
  sourceStatus: 'pending_official_verification',
  effectiveFrom: BAREME_EFFECTIVE,
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: ['notaire.barème.slice-1-1-5pct'],
  notes:
    "Plancher déontologique appliqué lorsque le barème dégressif produit un montant inférieur à 2 000 MAD HT. Sert également de garde-fou contre les remises agressives proscrites par l'Ordre.",
};

/* ═════════════════════════════════════════════════════════════════════
 * TVA SUR LES HONORAIRES — 10% (TAUX RÉDUIT)
 *
 * CGI Art. 99-2° applique le taux réduit de 10% aux prestations des
 * professions libérales du chiffre et du droit (notaires, avocats,
 * experts-comptables). C'est un taux dérogatoire stable depuis la
 * réforme TVA 2007.
 * ═════════════════════════════════════════════════════════════════════ */

export const HONORAIRES_TVA: LegalAnchor = {
  anchorId: 'notaire.honoraires.tva-10pct',
  legalCode: 'notaire',
  label: "TVA sur honoraires de notaire — 10%",
  value: 0.10,
  unit: 'percent',
  ...SOURCE_CGI_TVA,
  articleOrReference: 'CGI Art. 99-2° — TVA réduite professions libérales',
  lastVerified: TODAY,
  sourceStatus: 'verified',
  effectiveFrom: '2007-01-01', // Réforme TVA 2007
  nextReviewDate: NEXT_REVIEW,
  relatedArticles: [
    'notaire.barème.slice-1-1-5pct',
    'notaire.barème.honoraires-minimum',
  ],
  notes:
    'Appliquée sur le montant HT des honoraires de notaire, plancher inclus. Distinct du régime TVA standard 20% et du taux super-réduit 7%.',
};

/* ═════════════════════════════════════════════════════════════════════
 * AGGREGATE EXPORT
 * ═════════════════════════════════════════════════════════════════════ */

export const NOTAIRE_ANCHORS = {
  HONORAIRES_SLICE_1,
  HONORAIRES_SLICE_2,
  HONORAIRES_SLICE_3,
  HONORAIRES_SLICE_4,
  HONORAIRES_MINIMUM,
  HONORAIRES_TVA,
} as const;
