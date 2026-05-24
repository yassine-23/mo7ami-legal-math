# `@numen-labs/mo7ami-legal-math`

> Citation-backed math engines for Moroccan law. Open-source. MIT.
> The canonical implementation behind the calculators at [mo7ami.ai](https://mo7ami.ai).

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![npm version](https://img.shields.io/npm/v/@numen-labs/mo7ami-legal-math.svg)](https://www.npmjs.com/package/@numen-labs/mo7ami-legal-math)
[![TypeScript](https://img.shields.io/badge/types-TypeScript-blue.svg)](https://www.typescriptlang.org/)
[![LLM cross-verified 2026-05-24](https://img.shields.io/badge/llm--replay-Gemini%202.6%20Pro%202026--05--24-blue.svg)](https://github.com/yassine-23/mo7ami/blob/main/whitepaper/empirical/tax-audit-2026-05-24.md)
[![Drift detector: monthly cron](https://img.shields.io/badge/drift--detector-monthly%20cron-blue.svg)](https://github.com/yassine-23/mo7ami/blob/main/scripts/verify-legal-sources.ts)

> **LLM cross-verification (2026-05-24)** — The tax engine reverse-mode
> solution (gross 8,873 MAD/mo → net 7,999.92 MAD/mo, no dependents)
> was cross-verified by a frontier large language model (Gemini 2.6
> Pro) that hand-reproduced the post-LF-2025/2026 bracket walk from
> primary CGI sources in a non-blind forward-direction replay. An
> extension harness authored by the engine team verified 10 additional
> branches (family-reduction × 4 dependents, 13th-month bonus, CIMR,
> baseline, plus 3 BLOCK red-zones) against the production MCP. All
> 11 facts matched to ≤ 0.05 MAD. **This is a cross-tool sanity check,
> not an independent human audit** — five threats to validity are
> disclosed in the companion whitepaper §6.2.1 Limitations. Verbatim
> replay:
> [`whitepaper/empirical/tax-audit-2026-05-24.md`](https://github.com/yassine-23/mo7ami/blob/main/whitepaper/empirical/tax-audit-2026-05-24.md).
> A monthly GitHub-Actions cron
> ([`verify-legal-sources.ts`](https://github.com/yassine-23/mo7ami/blob/main/scripts/verify-legal-sources.ts))
> SHA-256-fingerprints every `LegalAnchor.sourceUrl` to detect silent
> URL rot and content drift.

---

## Table of Contents

1. [What this is](#1-what-this-is)
2. [Why we open-sourced it](#2-why-we-open-sourced-it)
3. [Quick start](#3-quick-start)
4. [Architecture: the dual-layer model](#4-architecture-the-dual-layer-model)
5. [API reference](#5-api-reference)
   - [5.1 Legal Anchors Registry](#51-legal-anchors-registry)
   - [5.2 Severance calculator](#52-severance-calculator)
   - [5.3 Salary tax calculator](#53-salary-tax-calculator)
   - [5.4 Notary calculator](#54-notary-calculator)
6. [The Canonical Moroccan Legal Rates Registry](#6-the-canonical-moroccan-legal-rates-registry)
7. [Citation guide (academic + downstream)](#7-citation-guide-academic--downstream)
8. [Contributing](#8-contributing)
9. [Roadmap](#9-roadmap)
10. [Acknowledgements](#10-acknowledgements)
11. [License](#11-license)

---

## 1. What this is

This package is a TypeScript-first, zero-dependency, deterministic
implementation of three families of Moroccan legal computations:

| Calculator | What it computes | Primary statutes |
|---|---|---|
| **Severance** | Indemnité légale de licenciement, indemnité de préavis, dommages-intérêts cap, solde de tout compte | Code du Travail 65-99 (Art. 41, 43, 52, 53, 184) + CGI Art. 57-7° |
| **Salary tax** | CNSS + AMO contributions, frais professionnels, progressive IR, family reduction, marginal rate | Code Général des Impôts (Loi de Finances 2026) |
| **Notary fees** | Droits d'enregistrement, conservation foncière, hypothèque, honoraires du notaire, timbres | CGI Art. 133, ANCFCC barème, Conseil National des Notaires barème |

Every number these functions produce is traceable back to a `LegalAnchor`
— a typed citation object that names the article, the year, the URL of the
source publication, and the exact rate. No hardcoded numbers. No
"trust me" arithmetic. No LLM hallucinations.

The same math powers the calculators that ship at
[mo7ami.ai/calculators/severance](https://mo7ami.ai/calculators/severance),
[mo7ami.ai/calculators/tax](https://mo7ami.ai/calculators/tax), and
[mo7ami.ai/calculators/notaire](https://mo7ami.ai/calculators/notaire) —
but you can `npm install` it and run the same calculations in your own
HR system, fintech app, real-estate platform, accounting workbench, or
Model Context Protocol (MCP) server.

---

## 2. Why we open-sourced it

We extracted this from the closed-source Mo7ami platform and shipped it
under MIT for three reasons:

1. **Public good.** Moroccan legal arithmetic is a public utility. The
   IR brackets, the SMIG, the notary barème — these are facts of the
   Bulletin Officiel, not proprietary IP. Anyone building consumer-tech,
   fintech, or HR-tech in Morocco should be able to compute them
   correctly without re-deriving them from scratch.

2. **A canonical reference.** Today every Moroccan calculator on the
   internet is a one-off spreadsheet rebuild with no citation trail and
   no test coverage. We're proposing this package as the canonical
   reference implementation — every rate has a `LegalAnchor`, every
   formula has a unit test, every release is versioned.

3. **Reproducibility for the whitepaper.** This codebase is the
   reproducibility artifact for our companion academic preprint on
   *citation-first legal arithmetic* and the Model Context Protocol
   adapter that lets LLMs cite the math they invoke. See [§7
   Citation guide](#7-citation-guide-academic--downstream) for the
   BibTeX entry.

---

## 3. Quick start

```bash
npm install @numen-labs/mo7ami-legal-math
# or
pnpm add @numen-labs/mo7ami-legal-math
# or
yarn add @numen-labs/mo7ami-legal-math
```

```ts
import { severance, tax, notary, IR_BRACKETS_2026, SMIG_META } from '@numen-labs/mo7ami-legal-math';

// Severance — employee with 8 years of service, dismissed without
// real-and-serious cause, monthly gross 12,000 MAD
const sev = severance.computeSeverance({
  hireDateISO: '2018-01-15',
  dismissalDateISO: '2026-06-30',
  dismissalType: 'sans-cause-reelle-et-serieuse',
  grossMonthlySalary: 12_000,
  category: 'employe',
  conventionCollective: 'no',
});
console.log(sev.indemniteLegale.total);          // 24,624 MAD (example)
console.log(sev.preavis.total);                  // 36,000 MAD (3 months × 12,000)
console.log(sev.damages.total);                  // 17,280 MAD (1.5 month × years, capped)
console.log(sev.indemniteLegale.anchor);         // → LegalAnchor with Art. 53 URL

// Tax — monthly gross 25,000 MAD with 2 dependents
const passport = tax.buildTaxPassport({
  monthlyGross: 25_000,
  dependents: 2,
  sector: 'private',
});
console.log(passport.calculation.netMonthly);    // net take-home

// Notary — buying a 1.5M MAD standard apartment with mortgage
const fees = notary.computeNotaryFees({
  propertyValue: 1_500_000,
  propertyType: 'logement-standard',
  hasMortgage: true,
});
console.log(fees.total);                         // total transaction cost

// Direct access to anchors — every IR bracket carries its own citation
for (const b of IR_BRACKETS_2026) {
  console.log(b.from, '→', b.to, '@', b.rate, '— src:', b.anchor.source_url);
}
console.log(SMIG_META.value);                    // 3,423 MAD/month (LF 2026)
```

> **Disclaimer.** This package returns *informational* numbers, not
> *legal advice*. For any decision with financial, employment, or
> regulatory stakes, consult a Moroccan attorney, chartered accountant,
> or notaire.

---

## 4. Architecture: the dual-layer model

```
┌─────────────────────────────────────────────────────────────────────┐
│ Layer 2 — Calculators (severance/ · tax/ · notary/)                 │
│ Pure functions. No I/O. No LLM. Deterministic. Heavily tested.      │
│   • input validation                                                │
│   • formula execution                                               │
│   • red-zone detection (edge cases that must be flagged to the user)│
│   • passport assembly (PDF-ready structured output)                 │
│   • AI-export prompt builder (XML for downstream LLM grounding)     │
│   • MCP response shaper (Anthropic Model Context Protocol)          │
└─────────────────────────────────────────────────────────────────────┘
                           ▲
                           │ imports every numeric rate from
                           ▼
┌─────────────────────────────────────────────────────────────────────┐
│ Layer 1 — Legal Anchors Registry (legal-anchors/)                   │
│ The Canonical Moroccan Legal Rates Registry.                        │
│   • types         — LegalAnchor, BracketAnchor                      │
│   • labor-code    — Code du Travail 65-99                           │
│   • cgi           — Code Général des Impôts                         │
│   • enregistrement-code — Droits d'enregistrement                   │
│   • conservation-fonciere — ANCFCC barème                           │
│   • notaire       — Conseil National des Notaires barème            │
└─────────────────────────────────────────────────────────────────────┘
```

**Discipline #1: never hardcode.** Every numeric rate inside the
calculator layer is imported from the registry. A code review at Mo7ami
will reject a PR that types `0.20` for VAT — the constant must come from
the appropriate anchor in `cgi.ts` so the calculator inherits its
citation trail.

**Discipline #2: every output is annotated.** Calculator results don't
just return numbers — they return numbers *with their anchors*. That's
how Mo7ami's PDF passport can render a per-line "Source: Code du Travail
Art. 53, *Bulletin Officiel* n° 5178" footer for every cell, and why
the MCP adapter (`tax/mcp.ts`) can pass typed citations back to a
calling LLM.

**Discipline #3: pure functions.** No `fetch`, no `Date.now()` smuggled
into the math, no global state. The same inputs always produce the same
outputs. This makes the calculators safe to run client-side, server-side,
or inside an LLM tool-call, with identical results.

---

## 5. API reference

The top-level barrel exposes the entire Legal Anchors Registry flat
(every rate is a named import from the root), plus three namespaced
calculator modules to avoid colliding helpers (`detectRedZones`,
`toMcpResponse`):

```ts
import {
  // Flattened anchors — destructure whichever rate you need
  SEVERANCE_BRACKETS, SMIG_META, IR_BRACKETS_2026,
  HONORAIRES_BRACKETS, DROITS_BY_PROPERTY_TYPE,

  // Calculator namespaces
  severance,
  notary,
  tax,
} from '@numen-labs/mo7ami-legal-math';
```

You can also reach the namespaces by subpath if you want narrower
imports:

```ts
import { computeSeverance } from '@numen-labs/mo7ami-legal-math/severance';
import { buildTaxPassport }  from '@numen-labs/mo7ami-legal-math/tax';
import { computeNotaryFees } from '@numen-labs/mo7ami-legal-math/notary';
import * as anchors          from '@numen-labs/mo7ami-legal-math/legal-anchors';
```

### 5.1 Legal Anchors Registry

Core types:

```ts
interface LegalAnchor {
  anchor_id:    string;        // e.g. "labor-code.art-53.severance-brackets"
  source:       string;        // e.g. "Code du Travail (Loi 65-99)"
  article:      string;        // e.g. "Art. 53"
  source_url:   string;        // canonical URL on sgg.gov.ma or legal-tools.org
  year:         number;        // year the encoded value took effect
  jurisdiction: 'MA';
  value:        number | string;
  unit?:        string;        // "MAD/month", "hours/year", "fraction-of-month-per-year-of-service"
  note?:        string;
}

interface BracketAnchor extends LegalAnchor {
  from:  number;
  to:    number | null;        // null = "and above"
  rate:  number;               // 0.20 = 20%
}
```

Key registered anchors (v1.0.0):

| Identifier | Module | Value | Source |
|---|---|---|---|
| `SMIG_META` | labor-code | 3,423 MAD/month | Décret 2.25.... (effective 2026-01-01) |
| `WORKING_HOURS_PER_MONTH` | labor-code | 191 h | Art. 184 |
| `SEVERANCE_BRACKETS` | labor-code | 4 brackets (96/144/192/240 h per year of service) | Art. 53 |
| `DAMAGES_MULTIPLIER` | labor-code | 1.5 month per year, capped | Art. 41 |
| `SEVERANCE_IR_EXEMPTION_CAP` | cgi | 1,000,000 MAD | Art. 57-7° |
| `IR_BRACKETS_2026` | cgi | 6 brackets (0/10/20/30/34/37 %) | LF 2025 + LF 2026 |
| `CNSS_EMPLOYEE_RATE` | cgi / labor-code | 4.48 % capped at 6,000 MAD/mo | CNSS Décret |
| `AMO_EMPLOYEE_RATE` | cgi / labor-code | 2.26 % uncapped | AMO Décret |
| `PROFESSIONAL_EXPENSES` | cgi | 35 % / 25 % with 35,000 MAD annual cap | Art. 59 |
| `FAMILY_REDUCTION` | cgi | 500 MAD per dependent, capped at 6 | Art. 74 |
| `DROITS_BY_PROPERTY_TYPE` | enregistrement-code | 4 % standard / 1.5 % logement social / 5 % commercial | Art. 133 |
| `CONSERVATION_FONCIERE_RATE` | conservation-fonciere | 1 % | ANCFCC barème |
| `HONORAIRES_BRACKETS` | notaire | 4-bracket barème (4 % / 1.5 % / 1.25 % / 1 %) | Conseil National des Notaires |
| `HONORAIRES_TVA` | notaire | 10 % | CGI Art. 99 |

See [`src/legal-anchors/`](src/legal-anchors/) for the complete registry.

### 5.2 Severance calculator

```ts
import { severance } from '@numen-labs/mo7ami-legal-math';

const result = severance.computeSeverance({
  hireDateISO:         '2018-01-15',
  dismissalDateISO:    '2026-06-30',
  dismissalType:       'sans-cause-reelle-et-serieuse'
                       // | 'faute-grave'
                       // | 'faute-non-grave'
                       // | 'demission'
                       // | 'fin-cdd'
                       // | 'rupture-conventionnelle'
                       // | 'force-majeure',
  grossMonthlySalary:  12_000,
  category:            'employe',  // | 'cadre' | 'ouvrier'
  conventionCollective: 'no',      // | 'yes' | 'unknown'
});
```

Returns a `SeveranceBreakdown` with:
- `indemniteLegale` — bracket-by-bracket walk through Art. 53
- `preavis` — months × salary, per Art. 43 + category
- `damages` — `min(1.5 × years × salary, statutory_cap)` per Art. 41
- `soldeDeToutCompte` — paid leave + prorata-13th-month (if CCT)
- `taxNote` — surfaces the `SEVERANCE_IR_EXEMPTION_CAP` of 1M MAD
- `total` — sum of indemnités (pre-tax)

Helpers:
- `severance.buildSeverancePassport(inputs)` → fully populated `SeverancePassport` ready for PDF rendering
- `severance.buildSeveranceAIPrompt(passport, opts)` → XML prompt block users paste into ChatGPT/Claude/Gemini to ground downstream queries
- `severance.detectRedZones(inputs)` → list of edge cases (`MissingDismissalLetter`, `CCTApplies`, `HighValueLeadGenThreshold`, ...) the UI must flag

### 5.3 Salary tax calculator

```ts
import { tax } from '@numen-labs/mo7ami-legal-math';

const passport = tax.buildTaxPassport({
  monthlyGross: 25_000,
  dependents:   2,
  sector:       'private',
});

passport.calculation;        // { grossAnnual, professionalExpenses, taxableAnnual, irBeforeReduction, familyReduction, irNet, cnssAnnual, amoAnnual, netAnnual, netMonthly }
passport.marginalRate;       // { ratePercent, marginalMad: amount kept on next 100 MAD of gross }
passport.breakdownSlices;    // BreakdownSlice[] for waterfall chart rendering
passport.redZones;           // RedZone[] e.g. multi-employer, abroad-paid
passport.assumptions;        // human-readable assumptions baked into the calc
```

Other exported helpers:
- `tax.calculateSalary(inputs)` — return only the `CalculationBreakdown`
- `tax.calculateGrossFromNet(targetNet, opts)` — bisection inversion (gross-up calculator)
- `tax.detectRedZones(inputs)` / `tax.hasBlockingRedZone(zones)`
- `tax.toMcpResponse(passport)` — shape result for [Anthropic MCP](https://modelcontextprotocol.io)

### 5.4 Notary calculator

```ts
import { notary } from '@numen-labs/mo7ami-legal-math';

const fees = notary.computeNotaryFees({
  propertyValue: 1_500_000,
  propertyType:  'logement-standard',
                 // | 'logement-social'
                 // | 'commercial'
                 // | 'terrain-nu'
                 // | 'autre',
  hasMortgage:   true,
  loanAmount:    1_000_000,      // optional, defaults to propertyValue
});

fees.droitsEnregistrement;       // { rate, base, total, anchor }
fees.conservationFonciere;       // { rate, base, total, fixedFee, anchor }
fees.hypotheque;                 // { rate, base, total, fixedFee, anchor }
fees.honoraires;                 // { bracketWalk, subtotal, tva, total, anchor }
fees.timbresEtDivers;            // { total, lines: [...] }
fees.total;                      // grand total
```

Helpers:
- `notary.buildNotaryPassport(inputs)` — PDF-ready passport with assumptions, red zones, anchors
- `notary.buildNotaryAIPrompt(passport)` — XML prompt for LLM grounding
- `notary.detectRedZones(inputs)` — `VEFAPromoter`, `BankLoanFees`, `CommercialProperty`, ...

---

## 6. The Canonical Moroccan Legal Rates Registry

The registry in `src/legal-anchors/` is designed to be lifted and reused
independently of the calculators. If you only need the rates — say
you're building your own Excel-style accountant tool — you can install
the package and `import { IR_BRACKETS_2026 } from '@numen-labs/mo7ami-legal-math/legal-anchors'`
and skip the rest.

Every entry follows the `LegalAnchor` shape:

```ts
{
  anchor_id:    'cgi.art-73.ir-brackets-2026.bracket-3',
  source:       'Code Général des Impôts',
  article:      'Art. 73 (LF 2026)',
  source_url:   'https://finances.gov.ma/...',
  year:         2026,
  jurisdiction: 'MA',
  value:        0.20,
  unit:         'fraction',
  from:         60_001,
  to:           80_000,
  rate:         0.20,
  note:         'Tranche 3 du barème IR 2026 — applicable au revenu net global imposable'
}
```

When the Loi de Finances 2027 changes a number, the patch is a one-file
edit to `cgi.ts` (or whichever module owns the rate). Every downstream
calculator picks up the new value through the barrel — no shotgun
surgery.

### Versioning policy

- **MAJOR** — a `LegalAnchor` is removed or its `anchor_id` is renamed.
- **MINOR** — a new anchor is added (e.g. a new LF year shipped).
- **PATCH** — a calculator-level bug fix, a doc fix, or a corrected
  numeric value that was wrong vs. the underlying statute.

We follow [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). See
[`CHANGELOG.md`](./CHANGELOG.md).

---

## 7. Citation guide (academic + downstream)

If you use this package in a paper, government RFP response, fintech
disclosure, or accountant workpaper, please cite both the package and
the companion whitepaper:

**Companion whitepaper:**
> Drani, Y., Aboulwafa, M. (2026). *Citation-first legal arithmetic:
> a Model Context Protocol adapter for Moroccan statutory math.*
> Numen Labs LLC technical preprint.
> https://mo7ami.ai/research/mcp-whitepaper

**BibTeX:**

```bibtex
@software{mo7ami_legal_math_2026,
  author       = {Drani, Yassine and Aboulwafa, Marwan and {Numen Labs LLC}},
  title        = {{@numen-labs/mo7ami-legal-math}: Citation-backed math
                  engines for Moroccan law},
  year         = {2026},
  version      = {1.0.0},
  publisher    = {Numen Labs LLC},
  license      = {MIT},
  url          = {https://github.com/numen-labs/mo7ami-legal-math},
  note         = {Companion package to the Mo7ami platform
                  (https://mo7ami.ai)}
}

@techreport{mo7ami_mcp_whitepaper_2026,
  author       = {Drani, Yassine and Aboulwafa, Marwan},
  title        = {Citation-first legal arithmetic: a Model Context
                  Protocol adapter for Moroccan statutory math},
  institution  = {Numen Labs LLC},
  year         = {2026},
  type         = {Technical preprint},
  url          = {https://mo7ami.ai/research/mcp-whitepaper}
}
```

**Plain-text citation:**

> Drani, Y. & Aboulwafa, M. (2026). `@numen-labs/mo7ami-legal-math`
> (v1.0.0) [Computer software]. Numen Labs LLC. MIT License.
> https://github.com/numen-labs/mo7ami-legal-math

---

## 8. Contributing

We welcome contributions, especially:

- New `LegalAnchor` entries when the Loi de Finances changes a rate
- Calculator fixes with a citation to the underlying statute
- New language localizations in the AI-prompt and red-zone modules
- New jurisdictions (we plan to extend the registry pattern beyond MA)

See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for the development workflow,
PR checklist, and code style guide. By participating you agree to the
[`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md) (Contributor Covenant 2.1).

**Important:** PRs that change a numeric rate without a citation to the
*Bulletin Officiel* (or equivalent canonical publication) will be
declined. The whole point of this package is the citation trail —
unsourced edits are a regression.

---

## 9. Roadmap

| Quarter | Milestone |
|---|---|
| **Q3 2026** | **Inheritance / Faraid module** — Code de la Famille 70-03 (Moudawana) Art. 321-395. Sunni-Maliki shares, awl/radd corrections, mandatory legacy. |
| **Q3 2026** | **CNSS / AMO standalone module** — Phase A.0 refactor target. Detailed contribution simulator (multiple employers, partial-year). |
| **Q4 2026** | **Multi-jurisdiction support** — Algeria, Tunisia, Mauritania registries. Same shape, parallel barrels under `algeria-legal-math` / `tunisia-legal-math`. |
| **Q4 2026** | **Python SDK** — `pip install mo7ami-legal-math`. Bit-for-bit identical outputs; CI cross-validates TS vs. Python results on every PR. |
| **Q1 2027** | **Real-estate VAT (VEFA, promoter sales)** — Art. 89-92 CGI nuances. |
| **Q1 2027** | **Penal-fine calculator** — Code Pénal Dahir 1-59-413 monetary-fine ranges. |
| **Q2 2027** | **MCP server reference implementation** — drop-in Anthropic MCP server exposing all calculators as typed tools. |

Have a use case we should prioritize? Open an issue with the `roadmap`
label.

---

## 10. Acknowledgements

- The **Mo7ami** team — Yassine Drani, Marwan Aboulwafa, and contributors
  who built and battle-tested these engines inside the closed-source
  product before we extracted them.
- **Anthropic** for the [Model Context Protocol](https://modelcontextprotocol.io)
  specification, which directly shaped the `toMcpResponse` adapters.
- **Direction Générale des Impôts (DGI)**, **Caisse Nationale de Sécurité
  Sociale (CNSS)**, **Agence Nationale de la Conservation Foncière du
  Cadastre et de la Cartographie (ANCFCC)**, and the **Conseil National
  des Notaires** for publishing the source barèmes in machine-readable
  form. This package would not be possible without their work.
- The thousands of Moroccan workers, employers, accountants, real-estate
  buyers, and *avocats* who beta-tested the live calculators at
  mo7ami.ai and surfaced the edge cases now encoded as red zones.

---

## 11. License

MIT © 2026 [Numen Labs LLC](https://mo7ami.ai). See [`LICENSE`](./LICENSE).

Companion whitepaper:
[mo7ami.ai/research/mcp-whitepaper](https://mo7ami.ai/research/mcp-whitepaper)

> **Note on repository ownership.** This package may be hosted at
> `github.com/numen-labs/mo7ami-legal-math` or, transiently, under the
> founder's personal namespace `github.com/yassine-23/mo7ami-legal-math`
> while the `numen-labs` GitHub organization is being provisioned. Both
> paths resolve to the same `@numen-labs/mo7ami-legal-math` npm package.
> Future releases will publish exclusively from the `numen-labs` namespace.
