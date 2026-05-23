/**
 * Tests for the Moroccan IR / CNSS / AMO calculation engine.
 *
 * Boundary-case tests at every bracket edge guarantee the progressive
 * scale wraps correctly. Snapshot-like assertions on full salary scenarios
 * lock in v1 behavior so regressions to the calc engine fail loudly.
 */

import {
  calculateBreakdownSlices,
  calculateGrossFromNet,
  calculateMarginalRate,
  calculateSalary,
  computeAmoEmployeeAnnual,
  computeCnssEmployeeAnnual,
  computeFamilyReduction,
  computeProfessionalExpenses,
  computeProgressiveIR,
  normalizeGross,
} from '../calculate';
import { buildTaxPassport } from '../passport';
import {
  AMO_EMPLOYEE_RATE,
  CNSS_EMPLOYEE_RATE,
  CNSS_MONTHLY_CAP,
  FAMILY_REDUCTION,
  IR_BRACKETS_2026,
  MAX_DEPENDENTS_FOR_REDUCTION,
  PROFESSIONAL_EXPENSES_CAP_ANNUAL,
  PROFESSIONAL_EXPENSES_HIGH_RATE,
  PROFESSIONAL_EXPENSES_LOW_RATE,
  PROFESSIONAL_EXPENSES_THRESHOLD_ANNUAL,
} from '../constants';
import type { TaxPassportInputs } from '../types';

const baseInputs: TaxPassportInputs = {
  grossSalary: 10_000,
  payFrequency: 'monthly',
  dependents: 0,
  contractType: 'cdi',
  firstJob: 'no',
  cnssCovered: 'yes',
  hasCimr: false,
  isPublicSector: 'no',
  hasMultipleEmployers: 'no',
  hasForeignSalary: 'no',
  hasOtherIncome: 'no',
};

describe('computeProgressiveIR — IR brackets CGI 2026', () => {
  it('returns 0 for non-positive taxable income', () => {
    expect(computeProgressiveIR(0).grossIR).toBe(0);
    expect(computeProgressiveIR(-100).grossIR).toBe(0);
  });

  it('returns 0 within the exonerated tranche (≤ 40,000 MAD/year)', () => {
    expect(computeProgressiveIR(40_000).grossIR).toBe(0);
    expect(computeProgressiveIR(39_999).grossIR).toBe(0);
  });

  it('taxes at 10% in tranche 2 (40,001 → 60,000)', () => {
    // 10% on (50,000 - 40,000) = 1,000
    expect(computeProgressiveIR(50_000).grossIR).toBeCloseTo(1_000, 2);
    // exact boundary at 60,000 → 10% of 20,000 = 2,000
    expect(computeProgressiveIR(60_000).grossIR).toBeCloseTo(2_000, 2);
  });

  it('stacks brackets correctly up to tranche 6', () => {
    // 100,000 → 10% * 20k + 20% * 20k + 30% * 20k = 2,000 + 4,000 + 6,000 = 12,000
    expect(computeProgressiveIR(100_000).grossIR).toBeCloseTo(12_000, 2);
    // 180,000 → 12,000 + 34% * 80,000 = 12,000 + 27,200 = 39,200
    expect(computeProgressiveIR(180_000).grossIR).toBeCloseTo(39_200, 2);
    // 200,000 → 39,200 + 37% * 20,000 = 39,200 + 7,400 = 46,600
    expect(computeProgressiveIR(200_000).grossIR).toBeCloseTo(46_600, 2);
  });

  it('returns per-bracket breakdown that sums back to gross IR', () => {
    const { grossIR, byBracket } = computeProgressiveIR(150_000);
    const sum = byBracket.reduce((acc, b) => acc + b.contributionToIR, 0);
    expect(sum).toBeCloseTo(grossIR, 4);
    expect(byBracket.length).toBe(5); // tranches 1+2+3+4+5 (1 is 0% exonerated)
  });
});

describe('computeFamilyReduction — CGI Art. 74 (LF 2025/2026)', () => {
  it('returns 0 for 0 dependents', () => {
    expect(computeFamilyReduction(0)).toBe(0);
  });

  it('returns 600 MAD per dependent up to the cap', () => {
    expect(computeFamilyReduction(1)).toBe(600);
    expect(computeFamilyReduction(3)).toBe(1_800);
    expect(computeFamilyReduction(6)).toBe(3_600);
  });

  it('caps at 6 dependents (3,600 MAD/year)', () => {
    expect(computeFamilyReduction(7)).toBe(3_600);
    expect(computeFamilyReduction(20)).toBe(3_600);
  });

  it('FAMILY_REDUCTION constant matches MAX_DEPENDENTS contract', () => {
    expect(FAMILY_REDUCTION.value).toBe(600);
    expect(MAX_DEPENDENTS_FOR_REDUCTION).toBe(6);
  });
});

describe('computeProfessionalExpenses — CGI Art. 59-I', () => {
  it('applies 35% when gross annual salary does not exceed 78,000 MAD', () => {
    expect(computeProfessionalExpenses(60_000)).toBeCloseTo(21_000, 2);
    expect(computeProfessionalExpenses(PROFESSIONAL_EXPENSES_THRESHOLD_ANNUAL)).toBeCloseTo(27_300, 2);
  });

  it('applies 25% when gross annual salary exceeds 78,000 MAD', () => {
    expect(computeProfessionalExpenses(80_000)).toBeCloseTo(20_000, 2);
    expect(computeProfessionalExpenses(120_000)).toBeCloseTo(30_000, 2);
  });

  it('caps at 35,000 MAD/year for high salaries', () => {
    expect(computeProfessionalExpenses(140_000)).toBeCloseTo(35_000, 2);
    expect(computeProfessionalExpenses(200_000)).toBe(35_000);
    expect(computeProfessionalExpenses(1_000_000)).toBe(35_000);
  });

  it('hits cap exactly at gross = cap / high rate (140,000)', () => {
    expect(PROFESSIONAL_EXPENSES_LOW_RATE).toBe(0.35);
    expect(PROFESSIONAL_EXPENSES_HIGH_RATE).toBe(0.25);
    const breakpoint = PROFESSIONAL_EXPENSES_CAP_ANNUAL / PROFESSIONAL_EXPENSES_HIGH_RATE;
    expect(breakpoint).toBeCloseTo(140_000, 0);
    expect(computeProfessionalExpenses(140_000)).toBeCloseTo(35_000, 2);
  });
});

describe('CNSS + AMO employee deductions', () => {
  it('CNSS uses 4.48% on monthly salary capped at 6,000 MAD/month', () => {
    // Monthly < cap: 5,000 * 0.0448 * 12 = 2,688
    expect(computeCnssEmployeeAnnual(5_000)).toBeCloseTo(2_688, 2);
    // Monthly > cap: capped at 6,000 → 6,000 * 0.0448 * 12 = 3,225.60
    expect(computeCnssEmployeeAnnual(20_000)).toBeCloseTo(3_225.6, 2);
  });

  it('AMO is 2.26% uncapped on gross annual', () => {
    expect(computeAmoEmployeeAnnual(120_000)).toBeCloseTo(2_712, 2);
    expect(computeAmoEmployeeAnnual(60_000)).toBeCloseTo(1_356, 2);
  });

  it('constants line up with rates exposed to consumers', () => {
    expect(CNSS_EMPLOYEE_RATE).toBe(0.0448);
    expect(CNSS_MONTHLY_CAP).toBe(6_000);
    expect(AMO_EMPLOYEE_RATE).toBe(0.0226);
  });
});

describe('normalizeGross', () => {
  it('monthly → both', () => {
    expect(normalizeGross(10_000, 'monthly')).toEqual({ monthly: 10_000, annual: 120_000 });
  });

  it('annual → both', () => {
    expect(normalizeGross(120_000, 'annual')).toEqual({ monthly: 10_000, annual: 120_000 });
  });
});

describe('calculateSalary — full scenarios', () => {
  it('locks in a typical mid-range case (10,000 MAD/month gross, 0 dependents)', () => {
    const r = calculateSalary(baseInputs);
    expect(r.grossMonthly).toBe(10_000);
    expect(r.grossAnnual).toBe(120_000);
    // CNSS: 6,000 cap × 12 × 4.48% = 3,225.6
    expect(r.cnssEmployeeAnnual).toBeCloseTo(3_225.6, 2);
    // AMO: 120,000 × 2.26% = 2,712
    expect(r.amoEmployeeAnnual).toBeCloseTo(2_712, 2);
    // Prof. expenses: 25% × 120,000 = 30,000
    expect(r.professionalExpenses).toBe(30_000);
    // Taxable: 120,000 - 3,225.6 - 2,712 - 30,000 = 84,062.4
    expect(r.taxableIncomeAnnual).toBeCloseTo(84_062.4, 2);
    // IR on 84,062.4 → 10% × 20,000 + 20% × 20,000 + 30% × 4,062.4 = 7,218.72
    expect(r.grossIRAnnual).toBeCloseTo(7_218.72, 2);
    expect(r.familyReductionAnnual).toBe(0);
    expect(r.netIRAnnual).toBeCloseTo(7_218.72, 2);
    // Net annual: 120,000 - 3,225.6 - 2,712 - 7,218.72 = 106,843.68
    expect(r.netAnnual).toBeCloseTo(106_843.68, 2);
    expect(r.netMonthly).toBeCloseTo(8_903.64, 2);
  });

  it('honors dependents — reduces net IR by 600 × N', () => {
    const r0 = calculateSalary({ ...baseInputs, dependents: 0 });
    const r3 = calculateSalary({ ...baseInputs, dependents: 3 });
    expect(r3.familyReductionAnnual).toBe(1_800);
    expect(r3.netIRAnnual).toBeCloseTo(r0.netIRAnnual - 1_800, 2);
    expect(r3.netAnnual).toBeCloseTo(r0.netAnnual + 1_800, 2);
  });

  it('skips CNSS+AMO when user declares cnssCovered=no', () => {
    const r = calculateSalary({ ...baseInputs, cnssCovered: 'no' });
    expect(r.cnssEmployeeAnnual).toBe(0);
    expect(r.amoEmployeeAnnual).toBe(0);
    expect(r.socialDeductionsTotal).toBe(0);
  });

  it('subtracts CIMR contribution from taxable income', () => {
    const noCimr = calculateSalary(baseInputs);
    const withCimr = calculateSalary({ ...baseInputs, hasCimr: true, cimrMonthly: 500 });
    // CIMR 500/mo = 6,000/yr extra deduction
    expect(withCimr.cimrAnnual).toBe(6_000);
    expect(withCimr.taxableIncomeAnnual).toBeCloseTo(noCimr.taxableIncomeAnnual - 6_000, 2);
    expect(withCimr.netIRAnnual).toBeLessThan(noCimr.netIRAnnual);
  });

  it('never returns negative net IR after large family reduction', () => {
    // 4,500 MAD/month, 6 dependents → IR ≤ family reduction
    const r = calculateSalary({ ...baseInputs, grossSalary: 4_500, dependents: 6 });
    expect(r.netIRAnnual).toBeGreaterThanOrEqual(0);
  });

  it('IR brackets fully verified — sanity-check constants vs LF 2025/2026', () => {
    expect(IR_BRACKETS_2026[0].rate).toBe(0);
    expect(IR_BRACKETS_2026[IR_BRACKETS_2026.length - 1].rate).toBe(0.37);
    expect(IR_BRACKETS_2026[0].source.sourceStatus).toBe('verified');
  });
});

describe('buildTaxPassport — passport assembly', () => {
  it('returns a fully-shaped passport for the typical case', () => {
    const p = buildTaxPassport(baseInputs);
    expect(p.version).toBe('1.2.2');
    expect(p.isBlocked).toBe(false);
    expect(p.calculation).not.toBeNull();
    expect(p.assumptions.length).toBeGreaterThan(0);
    expect(p.warnings.length).toBeGreaterThan(0);
    expect(p.citations.length).toBeGreaterThan(0);
    expect(p.questionsForEmployerAccountant.length).toBeGreaterThan(0);
    expect(p.privacyNotice).toContain('ne stocke');
    expect(p.disclaimer).toContain('avis fiscal');
  });

  it('every citation carries source URL + lastVerified + sourceStatus', () => {
    const p = buildTaxPassport(baseInputs);
    for (const c of p.citations) {
      expect(c.sourceUrl).toMatch(/^https?:\/\//);
      expect(c.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(['verified', 'pending_official_verification']).toContain(c.sourceStatus);
    }
  });

  it('cites only IR brackets touched by taxable income, not by gross salary', () => {
    const p = buildTaxPassport(baseInputs);
    const labels = p.citations.map(c => c.label);
    expect(labels).toContain('Tranche 4 : 80 001 → 100 000 MAD/an');
    expect(labels).not.toContain('Tranche 5 : 100 001 → 180 000 MAD/an');
  });

  it('blocks calculation when red-zone severity=block is triggered', () => {
    const p = buildTaxPassport({ ...baseInputs, isPublicSector: 'yes' });
    expect(p.isBlocked).toBe(true);
    expect(p.calculation).toBeNull();
    expect(p.redZones.some(z => z.code === 'PUBLIC_SECTOR')).toBe(true);
  });

  it('blocks for multiple employers, foreign salary, or mixed income', () => {
    for (const flag of ['hasMultipleEmployers', 'hasForeignSalary', 'hasOtherIncome'] as const) {
      const p = buildTaxPassport({ ...baseInputs, [flag]: 'yes' });
      expect(p.isBlocked).toBe(true);
    }
  });

  it('warns (but does not block) when CNSS is unknown or first-job', () => {
    const p1 = buildTaxPassport({ ...baseInputs, cnssCovered: 'unknown' });
    expect(p1.isBlocked).toBe(false);
    expect(p1.redZones.some(z => z.code === 'CNSS_NOT_COVERED')).toBe(true);

    const p2 = buildTaxPassport({ ...baseInputs, firstJob: 'yes' });
    expect(p2.isBlocked).toBe(false);
    expect(p2.redZones.some(z => z.code === 'FIRST_JOB_UNVERIFIED')).toBe(true);
  });
});

// ─── v1.1 features: bonus, marginal rate, reverse calc, breakdown ────────────

describe('annualBonus — 13th month / prime de rendement', () => {
  it('adds bonus to gross annual and runs through the same progressive scale', () => {
    const noBonus = calculateSalary(baseInputs);
    const withBonus = calculateSalary({ ...baseInputs, annualBonus: 10_000 });
    expect(withBonus.grossAnnual).toBe(noBonus.grossAnnual + 10_000);
    // The 10K bonus is taxed at ~30% (user is in tranche 4 at 80K-100K), so
    // expect ~3,000 MAD extra IR → ~7,000 extra net.
    expect(withBonus.netIRAnnual).toBeGreaterThan(noBonus.netIRAnnual);
    expect(withBonus.netAnnual).toBeGreaterThan(noBonus.netAnnual);
  });

  it('zero or undefined bonus is a no-op', () => {
    const r0 = calculateSalary({ ...baseInputs, annualBonus: 0 });
    const rUndef = calculateSalary({ ...baseInputs, annualBonus: undefined });
    const rBase = calculateSalary(baseInputs);
    expect(r0.netAnnual).toBeCloseTo(rBase.netAnnual, 2);
    expect(rUndef.netAnnual).toBeCloseTo(rBase.netAnnual, 2);
  });

  it('negative bonus is clamped to 0 (defensive)', () => {
    const rNeg = calculateSalary({ ...baseInputs, annualBonus: -5000 });
    const rBase = calculateSalary(baseInputs);
    expect(rNeg.netAnnual).toBeCloseTo(rBase.netAnnual, 2);
  });
});

describe('calculateMarginalRate — "should I negotiate a raise?"', () => {
  it('returns the correct top bracket rate for a mid-range salary', () => {
    // 10,000 MAD/mo gross → gross annual 120K → after prof. expenses (25% above 78K cap)
    // + CNSS + AMO → taxable annual ≈ 84,062 → top bracket = 30% (tranche 4: 80–100K)
    const r = calculateMarginalRate(baseInputs);
    expect(r.topBracketRate).toBe(0.30);
  });

  it('returns a positive net gain on +1,000 MAD/mo extra gross', () => {
    const r = calculateMarginalRate(baseInputs);
    expect(r.netGainPer1kMonthly).toBeGreaterThan(0);
    expect(r.netGainPer1kMonthly).toBeLessThan(1000);
  });

  it('effective tax burden is between 0 and 1 (sanity)', () => {
    const r = calculateMarginalRate(baseInputs);
    expect(r.effectiveTaxBurden).toBeGreaterThan(0);
    expect(r.effectiveTaxBurden).toBeLessThan(1);
  });

  it('higher salary → higher top bracket rate', () => {
    const lo = calculateMarginalRate({ ...baseInputs, grossSalary: 5_000 });
    const hi = calculateMarginalRate({ ...baseInputs, grossSalary: 30_000 });
    expect(hi.topBracketRate).toBeGreaterThan(lo.topBracketRate);
  });
});

describe('calculateGrossFromNet — reverse "I want X net, what gross?"', () => {
  it('round-trips: solving for net → gross → forward calc → original net', () => {
    const TARGET = 8_000; // MAD/mo net
    const gross = calculateGrossFromNet(TARGET, { ...baseInputs, grossSalary: 1, payFrequency: 'monthly' });
    expect(gross).toBeGreaterThan(0);
    const r = calculateSalary({ ...baseInputs, grossSalary: gross!, payFrequency: 'monthly' });
    expect(r.netMonthly).toBeCloseTo(TARGET, 0);
  });

  it('returns null for non-positive target', () => {
    expect(calculateGrossFromNet(0, baseInputs)).toBeNull();
    expect(calculateGrossFromNet(-100, baseInputs)).toBeNull();
  });

  it('returns null for unreachable target', () => {
    // 100M MAD/mo net is unreachable within sane salary bounds
    expect(calculateGrossFromNet(100_000_000, baseInputs)).toBeNull();
  });

  it('preserves dependents/CNSS context — same target with more dependents needs less gross', () => {
    const TARGET = 8_000;
    const gNoDeps = calculateGrossFromNet(TARGET, { ...baseInputs, dependents: 0 });
    const g6Deps = calculateGrossFromNet(TARGET, { ...baseInputs, dependents: 6 });
    expect(gNoDeps).not.toBeNull();
    expect(g6Deps).not.toBeNull();
    // More dependents → less IR → less gross needed for same net
    expect(g6Deps!).toBeLessThan(gNoDeps!);
  });
});

// v1.2.1 regression — bug reported 2026-05-21: a 0 MAD gross was producing
// "-51 MAD net" because CIMR + AMO ran without guards.
describe('calculateSalary — zero / negative-input guards (v1.2.1)', () => {
  it('returns zero-everything when grossSalary = 0 (monthly)', () => {
    const r = calculateSalary({ ...baseInputs, grossSalary: 0 });
    expect(r.grossMonthly).toBe(0);
    expect(r.grossAnnual).toBe(0);
    expect(r.netMonthly).toBe(0);
    expect(r.netAnnual).toBe(0);
    expect(r.cnssEmployeeAnnual).toBe(0);
    expect(r.amoEmployeeAnnual).toBe(0);
    expect(r.cimrAnnual).toBe(0);
    expect(r.socialDeductionsTotal).toBe(0);
  });

  it('returns zero-everything when grossSalary = 0 (annual)', () => {
    const r = calculateSalary({ ...baseInputs, grossSalary: 0, payFrequency: 'annual' });
    expect(r.netAnnual).toBe(0);
  });

  it('clamps negative grossSalary to 0', () => {
    const r = calculateSalary({ ...baseInputs, grossSalary: -1000 });
    expect(r.netAnnual).toBe(0);
    expect(r.grossAnnual).toBe(0);
  });

  it('does NOT apply CIMR when gross is 0 (was the bug source)', () => {
    const r = calculateSalary({
      ...baseInputs,
      grossSalary: 0,
      hasCimr: true,
      cimrMonthly: 500, // would have produced cimrAnnual=6000 → netAnnual=-6000 pre-fix
    });
    expect(r.cimrAnnual).toBe(0);
    expect(r.netAnnual).toBe(0);
  });

  it('netAnnual is never negative even in absurd inputs', () => {
    // High CIMR + low salary should clamp to 0, not go negative
    const r = calculateSalary({
      ...baseInputs,
      grossSalary: 1_000, // tiny salary
      hasCimr: true,
      cimrMonthly: 5_000, // ridiculous CIMR
    });
    expect(r.netAnnual).toBeGreaterThanOrEqual(0);
    expect(r.netMonthly).toBeGreaterThanOrEqual(0);
  });

  it('marginal rate returns zeros for empty input (no NaN)', () => {
    const r = calculateMarginalRate({ ...baseInputs, grossSalary: 0 });
    expect(r.topBracketRate).toBe(0);
    expect(r.netGainPer1kMonthly).toBe(0);
    expect(Number.isFinite(r.effectiveTaxBurden)).toBe(true);
    expect(r.effectiveTaxBurden).toBe(0);
  });
});

describe('calculateBreakdownSlices — visual stacked-bar data', () => {
  it('returns slices that sum to ≤100% of gross (rounding tolerance)', () => {
    const slices = calculateBreakdownSlices(baseInputs);
    const sumPct = slices.reduce((a, s) => a + s.pctOfGross, 0);
    expect(sumPct).toBeGreaterThan(99);
    expect(sumPct).toBeLessThan(101);
  });

  it('net slice is the largest for a typical salary', () => {
    const slices = calculateBreakdownSlices(baseInputs);
    const net = slices.find(s => s.key === 'net')!;
    const ir = slices.find(s => s.key === 'ir')!;
    expect(net.pctOfGross).toBeGreaterThan(ir.pctOfGross);
  });

  it('includes CIMR slice only when CIMR is contributed', () => {
    const noCimr = calculateBreakdownSlices(baseInputs);
    expect(noCimr.find(s => s.key === 'cimr')).toBeUndefined();
    const withCimr = calculateBreakdownSlices({ ...baseInputs, hasCimr: true, cimrMonthly: 500 });
    expect(withCimr.find(s => s.key === 'cimr')).toBeDefined();
  });

  it('every slice has a tailwind color class', () => {
    const slices = calculateBreakdownSlices(baseInputs);
    for (const s of slices) {
      expect(s.color).toMatch(/^bg-/);
    }
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// SMIG anchor — locks in the legal minimum-wage floor used by the calculator
// as default + first preset. Numbers come from Décret n° 2.25.983 published
// in BO n° 7469 (17.92 MAD/h × 191 h/month = 3,422.72 MAD/month) for the
// private non-agricultural sector under Loi 65-99 (Code du Travail).
// ──────────────────────────────────────────────────────────────────────────────
describe('SMIG anchor (CGI 2026 / Code du Travail Loi 65-99)', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const {
    SMIG_HOURLY_RATE_MAD,
    SMIG_WORKING_HOURS_MONTH,
    SMIG_2026_MONTHLY,
    SMIG_META,
    MIN_MONTHLY_SALARY_MAD,
  } = require('../constants');

  it('SMIG hourly × monthly hours rounds to the published monthly floor', () => {
    expect(SMIG_HOURLY_RATE_MAD).toBe(17.92);
    expect(SMIG_WORKING_HOURS_MONTH).toBe(191);
    // 17.92 × 191 = 3,422.72 → displayed as 3,423 MAD/month
    expect(SMIG_2026_MONTHLY).toBe(3_423);
    expect(Math.round(SMIG_HOURLY_RATE_MAD * SMIG_WORKING_HOURS_MONTH)).toBe(
      SMIG_2026_MONTHLY,
    );
  });

  it('MIN_MONTHLY_SALARY_MAD is anchored to SMIG (no parallel constant)', () => {
    expect(MIN_MONTHLY_SALARY_MAD).toBe(SMIG_2026_MONTHLY);
  });

  it('SMIG_META is marked verified with a non-stale lastVerified date', () => {
    expect(SMIG_META.sourceStatus).toBe('verified');
    expect(SMIG_META.unit).toBe('mad_per_month');
    expect(SMIG_META.value).toBe(SMIG_2026_MONTHLY);
    expect(SMIG_META.articleOrReference).toContain('2.25.983');
    expect(SMIG_META.sourceUrl).toContain('BO_7469_Ar.pdf');
    // YYYY-MM-DD ISO format from TODAY constant
    expect(SMIG_META.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('a salary AT the SMIG produces a non-zero, non-negative net', () => {
    const r = calculateSalary({ ...baseInputs, grossSalary: SMIG_2026_MONTHLY });
    expect(r.netMonthly).toBeGreaterThan(0);
    expect(r.netMonthly).toBeLessThanOrEqual(SMIG_2026_MONTHLY);
    // SMIG sits below the 40,000 MAD/yr IR exoneration floor → IR = 0
    expect(r.netIRAnnual).toBe(0);
  });

  it('a salary BELOW the SMIG triggers the SALARY_OUTSIDE_TYPICAL_RANGE warn red-zone', () => {
    const passport = buildTaxPassport({
      ...baseInputs,
      grossSalary: SMIG_2026_MONTHLY - 1,
    });
    const zone = passport.redZones.find(
      (z) => z.code === 'SALARY_OUTSIDE_TYPICAL_RANGE',
    );
    expect(zone).toBeDefined();
    expect(zone!.severity).toBe('warn');
    // Should cite SMIG in all three languages
    expect(zone!.titleFr).toContain('SMIG');
    expect(zone!.titleAr).toContain('SMIG');
    expect(zone!.titleEn).toContain('minimum wage');
    // Should reference Loi 65-99 (Code du Travail) in the explainer
    expect(zone!.explainerFr).toMatch(/65-99|356/);
    expect(zone!.explainerEn).toMatch(/65-99|356/);
    expect(zone!.explainerFr).toContain('2.25.983');
    expect(zone!.explainerEn).toContain('2.25.983');
  });

  it('passport citations include the SMIG source metadata', () => {
    const passport = buildTaxPassport({ ...baseInputs, grossSalary: SMIG_2026_MONTHLY });
    expect(passport.citations.some((c) => c.label === SMIG_META.label)).toBe(true);
  });

  it('a salary AT the SMIG does NOT trigger the below-SMIG red-zone', () => {
    const passport = buildTaxPassport({ ...baseInputs, grossSalary: SMIG_2026_MONTHLY });
    const zone = passport.redZones.find(
      (z) => z.code === 'SALARY_OUTSIDE_TYPICAL_RANGE',
    );
    expect(zone).toBeUndefined();
  });

  it('a salary of 0 does NOT trigger below-SMIG warning (empty-state handled separately)', () => {
    // Zero input is the empty state — UI shows "enter salary" rather than
    // a "below SMIG" warning, so the red-zone must not fire here.
    const passport = buildTaxPassport({ ...baseInputs, grossSalary: 0 });
    const zone = passport.redZones.find(
      (z) => z.code === 'SALARY_OUTSIDE_TYPICAL_RANGE',
    );
    expect(zone).toBeUndefined();
  });
});
