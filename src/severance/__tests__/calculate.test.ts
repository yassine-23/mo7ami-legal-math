/**
 * Severance Calculator — math correctness tests.
 *
 * Every test below locks a specific legal rule from Loi 65-99 (Code du
 * Travail) or Décret 2-04-469. A test failure here means the open-source
 * math engine has drifted from primary source — investigate via the
 * `lib/legal-anchors/labor-code.ts` ledger before changing test values.
 *
 * Conventions:
 *   - Salaries in MAD.
 *   - Years computed via 365.25-day convention to absorb leap years.
 *   - Hours-per-month base = 191 (Art. 184 application).
 *   - Damages multiplier = 1.5, cap = 36 months (Art. 41 post-2003).
 *   - Eligibility floor = 6 months continuous service (Art. 52).
 */

import {
  buildSeverancePassport,
  computeDamages,
  computeEffectiveMonthlyBase,
  computeHourlyRate,
  computeIndemniteLegale,
  computeMonthsServedThisYear,
  computePreavis,
  computeSeverance,
  computeSoldeDeToutCompte,
  computeYearsOfService,
  detectRedZones,
  resolvePreavisAnchor,
  toMcpResponse,
} from '../calculate';
import type { SeveranceInputs } from '../types';

/* ─── Test fixtures ──────────────────────────────────────────────────── */

const baseInputs: SeveranceInputs = {
  hireDate: '2016-05-23',
  dismissalDate: '2026-05-23', // exactly 10 years
  category: 'cadre',
  monthlySalaryGross: 15_000,
  regularBonusMonthly: 0,
  contractType: 'cdi',
  dismissalType: 'legitimate',
  preavisGiven: 'no',
  unusedLeaveDays: 0,
  proratratThirteenthMonth: 'no',
  conventionCollective: 'none',
  isPublicSector: 'no',
  hasMultipleEmployers: 'no',
  hasForeignSalary: 'no',
};

function withInputs(overrides: Partial<SeveranceInputs>): SeveranceInputs {
  return { ...baseInputs, ...overrides };
}

const APPROX = 0.5; // 0.5 MAD tolerance for rounding

/* ─── Date arithmetic ────────────────────────────────────────────────── */

describe('computeYearsOfService', () => {
  it('returns exactly 10 years for a 2016-05-23 → 2026-05-23 span', () => {
    const y = computeYearsOfService('2016-05-23', '2026-05-23');
    // 10 years × 365.25 / 365 ≈ 10.0068... due to leap years (2016, 2020, 2024)
    // We accept tight tolerance around 10.0
    expect(y).toBeGreaterThan(9.99);
    expect(y).toBeLessThan(10.02);
  });

  it('returns ~5 years exactly when the span is 5 calendar years', () => {
    const y = computeYearsOfService('2021-01-01', '2026-01-01');
    expect(y).toBeGreaterThan(4.99);
    expect(y).toBeLessThan(5.01);
  });

  it('returns a fractional value for partial years', () => {
    const y = computeYearsOfService('2025-05-23', '2026-05-23');
    expect(y).toBeGreaterThan(0.99);
    expect(y).toBeLessThan(1.01);
  });

  it('returns 0 when hire and dismissal dates are equal', () => {
    expect(computeYearsOfService('2026-05-23', '2026-05-23')).toBe(0);
  });

  it('handles a 6-month tenure as 0.5 years', () => {
    const y = computeYearsOfService('2025-11-23', '2026-05-23');
    expect(y).toBeGreaterThan(0.49);
    expect(y).toBeLessThan(0.51);
  });

  it('computeMonthsServedThisYear returns ~4.7 months for May 23 dismissal', () => {
    const m = computeMonthsServedThisYear('2026-05-23');
    expect(m).toBeGreaterThan(4.6);
    expect(m).toBeLessThan(4.85);
  });
});

/* ─── Hourly rate (Art. 184 → 191 h/mo) ──────────────────────────────── */

describe('computeHourlyRate', () => {
  it('15,000 MAD / 191 h ≈ 78.534 MAD/h', () => {
    expect(computeHourlyRate(15_000)).toBeCloseTo(78.534, 2);
  });
  it('10,000 MAD / 191 h ≈ 52.356 MAD/h', () => {
    expect(computeHourlyRate(10_000)).toBeCloseTo(52.356, 2);
  });
  it('returns 0 when monthly base is 0 or negative', () => {
    expect(computeHourlyRate(0)).toBe(0);
    expect(computeHourlyRate(-1000)).toBe(0);
  });
  it('computeEffectiveMonthlyBase sums gross + recurring bonus', () => {
    expect(
      computeEffectiveMonthlyBase(
        withInputs({ monthlySalaryGross: 12_000, regularBonusMonthly: 3_000 })
      )
    ).toBe(15_000);
  });
});

/* ─── Art. 53 bracket walk ──────────────────────────────────────────── */

describe('computeIndemniteLegale — bracket walk per Art. 53', () => {
  it('5y exactly @ 10,000 MAD = 480 h × 52.356 ≈ 25,131 MAD', () => {
    const ind = computeIndemniteLegale(
      withInputs({
        hireDate: '2021-05-23',
        dismissalDate: '2026-05-23',
        monthlySalaryGross: 10_000,
      }),
      5,
      10_000
    );
    expect(ind).not.toBeNull();
    expect(ind!.totalHours).toBeCloseTo(480, 0); // 5y × 96 h/y
    expect(ind!.totalAmount).toBeCloseTo(25_131, 0);
    expect(ind!.brackets).toHaveLength(1);
    expect(ind!.brackets[0].bracketLabel).toBe('1-5y');
  });

  it('10y exactly @ 15,000 MAD = 1,200 h × 78.534 ≈ 94,241 MAD (canonical case)', () => {
    const ind = computeIndemniteLegale(baseInputs, 10, 15_000);
    expect(ind).not.toBeNull();
    expect(ind!.totalHours).toBe(1_200); // 5×96 + 5×144
    expect(ind!.totalAmount).toBeCloseTo(94_241, 0);
    expect(ind!.brackets).toHaveLength(2);
    expect(ind!.brackets[0].hoursPerYear).toBe(96);
    expect(ind!.brackets[1].hoursPerYear).toBe(144);
  });

  it('12y @ 10,000 MAD = 1,584 h × 52.356 ≈ 82,932 MAD', () => {
    const ind = computeIndemniteLegale(baseInputs, 12, 10_000);
    expect(ind).not.toBeNull();
    expect(ind!.totalHours).toBe(1_584); // 5×96 + 5×144 + 2×192
    expect(ind!.totalAmount).toBeCloseTo(82_932, 0); // precise: 1584 × (10000/191) = 82,931.94
    expect(ind!.brackets).toHaveLength(3);
  });

  it('15y exactly @ 10,000 MAD = 2,160 h (5×96 + 5×144 + 5×192)', () => {
    const ind = computeIndemniteLegale(baseInputs, 15, 10_000);
    expect(ind!.totalHours).toBe(2_160);
    expect(ind!.brackets).toHaveLength(3);
    expect(ind!.brackets[2].bracketLabel).toBe('11-15y');
  });

  it('20y @ 10,000 MAD = 3,360 h (5×96 + 5×144 + 5×192 + 5×240)', () => {
    const ind = computeIndemniteLegale(baseInputs, 20, 10_000);
    expect(ind!.totalHours).toBe(3_360);
    expect(ind!.brackets).toHaveLength(4);
    expect(ind!.brackets[3].bracketLabel).toBe('16+y');
    expect(ind!.brackets[3].hoursPerYear).toBe(240);
  });

  it('24y @ 10,000 MAD = 4,320 h × 52.356 ≈ 226,178 MAD', () => {
    const ind = computeIndemniteLegale(baseInputs, 24, 10_000);
    expect(ind!.totalHours).toBe(4_320);
    expect(ind!.totalAmount).toBeCloseTo(226_178, 0);
  });

  it('returns null when monthsOfService < 6 (Art. 52 eligibility)', () => {
    const ind = computeIndemniteLegale(
      withInputs({
        hireDate: '2026-01-01',
        dismissalDate: '2026-05-23',
        monthlySalaryGross: 15_000,
      }),
      0.4, // < 6 months
      15_000
    );
    expect(ind).toBeNull();
  });

  it('boundary: exactly 5 years places years at end of bracket 1', () => {
    const ind = computeIndemniteLegale(baseInputs, 5, 10_000);
    expect(ind!.brackets).toHaveLength(1);
    expect(ind!.brackets[0].yearsApplied).toBe(5);
  });

  it('boundary: 5.5 years splits across brackets 1 and 2', () => {
    const ind = computeIndemniteLegale(baseInputs, 5.5, 10_000);
    expect(ind!.brackets).toHaveLength(2);
    expect(ind!.brackets[0].yearsApplied).toBe(5);
    expect(ind!.brackets[1].yearsApplied).toBeCloseTo(0.5, 5);
  });
});

/* ─── Art. 41 / Décret 2-04-469 — Préavis ────────────────────────────── */

describe('resolvePreavisAnchor', () => {
  it('cadre <1y → 1 month', () => {
    const a = resolvePreavisAnchor('cadre', 0.5);
    expect(a.value).toBe(1);
    expect(a.unit).toBe('months');
  });
  it('cadre 1-5y → 2 months', () => {
    expect(resolvePreavisAnchor('cadre', 3).value).toBe(2);
  });
  it('cadre >5y → 3 months', () => {
    expect(resolvePreavisAnchor('cadre', 10).value).toBe(3);
  });
  it('employé <1y → 8 days', () => {
    const a = resolvePreavisAnchor('employe', 0.5);
    expect(a.value).toBe(8);
    expect(a.unit).toBe('days');
  });
  it('employé 1-5y → 1 month', () => {
    expect(resolvePreavisAnchor('employe', 3).value).toBe(1);
  });
  it('employé >5y → 2 months', () => {
    expect(resolvePreavisAnchor('employe', 10).value).toBe(2);
  });
  it('ouvrier maps to non-cadre table (same as employé)', () => {
    expect(resolvePreavisAnchor('ouvrier', 10).value).toBe(2);
  });
});

describe('computePreavis', () => {
  it('cadre 10y @ 15,000 with preavis NOT given = 3 × 15,000 = 45,000 MAD', () => {
    const p = computePreavis(baseInputs, 10, 15_000);
    expect(p.durationMonths).toBe(3);
    expect(p.amount).toBe(45_000);
  });

  it('cadre 10y @ 15,000 with preavis GIVEN = 0 MAD', () => {
    const p = computePreavis(
      withInputs({ preavisGiven: 'yes' }),
      10,
      15_000
    );
    expect(p.amount).toBe(0);
    expect(p.skippedReason).toContain('accordé');
  });

  it('faute grave forfeits preavis (Art. 39 / Art. 61)', () => {
    const p = computePreavis(
      withInputs({ dismissalType: 'gross-fault', preavisGiven: 'no' }),
      10,
      15_000
    );
    expect(p.amount).toBe(0);
    expect(p.skippedReason).toContain('Faute grave');
  });

  it('non-cadre <1y → 8 days × (15,000/26) ≈ 4,615 MAD', () => {
    const p = computePreavis(
      withInputs({ category: 'employe' }),
      0.6,
      15_000
    );
    expect(p.durationDays).toBe(8);
    expect(p.amount).toBeCloseTo(8 * (15_000 / 26), 0);
  });
});

/* ─── Art. 41 — Damages (licenciement abusif) ────────────────────────── */

describe('computeDamages', () => {
  it('returns 0 when dismissal is legitimate', () => {
    const d = computeDamages(baseInputs, 10, 15_000);
    expect(d.applicable).toBe(false);
    expect(d.amount).toBe(0);
  });

  it('10y unjust @ 15,000 = 15 months × 15,000 = 225,000 MAD (under cap)', () => {
    const d = computeDamages(
      withInputs({ dismissalType: 'unjust' }),
      10,
      15_000
    );
    expect(d.applicable).toBe(true);
    expect(d.monthsRequested).toBe(15);
    expect(d.monthsAwarded).toBe(15);
    expect(d.cappedAt36Months).toBe(false);
    expect(d.amount).toBe(225_000);
  });

  it('exactly 24y unjust = 36 months × salary (boundary, just at cap)', () => {
    const d = computeDamages(
      withInputs({ dismissalType: 'unjust' }),
      24,
      10_000
    );
    expect(d.monthsRequested).toBe(36);
    expect(d.monthsAwarded).toBe(36);
    expect(d.cappedAt36Months).toBe(false); // not strictly above cap
    expect(d.amount).toBe(360_000);
  });

  it('30y unjust = 45 months requested, capped to 36 (Art. 41 plafond)', () => {
    const d = computeDamages(
      withInputs({ dismissalType: 'unjust' }),
      30,
      10_000
    );
    expect(d.monthsRequested).toBe(45);
    expect(d.monthsAwarded).toBe(36);
    expect(d.cappedAt36Months).toBe(true);
    expect(d.amount).toBe(360_000);
  });

  it('gross-fault dismissal → no damages (no abusif claim)', () => {
    const d = computeDamages(
      withInputs({ dismissalType: 'gross-fault' }),
      10,
      15_000
    );
    expect(d.amount).toBe(0);
  });
});

/* ─── Solde de tout compte ───────────────────────────────────────────── */

describe('computeSoldeDeToutCompte', () => {
  it('unused leave 10 days @ 15,000/mo = 10 × (15,000/26) ≈ 5,769 MAD', () => {
    const s = computeSoldeDeToutCompte(
      withInputs({ unusedLeaveDays: 10 }),
      15_000
    );
    expect(s.unusedLeavePay).toBeCloseTo(10 * (15_000 / 26), 0);
  });

  it('13th month applicable in mid-year → prorata to months served', () => {
    const s = computeSoldeDeToutCompte(
      withInputs({
        dismissalDate: '2026-06-30', // ~6 months into year
        proratratThirteenthMonth: 'yes',
      }),
      12_000
    );
    expect(s.proratratThirteenthMonth.applicable).toBe(true);
    expect(s.proratratThirteenthMonth.amount).toBeGreaterThan(5_500);
    expect(s.proratratThirteenthMonth.amount).toBeLessThan(7_000);
  });

  it('13th month NOT applicable → amount is 0', () => {
    const s = computeSoldeDeToutCompte(baseInputs, 15_000);
    expect(s.proratratThirteenthMonth.applicable).toBe(false);
    expect(s.proratratThirteenthMonth.amount).toBe(0);
  });
});

/* ─── Red zones ─────────────────────────────────────────────────────── */

describe('detectRedZones', () => {
  it('< 6 months service → INELIGIBLE_UNDER_6_MONTHS block zone', () => {
    const zones = detectRedZones(baseInputs, 3 /*months*/, 0);
    expect(zones.some((z) => z.code === 'INELIGIBLE_UNDER_6_MONTHS' && z.severity === 'block')).toBe(true);
  });

  it('faute grave → GROSS_FAULT_ALLEGED block zone', () => {
    const zones = detectRedZones(
      withInputs({ dismissalType: 'gross-fault' }),
      120,
      0
    );
    expect(zones.some((z) => z.code === 'GROSS_FAULT_ALLEGED' && z.severity === 'block')).toBe(true);
  });

  it('public sector → PUBLIC_SECTOR block zone', () => {
    const zones = detectRedZones(
      withInputs({ isPublicSector: 'yes' }),
      120,
      0
    );
    expect(zones.some((z) => z.code === 'PUBLIC_SECTOR' && z.severity === 'block')).toBe(true);
  });

  it('grandTotal > 100k MAD → HIGH_VALUE_THRESHOLD warn zone', () => {
    const zones = detectRedZones(baseInputs, 120, 150_000);
    expect(zones.some((z) => z.code === 'HIGH_VALUE_THRESHOLD' && z.severity === 'warn')).toBe(true);
  });

  it('convention collective covered → warn zone', () => {
    const zones = detectRedZones(
      withInputs({ conventionCollective: 'covered' }),
      120,
      0
    );
    expect(zones.some((z) => z.code === 'CONVENTION_COLLECTIVE_COVERED' && z.severity === 'warn')).toBe(true);
  });
});

/* ─── Orchestrator: computeSeverance + canonical scenarios ──────────── */

describe('computeSeverance — canonical scenarios', () => {
  // NOTE: tests that derive yearsOfService from dates use precision -2
  // (within 50 MAD) because the 365.25-day convention produces ~9.9986
  // years for a 10-calendar-year span containing 2 leap days. Tests that
  // call lower-level fns with an explicit `years` value use precision 0.

  it('10y cadre @ 15,000 MAD legitimate, preavis NOT given → ~139,241 MAD total', () => {
    const out = computeSeverance(baseInputs);
    expect(out.isEligibleForIndemnite).toBe(true);
    expect(out.indemniteLegale!.totalAmount).toBeCloseTo(94_241, -2);
    expect(out.preavis!.amount).toBe(45_000);
    expect(out.damages!.amount).toBe(0); // legitimate
    expect(out.totalSeverancePackage).toBeCloseTo(139_241, -2);
    // Surface HIGH_VALUE_THRESHOLD warn zone (>100K)
    expect(
      out.redZones.some((z) => z.code === 'HIGH_VALUE_THRESHOLD')
    ).toBe(true);
  });

  it('12y cadre @ 10,000 MAD unjust, preavis NOT given → indemnité + preavis + damages', () => {
    const out = computeSeverance(
      withInputs({
        hireDate: '2014-05-23',
        dismissalDate: '2026-05-23',
        monthlySalaryGross: 10_000,
        dismissalType: 'unjust',
      })
    );
    expect(out.indemniteLegale!.totalAmount).toBeCloseTo(82_931, -2);
    expect(out.preavis!.amount).toBe(30_000); // cadre >5y = 3 mo × 10,000
    expect(out.damages!.amount).toBeCloseTo(180_000, -2); // 1.5 × years × 10,000
    expect(out.totalSeverancePackage).toBeCloseTo(292_931, -2);
  });

  it('faute grave → all zero, breakdown surfaces block zone', () => {
    const out = computeSeverance(
      withInputs({ dismissalType: 'gross-fault' })
    );
    expect(out.indemniteLegale).toBeNull();
    expect(out.preavis!.amount).toBe(0);
    expect(out.damages!.amount).toBe(0);
    expect(out.totalSeverancePackage).toBe(0);
    expect(
      out.redZones.some((z) => z.code === 'GROSS_FAULT_ALLEGED' && z.severity === 'block')
    ).toBe(true);
  });

  it('citations include working-hours base, tax-exemption cap, and Art. 53 brackets', () => {
    const out = computeSeverance(baseInputs);
    const ids = out.citations.map((c) => c.anchorId);
    expect(ids).toContain('labor-code.art-184.hours-per-month-effective');
    expect(ids).toContain('cgi.art-57-7.severance-exemption-cap');
    expect(ids).toContain('labor-code.art-53.bracket-1-5');
    expect(ids).toContain('labor-code.art-53.bracket-6-10');
  });
});

/* ─── Passport builder & MCP serializer ─────────────────────────────── */

describe('buildSeverancePassport', () => {
  it('embeds version + ratesEdition + effectiveRange', () => {
    const p = buildSeverancePassport(baseInputs);
    expect(p.version).toBe('1.0.0');
    expect(p.ratesEdition).toBe('2026');
    expect(p.effectiveRange.from).toBeTruthy();
  });

  it('isBlocked=true when faute grave is invoked', () => {
    const p = buildSeverancePassport(
      withInputs({ dismissalType: 'gross-fault' })
    );
    expect(p.isBlocked).toBe(true);
    expect(p.calculation).toBeNull();
  });

  it('includes a CGI Art. 57-7° question for payroll', () => {
    const p = buildSeverancePassport(baseInputs);
    expect(p.questionsForPayroll.some((q) => q.includes('57-7'))).toBe(true);
  });

  it('disclaimer references the Code du Travail and barreau marocain', () => {
    const p = buildSeverancePassport(baseInputs);
    expect(p.disclaimer).toMatch(/Code du Travail/);
    expect(p.disclaimer).toMatch(/barreau marocain/);
  });
});

describe('toMcpResponse — agent-layer contract', () => {
  it('returns flat JSON with totals_mad, citations, and verify_at_url', () => {
    const p = buildSeverancePassport(baseInputs);
    const r = toMcpResponse(p);
    expect(r.is_blocked).toBe(false);
    expect(r.totals_mad).not.toBeNull();
    expect(r.totals_mad!.indemnite_legale).toBeCloseTo(94_241, -2);
    expect(r.totals_mad!.preavis).toBe(45_000);
    expect(r.totals_mad!.grand_total).toBeCloseTo(139_241, -2);
    expect(r.verify_at_url).toContain('https://mo7ami.ai/case-prep/severance?');
    expect(r.verify_at_url).toContain('h=2016-05-23');
    expect(r.citations.length).toBeGreaterThan(3);
  });

  it('blocked passport returns totals_mad=null (no optimistic numbers)', () => {
    const p = buildSeverancePassport(
      withInputs({ dismissalType: 'gross-fault' })
    );
    const r = toMcpResponse(p);
    expect(r.is_blocked).toBe(true);
    expect(r.totals_mad).toBeNull();
    expect(r.bracket_breakdown).toBeNull();
  });

  it('every citation has anchor_id + article + source_url + effective_from', () => {
    const p = buildSeverancePassport(baseInputs);
    const r = toMcpResponse(p);
    for (const c of r.citations) {
      expect(c.anchor_id).toMatch(/^(labor-code|cgi)\./);
      expect(c.source_url).toMatch(/^https?:\/\//);
      expect(c.effective_from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
