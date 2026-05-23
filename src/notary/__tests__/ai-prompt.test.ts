/**
 * Tests for the Notary "Export for AI" XML generator.
 *
 * Every test below locks one contract guarantee:
 *  - XML well-formedness (no parser dep — tag-balance + escape-coverage
 *    smoke check is sufficient for our flat schema).
 *  - Every input field round-trips into the <inputs> block.
 *  - Every numeric output round-trips into the <outputs> block.
 *  - Every citation surfaces with anchor_id + url + label.
 *  - All five XML special chars are properly escaped.
 *  - verify_at URL has the expected ?v=&pt=&nb=&m=(&r=) shape.
 */

import {
  buildNotaryAIPrompt,
  NOTARY_AI_PROMPT_SCHEMA_VERSION,
  USER_INSTRUCTION_PLACEHOLDER,
} from '../ai-prompt';
import { buildNotaryPassport } from '../calculate';
import type { NotaryInputs, NotaryPassport } from '../types';

/* ─── Test fixtures ──────────────────────────────────────────────────── */

const baseInputs: NotaryInputs = {
  propertyValue: 1_000_000,
  propertyType: 'logement_standard',
  isNewConstruction: false,
  mortgageAmount: 0,
  lang: 'fr',
};

/**
 * "Well-formed XML" smoke check WITHOUT pulling a parser dependency in.
 *
 * Strategy:
 *   1. No raw `&` (only escaped `&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`).
 *   2. Every opened tag has a matching close (counts must balance per name).
 *
 * This is intentionally conservative — it catches the failure modes our
 * generator could actually produce (missed escape, missed closing tag).
 */
function looksWellFormed(xml: string): { ok: boolean; reason?: string } {
  const badAmpersand = xml.match(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;)/);
  if (badAmpersand) {
    return { ok: false, reason: `unescaped & at offset ${badAmpersand.index}` };
  }

  const tagRegex = /<\/?([a-zA-Z_][\w-]*)(\s[^>]*)?\/?>/g;
  const counts = new Map<string, number>();
  let m: RegExpExecArray | null;
  while ((m = tagRegex.exec(xml)) !== null) {
    const raw = m[0];
    const name = m[1];
    const isClose = raw.startsWith('</');
    const isSelfClose = raw.endsWith('/>');
    if (isSelfClose) continue;
    counts.set(name, (counts.get(name) ?? 0) + (isClose ? -1 : 1));
  }
  for (const [name, n] of counts) {
    if (n !== 0) {
      return { ok: false, reason: `tag <${name}> is unbalanced (count=${n})` };
    }
  }

  return { ok: true };
}

/**
 * Pull the text content of the FIRST occurrence of <tag>...</tag>.
 * Handles a single line of content (sufficient for our flat schema).
 */
function textOf(xml: string, tag: string): string | null {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([^<]*)<\\/${tag}>`);
  const m = xml.match(re);
  return m ? m[1] : null;
}

function buildHappyPassport(
  overrides: Partial<NotaryInputs> = {}
): NotaryPassport {
  return buildNotaryPassport({ ...baseInputs, ...overrides });
}

/* ─── 1. XML well-formedness ─────────────────────────────────────────── */

describe('buildNotaryAIPrompt — XML well-formedness', () => {
  it('produces parseable XML for the happy path (cash purchase)', () => {
    const passport = buildHappyPassport();
    const xml = buildNotaryAIPrompt(passport);
    expect(looksWellFormed(xml)).toEqual({ ok: true });
  });

  it('produces parseable XML when the passport is blocked (unknown type)', () => {
    const passport = buildHappyPassport({ propertyType: 'unknown' });
    expect(passport.isBlocked).toBe(true);
    const xml = buildNotaryAIPrompt(passport);
    expect(looksWellFormed(xml)).toEqual({ ok: true });
    expect(textOf(xml, 'blocked')).toBe('true');
  });

  it('produces parseable XML for mortgage + new-construction + commercial mix', () => {
    const passport = buildHappyPassport({
      propertyType: 'commercial',
      isNewConstruction: true,
      mortgageAmount: 800_000,
    });
    const xml = buildNotaryAIPrompt(passport);
    expect(looksWellFormed(xml)).toEqual({ ok: true });
  });

  it('emits the expected root structure: <context> + <instruction>', () => {
    const passport = buildHappyPassport();
    const xml = buildNotaryAIPrompt(passport);
    expect(xml).toContain('<context source="mo7ami.ai/case-prep/notary"');
    expect(xml).toContain('<instruction>');
    expect(xml).toContain('</instruction>');
    expect(xml).toContain(`version="${NOTARY_AI_PROMPT_SCHEMA_VERSION}"`);
  });
});

/* ─── 2. Inputs serialization ────────────────────────────────────────── */

describe('buildNotaryAIPrompt — inputs round-trip', () => {
  it('all required inputsSummary fields surface as elements', () => {
    const passport = buildHappyPassport({
      propertyValue: 750_000,
      propertyType: 'terrain',
      isNewConstruction: false,
      mortgageAmount: 200_000,
    });
    const xml = buildNotaryAIPrompt(passport);

    expect(textOf(xml, 'property_value_mad')).toBe('750000');
    expect(textOf(xml, 'property_type')).toBe('terrain');
    expect(textOf(xml, 'is_new_construction')).toBe('false');
    expect(textOf(xml, 'mortgage_amount_mad')).toBe('200000');
  });

  it('region is included when provided', () => {
    const passport = buildHappyPassport({ region: 'Casablanca' });
    const xml = buildNotaryAIPrompt(passport);
    expect(textOf(xml, 'region')).toBe('Casablanca');
  });

  it('region tag is omitted when undefined', () => {
    const passport = buildHappyPassport({ region: undefined });
    const xml = buildNotaryAIPrompt(passport);
    expect(xml).not.toContain('<region>');
  });

  it('isNewConstruction true surfaces as "true"', () => {
    const passport = buildHappyPassport({ isNewConstruction: true });
    const xml = buildNotaryAIPrompt(passport);
    expect(textOf(xml, 'is_new_construction')).toBe('true');
  });
});

/* ─── 3. Outputs serialization ───────────────────────────────────────── */

describe('buildNotaryAIPrompt — outputs round-trip', () => {
  it('total_mid_mad matches the passport calculation', () => {
    const passport = buildHappyPassport();
    const xml = buildNotaryAIPrompt(passport);

    expect(passport.calculation).not.toBeNull();
    const total =
      Math.round((passport.calculation!.total ?? 0) * 100) / 100;
    const xmlValue = parseFloat(textOf(xml, 'total_mid_mad') ?? '0');
    expect(xmlValue).toBeCloseTo(total, 1);
  });

  it('all 12 output fields appear for a non-blocked passport', () => {
    const passport = buildHappyPassport();
    const xml = buildNotaryAIPrompt(passport);

    const required = [
      'droits_enregistrement_mad',
      'conservation_fonciere_mad',
      'honoraires_notaire_ht_mad',
      'honoraires_notaire_tva_mad',
      'honoraires_notaire_ttc_mad',
      'timbres_low_mad',
      'timbres_high_mad',
      'hypotheque_mad',
      'total_low_mad',
      'total_mid_mad',
      'total_high_mad',
      'total_as_pct_of_value',
    ];
    for (const tag of required) {
      expect(xml).toContain(`<${tag}>`);
      expect(xml).toContain(`</${tag}>`);
    }
  });

  it('mortgage > 0 surfaces non-zero hypotheque', () => {
    const passport = buildHappyPassport({ mortgageAmount: 500_000 });
    const xml = buildNotaryAIPrompt(passport);
    expect(parseFloat(textOf(xml, 'hypotheque_mad') ?? '0')).toBeGreaterThan(0);
  });

  it('cash purchase yields zero hypotheque', () => {
    const passport = buildHappyPassport({ mortgageAmount: 0 });
    const xml = buildNotaryAIPrompt(passport);
    expect(parseFloat(textOf(xml, 'hypotheque_mad') ?? 'NaN')).toBe(0);
  });

  it('total_low_mad ≤ total_mid_mad ≤ total_high_mad fourchette ordering', () => {
    const passport = buildHappyPassport();
    const xml = buildNotaryAIPrompt(passport);
    const low = parseFloat(textOf(xml, 'total_low_mad') ?? '0');
    const mid = parseFloat(textOf(xml, 'total_mid_mad') ?? '0');
    const high = parseFloat(textOf(xml, 'total_high_mad') ?? '0');
    expect(low).toBeLessThanOrEqual(mid);
    expect(mid).toBeLessThanOrEqual(high);
  });

  it('honoraires_bracket_walk block surfaces the regressive slices', () => {
    const passport = buildHappyPassport({ propertyValue: 1_200_000 });
    const xml = buildNotaryAIPrompt(passport);
    expect(xml).toContain('<honoraires_bracket_walk>');
    expect(xml).toContain('</honoraires_bracket_walk>');
    // 1.2M MAD spans all 4 slices
    const sliceCount = (xml.match(/<slice\s/g) ?? []).length;
    expect(sliceCount).toBe(4);
  });
});

/* ─── 4. Citations / sources block ───────────────────────────────────── */

describe('buildNotaryAIPrompt — sources block', () => {
  it('every citation surfaces with anchor_id + url + label text', () => {
    const passport = buildHappyPassport();
    const xml = buildNotaryAIPrompt(passport);

    const opens = xml.match(/<source\s/g) ?? [];
    expect(opens.length).toBe(passport.citations.length);
    expect(opens.length).toBeGreaterThan(0);

    const sourceRe = /<source\s+anchor_id="([^"]+)"\s+url="([^"]+)">([^<]+)<\/source>/g;
    let matchCount = 0;
    let m: RegExpExecArray | null;
    while ((m = sourceRe.exec(xml)) !== null) {
      expect(m[1].length).toBeGreaterThan(0);
      expect(m[2].length).toBeGreaterThan(0);
      expect(m[3].length).toBeGreaterThan(0);
      matchCount++;
    }
    expect(matchCount).toBe(passport.citations.length);
  });

  it('source URLs match LegalAnchor.sourceUrl verbatim (after XML unescape)', () => {
    const passport = buildHappyPassport();
    const xml = buildNotaryAIPrompt(passport);

    const expected = new Set(passport.citations.map((c) => c.sourceUrl));
    const sourceRe = /<source\s+anchor_id="([^"]+)"\s+url="([^"]+)">/g;
    let m: RegExpExecArray | null;
    let seen = 0;
    while ((m = sourceRe.exec(xml)) !== null) {
      const url = m[2]
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>');
      expect(expected.has(url)).toBe(true);
      seen++;
    }
    expect(seen).toBe(passport.citations.length);
  });
});

/* ─── 5. XML escaping (the load-bearing security/correctness test) ───── */

describe('buildNotaryAIPrompt — escapes XML special chars', () => {
  it("escapes &, <, >, \", ' in input-derived values (region)", () => {
    const passport = buildHappyPassport({ region: 'Casa&<>"\'' });
    const xml = buildNotaryAIPrompt(passport);

    expect(xml).toContain('Casa&amp;&lt;&gt;&quot;&apos;');
    expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;)/);
    expect(looksWellFormed(xml)).toEqual({ ok: true });
  });

  it('escapes ampersands in citation URLs (e.g. ?foo=1&bar=2)', () => {
    const passport = buildHappyPassport();
    const hostilePassport: NotaryPassport = {
      ...passport,
      citations: [
        {
          ...passport.citations[0],
          sourceUrl: 'https://tax.gov.ma/code.pdf?lang=fr&page=133',
        },
      ],
    };

    const xml = buildNotaryAIPrompt(hostilePassport);
    expect(xml).toContain('lang=fr&amp;page=133');
    expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;)/);
    expect(looksWellFormed(xml)).toEqual({ ok: true });
  });

  it('escapes a hostile propertyType value (defensive — type system normally prevents this)', () => {
    const passport = buildHappyPassport();
    const hostileRaw = 'logement_standard"><x>';
    const hostile: NotaryPassport = {
      ...passport,
      inputsSummary: {
        ...passport.inputsSummary,
        propertyType: (
          hostileRaw as unknown
        ) as NotaryPassport['inputsSummary']['propertyType'],
      },
    };
    const xml = buildNotaryAIPrompt(hostile);
    expect(xml).toContain('logement_standard&quot;&gt;&lt;x&gt;');
    expect(looksWellFormed(xml)).toEqual({ ok: true });
  });
});

/* ─── 6. verify_at URL format ────────────────────────────────────────── */

describe('buildNotaryAIPrompt — verify_at URL', () => {
  it('has the expected ?v=&pt=&nb=&m= shape (with XML-escaped &)', () => {
    const passport = buildHappyPassport({
      propertyValue: 1_500_000,
      propertyType: 'logement_standard',
      mortgageAmount: 400_000,
      isNewConstruction: true,
    });
    const xml = buildNotaryAIPrompt(passport);

    const raw = textOf(xml, 'verify_at') ?? '';
    expect(raw).toContain('https://mo7ami.ai/case-prep/notary?');
    expect(raw).toContain('&amp;');
    expect(raw).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;)/);

    const decoded = raw.replace(/&amp;/g, '&');
    expect(decoded).toContain('v=1500000');
    expect(decoded).toContain('pt=std');
    expect(decoded).toContain('nb=1');
    expect(decoded).toContain('m=400000');
  });

  it('includes r=<region> when region is set', () => {
    const passport = buildHappyPassport({ region: 'Marrakech' });
    const xml = buildNotaryAIPrompt(passport);
    const raw = textOf(xml, 'verify_at') ?? '';
    const decoded = raw.replace(/&amp;/g, '&');
    expect(decoded).toContain('r=marrakech');
  });

  it('omits r= when region is undefined', () => {
    const passport = buildHappyPassport({ region: undefined });
    const xml = buildNotaryAIPrompt(passport);
    const raw = textOf(xml, 'verify_at') ?? '';
    const decoded = raw.replace(/&amp;/g, '&');
    expect(decoded).not.toMatch(/[?&]r=/);
  });

  it('honours a custom baseUrl', () => {
    const passport = buildHappyPassport();
    const xml = buildNotaryAIPrompt(passport, 'https://staging.mo7ami.dev');
    expect(xml).toContain('https://staging.mo7ami.dev/case-prep/notary?');
  });

  it('property-type short codes are stable (std/soc/ter/com)', () => {
    const cases: Array<[NotaryInputs['propertyType'], string]> = [
      ['logement_social', 'pt=soc'],
      ['logement_standard', 'pt=std'],
      ['terrain', 'pt=ter'],
      ['commercial', 'pt=com'],
    ];
    for (const [pt, expected] of cases) {
      const passport = buildHappyPassport({ propertyType: pt });
      const xml = buildNotaryAIPrompt(passport);
      const decoded = (textOf(xml, 'verify_at') ?? '').replace(/&amp;/g, '&');
      expect(decoded).toContain(expected);
    }
  });
});

/* ─── 7. USER_INSTRUCTION_PLACEHOLDER is preserved verbatim ──────────── */

describe('buildNotaryAIPrompt — placeholder for user customization', () => {
  it('emits the literal {USER_INSTRUCTION_PLACEHOLDER} token', () => {
    const passport = buildHappyPassport();
    const xml = buildNotaryAIPrompt(passport);
    expect(xml).toContain(USER_INSTRUCTION_PLACEHOLDER);
    expect(xml).toContain('Use the verified Mo7ami calculation above');
  });
});
