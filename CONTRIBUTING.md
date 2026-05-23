# Contributing to `@numen-labs/mo7ami-legal-math`

Thank you for considering a contribution. This document explains the
workflow, the PR checklist, and the non-negotiables.

By participating you agree to the [Code of Conduct](./CODE_OF_CONDUCT.md)
(Contributor Covenant 2.1).

---

## Ground rules

1. **Citations or it didn't happen.** Every numeric rate in this codebase
   must be traceable to a `LegalAnchor`. PRs that change a number without
   citing the *Bulletin Officiel* (or the equivalent canonical publication
   for ANCFCC / Conseil National des Notaires barèmes) will be declined.

2. **No hardcoded constants in calculators.** If you find yourself typing
   a literal `0.20` or `35_000` inside `src/severance/`, `src/tax/`, or
   `src/notary/`, you're doing it wrong. Add it to `src/legal-anchors/`
   first, then import.

3. **Pure functions.** Calculator functions must be deterministic. No
   `Date.now()`, no `Math.random()`, no `fetch`, no env vars. The same
   inputs must always produce the same outputs.

4. **Tests required.** Every formula change ships with a unit test. We
   target ~100% coverage of the calculator surface.

---

## How to propose a new legal anchor

1. Identify the canonical source — `sgg.gov.ma`, `legal-tools.org`,
   `finances.gov.ma`, an ANCFCC publication, or the *Bulletin Officiel*
   archive. URL must be permanent (no session-bound paywalls).

2. Add the anchor to the appropriate file under `src/legal-anchors/`:
   - Code du Travail rates → `labor-code.ts`
   - CGI / IR / VAT → `cgi.ts`
   - Droits d'enregistrement → `enregistrement-code.ts`
   - Conservation foncière / hypothèque → `conservation-fonciere.ts`
   - Honoraires de notaire → `notaire.ts`

3. Use the `LegalAnchor` or `BracketAnchor` shape:

   ```ts
   export const MY_NEW_RATE: LegalAnchor = {
     anchor_id:    'cgi.art-XX.new-rate-2027',
     source:       'Code Général des Impôts',
     article:      'Art. XX (LF 2027)',
     source_url:   'https://finances.gov.ma/...',
     year:         2027,
     jurisdiction: 'MA',
     value:        0.15,
     unit:         'fraction',
     note:         'Effective 2027-01-01 per LF 2027 Article ...'
   };
   ```

4. Re-export from `src/legal-anchors/index.ts` if you added a new file.

5. If a calculator should consume the new value, import it through the
   barrel (`from '../legal-anchors'`) — never reach into the module file
   directly.

---

## How to propose a math fix

1. Open an issue first with a worked example showing the discrepancy and
   the article that supports the corrected formula.

2. Add or update tests in `src/<module>/__tests__/` to encode the
   expected output. The tests will fail.

3. Implement the fix. Tests should now pass. Run the full suite:

   ```bash
   npm test
   ```

4. If you're touching a numeric edge (e.g. a rounding rule), add a test
   at the boundary value (`SMIG - 1`, `SMIG`, `SMIG + 1`).

5. Update `CHANGELOG.md` under `## [Unreleased]`.

---

## Development workflow

```bash
git clone https://github.com/numen-labs/mo7ami-legal-math.git
cd mo7ami-legal-math
npm install

# Type-check
npm run types

# Run all tests
npm test

# Run a single test file
npm test -- src/severance/__tests__/calculate.test.ts

# Build the package
npm run build

# Lint (optional, will be wired into CI later)
npm run lint
```

CI will run `npm run types && npm test && npm run build` on every PR.

---

## PR checklist

Before opening a PR, make sure:

- [ ] `npm run types` passes with zero errors
- [ ] `npm test` passes with no failures
- [ ] `npm run build` produces `dist/` artifacts
- [ ] New numeric rates have a `LegalAnchor` with a permanent `source_url`
- [ ] No new hardcoded literals in `src/severance/`, `src/tax/`, `src/notary/`
- [ ] `CHANGELOG.md` updated under `## [Unreleased]`
- [ ] Public API changes are reflected in the README

---

## Commit message convention

We follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

- `feat:` new functionality (calculator, anchor, API)
- `fix:` bug fix that doesn't change behavior of correct inputs
- `chore:` non-functional changes (deps, tooling, docs metadata)
- `docs:` README, CONTRIBUTING, JSDoc
- `test:` test-only changes
- `refactor:` internal restructuring with no behavior change

Imperative mood in the subject line. Example:

```
feat(tax): add LF 2027 IR brackets to cgi module

LF 2027 (published 2026-12-XX, BO n° ...) raised the 30% bracket
floor from 60,001 to 70,001 MAD and added a new 38% top bracket
at 250,001 MAD+. Encoded as IR_BRACKETS_2027 alongside the existing
IR_BRACKETS_2026, so users can opt into the new ruleset by passing
{ fiscalYear: 2027 } to buildTaxPassport().
```

---

## Questions?

Open a [GitHub Discussion](https://github.com/numen-labs/mo7ami-legal-math/discussions)
or email `hello@mo7ami.ai`.
