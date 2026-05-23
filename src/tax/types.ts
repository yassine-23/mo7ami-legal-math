/**
 * Types for the Mo7ami Tax Passport — Moroccan Salary / IR / CNSS 2026 calculator.
 *
 * Design rules baked into these types:
 *  - Every numeric rate carries citation metadata (source URL, lastVerified).
 *  - Inputs that we can't reliably compute land in `redZones` and the
 *    calculator returns a flagged result instead of fake precision.
 *  - No PII fields. No name, no email, no city for calculation purposes.
 */

export interface RateMetadata {
  label: string;
  value: number;
  unit: 'percent' | 'mad' | 'mad_per_year' | 'mad_per_month' | 'count';
  sourceName: string;
  sourceUrl: string;
  sourceYear: number;
  articleOrReference?: string;
  lastVerified: string; // ISO date
  sourceStatus: 'verified' | 'pending_official_verification';
  notes?: string;
}

export interface IRBracket {
  fromAnnualMAD: number;
  toAnnualMAD: number | null; // null = +infinity
  rate: number; // decimal, e.g. 0.34
  source: RateMetadata;
}

export type ContractType = 'cdi' | 'cdd' | 'internship' | 'unknown';
export type YesNoUnknown = 'yes' | 'no' | 'unknown';

export interface TaxPassportInputs {
  grossSalary: number;          // amount in MAD
  payFrequency: 'monthly' | 'annual';
  dependents: number;           // 0–10+
  contractType: ContractType;
  firstJob: YesNoUnknown;
  cnssCovered: YesNoUnknown;
  hasCimr: boolean;             // optional CIMR contribution
  cimrMonthly?: number;         // user-supplied CIMR contribution if any
  /**
   * Optional annual bonus (13th month, prime de rendement, prime de bilan).
   * Added to gross annual income and taxed via the same progressive scale.
   * Salary culture in Morocco frequently includes a 13th-month bonus —
   * displaying its real after-tax value is one of the most-requested calc
   * features in payroll calculators.
   */
  annualBonus?: number;
  // Red-zone declarations (user self-reports — when 'yes', block the calc
  // and recommend a professional instead; see red-zones.ts).
  isPublicSector: YesNoUnknown;
  hasMultipleEmployers: YesNoUnknown;
  hasForeignSalary: YesNoUnknown;
  hasOtherIncome: YesNoUnknown; // freelance, rental, equity, business
}

/**
 * Per-row data for the visual stacked-bar breakdown of where the gross goes.
 * Returned by `calculateBreakdownSlices()` in calculate.ts.
 */
export interface BreakdownSlice {
  key: 'net' | 'ir' | 'cnss' | 'amo' | 'cimr' | 'fraisPro';
  labelFr: string;
  labelAr: string;
  labelEn: string;
  amountAnnual: number;
  pctOfGross: number;          // 0..100
  color: string;               // tailwind bg class
}

/**
 * Marginal-rate analysis: what does the user actually keep on the NEXT MAD?
 * The most decision-relevant number for salary-negotiation moments.
 */
export interface MarginalRate {
  /** The current top IR bracket rate the user is in, e.g. 0.34 (= 34%) */
  topBracketRate: number;
  /** Per +1,000 MAD/month extra gross, how many MAD/month extra net */
  netGainPer1kMonthly: number;
  /** Effective overall tax-burden % on current salary (1 - net/gross) */
  effectiveTaxBurden: number;
}

export type RedZoneCode =
  | 'PUBLIC_SECTOR'
  | 'MULTIPLE_EMPLOYERS'
  | 'FOREIGN_SALARY'
  | 'MIXED_INCOME'
  | 'CNSS_NOT_COVERED'
  | 'CONTRACT_UNKNOWN'
  | 'FIRST_JOB_UNVERIFIED'
  | 'SALARY_OUTSIDE_TYPICAL_RANGE'
  | 'NO_CALCULATION_POSSIBLE';

export interface RedZone {
  code: RedZoneCode;
  severity: 'block' | 'warn';   // 'block' = no precise calc; 'warn' = calc with caveat
  // i18n: all three languages required for production deployment so users
  // landing via ?lang=ar or ?lang=en see warnings in their language.
  titleFr: string;
  titleAr: string;
  titleEn: string;
  explainerFr: string;
  explainerAr: string;
  explainerEn: string;
  recommendationFr: string;
  recommendationAr: string;
  recommendationEn: string;
}

export interface CalculationBreakdown {
  grossMonthly: number;
  grossAnnual: number;
  // Social
  cnssEmployeeAnnual: number;
  amoEmployeeAnnual: number;
  cimrAnnual: number;
  socialDeductionsTotal: number;
  // Tax computation
  professionalExpenses: number;
  taxableIncomeAnnual: number;
  grossIRAnnual: number;
  familyReductionAnnual: number;
  netIRAnnual: number;
  // Outputs
  netAnnual: number;
  netMonthly: number;
  // Slice-by-slice IR (for transparency)
  irByBracket: Array<{
    fromMAD: number;
    toMAD: number;
    rate: number;
    sliceAmount: number;
    contributionToIR: number;
  }>;
}

export interface TaxPassport {
  version: string;              // e.g. "1.2.2"
  generatedAt: string;          // ISO
  supportedScenario: string;    // human description of what we calculated
  inputsSummary: {
    grossMonthly: number;
    dependents: number;
    contractType: ContractType;
    cnssCovered: YesNoUnknown;
    hasCimr: boolean;
  };
  redZones: RedZone[];
  isBlocked: boolean;           // any RedZone with severity='block'
  calculation: CalculationBreakdown | null;  // null when blocked
  assumptions: string[];        // human-readable bullets
  warnings: string[];
  citations: RateMetadata[];
  questionsForEmployerAccountant: string[];
  privacyNotice: string;
  disclaimer: string;
}
