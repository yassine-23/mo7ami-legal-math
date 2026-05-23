/**
 * Notary Fees Calculator — math correctness tests.
 *
 * Every test below locks a specific legal rule from the CGI (Art. 133 — droits
 * d'enregistrement, Art. 99-2° — TVA 10%), the ANCFCC barème (1.5% mutation
 * + 150 MAD droit fixe + 1% hypothèque inscription), or the Conseil National
 * des Notaires barème (dégressif 1.5/1.25/1.0/0.75 + 2,000 MAD plancher).
 *
 * A test failure here means the open-source math engine has drifted from
 * primary source — investigate via the `lib/legal-anchors/` ledger
 * (enregistrement-code.ts / conservation-fonciere.ts / notaire.ts) before
 * changing test values.
 *
 * Conventions:
 *   - Values in MAD.
 *   - Honoraires barème is dégressif (regressive marginal rate).
 *   - Plancher honoraires HT = 2,000 MAD ; TVA = 10%.
 *   - Conservation Foncière = 1.5% × valeur + 150 MAD droit fixe.
 *   - Hypothèque = 1% × montant emprunté + ~200 MAD droit fixe.
 *   - Timbres modeled as a fourchette 700-1,800 MAD ; mid = 1,250 MAD.
 */

import {
  buildNotaryPassport,
  computeConservationFonciere,
  computeDroitsEnregistrement,
  computeHonoraires,
  computeHypotheque,
  computeNotaryFees,
  computeTimbresEtDivers,
  detectRedZones,
  toMcpResponse,
} from '../calculate';
import type { NotaryInputs } from '../types';

/* ─── Test fixtures ──────────────────────────────────────────────────── */

const baseInputs: NotaryInputs = {
  propertyValue: 1_000_000,
  propertyType: 'logement_standard',
  isNewConstruction: false,
  mortgageAmount: 0,
  lang: 'fr',
};

function withInputs(overrides: Partial<NotaryInputs>): NotaryInputs {
  return { ...baseInputs, ...overrides };
}

/* ─── Droits d'enregistrement (CGI Art. 133) ─────────────────────────── */

describe('computeDroitsEnregistrement — CGI Art. 133', () => {
  it('logement standard 1,000,000 MAD × 4% = 40,000 MAD', () => {
    const d = computeDroitsEnregistrement(1_000_000, 'logement_standard');
    expect(d.rate).toBe(0.04);
    expect(d.amount).toBe(40_000);
    expect(d.anchor.anchorId).toBe(
      'enregistrement-code.droits.logement-standard-4pct'
    );
  });

  it('logement social 250,000 MAD × 1.5% = 3,750 MAD', () => {
    const d = computeDroitsEnregistrement(250_000, 'logement_social');
    expect(d.rate).toBe(0.015);
    expect(d.amount).toBe(3_750);
    expect(d.anchor.anchorId).toBe(
      'enregistrement-code.droits.logement-social-1-5pct'
    );
  });

  it('terrain nu 500,000 MAD × 5% = 25,000 MAD', () => {
    const d = computeDroitsEnregistrement(500_000, 'terrain');
    expect(d.rate).toBe(0.05);
    expect(d.amount).toBe(25_000);
    expect(d.anchor.anchorId).toBe(
      'enregistrement-code.droits.terrain-nu-5pct'
    );
  });

  it('commercial 800,000 MAD × 6% = 48,000 MAD', () => {
    const d = computeDroitsEnregistrement(800_000, 'commercial');
    expect(d.rate).toBe(0.06);
    expect(d.amount).toBe(48_000);
    expect(d.anchor.anchorId).toBe(
      'enregistrement-code.droits.commercial-6pct'
    );
  });

  it('property type unknown falls back to 4% rate but caller must block', () => {
    const d = computeDroitsEnregistrement(500_000, 'unknown');
    // Returns the 4% rate so types stay non-nullable; the orchestrator
    // is expected to surface PROPERTY_TYPE_UNKNOWN and null the calc.
    expect(d.rate).toBe(0.04);
  });

  it('zero/negative value yields zero duty', () => {
    expect(computeDroitsEnregistrement(0, 'logement_standard').amount).toBe(0);
    expect(computeDroitsEnregistrement(-100, 'logement_standard').amount).toBe(
      0
    );
  });
});

/* ─── Conservation Foncière (ANCFCC barème) ─────────────────────────── */

describe('computeConservationFonciere — ANCFCC barème', () => {
  it('1,000,000 MAD → 15,000 + 150 = 15,150 MAD', () => {
    const c = computeConservationFonciere(1_000_000);
    expect(c.rate).toBe(0.015);
    expect(c.fixedFee).toBe(150);
    expect(c.totalAmount).toBe(15_150);
    expect(c.anchors).toHaveLength(2);
  });

  it('500,000 MAD → 7,500 + 150 = 7,650 MAD', () => {
    const c = computeConservationFonciere(500_000);
    expect(c.totalAmount).toBe(7_650);
  });

  it('250,000 MAD → 3,750 + 150 = 3,900 MAD', () => {
    const c = computeConservationFonciere(250_000);
    expect(c.totalAmount).toBe(3_900);
  });

  it('zero value still owes the 150 MAD droit fixe', () => {
    const c = computeConservationFonciere(0);
    expect(c.totalAmount).toBe(150);
  });
});

/* ─── Honoraires de notaire — dégressif walk ─────────────────────────── */

describe('computeHonoraires — Conseil National des Notaires barème', () => {
  it('1,000,000 MAD → HT 11,875 (3,750 + 3,125 + 5,000), TTC 13,062.50', () => {
    const h = computeHonoraires(1_000_000);
    expect(h.rawTotal).toBe(11_875);
    expect(h.totalHT).toBe(11_875);
    expect(h.minimumApplied).toBe(false);
    expect(h.tva).toBeCloseTo(1_187.5, 2);
    expect(h.totalTTC).toBeCloseTo(13_062.5, 2);
    expect(h.bracketWalk).toHaveLength(3); // slice 4 not entered at exactly 1M
  });

  it('500,000 MAD → HT 6,875 (3,750 + 3,125), TTC 7,562.50', () => {
    const h = computeHonoraires(500_000);
    expect(h.rawTotal).toBe(6_875);
    expect(h.totalHT).toBe(6_875);
    expect(h.bracketWalk).toHaveLength(2);
    expect(h.totalTTC).toBeCloseTo(7_562.5, 2);
  });

  it('250,000 MAD boundary → HT 3,750 (slice 1 only)', () => {
    const h = computeHonoraires(250_000);
    expect(h.rawTotal).toBe(3_750);
    expect(h.totalHT).toBe(3_750);
    expect(h.bracketWalk).toHaveLength(1);
    expect(h.bracketWalk[0].slice).toBe('0-250k');
  });

  it('250,001 MAD splits into slices 1 and 2', () => {
    const h = computeHonoraires(250_001);
    expect(h.bracketWalk).toHaveLength(2);
    expect(h.bracketWalk[0].sliceAmount).toBe(250_000);
    expect(h.bracketWalk[1].sliceAmount).toBe(1);
  });

  it('2,000,000 MAD walks all 4 slices, 4th @ 0.75% on 1M extra', () => {
    const h = computeHonoraires(2_000_000);
    expect(h.bracketWalk).toHaveLength(4);
    expect(h.bracketWalk[3].slice).toBe('1M+');
    expect(h.bracketWalk[3].sliceAmount).toBe(1_000_000);
    expect(h.bracketWalk[3].contribution).toBe(7_500); // 1M × 0.75%
    expect(h.rawTotal).toBe(11_875 + 7_500); // 19,375
  });

  it('minimum enforced: 50,000 MAD → raw 750 < 2,000 → HT 2,000', () => {
    const h = computeHonoraires(50_000);
    expect(h.rawTotal).toBe(750);
    expect(h.minimumApplied).toBe(true);
    expect(h.totalHT).toBe(2_000);
    expect(h.tva).toBe(200);
    expect(h.totalTTC).toBe(2_200);
  });

  it('minimum NOT applied when raw ≥ 2,000 (e.g. 150,000 → raw 2,250)', () => {
    const h = computeHonoraires(150_000);
    expect(h.rawTotal).toBe(2_250);
    expect(h.minimumApplied).toBe(false);
    expect(h.totalHT).toBe(2_250);
  });

  it('exact crossover at 133,333.33 MAD where raw ≈ 2,000', () => {
    // 2000 / 0.015 = 133,333.33
    const h = computeHonoraires(133_333.33);
    expect(h.minimumApplied).toBe(true); // raw is slightly below 2,000
    expect(h.totalHT).toBe(2_000);
  });

  it('zero value → minimum kicks in (2,000 MAD HT)', () => {
    const h = computeHonoraires(0);
    expect(h.minimumApplied).toBe(true);
    expect(h.totalHT).toBe(2_000);
    expect(h.bracketWalk).toHaveLength(0);
  });

  it('honoraires anchors include TVA on every result', () => {
    const h = computeHonoraires(1_000_000);
    const ids = h.anchors.map((a) => a.anchorId);
    expect(ids).toContain('notaire.honoraires.tva-10pct');
  });
});

/* ─── Timbres et divers — fourchette behavior ────────────────────────── */

describe('computeTimbresEtDivers — fourchette modelling', () => {
  it('returns 700 / 1,800 MAD range and an explanatory note', () => {
    const t = computeTimbresEtDivers();
    expect(t.amountLow).toBe(700);
    expect(t.amountHigh).toBe(1_800);
    expect(t.note.length).toBeGreaterThan(20);
    expect(t.amountHigh).toBeGreaterThan(t.amountLow);
  });
});

/* ─── Hypothèque (Conservation Foncière — inscription) ──────────────── */

describe('computeHypotheque — inscription d\'hypothèque (1%)', () => {
  it('500,000 MAD mortgage → 5,000 + 200 = 5,200 MAD', () => {
    const h = computeHypotheque(500_000);
    expect(h.applicable).toBe(true);
    expect(h.rate).toBe(0.01);
    expect(h.fixedFee).toBe(200);
    expect(h.amount).toBe(5_200);
  });

  it('1,000,000 MAD mortgage → 10,000 + 200 = 10,200 MAD', () => {
    const h = computeHypotheque(1_000_000);
    expect(h.amount).toBe(10_200);
  });

  it('zero mortgage → applicable=false, amount=0', () => {
    const h = computeHypotheque(0);
    expect(h.applicable).toBe(false);
    expect(h.amount).toBe(0);
  });

  it('negative input clamped to 0', () => {
    const h = computeHypotheque(-1000);
    expect(h.applicable).toBe(false);
    expect(h.amount).toBe(0);
  });
});

/* ─── Red zones ─────────────────────────────────────────────────────── */

describe('detectRedZones', () => {
  it('property type unknown → PROPERTY_TYPE_UNKNOWN block zone', () => {
    const zones = detectRedZones(
      withInputs({ propertyType: 'unknown' }),
      0
    );
    expect(
      zones.some(
        (z) => z.code === 'PROPERTY_TYPE_UNKNOWN' && z.severity === 'block'
      )
    ).toBe(true);
  });

  it('propertyValue >= 1M MAD → VERY_HIGH_VALUE warn zone', () => {
    const zones = detectRedZones(
      withInputs({ propertyValue: 2_500_000 }),
      0
    );
    expect(
      zones.some(
        (z) => z.code === 'VERY_HIGH_VALUE' && z.severity === 'warn'
      )
    ).toBe(true);
  });

  it('commercial property → COMMERCIAL_PROPERTY warn zone', () => {
    const zones = detectRedZones(
      withInputs({ propertyType: 'commercial' }),
      0
    );
    expect(
      zones.some(
        (z) => z.code === 'COMMERCIAL_PROPERTY' && z.severity === 'warn'
      )
    ).toBe(true);
  });

  it('new construction → NEW_CONSTRUCTION_TVA_COMPLEXITY warn zone', () => {
    const zones = detectRedZones(
      withInputs({ isNewConstruction: true }),
      0
    );
    expect(
      zones.some(
        (z) => z.code === 'NEW_CONSTRUCTION_TVA_COMPLEXITY' && z.severity === 'warn'
      )
    ).toBe(true);
  });

  it('mortgage >= 500K → MORTGAGE_LARGE_THRESHOLD warn zone', () => {
    const zones = detectRedZones(
      withInputs({ mortgageAmount: 750_000 }),
      0
    );
    expect(
      zones.some(
        (z) => z.code === 'MORTGAGE_LARGE_THRESHOLD' && z.severity === 'warn'
      )
    ).toBe(true);
  });

  it('vanilla standard housing under 1M cash → no red zones', () => {
    const zones = detectRedZones(
      withInputs({ propertyValue: 500_000 }),
      0
    );
    expect(zones).toHaveLength(0);
  });
});

/* ─── Orchestrator: computeNotaryFees + canonical scenarios ─────────── */

describe('computeNotaryFees — canonical scenarios', () => {
  it('1,000,000 MAD standard cash purchase canonical anchor case', () => {
    const out = computeNotaryFees(baseInputs);

    // Each line tested against the legal-anchor maths
    expect(out.droitsEnregistrement.amount).toBe(40_000);          // 4%
    expect(out.conservationFonciere.totalAmount).toBe(15_150);     // 1.5% + 150
    expect(out.honoraires.totalHT).toBe(11_875);
    expect(out.honoraires.totalTTC).toBeCloseTo(13_062.5, 2);
    expect(out.hypotheque.applicable).toBe(false);

    // Total = 40,000 + 15,150 + 13,062.50 + timbres_mid(1,250) = 69,462.50
    expect(out.total).toBeCloseTo(69_462.5, 2);
    expect(out.totalLow).toBeCloseTo(68_912.5, 2);   // timbres @ 700
    expect(out.totalHigh).toBeCloseTo(70_012.5, 2);  // timbres @ 1,800

    // % of value sanity check
    expect(out.totalAsPctOfValue).toBeGreaterThan(0.06);
    expect(out.totalAsPctOfValue).toBeLessThan(0.075);

    // VERY_HIGH_VALUE warn zone fires (at the boundary)
    expect(out.redZones.some((z) => z.code === 'VERY_HIGH_VALUE')).toBe(true);
  });

  it('500,000 MAD standard cash purchase', () => {
    const out = computeNotaryFees(
      withInputs({ propertyValue: 500_000 })
    );
    expect(out.droitsEnregistrement.amount).toBe(20_000);
    expect(out.conservationFonciere.totalAmount).toBe(7_650);
    expect(out.honoraires.totalTTC).toBeCloseTo(7_562.5, 2);
    expect(out.total).toBeCloseTo(36_462.5, 2);
  });

  it('250,000 MAD logement social → 1.5% rate not 4%', () => {
    const out = computeNotaryFees(
      withInputs({
        propertyValue: 250_000,
        propertyType: 'logement_social',
      })
    );
    expect(out.droitsEnregistrement.rate).toBe(0.015);
    expect(out.droitsEnregistrement.amount).toBe(3_750);
    expect(out.conservationFonciere.totalAmount).toBe(3_900);
    expect(out.honoraires.totalHT).toBe(3_750);
    expect(out.honoraires.totalTTC).toBeCloseTo(4_125, 2);
    // Total = 3,750 + 3,900 + 4,125 + 1,250 = 13,025
    expect(out.total).toBeCloseTo(13_025, 2);
  });

  it('800,000 MAD standard with 500,000 MAD mortgage triggers hypothèque', () => {
    const out = computeNotaryFees(
      withInputs({
        propertyValue: 800_000,
        mortgageAmount: 500_000,
      })
    );
    expect(out.droitsEnregistrement.amount).toBe(32_000);
    expect(out.conservationFonciere.totalAmount).toBe(12_150);
    expect(out.honoraires.totalHT).toBe(9_875); // 3750+3125+3000
    expect(out.honoraires.totalTTC).toBeCloseTo(10_862.5, 2);
    expect(out.hypotheque.applicable).toBe(true);
    expect(out.hypotheque.amount).toBe(5_200); // 5,000 + 200
    // Total = 32,000 + 12,150 + 10,862.50 + 5,200 + 1,250 = 61,462.50
    expect(out.total).toBeCloseTo(61_462.5, 2);
    // MORTGAGE_LARGE_THRESHOLD warn fires (>= 500K)
    expect(
      out.redZones.some((z) => z.code === 'MORTGAGE_LARGE_THRESHOLD')
    ).toBe(true);
  });

  it('2,500,000 MAD villa → total > 1M threshold check, VERY_HIGH_VALUE warn', () => {
    const out = computeNotaryFees(
      withInputs({ propertyValue: 2_500_000 })
    );
    // Droits 100,000 + Cons 37,650 + Honoraires walk (3,750+3,125+5,000+11,250 HT = 23,125; TTC = 25,437.50)
    expect(out.droitsEnregistrement.amount).toBe(100_000);
    expect(out.conservationFonciere.totalAmount).toBe(37_650);
    expect(out.honoraires.totalHT).toBe(23_125);
    expect(out.honoraires.totalTTC).toBeCloseTo(25_437.5, 2);
    // 100,000 + 37,650 + 25,437.50 + timbres_mid(1,250) = 164,337.50
    expect(out.total).toBeCloseTo(164_337.5, 2);
    expect(out.redZones.some((z) => z.code === 'VERY_HIGH_VALUE')).toBe(true);
  });

  it('commercial property surfaces COMMERCIAL_PROPERTY red zone', () => {
    const out = computeNotaryFees(
      withInputs({
        propertyValue: 800_000,
        propertyType: 'commercial',
      })
    );
    expect(out.droitsEnregistrement.rate).toBe(0.06);
    expect(out.droitsEnregistrement.amount).toBe(48_000);
    expect(
      out.redZones.some((z) => z.code === 'COMMERCIAL_PROPERTY')
    ).toBe(true);
  });

  it('terrain nu → 5% rate applied', () => {
    const out = computeNotaryFees(
      withInputs({
        propertyValue: 400_000,
        propertyType: 'terrain',
      })
    );
    expect(out.droitsEnregistrement.rate).toBe(0.05);
    expect(out.droitsEnregistrement.amount).toBe(20_000);
  });

  it('0 mortgage → no hypothèque line in total', () => {
    const out = computeNotaryFees(baseInputs);
    expect(out.hypotheque.applicable).toBe(false);
    // Total should NOT include a hypotheque line
    const totalWithoutHypo =
      out.droitsEnregistrement.amount +
      out.conservationFonciere.totalAmount +
      out.honoraires.totalTTC +
      1_250; // timbres mid
    expect(out.total).toBeCloseTo(totalWithoutHypo, 2);
  });

  it('citations include all 4 expected anchor families (droits, ANCFCC, honoraires, TVA)', () => {
    const out = computeNotaryFees(baseInputs);
    const ids = out.citations.map((c) => c.anchorId);
    expect(ids.some((id) => id.startsWith('enregistrement-code.'))).toBe(true);
    expect(ids.some((id) => id.startsWith('conservation-fonciere.'))).toBe(
      true
    );
    expect(ids.some((id) => id.startsWith('notaire.'))).toBe(true);
    expect(ids).toContain('notaire.honoraires.tva-10pct');
  });
});

/* ─── Passport builder & MCP serializer ─────────────────────────────── */

describe('buildNotaryPassport', () => {
  it('embeds version + ratesEdition + effectiveRange', () => {
    const p = buildNotaryPassport(baseInputs);
    expect(p.version).toBe('1.0.0');
    expect(p.ratesEdition).toBe('2026');
    expect(p.effectiveRange.from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('isBlocked=true when property type is unknown', () => {
    const p = buildNotaryPassport(
      withInputs({ propertyType: 'unknown' })
    );
    expect(p.isBlocked).toBe(true);
    expect(p.calculation).toBeNull();
  });

  it('isBlocked=false for vanilla standard housing under 1M', () => {
    const p = buildNotaryPassport(
      withInputs({ propertyValue: 500_000 })
    );
    expect(p.isBlocked).toBe(false);
    expect(p.calculation).not.toBeNull();
  });

  it('includes notary-targeted questions in the passport', () => {
    const p = buildNotaryPassport(baseInputs);
    expect(p.questionsForNotary.length).toBeGreaterThan(2);
    expect(
      p.questionsForNotary.some((q) => q.includes('CGI') || q.includes('Art'))
    ).toBe(true);
  });

  it('inputs summary echoes propertyValue + propertyType + mortgageAmount', () => {
    const p = buildNotaryPassport(
      withInputs({ propertyValue: 750_000, mortgageAmount: 300_000 })
    );
    expect(p.inputsSummary.propertyValue).toBe(750_000);
    expect(p.inputsSummary.propertyType).toBe('logement_standard');
    expect(p.inputsSummary.mortgageAmount).toBe(300_000);
  });

  it('disclaimer references CGI + ANCFCC + Conseil des Notaires', () => {
    const p = buildNotaryPassport(baseInputs);
    expect(p.disclaimer).toMatch(/CGI|Code Général des Impôts/);
    expect(p.disclaimer).toMatch(/ANCFCC/);
    expect(p.disclaimer).toMatch(/Notaires/);
  });

  it('citations on the passport mirror the calculation block', () => {
    const p = buildNotaryPassport(baseInputs);
    expect(p.citations.length).toBeGreaterThan(3);
    expect(p.citations.length).toBe(p.calculation!.citations.length);
  });
});

describe('toMcpResponse — agent-layer contract', () => {
  it('returns flat JSON with totals_mad, bracket walk, citations, and verify_at_url', () => {
    const p = buildNotaryPassport(baseInputs);
    const r = toMcpResponse(p);
    expect(r.is_blocked).toBe(false);
    expect(r.totals_mad).not.toBeNull();
    expect(r.totals_mad!.droits_enregistrement).toBe(40_000);
    expect(r.totals_mad!.conservation_fonciere).toBe(15_150);
    expect(r.totals_mad!.honoraires_ttc).toBeCloseTo(13_062.5, 2);
    expect(r.totals_mad!.total).toBeCloseTo(69_462.5, 2);
    expect(r.verify_at_url).toContain('https://mo7ami.ai/case-prep/notary?');
    // Permalink uses the UI codec keys (v / pt short codes / nb / m) so the
    // verify_at_url actually pre-fills the calculator when clicked.
    expect(r.verify_at_url).toContain('v=1000000');
    expect(r.verify_at_url).toContain('pt=std');
    expect(r.verify_at_url).toContain('nb=0');
    expect(r.honoraires_bracket_walk).not.toBeNull();
    expect(r.honoraires_bracket_walk!.length).toBeGreaterThan(0);
    expect(r.citations.length).toBeGreaterThan(3);
  });

  it('blocked passport returns totals_mad=null (no optimistic numbers)', () => {
    const p = buildNotaryPassport(
      withInputs({ propertyType: 'unknown' })
    );
    const r = toMcpResponse(p);
    expect(r.is_blocked).toBe(true);
    expect(r.totals_mad).toBeNull();
    expect(r.honoraires_bracket_walk).toBeNull();
  });

  it('every citation has anchor_id + article + source_url + effective_from', () => {
    const p = buildNotaryPassport(baseInputs);
    const r = toMcpResponse(p);
    for (const c of r.citations) {
      expect(c.anchor_id).toMatch(
        /^(enregistrement-code|conservation-fonciere|notaire)\./
      );
      expect(c.source_url).toMatch(/^https?:\/\//);
      expect(c.effective_from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('mortgage > 0 surfaces hypothèque amount in MCP totals', () => {
    const p = buildNotaryPassport(
      withInputs({ mortgageAmount: 500_000 })
    );
    const r = toMcpResponse(p);
    expect(r.totals_mad!.hypotheque).toBe(5_200);
  });

  it('respects custom baseUrl in verify_at_url', () => {
    const p = buildNotaryPassport(baseInputs);
    const r = toMcpResponse(p, 'http://localhost:3000');
    expect(r.verify_at_url).toContain('http://localhost:3000/case-prep/notary?');
  });
});
