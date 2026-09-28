# GLM-NOTES

Working notes from the parser-test pass (branch `glm/parser-tests`).

## Cases added

355 new cases, all for `parse()`:

- `src/__tests__/glm-coverage.test.ts` — 346 passing cases
- `src/__tests__/glm-suspected-bugs.test.ts` — 9 skipped cases (see below)

Full suite: 772 tests, 763 passed, 9 skipped, 0 failed. Baseline before this
branch was 417.

Coverage map: whole numbers, decimals (including leading-dot), ascii and
unicode fractions, mixed numbers (spaced and digit-glued), ranges (hyphen, en
dash, em dash, "to", mixed-number bounds, spaced hyphen), approximation
qualifiers, the full unit-alias registry (112 aliases table-driven, each
asserting name/plural/symbol/type/system plus the ingredient), case and
spacing variants, unit modifiers, informal units, inverted forms,
descriptors, inline and comment preparation, containerSize, purpose phrases,
messy input (whitespace, tabs, case, punctuation, empty string, non-English,
injection-ish strings), the documented limitations from DESIGN.md §7, and the
contract invariants.

## Suspected bugs

Each of these is an `it.skip` in `glm-suspected-bugs.test.ts`.

| # | Input | Actual | Expected | Why |
|---|---|---|---|---|
| 1 | `1 c salt` (also `1 C sugar`) | `unit: null`, name `"c salt"` | `unit: cup`, name `"salt"` | `c` is cup's exported symbol, and every other symbol (`tsp`, `tbs`, `oz`, `lb`, `g`, `ml`, `pt`, `qt`, `gal`, `lt`) doubles as a parseable input alias. Bare `c` is a standard US recipe abbreviation. |
| 2 | `1 T butter` | `unit: null`, name `"t butter"` | `unit: tablespoon` | Capital `T` is the classic US abbreviation for tablespoon. Possibly deliberate (T/t conventions vary between tablespoon and teaspoon); if so, the doc should say so. |
| 3 | `1 cup flour.` / `1 cup flour!` / `salt.` | name `"flour."` / `"flour!"` / `"salt."` | name without the trailing punctuation | Sentence punctuation leaks into the name, which feeds the exact-match proxy — `"flour."` would miss lookup. |
| 4 | `generous handful spinach` | `quantity: null`, `unit: handful` | `quantity: 1` | Inconsistent: `handful spinach` gets an implicit 1 via the informal path, but a modifier in front pushes the line off that path and the 1 is lost. (`a generous pinch of salt` does get 1, via the article branch.) |
| 5 | `1 (8 oz, drained) can chickpeas` | `containerSize: null` | `containerSize: {value: 8, unit: ounce}` | The parenthetical leads with a clean measure; the `, drained` trailer declines the whole thing, so the can never prices by its label size. Arguable — the doc's stated rule is to decline prose parens, and `drained` does land in `comment`/`preparation`. |
| 6 | `1\tcup\tflour` (tab between unit and name) | `unit: null`, name `"cup\tflour"` | `unit: cup`, name `"flour"` | The alias match requires a literal space after the unit. A tab between the quantity and the unit is trimmed fine, and doubled spaces work, so the asymmetry looks unintended. Plausible with pasted spreadsheet text. |

## Judgement calls I made instead of asking

- **`frozen spinach` keeps `frozen` in the name.** I first expected
  `spinach`; the run disagreed. `frozen` is not in the six-word descriptor
  vocabulary, and the design keeps identity words in the name, so the parser
  is right and I fixed my test. Worth knowing that the descriptor list is
  exactly `small, medium, large, fresh, dried, canned`.
- **`1 lb chicken breast, cut into cubes` → `preparation: []`.** "cut into
  cubes" contains no verb from the comment vocabulary (`cubed` is in it, but
  `cubes` isn't), so nothing is lifted. Documented behavior, not a bug; the
  instruction survives verbatim in `comment`. A semantic rewrite
  ("cut into cubes" → `cubed`) would be a feature, not a fix.
- **`1 tbsp.salt` (no space after the period) not splitting** is already in
  DESIGN.md §7, so I pinned it as a passing "documented limitation" test
  rather than a suspected bug.
- **Descending ranges (`5-2`)** accepted as-is: also §7, pinned as documented.
- I did not test `1 t salt` (bare lowercase t for teaspoon) — not an alias,
  same class as bug #2 but even more ambiguous; didn't seem worth its own row.
- The tab case (#6) has a passing companion test: `1\tcup flour` (tab before
  the unit) works, because `parseQuantity` trims it.

## Environment note (not about the parser)

This session's sandbox cannot read through the `node_modules` symlink to
`../ingredient-parser` (the target is outside the allowed directories), so
`npm test` couldn't run at all. Per the repo's own dependency note I replaced
the symlink with a local `--no-save` install of `jest@29 ts-jest@29
@types/jest@29 typescript@5 @types/node` (nothing written to `package.json`;
`node_modules` and `package-lock.json` are untracked). I restored the symlink
after the tests were green. If tests fail on this branch for someone else,
that install is why they pass here.
