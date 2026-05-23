/**
 * Tax Passport → MCP response adapter.
 *
 * Thin transform that flattens the rich `TaxPassport` into the same flat,
 * snake_case shape used by `toMcpResponse()` in
 * `lib/case-passport/severance/calculate.ts`. Keeping the two adapters
 * shape-aligned means the MCP route returns predictable JSON regardless of
 * which calculator the agent invoked.
 *
 * Stable contract — external integrations depend on this. Bump the
 * `version` field on every breaking change.
 */

import type { TaxPassport } from './types';

export interface TaxMcpResponse {
  inputs_summary: TaxPassport['inputsSummary'];
  is_blocked: boolean;
  totals_mad: {
    gross_annual: number;
    gross_monthly: number;
    net_annual: number;
    net_monthly: number;
    ir_net_annual: number;
    cnss_employee_annual: number;
    amo_employee_annual: number;
    cimr_annual: number;
    professional_expenses_annual: number;
    family_reduction_annual: number;
    taxable_income_annual: number;
  } | null;
  ir_by_bracket:
    | Array<{
        from_mad: number;
        to_mad: number;
        rate: number;
        slice_amount_mad: number;
        contribution_to_ir_mad: number;
      }>
    | null;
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
    source_year: number;
    last_verified: string;
  }>;
  version: string;
  disclaimer: string;
  verify_at_url: string;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Convert a TaxPassport into the flat MCP response shape.
 *
 * Citation `anchor_id` falls back to the article reference + source year
 * when the underlying RateMetadata predates the LegalAnchor migration
 * (Phase A.0). Once `lib/legal-anchors/cgi.ts` becomes the single source
 * of truth for tax constants, every citation will carry a real anchorId.
 */
export function toMcpResponse(
  passport: TaxPassport,
  baseUrl = 'https://mo7ami.ai'
): TaxMcpResponse {
  const c = passport.calculation;
  const summary = passport.inputsSummary;

  const params = new URLSearchParams();
  params.set('g', String(summary.grossMonthly));
  params.set('f', 'monthly');
  params.set('d', String(summary.dependents));
  params.set('ct', summary.contractType);
  params.set('cnss', summary.cnssCovered);
  if (summary.hasCimr) params.set('cimr', '1');

  return {
    inputs_summary: summary,
    is_blocked: passport.isBlocked,
    totals_mad: c
      ? {
          gross_annual: round2(c.grossAnnual),
          gross_monthly: round2(c.grossMonthly),
          net_annual: round2(c.netAnnual),
          net_monthly: round2(c.netMonthly),
          ir_net_annual: round2(c.netIRAnnual),
          cnss_employee_annual: round2(c.cnssEmployeeAnnual),
          amo_employee_annual: round2(c.amoEmployeeAnnual),
          cimr_annual: round2(c.cimrAnnual),
          professional_expenses_annual: round2(c.professionalExpenses),
          family_reduction_annual: round2(c.familyReductionAnnual),
          taxable_income_annual: round2(c.taxableIncomeAnnual),
        }
      : null,
    ir_by_bracket:
      c?.irByBracket.map((b) => ({
        from_mad: b.fromMAD,
        to_mad: b.toMAD,
        rate: b.rate,
        slice_amount_mad: round2(b.sliceAmount),
        contribution_to_ir_mad: round2(b.contributionToIR),
      })) ?? null,
    red_zones: passport.redZones.map((z) => ({
      code: z.code,
      severity: z.severity,
      title_fr: z.titleFr,
      title_en: z.titleEn,
      recommendation_fr: z.recommendationFr,
      recommendation_en: z.recommendationEn,
    })),
    citations: passport.citations.map((m) => ({
      // RateMetadata predates the LegalAnchor migration — derive a stable
      // pseudo-anchor from the article reference + source year so MCP
      // clients still get something to dereference.
      anchor_id: `tax.${(m.articleOrReference ?? 'unknown').toLowerCase().replace(/[^a-z0-9-]+/g, '-')}.${m.sourceYear}`,
      label: m.label,
      article: m.articleOrReference ?? '',
      source_url: m.sourceUrl,
      source_year: m.sourceYear,
      last_verified: m.lastVerified,
    })),
    version: passport.version,
    disclaimer: passport.disclaimer,
    verify_at_url: `${baseUrl.replace(/\/$/, '')}/case-prep/tax?${params.toString()}`,
  };
}
