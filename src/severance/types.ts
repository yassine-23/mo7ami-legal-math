/**
 * Types for the Mo7ami Severance Passport — Indemnité de licenciement
 * calculator anchored on Loi 65-99 (Code du Travail).
 *
 * Design rules baked in:
 *   - Every numeric rate comes from lib/legal-anchors (not hardcoded here).
 *   - Inputs that signal a complex case (faute grave alleged, convention
 *     collective, multi-employer) trigger red zones and a lawyer-handoff
 *     CTA instead of fake precision.
 *   - No PII fields. No name, no email, no employer identity. Just the
 *     facts of the case.
 *   - Outputs include FULL citation trail per line so the PDF passport
 *     can render a Sources page automatically.
 */

import type { LegalAnchor } from '../legal-anchors';

/* ─── Inputs ─────────────────────────────────────────────────────────── */

/**
 * Three statutory categories under Décret 2-04-469.
 * 'unknown' lands in a red zone — we don't guess what category the user is.
 */
export type EmployeeCategory = 'cadre' | 'employe' | 'ouvrier' | 'unknown';

/**
 * Type of contract — matters for severance eligibility:
 *   - CDI (indéterminé): full Art. 53 / 41 / 43 regime applies.
 *   - CDD (déterminé): different rules; early termination has its own
 *     indemnité regime under Art. 33; surfaces as a red zone in v1.
 *   - Internship (stage): not covered by Code du Travail severance.
 *   - Unknown: red zone.
 */
export type ContractType = 'cdi' | 'cdd' | 'stage' | 'unknown';

/**
 * How the dismissal is characterized:
 *   - legitimate: dismissal for cause acknowledged by the employee, with
 *     proper procedure. Owes Art. 53 severance + (if not given) Art. 43
 *     preavis. No damages.
 *   - unjust:    licenciement abusif / "sans motif valable". Owes Art. 53
 *                + Art. 43 + Art. 41 damages (1.5 mo × years, cap 36 mo).
 *   - gross-fault: employer invokes Art. 39 faute grave. Owes nothing,
 *                BUT this is contested at the Tribunal social. Red zone.
 *   - mutual:    rupture conventionnelle / amiable. Negotiated; outside
 *                the legal grid. Red zone — surfaces a lawyer CTA.
 *   - unknown:   user doesn't know. Red zone.
 */
export type DismissalType =
  | 'legitimate'
  | 'unjust'
  | 'gross-fault'
  | 'mutual'
  | 'unknown';

/**
 * Yes/No/Unknown ternary, mirrors the tax-calc convention.
 */
export type YesNoUnknown = 'yes' | 'no' | 'unknown';

/**
 * Convention collective markers. We don't encode every CCT (banks,
 * automotive, manufacturing, etc.) — each can override the legal floor
 * with more favorable severance. When the user reports being covered by
 * any CCT, we surface a red zone with a lawyer-handoff CTA.
 */
export type ConventionCollectiveStatus =
  | 'none'      // no CCT applies (rare but possible for small employers)
  | 'covered'   // user knows a CCT applies (will likely override)
  | 'unknown';  // user doesn't know

export interface SeveranceInputs {
  /** ISO date of hire. Required. */
  hireDate: string;

  /**
   * ISO date of dismissal. Defaults to today if not provided. Combined
   * with hireDate to compute yearsOfService (decimal precision).
   */
  dismissalDate: string;

  /** Statutory category — see EmployeeCategory above. */
  category: EmployeeCategory;

  /**
   * Monthly gross salary in MAD. The Art. 53 base. Includes regular
   * advantages per Cour de Cassation jurisprudence — see
   * regularBonusMonthly below if there's a recurring bonus.
   */
  monthlySalaryGross: number;

  /**
   * Monthly recurring bonus / advantage (paid every cycle, not one-off).
   * Adds to the effective base salary per jurisprudence. Excludes:
   *   - one-off bonuses (prime de fin d'année paid annually)
   *   - family allowances (allocations familiales — exempt by statute)
   *   - expense reimbursements (frais professionnels)
   */
  regularBonusMonthly: number;

  contractType: ContractType;
  dismissalType: DismissalType;

  /**
   * Did the employer give the legal preavis notice period?
   * If true, no preavis indemnity owed. If false, owed.
   */
  preavisGiven: YesNoUnknown;

  /**
   * Unused paid leave days at termination. Standard MA accrual is 1.5
   * days per month worked = 18 days/year for regular employees, 24
   * days/year after 10 years. Defaults to 0.
   */
  unusedLeaveDays: number;

  /**
   * Whether the prorata 13th month (or equivalent annual bonus) applies
   * per the employer's payroll practice or CCT. Defaults to 'unknown' —
   * red zone surfaces with "Confirm with your payroll".
   */
  proratratThirteenthMonth: YesNoUnknown;

  /** CCT coverage marker — see type docs. */
  conventionCollective: ConventionCollectiveStatus;

  /**
   * Red-zone declarations (user self-reports — when 'yes', the calc
   * either blocks or surfaces a strong handoff CTA).
   */
  isPublicSector: YesNoUnknown;
  hasMultipleEmployers: YesNoUnknown;
  hasForeignSalary: YesNoUnknown;
}

/* ─── Outputs ────────────────────────────────────────────────────────── */

/**
 * Per-bracket detail for the Art. 53 severance walk. The PDF passport
 * uses this to render the cumulative-bracket table users can verify.
 */
export interface SeveranceBracketDetail {
  bracketLabel: '1-5y' | '6-10y' | '11-15y' | '16+y';
  yearsApplied: number;        // years of service falling in this bracket
  hoursPerYear: number;        // 96 / 144 / 192 / 240
  hoursAccumulated: number;    // yearsApplied × hoursPerYear
  amountMAD: number;           // hoursAccumulated × hourlyRate
  anchor: LegalAnchor;         // the source anchor for this bracket
}

/**
 * The IndemniteLegale block (Art. 53) — total + per-bracket trail.
 */
export interface IndemniteLegaleBreakdown {
  yearsOfService: number;          // decimal — derived from dates
  hourlyRate: number;              // monthly base / 191
  effectiveMonthlyBase: number;    // monthlyGross + regularBonusMonthly
  brackets: SeveranceBracketDetail[];
  totalHours: number;
  totalAmount: number;
}

/**
 * The Préavis block (Art. 43 / Décret 2-04-469).
 * Amount is 0 if preavis was given; positive if employer skipped it.
 */
export interface PreavisBreakdown {
  durationMonths: number;          // 0..3
  durationDays: number;            // 0 or 8 (for non-cadre < 1y)
  amount: number;                  // 0 if preavisGiven === 'yes'
  skippedReason: string | null;    // null if owed, explanation if 0
  anchor: LegalAnchor;
}

/**
 * The Dommages block (Art. 41). Only populated when dismissalType === 'unjust'.
 */
export interface DamagesBreakdown {
  applicable: boolean;
  monthsRequested: number;         // 1.5 × years (uncapped intermediate)
  monthsAwarded: number;           // min(monthsRequested, 36)
  cappedAt36Months: boolean;
  amount: number;
  multiplierAnchor: LegalAnchor;
  capAnchor: LegalAnchor;
}

/**
 * Solde de tout compte — leave + prorata 13th month components.
 * Computed regardless of dismissal type (except gross-fault for some).
 */
export interface SoldeDeToutCompteBreakdown {
  unusedLeaveDays: number;
  unusedLeaveDailyRate: number;    // monthlyBase / 26 (convention)
  unusedLeavePay: number;

  proratratThirteenthMonth: {
    applicable: boolean;
    monthsServedThisYear: number;
    amount: number;
  };

  total: number;
}

/* ─── Red zones (mirror tax-calc pattern) ───────────────────────────── */

export type SeveranceRedZoneCode =
  | 'INELIGIBLE_UNDER_6_MONTHS'      // Art. 52 — block
  | 'GROSS_FAULT_ALLEGED'            // Art. 39 — block (contested at Tribunal)
  | 'CDD_CONTRACT'                   // different regime, not v1 scope — warn
  | 'INTERNSHIP'                     // no severance — block
  | 'PUBLIC_SECTOR'                  // different statute (Fonction Publique) — block
  | 'CATEGORY_UNKNOWN'               // block — can't resolve preavis
  | 'CONTRACT_UNKNOWN'               // block
  | 'DISMISSAL_TYPE_UNKNOWN'         // warn — calc on 'legitimate' assumption
  | 'CONVENTION_COLLECTIVE_COVERED'  // warn — CCT may grant more
  | 'MULTIPLE_EMPLOYERS'             // warn — apportionment complexity
  | 'FOREIGN_SALARY'                 // warn — exchange rate + sourcing
  | 'MUTUAL_TERMINATION'             // warn — negotiated, no legal grid
  | 'HIGH_VALUE_THRESHOLD'           // lead-gen trigger at >100k MAD total
  | 'PREAVIS_STATUS_UNKNOWN';        // warn — assume not given

export interface SeveranceRedZone {
  code: SeveranceRedZoneCode;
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

export interface SeveranceBreakdown {
  // Service duration
  yearsOfService: number;
  monthsOfService: number;
  isEligibleForIndemnite: boolean;  // false if < 6 months

  // Sub-blocks
  indemniteLegale: IndemniteLegaleBreakdown | null;  // null if ineligible
  preavis: PreavisBreakdown | null;                  // null if not applicable
  damages: DamagesBreakdown | null;                  // null unless unjust
  soldeDeToutCompte: SoldeDeToutCompteBreakdown;     // always

  // Totals
  totalSeverancePackage: number;     // indemnité + preavis + damages
  grandTotal: number;                // + solde de tout compte
  paymentMonths: number;             // grandTotal / monthlySalaryGross

  // Citations + red zones surfaced
  citations: LegalAnchor[];
  redZones: SeveranceRedZone[];
}

/* ─── Passport (full citation-backed artifact) ───────────────────────── */

export interface SeverancePassport {
  /** Calculator version baked into the result for forward-compat. */
  version: string;
  /** ISO timestamp when generated. */
  generatedAt: string;
  /** Rates edition (e.g. "2026" — for the Sources page header). */
  ratesEdition: string;
  /** Effective-from / effective-to range for the rates used. */
  effectiveRange: {
    from: string;       // earliest effectiveFrom across cited anchors
    to: string | null;  // earliest effectiveTo, or null if all open-ended
  };

  /** Inputs summary (no PII). */
  inputsSummary: {
    hireDate: string;
    dismissalDate: string;
    category: EmployeeCategory;
    monthlySalaryGross: number;
    dismissalType: DismissalType;
  };

  /** True if any redZone is severity='block'. */
  isBlocked: boolean;

  /** Null when isBlocked is true (we don't compute optimistic numbers). */
  calculation: SeveranceBreakdown | null;

  /** Human-readable assumptions baked into the calc. */
  assumptions: string[];

  /** Things the user should verify with HR / payroll / lawyer. */
  warnings: string[];

  /** Full deduplicated list of cited anchors for the Sources page. */
  citations: LegalAnchor[];

  /** Suggested questions the user should ask their employer's payroll. */
  questionsForPayroll: string[];

  /** Privacy + disclaimer (rendered in PDF footer). */
  privacyNotice: string;
  disclaimer: string;
}
