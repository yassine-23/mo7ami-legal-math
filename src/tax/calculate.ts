/**
 * Deterministic salary / IR / social-deductions calculation engine for the
 * Moroccan private-sector employee scenario.
 *
 * Pure functions. No I/O. No LLM. All rates sourced from ./constants.ts.
 * Boundary cases (round-trip at each bracket edge) are tested in
 * __tests__/calculate.test.ts.
 */

import {
  IR_BRACKETS_2026,
  FAMILY_REDUCTION,
  MAX_DEPENDENTS_FOR_REDUCTION,
  PROFESSIONAL_EXPENSES_HIGH_RATE,
  PROFESSIONAL_EXPENSES_LOW_RATE,
  PROFESSIONAL_EXPENSES_THRESHOLD_ANNUAL,
  PROFESSIONAL_EXPENSES_CAP_ANNUAL,
  CNSS_EMPLOYEE_RATE,
  CNSS_MONTHLY_CAP,
  AMO_EMPLOYEE_RATE,
  MAX_MONTHLY_SALARY_MAD,
} from './constants';
import type { CalculationBreakdown, TaxPassportInputs } from './types';

/**
 * Apply Morocco 2026 progressive IR scale to an annual taxable income.
 * Returns the gross IR (before family reduction) and a per-bracket trace.
 */
export function computeProgressiveIR(annualTaxable: number): {
  grossIR: number;
  byBracket: CalculationBreakdown['irByBracket'];
} {
  if (annualTaxable <= 0) {
    return { grossIR: 0, byBracket: [] };
  }
  let tax = 0;
  const byBracket: CalculationBreakdown['irByBracket'] = [];
  for (const b of IR_BRACKETS_2026) {
    const top = b.toAnnualMAD ?? Infinity;
    if (annualTaxable <= b.fromAnnualMAD) break;
    const sliceTop = Math.min(annualTaxable, top);
    const sliceAmount = Math.max(0, sliceTop - b.fromAnnualMAD);
    const contribution = sliceAmount * b.rate;
    tax += contribution;
    if (sliceAmount > 0) {
      byBracket.push({
        fromMAD: b.fromAnnualMAD,
        toMAD: top === Infinity ? annualTaxable : top,
        rate: b.rate,
        sliceAmount,
        contributionToIR: contribution,
      });
    }
    if (annualTaxable <= top) break;
  }
  return { grossIR: tax, byBracket };
}

/**
 * Family / dependent reduction (CGI Art. 74, LF 2025).
 * 600 MAD per dependent per year, capped at 6 dependents.
 */
export function computeFamilyReduction(dependents: number): number {
  const eligible = Math.max(0, Math.min(dependents, MAX_DEPENDENTS_FOR_REDUCTION));
  return eligible * FAMILY_REDUCTION.value;
}

/**
 * Professional expenses deduction (CGI Art. 59-I).
 * 35% up to 78,000 MAD/year gross annual taxable salary; 25% above that,
 * capped at 35,000 MAD/year.
 */
export function computeProfessionalExpenses(grossAnnual: number): number {
  const rate = grossAnnual <= PROFESSIONAL_EXPENSES_THRESHOLD_ANNUAL
    ? PROFESSIONAL_EXPENSES_LOW_RATE
    : PROFESSIONAL_EXPENSES_HIGH_RATE;
  return Math.min(grossAnnual * rate, PROFESSIONAL_EXPENSES_CAP_ANNUAL);
}

/**
 * Employee CNSS capped social-security contribution.
 * 4.48% on salary capped at 6,000 MAD/month.
 */
export function computeCnssEmployeeAnnual(monthlyGross: number): number {
  const cappedMonthly = Math.min(monthlyGross, CNSS_MONTHLY_CAP);
  return cappedMonthly * 12 * CNSS_EMPLOYEE_RATE;
}

/**
 * Employee AMO contribution. 2.26% uncapped.
 */
export function computeAmoEmployeeAnnual(grossAnnual: number): number {
  return grossAnnual * AMO_EMPLOYEE_RATE;
}

/**
 * Convert user input to a normalized monthly + annual gross pair.
 */
export function normalizeGross(
  amount: number,
  frequency: TaxPassportInputs['payFrequency']
): { monthly: number; annual: number } {
  if (frequency === 'annual') {
    return { monthly: amount / 12, annual: amount };
  }
  return { monthly: amount, annual: amount * 12 };
}

/**
 * The full calculation. Pure function: same inputs → same outputs forever.
 *
 * Does NOT decide whether to BLOCK the calculation — that's red-zone logic
 * (see ./red-zones.ts). Callers should check `isBlocked` BEFORE rendering
 * this output to the user.
 */
/**
 * Empty/zero-input breakdown. Returned when grossSalary is non-positive.
 * Surfacing zeroed-out values to the UI is the contract: the UI checks
 * `grossAnnual > 0` before rendering the result panel.
 */
function zeroBreakdown(): CalculationBreakdown {
  return {
    grossMonthly: 0,
    grossAnnual: 0,
    cnssEmployeeAnnual: 0,
    amoEmployeeAnnual: 0,
    cimrAnnual: 0,
    socialDeductionsTotal: 0,
    professionalExpenses: 0,
    taxableIncomeAnnual: 0,
    grossIRAnnual: 0,
    familyReductionAnnual: 0,
    netIRAnnual: 0,
    netAnnual: 0,
    netMonthly: 0,
    irByBracket: [],
  };
}

export function calculateSalary(inputs: TaxPassportInputs): CalculationBreakdown {
  // Guard: clamp input to non-negative + bail to zero-everything when there's
  // no salary. Prevents the v1.2 bug where bonus+CIMR with grossSalary=0 could
  // produce a negative net (e.g. "-51 MAD" / "-612 MAD/yr" reported by user).
  const safeGrossSalary = Math.max(0, inputs.grossSalary ?? 0);
  const { monthly: grossMonthly, annual: grossAnnualBase } = normalizeGross(
    safeGrossSalary,
    inputs.payFrequency
  );

  // Annual bonus (13th month, prime de rendement, prime de bilan) is added to
  // gross annual income and runs through the same progressive scale. The bonus
  // does NOT affect monthly CNSS cap but DOES contribute to AMO (uncapped) and
  // to taxable income. Negative bonus is clamped to 0 (defensive).
  const annualBonus = Math.max(0, inputs.annualBonus ?? 0);
  const grossAnnual = grossAnnualBase + annualBonus;

  // If after all the above the gross is still 0, refuse to compute negative
  // social deductions (CIMR can still be > 0 even with gross=0 → would push
  // net negative). Empty-everything is the honest output.
  if (grossAnnual <= 0) {
    return zeroBreakdown();
  }

  // Social
  const cnssEmployeeAnnual = inputs.cnssCovered === 'no'
    ? 0
    : computeCnssEmployeeAnnual(grossMonthly);
  const amoEmployeeAnnual = inputs.cnssCovered === 'no'
    ? 0
    : computeAmoEmployeeAnnual(grossAnnual);
  // CIMR is only applied if there's a real salary to deduct from — otherwise
  // a user with a stale CIMR value but no current salary would see negatives.
  const cimrAnnual = inputs.hasCimr && inputs.cimrMonthly && grossAnnual > 0
    ? Math.min(inputs.cimrMonthly * 12, grossAnnual)
    : 0;
  const socialDeductionsTotal = cnssEmployeeAnnual + amoEmployeeAnnual + cimrAnnual;

  // Tax computation
  const professionalExpenses = computeProfessionalExpenses(grossAnnual);
  const taxableIncomeAnnual = Math.max(
    0,
    grossAnnual - socialDeductionsTotal - professionalExpenses
  );
  const { grossIR: grossIRAnnual, byBracket: irByBracket } = computeProgressiveIR(taxableIncomeAnnual);
  const familyReductionAnnual = computeFamilyReduction(inputs.dependents);
  const netIRAnnual = Math.max(0, grossIRAnnual - familyReductionAnnual);

  // Outputs — net is clamped to non-negative as a final safety net.
  const netAnnual = Math.max(0, grossAnnual - socialDeductionsTotal - netIRAnnual);
  const netMonthly = netAnnual / 12;

  return {
    grossMonthly,
    grossAnnual,
    cnssEmployeeAnnual,
    amoEmployeeAnnual,
    cimrAnnual,
    socialDeductionsTotal,
    professionalExpenses,
    taxableIncomeAnnual,
    grossIRAnnual,
    familyReductionAnnual,
    netIRAnnual,
    netAnnual,
    netMonthly,
    irByBracket,
  };
}

// ─── v1.1 additions: marginal rate, reverse calc, breakdown slices ───────────
// (IR_BRACKETS_2026 already imported at top of file)

import type { BreakdownSlice, MarginalRate } from './types';

/**
 * Compute the marginal IR rate the user is currently in + the real net gain
 * per +1,000 MAD/mo extra gross. Both are intuitive answers to the
 * "should I negotiate a raise?" decision moment.
 */
export function calculateMarginalRate(inputs: TaxPassportInputs): MarginalRate {
  const base = calculateSalary(inputs);
  // If there's no real salary to compute against, marginal rate is undefined;
  // return zeros so the UI can hide the marginal-rate banner rather than
  // showing nonsense (NaN%, +Infinity MAD, etc.).
  if (base.grossAnnual <= 0) {
    return { topBracketRate: 0, netGainPer1kMonthly: 0, effectiveTaxBurden: 0 };
  }
  const bumped = calculateSalary({
    ...inputs,
    grossSalary: inputs.payFrequency === 'monthly'
      ? inputs.grossSalary + 1000
      : inputs.grossSalary + 12_000,
  });
  const netGainPer1kMonthly = bumped.netMonthly - base.netMonthly;

  // The top bracket the user's taxable income falls into
  let topBracketRate = 0;
  for (const b of IR_BRACKETS_2026) {
    if (base.taxableIncomeAnnual >= b.fromAnnualMAD) topBracketRate = b.rate;
  }

  const effectiveTaxBurden = 1 - base.netAnnual / base.grossAnnual;

  return {
    topBracketRate,
    netGainPer1kMonthly,
    effectiveTaxBurden,
  };
}

/**
 * Reverse calculation: solve for the gross monthly salary that produces a
 * desired net monthly figure, given the rest of `inputs`. Used for the
 * "I want X net, what gross should I ask?" job-offer scenario.
 *
 * Implementation: monotone bisection (calc is monotone in gross because
 * IR is non-decreasing). Converges in <30 iterations for any sane salary.
 * Returns `null` when the target is unreachable (e.g. negative or above
 * MAX_MONTHLY_SALARY_MAD).
 */
export function calculateGrossFromNet(
  targetNetMonthly: number,
  baseInputs: TaxPassportInputs,
  options: { maxIterations?: number; tolerance?: number } = {}
): number | null {
  if (targetNetMonthly <= 0) return null;
  const maxIter = options.maxIterations ?? 40;
  const tol = options.tolerance ?? 0.5; // MAD

  // Bounds in MAD/month — bracket the search
  let lo = 0;
  let hi = MAX_MONTHLY_SALARY_MAD;

  // Quick sanity ceiling: if even max returns less than target, target is
  // unreachable (e.g. user wants 10M net which exceeds reasonable salary).
  const ceiling = calculateSalary({ ...baseInputs, payFrequency: 'monthly', grossSalary: hi });
  if (ceiling.netMonthly < targetNetMonthly) return null;

  for (let i = 0; i < maxIter; i++) {
    const mid = (lo + hi) / 2;
    const r = calculateSalary({ ...baseInputs, payFrequency: 'monthly', grossSalary: mid });
    const delta = r.netMonthly - targetNetMonthly;
    if (Math.abs(delta) <= tol) return Math.round(mid);
    if (delta < 0) lo = mid;
    else hi = mid;
  }
  return Math.round((lo + hi) / 2);
}

/**
 * Build the slices of the visual stacked-bar breakdown: net + each deduction
 * as a percentage of gross. Returns an ordered array suitable for direct
 * rendering as a horizontal stacked bar (left → right = net → IR → CNSS → AMO).
 * Colors use Tailwind classes so the UI doesn't have to map.
 */
export function calculateBreakdownSlices(inputs: TaxPassportInputs): BreakdownSlice[] {
  const c = calculateSalary(inputs);
  const total = Math.max(1, c.grossAnnual); // guard /0
  const pct = (n: number) => Math.max(0, (n / total) * 100);

  const slices: BreakdownSlice[] = [
    {
      key: 'net',
      labelFr: 'Net à payer',
      labelAr: 'الصافي',
      labelEn: 'Net pay',
      amountAnnual: c.netAnnual,
      pctOfGross: pct(c.netAnnual),
      color: 'bg-teal-600 dark:bg-teal-500',
    },
    {
      key: 'ir',
      labelFr: 'IR',
      labelAr: 'الضريبة على الدخل',
      labelEn: 'Income tax',
      amountAnnual: c.netIRAnnual,
      pctOfGross: pct(c.netIRAnnual),
      color: 'bg-amber-500 dark:bg-amber-600',
    },
    {
      key: 'cnss',
      labelFr: 'CNSS',
      labelAr: 'CNSS',
      labelEn: 'CNSS',
      amountAnnual: c.cnssEmployeeAnnual,
      pctOfGross: pct(c.cnssEmployeeAnnual),
      color: 'bg-blue-500 dark:bg-blue-600',
    },
    {
      key: 'amo',
      labelFr: 'AMO',
      labelAr: 'AMO',
      labelEn: 'AMO',
      amountAnnual: c.amoEmployeeAnnual,
      pctOfGross: pct(c.amoEmployeeAnnual),
      color: 'bg-indigo-500 dark:bg-indigo-600',
    },
  ];
  if (c.cimrAnnual > 0) {
    slices.push({
      key: 'cimr',
      labelFr: 'CIMR',
      labelAr: 'CIMR',
      labelEn: 'CIMR',
      amountAnnual: c.cimrAnnual,
      pctOfGross: pct(c.cimrAnnual),
      color: 'bg-purple-500 dark:bg-purple-600',
    });
  }
  return slices;
}
