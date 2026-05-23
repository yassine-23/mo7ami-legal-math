/**
 * Notary Fees Calculator — Pure mathematical engine for the Moroccan
 * Frais de Notaire (real-estate conveyancing fees), anchored on:
 *   • CGI Art. 133            — droits d'enregistrement (DGI)
 *   • ANCFCC barème           — Conservation Foncière (mutation + hypothèque)
 *   • Conseil National des    — honoraires dégressifs + plancher + TVA 10%
 *     Notaires
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * This file is part of the planned open-source release (MIT) at
 *   github.com/numen-labs/mo7ami-legal-math
 *
 * Mathematical correctness is the entire moat. Tests in __tests__/ lock
 * every bracket boundary of the dégressif honoraires, the 2,000 MAD
 * plancher, the property-type → registration-rate resolution, the
 * mortgage branching, and the soft-fee fourchette behavior.
 *
 * Design tenets baked in:
 *   1. Pure functions — no I/O, no async, no Date.now() in math; dates
 *      are passed in as ISO strings (only the passport builder stamps
 *      `generatedAt`, and a calling test can mock that).
 *   2. Source-of-truth from `lib/legal-anchors/` — never hardcoded.
 *   3. Citation-first — every output carries the LegalAnchor that
 *      produced it, so the PDF passport's Sources page is auto-generated.
 *   4. MCP-friendly — `NotaryBreakdown` is plain JSON (no Date, no
 *      Map/Set, no class instances) and is the exact shape the MCP
 *      tool response returns.
 *   5. Soft fees as RANGES — timbres + frais de dossier vary materially
 *      between études (~700-1,800 MAD) so we expose low/mid/high; UI
 *      surfaces a fourchette and never a fake-precise point estimate.
 *   6. No optimistic numbers when blocked — if a red zone with
 *      severity='block' triggers, `calculation` is null in the passport.
 * ═══════════════════════════════════════════════════════════════════════════
 */

import {
  CONSERVATION_FIXED_FEE,
  CONSERVATION_FONCIERE_FIXED_FEE,
  CONSERVATION_FONCIERE_RATE,
  CONSERVATION_RATE,
  DROITS_BY_PROPERTY_TYPE,
  HIGH_VALUE_NOTARY_THRESHOLD_MAD,
  HONORAIRES_BRACKETS,
  HONORAIRES_MINIMUM,
  HONORAIRES_MIN_HT,
  HONORAIRES_TVA,
  HONORAIRES_TVA_RATE,
  HYPOTHEQUE_FIXED_FEE,
  HYPOTHEQUE_INSCRIPTION_FIXED_FEE,
  HYPOTHEQUE_INSCRIPTION_RATE,
  HYPOTHEQUE_RATE,
  LARGE_MORTGAGE_THRESHOLD_MAD,
  NOTARY_PASSPORT_VERSION,
  NOTARY_RATES_EDITION,
  TIMBRES_AMOUNT_HIGH_MAD,
  TIMBRES_AMOUNT_LOW_MAD,
} from './constants';
import { NOTARY_REDZONE_COPY } from './red-zones';
import type {
  ConservationFonciereBreakdown,
  DroitsEnregistrementBreakdown,
  HonorairesBracketWalkEntry,
  HonorairesBreakdown,
  HypothequeBreakdown,
  NotaryBreakdown,
  NotaryInputs,
  NotaryPassport,
  NotaryRedZone,
  NotaryRedZoneCode,
  PropertyType,
  TimbresEtDiversBreakdown,
} from './types';
import type { BracketAnchor, LegalAnchor } from '../legal-anchors';

/* ─── Droits d'enregistrement (CGI Art. 133) ────────────────────────── */

/**
 * Resolve the registration-tax rate from the property classification and
 * compute the duty. Returns the anchor alongside so the citation trail
 * is preserved.
 *
 *   logement_social   → 1.5%
 *   logement_standard → 4%
 *   terrain           → 5%
 *   commercial        → 6%
 *
 * For `unknown` the caller must already have surfaced a block-severity
 * red zone — this function still returns a 0-amount calc using the
 * standard rate as a fallback so types stay non-nullable. The orchestrator
 * uses `redZones` to decide whether to expose the calc.
 */
export function computeDroitsEnregistrement(
  propertyValue: number,
  propertyType: PropertyType
): DroitsEnregistrementBreakdown {
  const value = Math.max(0, propertyValue || 0);
  // `unknown` falls back to the standard (4%) rate purely so the math
  // engine never throws; the orchestrator will null-out the breakdown.
  const key = propertyType === 'unknown' ? 'logement_standard' : propertyType;
  const anchor = DROITS_BY_PROPERTY_TYPE[key];
  return {
    rate: anchor.value,
    anchor,
    amount: value * anchor.value,
  };
}

/* ─── Conservation Foncière (ANCFCC) ────────────────────────────────── */

/**
 * ANCFCC mutation duty :
 *   1.5% × propertyValue  +  150 MAD droit fixe par titre
 *
 * The 150 MAD fixed fee is per parcel ; the calculator assumes a single
 * parcel for v1 (the most common case). When the user signals multiple
 * parcels via the (future) `parcelCount` input, this function will need
 * an update — for now the default is 1.
 */
export function computeConservationFonciere(
  propertyValue: number
): ConservationFonciereBreakdown {
  const value = Math.max(0, propertyValue || 0);
  const proportional = value * CONSERVATION_RATE;
  const fixedFee = CONSERVATION_FIXED_FEE;
  return {
    rate: CONSERVATION_RATE,
    fixedFee,
    totalAmount: proportional + fixedFee,
    anchors: [CONSERVATION_FONCIERE_RATE, CONSERVATION_FONCIERE_FIXED_FEE],
  };
}

/* ─── Honoraires de notaire — dégressif walk ─────────────────────────── */

/**
 * Walk the 4 cumulative tranches and produce a per-tranche trail.
 *
 *   Slice 1 (0-250k):    × 1.50%
 *   Slice 2 (250k-500k): × 1.25%
 *   Slice 3 (500k-1M):   × 1.00%
 *   Slice 4 (1M+):       × 0.75%
 *
 * Enforces the 2,000 MAD HT plancher (HONORAIRES_MINIMUM) and adds 10%
 * TVA (HONORAIRES_TVA — CGI Art. 99-2°).
 */
export function computeHonoraires(propertyValue: number): HonorairesBreakdown {
  const value = Math.max(0, propertyValue || 0);
  const bracketWalk: HonorairesBracketWalkEntry[] = [];
  let rawTotal = 0;

  for (const anchor of HONORAIRES_BRACKETS) {
    const from = anchor.fromThreshold;
    const to = anchor.toThreshold; // null = +infinity
    if (value <= from) continue;
    const upper = to === null ? value : Math.min(value, to);
    const sliceAmount = Math.max(0, upper - from);
    if (sliceAmount <= 0) continue;
    const rate = anchor.value;
    const contribution = sliceAmount * rate;
    rawTotal += contribution;
    bracketWalk.push({
      slice: anchorSliceLabel(anchor),
      rate,
      sliceAmount,
      contribution,
      anchor,
    });
  }

  const minimumApplied = rawTotal < HONORAIRES_MIN_HT;
  const totalHT = minimumApplied ? HONORAIRES_MIN_HT : rawTotal;
  const tva = totalHT * HONORAIRES_TVA_RATE;
  const totalTTC = totalHT + tva;

  // Citation list — every anchor used in the walk plus minimum (when it
  // lifted the value) plus TVA.
  const anchors: LegalAnchor[] = [];
  for (const entry of bracketWalk) anchors.push(entry.anchor);
  if (minimumApplied) anchors.push(HONORAIRES_MINIMUM);
  anchors.push(HONORAIRES_TVA);

  return {
    bracketWalk,
    rawTotal,
    totalHT,
    minimumApplied,
    tvaRate: HONORAIRES_TVA_RATE,
    tva,
    totalTTC,
    anchors,
  };
}

function anchorSliceLabel(
  anchor: BracketAnchor
): HonorairesBracketWalkEntry['slice'] {
  if (anchor.anchorId.endsWith('slice-1-1-5pct')) return '0-250k';
  if (anchor.anchorId.endsWith('slice-2-1-25pct')) return '250k-500k';
  if (anchor.anchorId.endsWith('slice-3-1-0pct')) return '500k-1M';
  return '1M+';
}

/* ─── Timbres et divers — fourchette, never point estimate ───────────── */

/**
 * Soft-fee block (timbres fiscaux, frais de dossier, copies, certificats).
 * Modeled as a fourchette because the real-world variance between études
 * is material. UI must render the range, not a fake-precise number.
 */
export function computeTimbresEtDivers(): TimbresEtDiversBreakdown {
  return {
    amountLow: TIMBRES_AMOUNT_LOW_MAD,
    amountHigh: TIMBRES_AMOUNT_HIGH_MAD,
    note:
      "Fourchette indicative pour timbres fiscaux, copies, certificats et frais de dossier. Le montant exact figure sur le bordereau de l'étude notariale.",
  };
}

/* ─── Hypothèque (Conservation Foncière — inscription) ──────────────── */

/**
 * Mortgage-inscription duty (1% × mortgageAmount) + admin fixed fee.
 * Returns applicable=false (zero everywhere) when the purchase is cash.
 */
export function computeHypotheque(mortgageAmount: number): HypothequeBreakdown {
  const amount = Math.max(0, mortgageAmount || 0);
  if (amount <= 0) {
    return {
      applicable: false,
      rate: HYPOTHEQUE_RATE,
      fixedFee: 0,
      amount: 0,
      rateAnchor: HYPOTHEQUE_INSCRIPTION_RATE,
      fixedFeeAnchor: HYPOTHEQUE_INSCRIPTION_FIXED_FEE,
    };
  }
  const proportional = amount * HYPOTHEQUE_RATE;
  const fixedFee = HYPOTHEQUE_FIXED_FEE;
  return {
    applicable: true,
    rate: HYPOTHEQUE_RATE,
    fixedFee,
    amount: proportional + fixedFee,
    rateAnchor: HYPOTHEQUE_INSCRIPTION_RATE,
    fixedFeeAnchor: HYPOTHEQUE_INSCRIPTION_FIXED_FEE,
  };
}

/* ─── Red zones — block or warn ──────────────────────────────────────── */

interface RedZoneSeed {
  code: NotaryRedZoneCode;
  severity: 'block' | 'warn';
  citationAnchors?: LegalAnchor[];
}

function buildRedZone(
  seed: RedZoneSeed,
  citationAnchors: LegalAnchor[] = []
): NotaryRedZone {
  const copy = NOTARY_REDZONE_COPY[seed.code];
  return {
    code: seed.code,
    severity: seed.severity,
    ...copy,
    citationAnchors: seed.citationAnchors ?? citationAnchors,
  };
}

/**
 * Walk the inputs + the computed breakdown and surface every applicable
 * red zone. Order matters — block-severity zones surface first.
 *
 * @param total Used by VERY_HIGH_VALUE threshold (currently triggered
 *              on propertyValue, but kept for symmetry with severance).
 */
export function detectRedZones(
  inputs: NotaryInputs,
  totalAmount: number
): NotaryRedZone[] {
  const zones: NotaryRedZone[] = [];

  // BLOCK severity (no precise calc possible)
  if (inputs.propertyType === 'unknown') {
    zones.push(
      buildRedZone({ code: 'PROPERTY_TYPE_UNKNOWN', severity: 'block' })
    );
  }

  // WARN severity (calc proceeds with caveats)
  if (inputs.propertyValue >= HIGH_VALUE_NOTARY_THRESHOLD_MAD) {
    zones.push(buildRedZone({ code: 'VERY_HIGH_VALUE', severity: 'warn' }));
  }
  if (inputs.propertyType === 'commercial') {
    zones.push(buildRedZone({ code: 'COMMERCIAL_PROPERTY', severity: 'warn' }));
  }
  if (inputs.isNewConstruction) {
    zones.push(
      buildRedZone({
        code: 'NEW_CONSTRUCTION_TVA_COMPLEXITY',
        severity: 'warn',
      })
    );
  }
  if (inputs.mortgageAmount >= LARGE_MORTGAGE_THRESHOLD_MAD) {
    zones.push(
      buildRedZone({ code: 'MORTGAGE_LARGE_THRESHOLD', severity: 'warn' })
    );
  }
  // FOREIGN_BUYER is surfaced when downstream callers set a flag — the
  // current Inputs type doesn't capture residency. Kept declared so the
  // copy + plumbing is ready when the UI adds the question.

  // Silence unused-variable warning for `totalAmount` — kept on the
  // signature for forward-compat symmetry with severance.
  void totalAmount;

  return zones;
}

/* ─── Orchestrator — compute the full breakdown ─────────────────────── */

export function computeNotaryFees(inputs: NotaryInputs): NotaryBreakdown {
  const propertyValue = Math.max(0, inputs.propertyValue || 0);

  const droitsEnregistrement = computeDroitsEnregistrement(
    propertyValue,
    inputs.propertyType
  );
  const conservationFonciere = computeConservationFonciere(propertyValue);
  const honoraires = computeHonoraires(propertyValue);
  const timbresEtDivers = computeTimbresEtDivers();
  const hypotheque = computeHypotheque(inputs.mortgageAmount);

  // Mid-point for the headline "total". UI surfaces totalLow/totalHigh
  // alongside so users see the fourchette.
  const timbresMid = (timbresEtDivers.amountLow + timbresEtDivers.amountHigh) / 2;
  const baseTotal =
    droitsEnregistrement.amount +
    conservationFonciere.totalAmount +
    honoraires.totalTTC +
    (hypotheque.applicable ? hypotheque.amount : 0);

  const total = baseTotal + timbresMid;
  const totalLow = baseTotal + timbresEtDivers.amountLow;
  const totalHigh = baseTotal + timbresEtDivers.amountHigh;
  const totalAsPctOfValue =
    propertyValue > 0 ? total / propertyValue : 0;

  const redZones = detectRedZones(inputs, total);
  const citations = collectCitations(
    droitsEnregistrement,
    conservationFonciere,
    honoraires,
    hypotheque,
    redZones
  );

  return {
    propertyValue,
    propertyType: inputs.propertyType,
    droitsEnregistrement,
    conservationFonciere,
    honoraires,
    timbresEtDivers,
    hypotheque,
    total,
    totalLow,
    totalHigh,
    totalAsPctOfValue,
    citations,
    redZones,
  };
}

function collectCitations(
  droits: DroitsEnregistrementBreakdown,
  cons: ConservationFonciereBreakdown,
  hon: HonorairesBreakdown,
  hyp: HypothequeBreakdown,
  redZones: NotaryRedZone[]
): LegalAnchor[] {
  const set = new Map<string, LegalAnchor>();
  set.set(droits.anchor.anchorId, droits.anchor);
  for (const a of cons.anchors) set.set(a.anchorId, a);
  for (const a of hon.anchors) set.set(a.anchorId, a);
  if (hyp.applicable) {
    set.set(hyp.rateAnchor.anchorId, hyp.rateAnchor);
    set.set(hyp.fixedFeeAnchor.anchorId, hyp.fixedFeeAnchor);
  }
  for (const z of redZones) {
    for (const a of z.citationAnchors) set.set(a.anchorId, a);
  }
  return Array.from(set.values());
}

/* ─── Passport builder (the artifact returned to UI / MCP / API) ────── */

export function buildNotaryPassport(inputs: NotaryInputs): NotaryPassport {
  const calculation = computeNotaryFees(inputs);
  const isBlocked = calculation.redZones.some((z) => z.severity === 'block');

  // Effective-range computation across cited anchors
  const effectiveDates = calculation.citations
    .map((c) => c.effectiveFrom)
    .filter(Boolean)
    .sort();
  const effectiveFrom = effectiveDates[0] ?? '2011-09-22';
  const effectiveTos = calculation.citations
    .map((c) => c.effectiveTo)
    .filter(Boolean) as string[];
  const effectiveTo = effectiveTos.length ? effectiveTos.sort()[0] : null;

  return {
    version: NOTARY_PASSPORT_VERSION,
    generatedAt: new Date().toISOString(),
    ratesEdition: NOTARY_RATES_EDITION,
    effectiveRange: { from: effectiveFrom, to: effectiveTo },
    inputsSummary: {
      propertyValue: inputs.propertyValue,
      propertyType: inputs.propertyType,
      isNewConstruction: inputs.isNewConstruction,
      mortgageAmount: inputs.mortgageAmount,
      region: inputs.region,
    },
    isBlocked,
    calculation: isBlocked ? null : calculation,
    assumptions: buildAssumptions(inputs, calculation),
    warnings: buildWarnings(calculation),
    citations: calculation.citations,
    questionsForNotary: buildQuestionsForNotary(inputs, calculation),
    privacyNotice:
      "Aucune donnée saisie n'est stockée par Mo7ami. Le calcul s'effectue intégralement dans votre navigateur.",
    disclaimer:
      "Ce calcul est une simulation indicative basée sur le Code Général des Impôts (Art. 133), le barème ANCFCC de la Conservation Foncière, et le barème officiel du Conseil National de l'Ordre des Notaires Maroc, en vigueur en 2026. Il ne constitue pas un devis. Pour un montant définitif, consultez un notaire inscrit au barreau marocain.",
  };
}

function buildAssumptions(
  inputs: NotaryInputs,
  calc: NotaryBreakdown
): string[] {
  const out: string[] = [];
  out.push(
    `Valeur du bien : ${inputs.propertyValue.toLocaleString('fr-FR')} MAD (prix déclaré ou valeur vénale, la plus élevée).`
  );
  out.push(
    `Classification : ${labelForPropertyType(inputs.propertyType)} — droits d'enregistrement ${(
      calc.droitsEnregistrement.rate * 100
    ).toFixed(2)}% (CGI Art. 133).`
  );
  out.push(
    `Conservation Foncière : ${(CONSERVATION_RATE * 100).toFixed(2)}% + ${CONSERVATION_FIXED_FEE} MAD de droit fixe (barème ANCFCC, parcelle unique).`
  );
  out.push(
    `Honoraires notaire : barème dégressif (1,50 / 1,25 / 1,00 / 0,75%) + plancher ${HONORAIRES_MIN_HT} MAD HT + TVA 10% (CGI Art. 99-2°).`
  );
  if (inputs.mortgageAmount > 0) {
    out.push(
      `Financement bancaire : ${inputs.mortgageAmount.toLocaleString('fr-FR')} MAD — inscription d'hypothèque 1% + droit fixe (≈ ${HYPOTHEQUE_FIXED_FEE} MAD).`
    );
  } else {
    out.push(
      "Acquisition au comptant — pas d'inscription d'hypothèque (économie ≈ 1% du montant financé)."
    );
  }
  out.push(
    `Timbres et frais divers : fourchette ${TIMBRES_AMOUNT_LOW_MAD}-${TIMBRES_AMOUNT_HIGH_MAD} MAD (variable selon l'étude notariale).`
  );
  return out;
}

function buildWarnings(calc: NotaryBreakdown): string[] {
  return calc.redZones
    .filter((z) => z.severity === 'warn')
    .map((z) => z.titleFr);
}

function buildQuestionsForNotary(
  inputs: NotaryInputs,
  calc: NotaryBreakdown
): string[] {
  const q: string[] = [];
  q.push(
    "Quelle est la valeur vénale retenue par l'Administration fiscale pour ce bien ?"
  );
  q.push(
    "Le bordereau d'enregistrement précise-t-il les rates appliquées (CGI Art. 133) ?"
  );
  if (inputs.propertyType === 'commercial') {
    q.push(
      "L'Administration fiscale risque-t-elle de requalifier ce bien (taux 6% au lieu de 4%) ?"
    );
  }
  if (inputs.isNewConstruction) {
    q.push(
      "S'agit-il d'une VEFA / promotion immobilière soumise à la TVA ? Quel est l'impact sur l'assiette des droits ?"
    );
  }
  if (inputs.mortgageAmount > 0) {
    q.push(
      "La banque facture-t-elle des frais de mainlevée et de gestion en sus de l'inscription d'hypothèque ?"
    );
  }
  q.push(
    "Le devis du notaire détaille-t-il les timbres et frais de dossier (fourchette typique 700-1 800 MAD) ?"
  );
  q.push(
    "L'acte sera-t-il enregistré dans le délai légal de 30 jours pour éviter les majorations ?"
  );
  // Suppress unused parameter warning (kept for forward-compat signature).
  void calc;
  return q;
}

function labelForPropertyType(t: PropertyType): string {
  switch (t) {
    case 'logement_social':
      return 'logement social';
    case 'logement_standard':
      return "logement / habitation";
    case 'terrain':
      return 'terrain nu';
    case 'commercial':
      return 'local commercial / professionnel';
    case 'unknown':
    default:
      return 'inconnu';
  }
}

/* ─── MCP / API exports ──────────────────────────────────────────────── */

/**
 * Flat, MCP-ready response shape. Strips the NotaryPassport down to
 * what an LLM agent actually needs to cite in a user-facing answer.
 *
 * Used by `app/api/mcp/route.ts` (Phase D) and by `/api/case-prep/notary/compute` (Phase D).
 */
export interface NotaryMcpResponse {
  inputs_summary: NotaryPassport['inputsSummary'];
  is_blocked: boolean;
  totals_mad: {
    droits_enregistrement: number;
    conservation_fonciere: number;
    honoraires_ht: number;
    honoraires_tva: number;
    honoraires_ttc: number;
    timbres_low: number;
    timbres_high: number;
    timbres_mid: number;
    hypotheque: number;
    total: number;
    total_low: number;
    total_high: number;
    total_as_pct_of_value: number;
  } | null;
  honoraires_bracket_walk:
    | Array<{
        slice: string;
        rate: number;
        slice_amount_mad: number;
        contribution_mad: number;
        anchor_id: string;
      }>
    | null;
  rates_edition: string;
  effective_range: { from: string; to: string | null };
  red_zones: Array<{
    code: string;
    severity: 'block' | 'warn';
    title_fr: string;
    title_en: string;
    recommendation_fr: string;
    recommendation_en: string;
  }>;
  citations: Array<{
    anchor_id: string;
    label: string;
    article: string;
    source_url: string;
    effective_from: string;
  }>;
  version: string;
  disclaimer: string;
  verify_at_url: string;
}

/**
 * Convert a passport into the MCP/API response shape. Stable contract —
 * external integrations depend on this. Bump version on any breaking change.
 */
export function toMcpResponse(
  passport: NotaryPassport,
  baseUrl = 'https://mo7ami.ai'
): NotaryMcpResponse {
  const c = passport.calculation;
  return {
    inputs_summary: passport.inputsSummary,
    is_blocked: passport.isBlocked,
    totals_mad: c
      ? {
          droits_enregistrement: round2(c.droitsEnregistrement.amount),
          conservation_fonciere: round2(c.conservationFonciere.totalAmount),
          honoraires_ht: round2(c.honoraires.totalHT),
          honoraires_tva: round2(c.honoraires.tva),
          honoraires_ttc: round2(c.honoraires.totalTTC),
          timbres_low: c.timbresEtDivers.amountLow,
          timbres_high: c.timbresEtDivers.amountHigh,
          timbres_mid: round2(
            (c.timbresEtDivers.amountLow + c.timbresEtDivers.amountHigh) / 2
          ),
          hypotheque: round2(c.hypotheque.applicable ? c.hypotheque.amount : 0),
          total: round2(c.total),
          total_low: round2(c.totalLow),
          total_high: round2(c.totalHigh),
          total_as_pct_of_value: round4(c.totalAsPctOfValue),
        }
      : null,
    honoraires_bracket_walk:
      c?.honoraires.bracketWalk.map((b) => ({
        slice: b.slice,
        rate: b.rate,
        slice_amount_mad: round2(b.sliceAmount),
        contribution_mad: round2(b.contribution),
        anchor_id: b.anchor.anchorId,
      })) ?? null,
    rates_edition: passport.ratesEdition,
    effective_range: passport.effectiveRange,
    red_zones:
      passport.calculation?.redZones.map((z) => ({
        code: z.code,
        severity: z.severity,
        title_fr: z.titleFr,
        title_en: z.titleEn,
        recommendation_fr: z.recommendationFr,
        recommendation_en: z.recommendationEn,
      })) ?? [],
    citations: passport.citations.map((a) => ({
      anchor_id: a.anchorId,
      label: a.label,
      article: a.articleOrReference ?? '',
      source_url: a.sourceUrl,
      effective_from: a.effectiveFrom,
    })),
    version: passport.version,
    disclaimer: passport.disclaimer,
    verify_at_url: `${baseUrl}/case-prep/notary${buildPermalinkSuffix(
      passport.inputsSummary
    )}`,
  };
}

/**
 * Build the permalink suffix for verify_at_url. MUST match the URL state
 * codec used by NotaryCalculatorClient (see Phase 1 UI):
 *   v  = propertyValue (integer MAD)
 *   pt = propertyType short code: soc / std / ter / com / unk
 *   m  = mortgageAmount (only if > 0)
 *   nb = isNewConstruction (1/0)
 *   r  = region (only if present)
 * Keep in sync if the UI codec evolves.
 */
function buildPermalinkSuffix(
  summary: NotaryPassport['inputsSummary']
): string {
  const params = new URLSearchParams();
  params.set('v', String(summary.propertyValue));
  const ptCode: Record<string, string> = {
    logement_social: 'soc',
    logement_standard: 'std',
    terrain: 'ter',
    commercial: 'com',
    unknown: 'unk',
  };
  params.set('pt', ptCode[summary.propertyType] ?? 'unk');
  if (summary.mortgageAmount > 0) {
    params.set('m', String(summary.mortgageAmount));
  }
  params.set('nb', summary.isNewConstruction ? '1' : '0');
  if (summary.region) {
    params.set('r', summary.region);
  }
  return `?${params.toString()}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}
