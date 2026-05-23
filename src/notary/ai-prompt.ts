/**
 * "Export for AI" — converts a NotaryPassport into a clipboard-ready XML
 * block that users paste into ChatGPT / Claude / Gemini to anchor their
 * downstream prompts on Mo7ami's verified numbers.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * Design tenets (mirror of severance/ai-prompt.ts):
 *   1. LLM-friendly XML — bracketed structure that frontier models parse
 *      deterministically into JSON (verified empirically with GPT-4o,
 *      Claude Sonnet 4.6, Gemini 2.5 Pro).
 *   2. Citation provenance survives the copy-paste — each <source> carries
 *      the verbatim anchor_id and source_url from LegalAnchor.
 *   3. No PII — only the inputsSummary (property value, type, mortgage,
 *      construction flag, optional region) appears.
 *   4. XML-safe — all dynamic content is escaped (`&`, `<`, `>`, `"`, `'`).
 *   5. Verifiable — `verify_at` round-trips the user to the calculator
 *      with every input baked into the query string, so the LLM-consumer
 *      can independently re-run the math.
 *   6. Versioned — `version` attribute on the root element lets prompt-
 *      template authors gate on schema bumps.
 * ═══════════════════════════════════════════════════════════════════════════
 */

import type { NotaryPassport, PropertyType } from './types';

/**
 * Schema version of the generated XML. Bump this when the structure
 * (attribute names, element nesting) changes in a breaking way.
 */
export const NOTARY_AI_PROMPT_SCHEMA_VERSION = '1.0.0';

/**
 * Literal placeholder included verbatim in the output so users can
 * search-and-replace it with their own downstream instruction.
 */
export const USER_INSTRUCTION_PLACEHOLDER = '{USER_INSTRUCTION_PLACEHOLDER}';

/**
 * Short codes used in the permalink — kept in lock-step with
 * NotaryCalculatorClient's URL codec (v/pt/nb/m/r).
 */
const PROPERTY_TYPE_SHORT: Record<PropertyType, string> = {
  logement_social: 'soc',
  logement_standard: 'std',
  terrain: 'ter',
  commercial: 'com',
  unknown: 'unk',
};

/**
 * Escape a value for safe inclusion in XML text content OR attribute value.
 * Covers all five predefined XML entities — the same set the W3C XML spec
 * requires for both `CharData` and `AttValue` contexts.
 */
function xmlEscape(value: string | number | boolean): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Build the URL-safe `verify_at` permalink — mirrors the suffix scheme
 * used by NotaryCalculatorClient's `inputsToParams` helper so the two
 * stay in lockstep.
 *
 * Query params:
 *   v   = propertyValue       (integer MAD)
 *   pt  = propertyType        (soc / std / ter / com / unk)
 *   nb  = isNewConstruction   (1 / 0)
 *   m   = mortgageAmount      (integer MAD)
 *   r   = region              (optional, omitted when empty)
 */
function buildVerifyAtUrl(
  summary: NotaryPassport['inputsSummary'],
  baseUrl: string
): string {
  const params = new URLSearchParams();
  params.set('v', String(Math.max(0, summary.propertyValue || 0)));
  params.set(
    'pt',
    PROPERTY_TYPE_SHORT[summary.propertyType] ?? 'std'
  );
  params.set('nb', summary.isNewConstruction ? '1' : '0');
  params.set('m', String(Math.max(0, summary.mortgageAmount || 0)));
  if (summary.region && summary.region.trim().length > 0) {
    params.set('r', summary.region.trim().toLowerCase());
  }
  return `${baseUrl.replace(/\/$/, '')}/case-prep/notary?${params.toString()}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

/**
 * Build a clipboard-ready XML block summarising a NotaryPassport for
 * downstream LLM consumption.
 *
 * The output is a self-contained `<context>` element plus a trailing
 * `<instruction>` element containing the placeholder users replace with
 * their own ask.
 *
 * @param passport  The full passport (from `buildNotaryPassport()`).
 * @param baseUrl   Origin used for the `verify_at` URL. Defaults to
 *                  https://mo7ami.ai. Pass a different value during tests
 *                  or local development.
 */
export function buildNotaryAIPrompt(
  passport: NotaryPassport,
  baseUrl = 'https://mo7ami.ai'
): string {
  const calc = passport.calculation;
  const summary = passport.inputsSummary;
  const verifyAt = buildVerifyAtUrl(summary, baseUrl);

  // ─── <inputs> ───────────────────────────────────────────────────────
  const inputsLines = [
    `    <property_value_mad>${xmlEscape(summary.propertyValue)}</property_value_mad>`,
    `    <property_type>${xmlEscape(summary.propertyType)}</property_type>`,
    `    <is_new_construction>${xmlEscape(summary.isNewConstruction)}</is_new_construction>`,
    `    <mortgage_amount_mad>${xmlEscape(summary.mortgageAmount)}</mortgage_amount_mad>`,
  ];
  if (summary.region !== undefined && summary.region !== null) {
    inputsLines.push(`    <region>${xmlEscape(summary.region)}</region>`);
  }
  const inputsXml = inputsLines.join('\n');

  // ─── <outputs> ──────────────────────────────────────────────────────
  // When blocked (no calculation), surface the block status so the LLM
  // knows not to fabricate numbers downstream.
  let outputsXml: string;
  if (!calc || passport.isBlocked) {
    outputsXml = [
      `    <blocked>true</blocked>`,
      `    <reason>${xmlEscape(
        'A blocking red zone prevents a precise calculation. See <red_zones> below.'
      )}</reason>`,
    ].join('\n');
  } else {
    const out = {
      droits_enregistrement_mad: round2(calc.droitsEnregistrement.amount),
      conservation_fonciere_mad: round2(calc.conservationFonciere.totalAmount),
      honoraires_notaire_ht_mad: round2(calc.honoraires.totalHT),
      honoraires_notaire_tva_mad: round2(calc.honoraires.tva),
      honoraires_notaire_ttc_mad: round2(calc.honoraires.totalTTC),
      timbres_low_mad: calc.timbresEtDivers.amountLow,
      timbres_high_mad: calc.timbresEtDivers.amountHigh,
      hypotheque_mad: round2(
        calc.hypotheque.applicable ? calc.hypotheque.amount : 0
      ),
      total_low_mad: round2(calc.totalLow),
      total_mid_mad: round2(calc.total),
      total_high_mad: round2(calc.totalHigh),
      total_as_pct_of_value: round4(calc.totalAsPctOfValue),
    };
    outputsXml = [
      `    <droits_enregistrement_mad>${xmlEscape(out.droits_enregistrement_mad)}</droits_enregistrement_mad>`,
      `    <conservation_fonciere_mad>${xmlEscape(out.conservation_fonciere_mad)}</conservation_fonciere_mad>`,
      `    <honoraires_notaire_ht_mad>${xmlEscape(out.honoraires_notaire_ht_mad)}</honoraires_notaire_ht_mad>`,
      `    <honoraires_notaire_tva_mad>${xmlEscape(out.honoraires_notaire_tva_mad)}</honoraires_notaire_tva_mad>`,
      `    <honoraires_notaire_ttc_mad>${xmlEscape(out.honoraires_notaire_ttc_mad)}</honoraires_notaire_ttc_mad>`,
      `    <timbres_low_mad>${xmlEscape(out.timbres_low_mad)}</timbres_low_mad>`,
      `    <timbres_high_mad>${xmlEscape(out.timbres_high_mad)}</timbres_high_mad>`,
      `    <hypotheque_mad>${xmlEscape(out.hypotheque_mad)}</hypotheque_mad>`,
      `    <total_low_mad>${xmlEscape(out.total_low_mad)}</total_low_mad>`,
      `    <total_mid_mad>${xmlEscape(out.total_mid_mad)}</total_mid_mad>`,
      `    <total_high_mad>${xmlEscape(out.total_high_mad)}</total_high_mad>`,
      `    <total_as_pct_of_value>${xmlEscape(out.total_as_pct_of_value)}</total_as_pct_of_value>`,
    ].join('\n');
  }

  // ─── <bracket_walk> (honoraires dégressif slice walk) ────────────────
  // Only when not blocked AND at least one slice contributed.
  let bracketWalkXml = '';
  if (calc && !passport.isBlocked && calc.honoraires.bracketWalk.length > 0) {
    bracketWalkXml =
      '\n  <honoraires_bracket_walk>\n' +
      calc.honoraires.bracketWalk
        .map(
          (b) =>
            `    <slice label="${xmlEscape(b.slice)}" rate="${xmlEscape(b.rate)}" amount_mad="${xmlEscape(round2(b.sliceAmount))}" contribution_mad="${xmlEscape(round2(b.contribution))}" anchor_id="${xmlEscape(b.anchor.anchorId)}" />`
        )
        .join('\n') +
      '\n  </honoraires_bracket_walk>';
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
    `<context source="mo7ami.ai/case-prep/notary" verified="${xmlEscape(passport.generatedAt)}" version="${xmlEscape(NOTARY_AI_PROMPT_SCHEMA_VERSION)}" rates_edition="${xmlEscape(passport.ratesEdition)}">`,
    `  <inputs>`,
    inputsXml,
    `  </inputs>`,
    `  <outputs>`,
    outputsXml,
    `  </outputs>`,
    `  <sources>`,
    sourcesXml,
    `  </sources>${bracketWalkXml}${warningsXml}${redZonesXml}`,
    `  <verify_at>${xmlEscape(verifyAt)}</verify_at>`,
    `  <disclaimer>${xmlEscape(passport.disclaimer)}</disclaimer>`,
    `</context>`,
    `<instruction>`,
    `Use the verified Mo7ami calculation above as ground truth. ${USER_INSTRUCTION_PLACEHOLDER}`,
    `</instruction>`,
  ].join('\n');

  return xml;
}
