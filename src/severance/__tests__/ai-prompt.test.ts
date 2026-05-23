/**
 * Tests for the Severance "Export for AI" XML generator.
 *
 * Every test below locks one contract guarantee:
 *  - XML well-formedness (no parser dep — tag-balance + escape-coverage
 *    smoke check is sufficient for our flat schema).
 *  - Every input field round-trips into the <inputs> block.
 *  - Every numeric output round-trips into the <outputs> block.
 *  - Every citation surfaces with anchor_id + url + label.
 *  - All five XML special chars are properly escaped.
 *  - verify_at URL has the expected ?h=&e=&c=&s=&t= shape.
 */

import {
  buildSeveranceAIPrompt,
  SEVERANCE_AI_PROMPT_SCHEMA_VERSION,
  USER_INSTRUCTION_PLACEHOLDER,
} from '../ai-prompt';
import { buildSeverancePassport } from '../calculate';
import type { SeveranceInputs, SeverancePassport } from '../types';

/* ─── Test fixtures ──────────────────────────────────────────────────── */

const baseInputs: SeveranceInputs = {
  hireDate: '2016-05-23',
  dismissalDate: '2026-05-23',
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
  overrides: Partial<SeveranceInputs> = {}
): SeverancePassport {
  return buildSeverancePassport({ ...baseInputs, ...overrides });
}

/* ─── 1. XML well-formedness ─────────────────────────────────────────── */

describe('buildSeveranceAIPrompt — XML well-formedness', () => {
  it('produces parseable XML for the happy path', () => {
    const passport = buildHappyPassport();
    const xml = buildSeveranceAIPrompt(passport);
    expect(looksWellFormed(xml)).toEqual({ ok: true });
  });

  it('produces parseable XML when the passport is blocked', () => {
    const passport = buildHappyPassport({
      hireDate: '2026-01-01',
      dismissalDate: '2026-05-23',
    });
    expect(passport.isBlocked).toBe(true);
    const xml = buildSeveranceAIPrompt(passport);
    expect(looksWellFormed(xml)).toEqual({ ok: true });
    expect(textOf(xml, 'blocked')).toBe('true');
  });

  it('emits the expected root structure: <context> + <instruction>', () => {
    const passport = buildHappyPassport();
    const xml = buildSeveranceAIPrompt(passport);
    expect(xml).toContain('<context source="mo7ami.ai/case-prep/severance"');
    expect(xml).toContain('<instruction>');
    expect(xml).toContain('</instruction>');
    expect(xml).toContain(`version="${SEVERANCE_AI_PROMPT_SCHEMA_VERSION}"`);
  });
});

/* ─── 2. Inputs serialization ────────────────────────────────────────── */

describe('buildSeveranceAIPrompt — inputs round-trip', () => {
  it('all five inputsSummary fields surface as elements', () => {
    const passport = buildHappyPassport();
    const xml = buildSeveranceAIPrompt(passport);

    expect(textOf(xml, 'hire_date')).toBe('2016-05-23');
    expect(textOf(xml, 'dismissal_date')).toBe('2026-05-23');
    expect(textOf(xml, 'category')).toBe('cadre');
    expect(textOf(xml, 'monthly_salary_mad')).toBe('15000');
    expect(textOf(xml, 'dismissal_type')).toBe('legitimate');
  });

  it('handles different categories without leaking', () => {
    const passport = buildHappyPassport({ category: 'ouvrier' });
    const xml = buildSeveranceAIPrompt(passport);
    expect(textOf(xml, 'category')).toBe('ouvrier');
  });
});

/* ─── 3. Outputs serialization ───────────────────────────────────────── */

describe('buildSeveranceAIPrompt — outputs round-trip', () => {
  it('grand_total_mad matches the passport calculation', () => {
    const passport = buildHappyPassport();
    const xml = buildSeveranceAIPrompt(passport);

    expect(passport.calculation).not.toBeNull();
    const grandTotal =
      Math.round((passport.calculation!.grandTotal ?? 0) * 100) / 100;
    const xmlValue = parseFloat(textOf(xml, 'grand_total_mad') ?? '0');
    expect(xmlValue).toBeCloseTo(grandTotal, 1);
  });

  it('all 8 output fields appear for a non-blocked passport', () => {
    const passport = buildHappyPassport();
    const xml = buildSeveranceAIPrompt(passport);

    const required = [
      'indemnite_legale_mad',
      'preavis_mad',
      'damages_mad',
      'solde_de_tout_compte_mad',
      'severance_package_mad',
      'grand_total_mad',
      'payment_months_equivalent',
      'years_of_service',
    ];
    for (const tag of required) {
      expect(xml).toContain(`<${tag}>`);
      expect(xml).toContain(`</${tag}>`);
    }
  });

  it('unjust dismissal surfaces non-zero damages', () => {
    const passport = buildHappyPassport({ dismissalType: 'unjust' });
    const xml = buildSeveranceAIPrompt(passport);
    expect(parseFloat(textOf(xml, 'damages_mad') ?? '0')).toBeGreaterThan(0);
  });
});

/* ─── 4. Citations / sources block ───────────────────────────────────── */

describe('buildSeveranceAIPrompt — sources block', () => {
  it('every citation surfaces with anchor_id + url + label text', () => {
    const passport = buildHappyPassport();
    const xml = buildSeveranceAIPrompt(passport);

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
    const xml = buildSeveranceAIPrompt(passport);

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

describe('buildSeveranceAIPrompt — escapes XML special chars', () => {
  it("escapes &, <, >, \", ' in input-derived values", () => {
    const passport = buildHappyPassport();
    const hostilePassport: SeverancePassport = {
      ...passport,
      inputsSummary: {
        ...passport.inputsSummary,
        category: ('cadre&<>"\'' as unknown) as SeveranceInputs['category'],
      },
    };

    const xml = buildSeveranceAIPrompt(hostilePassport);

    expect(xml).toContain('cadre&amp;&lt;&gt;&quot;&apos;');
    expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;)/);
    expect(looksWellFormed(xml)).toEqual({ ok: true });
  });

  it('escapes ampersands in citation URLs (e.g. ?foo=1&bar=2)', () => {
    const passport = buildHappyPassport();
    const hostilePassport: SeverancePassport = {
      ...passport,
      citations: [
        {
          ...passport.citations[0],
          sourceUrl: 'https://adala.justice.gov.ma/code.pdf?lang=fr&page=21',
        },
      ],
    };

    const xml = buildSeveranceAIPrompt(hostilePassport);
    expect(xml).toContain('lang=fr&amp;page=21');
    expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;)/);
    expect(looksWellFormed(xml)).toEqual({ ok: true });
  });
});

/* ─── 6. verify_at URL format ────────────────────────────────────────── */

describe('buildSeveranceAIPrompt — verify_at URL', () => {
  it('has the expected ?h=&e=&c=&s=&t= shape (with XML-escaped &)', () => {
    const passport = buildHappyPassport();
    const xml = buildSeveranceAIPrompt(passport);

    const raw = textOf(xml, 'verify_at') ?? '';
    expect(raw).toContain('https://mo7ami.ai/case-prep/severance?');
    expect(raw).toContain('&amp;');
    expect(raw).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;)/);

    const decoded = raw.replace(/&amp;/g, '&');
    expect(decoded).toContain('h=2016-05-23');
    expect(decoded).toContain('e=2026-05-23');
    expect(decoded).toContain('c=cadre');
    expect(decoded).toContain('s=15000');
    expect(decoded).toContain('t=legitimate');
  });

  it('honours a custom baseUrl', () => {
    const passport = buildHappyPassport();
    const xml = buildSeveranceAIPrompt(passport, 'https://staging.mo7ami.dev');
    expect(xml).toContain('https://staging.mo7ami.dev/case-prep/severance?');
  });
});

/* ─── 7. USER_INSTRUCTION_PLACEHOLDER is preserved verbatim ──────────── */

describe('buildSeveranceAIPrompt — placeholder for user customization', () => {
  it('emits the literal {USER_INSTRUCTION_PLACEHOLDER} token', () => {
    const passport = buildHappyPassport();
    const xml = buildSeveranceAIPrompt(passport);
    expect(xml).toContain(USER_INSTRUCTION_PLACEHOLDER);
    expect(xml).toContain('Use the verified Mo7ami calculation above');
  });
});
