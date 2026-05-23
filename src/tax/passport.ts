/**
 * Builds the full Tax Passport object from validated inputs.
 *
 * Pure, deterministic. No I/O. No LLM. Safe to call on either the client
 * (for live preview) or the server (for PDF generation).
 */

import { calculateSalary } from './calculate';
import { detectRedZones, hasBlockingRedZone } from './red-zones';
import {
  AMO_RATE_META,
  CNSS_RATE_META,
  FAMILY_REDUCTION,
  IR_BRACKETS_2026,
  PROFESSIONAL_EXPENSES,
  SMIG_META,
} from './constants';
import type { CalculationBreakdown, RateMetadata, TaxPassport, TaxPassportInputs } from './types';

const PASSPORT_VERSION = '1.2.2';

const PRIVACY_NOTICE_FR =
  'Le calcul est effectué dans votre session. Mo7ami ne stocke ni votre salaire ni vos informations fiscales dans cette version.';

const DISCLAIMER_FR =
  'Ce document est une simulation à but informatif. Il ne constitue pas un avis fiscal ou juridique. Pour toute décision personnelle, consultez un comptable agréé ou un avocat fiscaliste.';

function buildAssumptions(inputs: TaxPassportInputs): string[] {
  const a: string[] = [];
  a.push('Salarié·e du secteur privé, déclaré·e par un seul employeur sur l\'année.');
  a.push('Application du barème IR CGI 2026 (Lois de Finances 2025/2026 — effet au 1ᵉʳ janvier 2025).');
  a.push('Déduction forfaitaire pour frais professionnels : 35% jusqu\'à 78 000 MAD/an de revenu brut imposable, 25% au-delà, plafonnée à 35 000 MAD/an (CGI Art. 59-I).');
  if (inputs.cnssCovered !== 'no') {
    a.push('Cotisation CNSS salariale : 4,48% sur le salaire brut plafonné à 6 000 MAD/mois (Dahir 1-72-184, Décret 2-22-431).');
    a.push('Cotisation AMO salariale : 2,26% sur le salaire brut sans plafond (Loi 65-00).');
  }
  if (inputs.hasCimr && inputs.cimrMonthly) {
    a.push(`Contribution CIMR mensuelle : ${inputs.cimrMonthly.toLocaleString('fr-FR')} MAD (saisie par l'utilisateur, déduite du revenu imposable).`);
  }
  if (inputs.dependents > 0) {
    a.push(`Réduction pour charges de famille : ${Math.min(inputs.dependents, 6) * FAMILY_REDUCTION.value} MAD/an (${Math.min(inputs.dependents, 6)} personne(s) à charge × ${FAMILY_REDUCTION.value} MAD, CGI Art. 74).`);
  }
  return a;
}

function buildWarnings(inputs: TaxPassportInputs): string[] {
  const w: string[] = [];
  w.push('Les taux CNSS (4,48% capé à 6 000 MAD/mois) et AMO (2,26% sans plafond) sont stables depuis 2022 (Décret 2-22-431). Si un employeur déclare des sur-cotisations ou des avantages en nature, le net réel peut diverger.');
  if (inputs.firstJob === 'yes') {
    w.push('Si vous êtes en premier emploi, vérifiez votre éligibilité aux exonérations IR (dispositifs Awrach, Forsa, premier CDI).');
  }
  if (inputs.contractType === 'cdd' || inputs.contractType === 'internship') {
    w.push('Les indemnités spécifiques (précarité CDD, indemnité de stage) ne sont pas modélisées dans cette v1.');
  }
  return w;
}

function buildQuestions(inputs: TaxPassportInputs): string[] {
  const q: string[] = [
    'Mon numéro CNSS est-il actif ? Mon employeur déclare-t-il bien mon salaire complet à la CNSS ?',
    'Mon bulletin de paie indique-t-il la même base imposable que ce calcul ?',
    'Quels éléments de salaire variable (primes, indemnités, avantages en nature) ne sont pas pris en compte ici ?',
    'Bénéficie-je d\'exonérations à l\'embauche dont je n\'aurais pas connaissance ?',
  ];
  if (inputs.hasCimr) {
    q.push('Mon contrat CIMR est-il bien actif et le taux de contribution conforme au montant déclaré ?');
  } else {
    q.push('Mon employeur propose-t-il un régime de retraite complémentaire (CIMR) que je pourrais rejoindre ?');
  }
  return q;
}

function collectCitations(
  inputs: TaxPassportInputs,
  calculation: CalculationBreakdown
): RateMetadata[] {
  const out: RateMetadata[] = [];
  // IR brackets — one citation entry per bracket actually touched by taxable income.
  for (const b of IR_BRACKETS_2026) {
    if (calculation.taxableIncomeAnnual > b.fromAnnualMAD) out.push(b.source);
  }
  if (inputs.dependents > 0) out.push(FAMILY_REDUCTION);
  out.push(PROFESSIONAL_EXPENSES);
  if (inputs.cnssCovered !== 'no') {
    out.push(CNSS_RATE_META);
    out.push(AMO_RATE_META);
  }
  out.push(SMIG_META);
  return out;
}

export function buildTaxPassport(inputs: TaxPassportInputs): TaxPassport {
  const redZones = detectRedZones(inputs);
  const blocked = hasBlockingRedZone(redZones);
  const calculation = blocked ? null : calculateSalary(inputs);

  return {
    version: PASSPORT_VERSION,
    generatedAt: new Date().toISOString(),
    supportedScenario:
      'Salarié·e du secteur privé marocain, employeur unique, déclaration CNSS active, sans revenus complémentaires d\'autres catégories.',
    inputsSummary: {
      grossMonthly: inputs.payFrequency === 'annual' ? inputs.grossSalary / 12 : inputs.grossSalary,
      dependents: inputs.dependents,
      contractType: inputs.contractType,
      cnssCovered: inputs.cnssCovered,
      hasCimr: inputs.hasCimr,
    },
    redZones,
    isBlocked: blocked,
    calculation,
    assumptions: blocked ? [] : buildAssumptions(inputs),
    warnings: blocked ? [] : buildWarnings(inputs),
    citations: blocked || !calculation ? [] : collectCitations(inputs, calculation),
    questionsForEmployerAccountant: buildQuestions(inputs),
    privacyNotice: PRIVACY_NOTICE_FR,
    disclaimer: DISCLAIMER_FR,
  };
}
