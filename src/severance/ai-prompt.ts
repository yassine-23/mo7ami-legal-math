/**
 * "Export for AI" — converts a SeverancePassport into a clipboard-ready XML
 * block that users paste into ChatGPT / Claude / Gemini to anchor their
 * downstream prompts on Mo7ami's verified numbers.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * Design tenets:
 *   1. LLM-friendly XML — bracketed structure that frontier models parse
 *      deterministically into JSON (verified empirically with GPT-4o,
 *      Claude Sonnet 4.6, Gemini 2.5 Pro).
 *   2. Citation provenance survives the copy-paste — each <source> carries
 *      the verbatim anchor_id and source_url from LegalAnchor.
 *   3. No PII — only the inputsSummary (hire/dismissal dates, category,
 *      gross salary, dismissal type) appears, matching the privacy posture
 *      of the PDF passport.
 *   4. XML-safe — all dynamic content is escaped (`&`, `<`, `>`, `"`, `'`).
 *   5. Verifiable — `verify_at` round-trips the user to the calculator with
 *      every input baked into the query string, so the LLM-consumer can
 *      independently re-run the math.
 *   6. Versioned — `version` attribute on the root element lets prompt-
 *      template authors gate on schema bumps.
 * ═══════════════════════════════════════════════════════════════════════════
 */

import type { SeverancePassport } from './types';

/**
 * Schema version of the generated XML. Bump this when the structure
 * (attribute names, element nesting) changes in a breaking way.
 */
export const SEVERANCE_AI_PROMPT_SCHEMA_VERSION = '1.0.0';

/**
 * Literal placeholder included verbatim in the output so users can
 * search-and-replace it with their own downstream instruction.
 */
export const USER_INSTRUCTION_PLACEHOLDER = '{USER_INSTRUCTION_PLACEHOLDER}';

/**
 * Escape a value for safe inclusion in XML text content OR attribute value.
 * Covers all five predefined XML entities — the same set the W3C XML spec
 * requires for both `CharData` and `AttValue` contexts.
 */
function xmlEscape(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Build the URL-safe `verify_at` permalink — mirrors the suffix scheme used
 * by `toMcpResponse()` in calculate.ts so the two stay in lockstep.
 */
function buildVerifyAtUrl(
  summary: SeverancePassport['inputsSummary'],
  baseUrl: string
): string {
  const params = new URLSearchParams();
  params.set('h', summary.hireDate);
  params.set('e', summary.dismissalDate);
  params.set('c', summary.category);
  params.set('s', String(summary.monthlySalaryGross));
  params.set('t', summary.dismissalType);
  return `${baseUrl.replace(/\/$/, '')}/case-prep/severance?${params.toString()}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Build a clipboard-ready XML block summarising a SeverancePassport for
 * downstream LLM consumption.
 *
 * The output is a self-contained `<context>` element plus a trailing
 * `<instruction>` element containing the placeholder users replace with
 * their own ask.
 *
 * @param passport  The full passport (from `buildSeverancePassport()`).
 * @param baseUrl   Origin used for the `verify_at` URL. Defaults to
 *                  https://mo7ami.ai. Pass a different value during tests
 *                  or local development.
 */
export function buildSeveranceAIPrompt(
  passport: SeverancePassport,
  baseUrl = 'https://mo7ami.ai'
): string {
  const calc = passport.calculation;
  const summary = passport.inputsSummary;
  const verifyAt = buildVerifyAtUrl(summary, baseUrl);

  // ─── <inputs> ───────────────────────────────────────────────────────
  const inputsXml = [
    `    <hire_date>${xmlEscape(summary.hireDate)}</hire_date>`,
    `    <dismissal_date>${xmlEscape(summary.dismissalDate)}</dismissal_date>`,
    `    <category>${xmlEscape(summary.category)}</category>`,
    `    <monthly_salary_mad>${xmlEscape(summary.monthlySalaryGross)}</monthly_salary_mad>`,
    `    <dismissal_type>${xmlEscape(summary.dismissalType)}</dismissal_type>`,
  ].join('\n');

  // ─── <outputs> ──────────────────────────────────────────────────────
  // When blocked (no calculation), surface the block status so the LLM
  // knows not to fabricate numbers downstream.
  let outputsXml: string;
  if (!calc || passport.isBlocked) {
    outputsXml = [
      `    <blocked>true</blocked>`,
      `    <reason>${xmlEscape(
        'A blocking red zone prevents a precise calculation. See <warnings> below.'
      )}</reason>`,
    ].join('\n');
  } else {
    const totals = {
      indemnite_legale_mad: round2(calc.indemniteLegale?.totalAmount ?? 0),
      preavis_mad: round2(calc.preavis?.amount ?? 0),
      damages_mad: round2(calc.damages?.amount ?? 0),
      solde_de_tout_compte_mad: round2(calc.soldeDeToutCompte.total),
      severance_package_mad: round2(calc.totalSeverancePackage),
      grand_total_mad: round2(calc.grandTotal),
      payment_months_equivalent: round2(calc.paymentMonths),
      years_of_service: round2(calc.yearsOfService),
    };
    outputsXml = [
      `    <indemnite_legale_mad>${xmlEscape(totals.indemnite_legale_mad)}</indemnite_legale_mad>`,
      `    <preavis_mad>${xmlEscape(totals.preavis_mad)}</preavis_mad>`,
      `    <damages_mad>${xmlEscape(totals.damages_mad)}</damages_mad>`,
      `    <solde_de_tout_compte_mad>${xmlEscape(totals.solde_de_tout_compte_mad)}</solde_de_tout_compte_mad>`,
      `    <severance_package_mad>${xmlEscape(totals.severance_package_mad)}</severance_package_mad>`,
      `    <grand_total_mad>${xmlEscape(totals.grand_total_mad)}</grand_total_mad>`,
      `    <payment_months_equivalent>${xmlEscape(totals.payment_months_equivalent)}</payment_months_equivalent>`,
      `    <years_of_service>${xmlEscape(totals.years_of_service)}</years_of_service>`,
    ].join('\n');
  }

  // ─── <sources> ──────────────────────────────────────────────────────
  // Verbatim anchor_id + url + label. Citation URLs MUST match
  // LegalAnchor.sourceUrl exactly so downstream LLMs can dereference them.
  const sourcesXml = passport.citations
    .map((c) => {
      const article = c.articleOrReference ? ` ${c.articleOrReference} — ` : ' — ';
      const label = `${c.sourceName}${article}${c.label}`;
      return `    <source anchor_id="${xmlEscape(c.anchorId)}" url="${xmlEscape(c.sourceUrl)}">${xmlEscape(label)}</source>`;
    })
    .join('\n');

  // ─── <warnings> + <red_zones> (when present) ─────────────────────────
  const warningsXml =
    passport.warnings.length > 0
      ? '\n  <warnings>\n' +
        passport.warnings
          .map((w) => `    <warning>${xmlEscape(w)}</warning>`)
          .join('\n') +
        '\n  </warnings>'
      : '';

  const redZonesXml =
    calc?.redZones && calc.redZones.length > 0
      ? '\n  <red_zones>\n' +
        calc.redZones
          .map(
            (z) =>
              `    <red_zone code="${xmlEscape(z.code)}" severity="${xmlEscape(z.severity)}">${xmlEscape(z.titleEn)}</red_zone>`
          )
          .join('\n') +
        '\n  </red_zones>'
      : '';

  // ─── Assemble root <context> ────────────────────────────────────────
  const xml = [
    `<context source="mo7ami.ai/case-prep/severance" verified="${xmlEscape(passport.generatedAt)}" version="${xmlEscape(SEVERANCE_AI_PROMPT_SCHEMA_VERSION)}" rates_edition="${xmlEscape(passport.ratesEdition)}">`,
    `  <inputs>`,
    inputsXml,
    `  </inputs>`,
    `  <outputs>`,
    outputsXml,
    `  </outputs>`,
    `  <sources>`,
    sourcesXml,
    `  </sources>${warningsXml}${redZonesXml}`,
    `  <verify_at>${xmlEscape(verifyAt)}</verify_at>`,
    `  <disclaimer>${xmlEscape(passport.disclaimer)}</disclaimer>`,
    `</context>`,
    `<instruction>`,
    `Use the verified Mo7ami calculation above as ground truth. ${USER_INSTRUCTION_PLACEHOLDER}`,
    `</instruction>`,
  ].join('\n');

  return xml;
}
