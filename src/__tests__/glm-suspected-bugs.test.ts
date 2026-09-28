import { parse } from '../core/parse'

// Cases where parse() looks wrong. Each is skipped so the suite stays green;
// the one-line comment records what the parser actually returned and why that
// looks wrong. Details and reproduction notes are in GLM-NOTES.md at the root.
describe('parse — suspected bugs', () => {
  // "1 c salt" → unit null, name "c salt" — expected unit cup: "c" is cup's exported
  // symbol and every other symbol (tsp, tbs, oz, lb, g, ml, pt, qt, gal, lt) doubles
  // as a parseable alias; bare "c" is a standard US recipe abbreviation.
  it.skip('bare "c" should resolve to cup', () => {
    const r = parse('1 c salt')
    expect(r.unit?.name).toBe('cup')
    expect(r.ingredient.name).toBe('salt')
  })

  // Same gap through an uppercase "C": "1 C sugar" → unit null, name "c sugar".
  it.skip('bare "C" should resolve to cup', () => {
    const r = parse('1 C sugar')
    expect(r.unit?.name).toBe('cup')
    expect(r.ingredient.name).toBe('sugar')
  })

  // "1 T butter" → unit null, name "t butter" — expected tablespoon: capital T is the
  // classic US abbreviation. Possibly deliberate (T/t conventions vary between
  // tablespoon/teaspoon), but the capital form at least is unambiguous.
  it.skip('bare "T" should resolve to tablespoon', () => {
    const r = parse('1 T butter')
    expect(r.unit?.name).toBe('tablespoon')
    expect(r.ingredient.name).toBe('butter')
  })

  // "1 cup flour." → name "flour." — expected "flour": trailing sentence punctuation
  // leaks into the name, which feeds the exact-match proxy ("flour." would miss).
  it.skip('trailing period should not leak into the name', () => {
    expect(parse('1 cup flour.').ingredient.name).toBe('flour')
  })

  // "1 cup flour!" → name "flour!" — same leak with an exclamation mark.
  it.skip('trailing exclamation mark should not leak into the name', () => {
    expect(parse('1 cup flour!').ingredient.name).toBe('flour')
  })

  // "salt." → name "salt." — same leak on a bare no-quantity line.
  it.skip('trailing period on a bare ingredient should not leak into the name', () => {
    expect(parse('salt.').ingredient.name).toBe('salt')
  })

  // "generous handful spinach" → quantity null, unit handful — expected quantity 1:
  // the unit modifier is skipped for matching but the line no longer takes the
  // informal path, so it loses the implicit 1 that "handful spinach" gets.
  it.skip('a modifier before an informal unit should keep the implicit quantity 1', () => {
    const r = parse('generous handful spinach')
    expect(r.quantity.value).toBe(1)
    expect(r.unit?.name).toBe('handful')
    expect(r.ingredient.name).toBe('spinach')
  })

  // "1 (8 oz, drained) can chickpeas" → containerSize null — expected {value: 8, unit:
  // ounce}: the parenthetical leads with a clean measure and the ", drained" trailer
  // declines the whole thing, so the can never prices by its label size. (Arguable —
  // the doc says prose trailers are declined, but the measure is real.)
  it.skip('a measure followed by prep in the parens should still set containerSize', () => {
    const r = parse('1 (8 oz, drained) can chickpeas')
    expect(r.containerSize?.value).toBe(8)
    expect(r.containerSize?.unit.name).toBe('ounce')
    expect(r.comment).toContain('drained')
  })

  // "1\tcup\tflour" → unit null, name "cup\tflour" — expected unit cup, name "flour":
  // a tab between the unit and the name breaks the alias match, which requires a
  // literal space, even though tabs elsewhere (and doubled spaces) are handled.
  it.skip('a tab between unit and name should not break the unit match', () => {
    const r = parse('1\tcup\tflour')
    expect(r.unit?.name).toBe('cup')
    expect(r.ingredient.name).toBe('flour')
  })
})
