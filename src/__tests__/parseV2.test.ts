import { parse } from '../core/parse'

describe('parse — v2 rich output', () => {
  describe('quantity structure', () => {
    it('null value when no quantity present', () => {
      expect(parse('butter').quantity.value).toBeNull()
    })

    it('literal zero stays zero', () => {
      expect(parse('0 cups flour').quantity.value).toBe(0)
    })

    it('1/0 is treated as 0, not Infinity', () => {
      expect(parse('1/0 cups milk').quantity.value).toBe(0)
    })

    it('range exposes min/max/isRange', () => {
      const q = parse('1-2 cups pasta').quantity
      expect(q).toMatchObject({ value: 1, min: 1, max: 2, isRange: true })
    })

    it('"to" range', () => {
      const q = parse('2 to 3 tablespoons capers').quantity
      expect(q).toMatchObject({ value: 2, min: 2, max: 3, isRange: true })
    })

    it('approximation flag', () => {
      expect(parse('about 1 cup oats').quantity.isApproximate).toBe(true)
      expect(parse('1 cup oats').quantity.isApproximate).toBe(false)
    })

    it('mixed number', () => {
      expect(parse('1 1/2 cups broth').quantity.value).toBe(1.5)
    })

    // "1-1/2" is a common spelling of one and a half. It used to parse as a
    // descending range from 1 to 0.5, and enrichment priced one cup.
    it('hyphenated mixed number', () => {
      const r = parse('1-1/2 cups flour')
      expect(r.quantity).toMatchObject({ value: 1.5, min: 1.5, max: 1.5, isRange: false })
      expect(r.unit?.name).toBe('cup')
      expect(r.ingredient.name).toBe('flour')
      expect(parse('2-3/4 cups milk').quantity.value).toBe(2.75)
    })

    it('a range can end on a hyphenated mixed number', () => {
      expect(parse('1-1-1/2 cups flour').quantity).toMatchObject({
        min: 1,
        max: 1.5,
        isRange: true,
      })
    })

    it('still reads fraction-to-fraction and whole-to-whole ranges', () => {
      expect(parse('1/2-3/4 cup sugar').quantity).toMatchObject({ min: 0.5, max: 0.75, isRange: true })
      expect(parse('1-2 cups pasta').quantity).toMatchObject({ min: 1, max: 2, isRange: true })
      // an improper fraction is not the tail of a mixed number
      expect(parse('1-3/2 cups milk').quantity).toMatchObject({ min: 1, max: 1.5, isRange: true })
    })
  })

  describe('unit object', () => {
    it('carries type + system', () => {
      expect(parse('2 tbsp butter').unit).toMatchObject({
        name: 'tablespoon',
        plural: 'tablespoons',
        symbol: 'tbs',
        type: 'volume',
        system: 'us',
      })
    })

    it('null unit for count nouns', () => {
      expect(parse('3 eggs').unit).toBeNull()
    })

    it('metric mass', () => {
      expect(parse('100 grams chocolate').unit).toMatchObject({
        name: 'gram',
        type: 'mass',
        system: 'metric',
      })
    })

    it('multi-word unit "bay leaf"', () => {
      expect(parse('2 bay leaves').unit?.name).toBe('bay leaf')
    })
  })

  describe('descriptors preserved (not discarded)', () => {
    it('keeps size descriptor', () => {
      const r = parse('3 large eggs')
      expect(r.ingredient.name).toBe('eggs')
      expect(r.ingredient.descriptors).toContain('large')
      expect(r.unit).toBeNull()
    })

    it('keeps the unit when a size word comes before it', () => {
      const r = parse('2 large cloves garlic')
      expect(r.quantity.value).toBe(2)
      expect(r.unit?.name).toBe('clove')
      expect(r.ingredient.name).toBe('garlic')
      expect(r.ingredient.descriptors).toEqual(['large'])
      expect(parse('a small can of tomatoes').unit?.name).toBe('can')
      expect(parse('a small can of tomatoes').ingredient.name).toBe('tomatoes')
    })

    it('leaves a size word alone when no unit follows it', () => {
      const r = parse('1 large onion')
      expect(r.unit).toBeNull()
      expect(r.ingredient.name).toBe('onion')
      expect(r.ingredient.descriptors).toEqual(['large'])
    })

    it('keeps quality descriptor', () => {
      const r = parse('1 cup fresh basil')
      expect(r.ingredient.name).toBe('basil')
      expect(r.ingredient.descriptors).toContain('fresh')
    })

    it('does not strip identity-changing words like "ground"', () => {
      expect(parse('2 lbs ground beef').ingredient.name).toBe('ground beef')
    })

    it('keeps hyphenated compounds intact', () => {
      expect(parse('1 tbsp extra-virgin olive oil').ingredient.name).toBe(
        'extra-virgin olive oil'
      )
    })
  })

  describe('preparation extraction', () => {
    it('from inline word', () => {
      expect(parse('1 cup freshly grated parmesan').ingredient.preparation).toContain(
        'grated'
      )
    })

    it('from comment', () => {
      const r = parse('1 onion, finely chopped')
      expect(r.ingredient.name).toBe('onion')
      expect(r.comment).toBe('finely chopped')
      expect(r.ingredient.preparation).toContain('chopped')
    })

    it('multiple prep verbs from comment', () => {
      expect(parse('2 tomatoes, seeded and diced').ingredient.preparation).toEqual(
        expect.arrayContaining(['seeded', 'diced'])
      )
    })

    it('deduped across inline + comment', () => {
      const prep = parse('1 cup grated cheese, grated').ingredient.preparation
      expect(prep.filter(p => p === 'grated')).toHaveLength(1)
    })
  })

  describe('inverted form', () => {
    it('"juice of 1 lemon"', () => {
      const r = parse('juice of 1 lemon')
      expect(r.quantity.value).toBe(1)
      expect(r.ingredient.name).toBe('lemon')
      expect(r.ingredient.preparation).toContain('juice')
    })

    it('"zest of 2 oranges"', () => {
      const r = parse('zest of 2 oranges')
      expect(r.quantity.value).toBe(2)
      expect(r.ingredient.name).toBe('oranges')
      expect(r.ingredient.preparation).toContain('zest')
    })
  })

  describe('audit-fix regressions', () => {
    it('mixed-number low bound in a range parses (was "-2 cups flour")', () => {
      const r = parse('1 1/2-2 cups flour')
      expect(r.quantity).toMatchObject({ value: 1.5, min: 1.5, max: 2, isRange: true })
      expect(r.unit?.name).toBe('cup')
      expect(r.ingredient.name).toBe('flour')
    })

    it('informal path runs comment + purpose cleanup (was name "salt, to taste")', () => {
      expect(parse('a pinch of salt, to taste').ingredient.name).toBe('salt')
    })

    it('informal path lifts parenthetical to comment', () => {
      const r = parse('a pinch of salt (about 1/4 tsp)')
      expect(r.ingredient.name).toBe('salt')
      expect(r.comment).toBe('about 1/4 tsp')
    })

    it('informal unit with no ingredient ("a pinch")', () => {
      const r = parse('a pinch')
      expect(r.unit?.name).toBe('pinch')
      expect(r.ingredient.name).toBe('')
    })

    it('strips connective "of" after a real unit', () => {
      expect(parse('1 liter of milk').ingredient.name).toBe('milk')
    })

    it('skips a run of stacked unit modifiers', () => {
      expect(parse('1 heaped level tablespoon flour').unit?.name).toBe('tablespoon')
    })

    it('comment is null (not "") when absent', () => {
      expect(parse('1 cup flour').comment).toBeNull()
    })

    it('leading-dot decimals parse (M1: was dropping qty + unit)', () => {
      const r = parse('.5 cup sugar')
      expect(r.quantity.value).toBe(0.5)
      expect(r.unit?.name).toBe('cup')
      expect(r.ingredient.name).toBe('sugar')
    })

    it('extracts every parenthetical into the comment (M2)', () => {
      const r = parse('1 cup flour (sifted) (packed)')
      expect(r.ingredient.name).toBe('flour')
      expect(r.comment).toBe('sifted packed')
    })

    it('does not leak a later parenthetical into the name (M2)', () => {
      expect(parse('1 onion (about 1 cup) (diced)').ingredient.name).toBe('onion')
    })

    it('self-naming unit becomes the ingredient (M3: bay leaf)', () => {
      expect(parse('2 bay leaves').ingredient.name).toBe('bay leaf')
      expect(parse('1 bay leaf').ingredient.name).toBe('bay leaf')
    })

    it('leaves a genuinely-incomplete count line empty (not over-correcting)', () => {
      expect(parse('2 cloves').ingredient.name).toBe('')
    })

    it('isApproximate is false when there is no number (L4)', () => {
      expect(parse('about salt').quantity.isApproximate).toBe(false)
    })

    it('leading article + unit → quantity 1 (v1-parity: "a cup of sugar")', () => {
      const r = parse('a cup of sugar')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('cup')
      expect(r.ingredient.name).toBe('sugar')
    })

    it('"a tablespoon of olive oil"', () => {
      const r = parse('a tablespoon of olive oil')
      expect(r.unit?.name).toBe('tablespoon')
      expect(r.ingredient.name).toBe('olive oil')
    })

    it('does not treat a bare "a <noun>" as a unit', () => {
      expect(parse('a banana').unit).toBeNull()
      expect(parse('a banana').ingredient.name).toContain('banana')
    })

    it('a giant numeric token degrades to null quantity (not Infinity)', () => {
      const r = parse('9'.repeat(400) + ' cups flour')
      expect(r.quantity.value).toBeNull()
      expect(Number.isFinite(r.quantity.value as number) || r.quantity.value === null).toBe(true)
    })

    it('bounds work on adversarial unbalanced-paren input (no O(n^2) hang)', () => {
      const input = '('.repeat(60000)
      const t = Date.now()
      const r = parse(input)
      expect(Date.now() - t).toBeLessThan(150)
      expect(r.original).toBe(input) // full input still preserved
    })
  })

  describe('contract invariants', () => {
    it('preserves original byte-for-byte', () => {
      const input = '  2 CUPS  Rice, RINSED  '
      expect(parse(input).original).toBe(input)
    })

    it('throws TypeError on non-string', () => {
      expect(() => parse(null)).toThrow(TypeError)
      expect(() => parse(42)).toThrow(TypeError)
    })

    // Informal parses all handed back one shared quantity object, so scaling
    // one result changed the quantity of every later informal parse.
    it('gives each informal parse its own quantity object', () => {
      const a = parse('a pinch of salt')
      a.quantity.value = 99
      const b = parse('a handful of raisins')
      expect(b.quantity).toEqual({ value: 1, min: 1, max: 1, isRange: false, isApproximate: false })
      expect(b.quantity).not.toBe(a.quantity)
    })

    // The first-comma split cut "1,000 g flour" into quantity 1, an empty name,
    // and comment "000 g flour", so enrichment never looked flour up.
    it('reads a thousands separator as part of the number', () => {
      const r = parse('1,000 g flour')
      expect(r.quantity).toMatchObject({ value: 1000, min: 1000, max: 1000 })
      expect(r.unit?.name).toBe('gram')
      expect(r.ingredient.name).toBe('flour')
      expect(r.comment).toBeNull()
    })

    it('still splits the comment at the first real comma', () => {
      const r = parse('about 1,500 g sugar, sifted')
      expect(r.quantity).toMatchObject({ value: 1500, isApproximate: true })
      expect(r.ingredient.name).toBe('sugar')
      expect(r.comment).toBe('sifted')
      expect(parse('1,000-1,500 ml water').quantity).toMatchObject({ min: 1000, max: 1500, isRange: true })
      expect(parse('2 eggs, 100 g sugar').ingredient.name).toBe('eggs')
    })

    it('reads a thousands separator in a container measure', () => {
      expect(parse('1 bottle (1,000 ml) broth').containerSize?.value).toBe(1000)
    })

    it('does not throw on empty / gibberish', () => {
      expect(() => parse('')).not.toThrow()
      expect(() => parse('!!! $$$')).not.toThrow()
    })
  })

  // "1 can (15 oz) black beans" priced as one can and declined, while
  // "15 oz black beans" priced fine. The size on the label was parsed and then
  // left in the comment as prose.
  describe('containerSize — the measure on a container label', () => {
    it('lifts the parenthetical measure off a can', () => {
      const r = parse('1 can (15 oz) black beans, drained and rinsed')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('can')
      expect(r.containerSize).toEqual({
        value: 15,
        unit: expect.objectContaining({ name: 'ounce', type: 'mass' }),
      })
    })

    it('keeps the measure in the comment too, so display is unchanged', () => {
      const r = parse('1 can (15 oz) black beans, drained and rinsed')
      expect(r.comment).toContain('15 oz')
      expect(r.ingredient.name).toBe('black beans')
    })

    it('handles the parenthetical-before-unit phrasing', () => {
      const r = parse('1 (15 ounce) can black beans')
      expect(r.containerSize?.value).toBe(15)
      expect(r.containerSize?.unit.name).toBe('ounce')
    })

    it('reads "15 ounce can" inside the parens', () => {
      const r = parse('1 (15 ounce can) black beans')
      expect(r.containerSize?.value).toBe(15)
      expect(r.containerSize?.unit.name).toBe('ounce')
    })

    it('is per container, not a total — "2 cans (14.5 oz each)"', () => {
      const r = parse('2 cans (14.5 oz each) diced tomatoes')
      expect(r.quantity.value).toBe(2)
      expect(r.containerSize?.value).toBe(14.5)
    })

    // "total" used to be read like "each", so 2 cans (30 oz total) priced 60 oz.
    it('divides a "total" measure by the container count', () => {
      const r = parse('2 cans (30 oz total) black beans')
      expect(r.quantity.value).toBe(2)
      expect(r.containerSize?.value).toBe(15)
      expect(r.containerSize?.unit.name).toBe('ounce')
      expect(parse('1 can (15 oz total) black beans').containerSize?.value).toBe(15)
    })

    it('declines a "total" measure when the count is not a single number', () => {
      expect(parse('2-3 cans (30 oz total) black beans').containerSize).toBeNull()
      expect(parse('cans (30 oz total) black beans').containerSize).toBeNull()
      expect(parse('0 cans (30 oz total) black beans').containerSize).toBeNull()
    })

    it('reads a bare plural the same way ("2 cans (14.5 oz)")', () => {
      const r = parse('2 cans (14.5 oz) diced tomatoes')
      expect(r.containerSize?.value).toBe(14.5)
    })

    it('handles an approximate size', () => {
      const r = parse('1 package (about 10 oz) frozen spinach')
      expect(r.containerSize?.value).toBe(10)
    })

    it('takes volume measures as well as mass', () => {
      const r = parse('1 bottle (12 fl oz) beer')
      expect(r.unit?.name).toBe('bottle')
      expect(r.containerSize?.unit.name).toBe('fluid ounce')
    })

    it('works across the container vocabulary', () => {
      for (const word of ['jar', 'bottle', 'tin', 'carton', 'container', 'box', 'bag']) {
        const r = parse(`1 ${word} (16 oz) salsa`)
        expect(r.unit?.name).toBe(word)
        expect(r.containerSize?.value).toBe(16)
        // the container word must not leak into the name, which is the string
        // the enricher looks up
        expect(r.ingredient.name).toBe('salsa')
      }
    })

    // The size word sat between the number and the unit, so the unit match
    // failed and "can black beans" became the name, with the label lost.
    it('reads a container after a size word ("1 large can (15 oz)")', () => {
      const r = parse('1 large can (15 oz) black beans')
      expect(r.unit?.name).toBe('can')
      expect(r.containerSize).toEqual({
        value: 15,
        unit: expect.objectContaining({ name: 'ounce' }),
      })
      expect(r.ingredient.name).toBe('black beans')
      expect(r.ingredient.descriptors).toContain('large')
    })

    it('is null when the unit is not a container', () => {
      expect(parse('1 large onion (about 200 g), diced').containerSize).toBeNull()
      expect(parse('2 cups (500 ml) milk').containerSize).toBeNull()
    })

    it('is null when the container has no size', () => {
      expect(parse('1 can black beans').containerSize).toBeNull()
    })

    it('ignores parentheticals that are prose, not measures', () => {
      expect(parse('1 can (optional) black beans').containerSize).toBeNull()
      expect(parse('1 can (drained) black beans').containerSize).toBeNull()
      expect(parse('1 can (or 2 if you like heat) chipotles').containerSize).toBeNull()
    })

    it('ignores a count measure in the parens', () => {
      // "(2 cloves)" is not a size, and pricing 1 x 2 cloves would be wrong
      expect(parse('1 jar (2 cloves) garlic').containerSize).toBeNull()
    })

    it('rejects a zero or missing quantity in the parens', () => {
      expect(parse('1 can (0 oz) black beans').containerSize).toBeNull()
      expect(parse('1 can (oz) black beans').containerSize).toBeNull()
    })
  })

  describe('purpose — the phrase that says no amount exists', () => {
    it('records "to taste" instead of only deleting it', () => {
      const r = parse('salt and pepper to taste')
      expect(r.purpose).toBe('to taste')
      expect(r.ingredient.name).toBe('salt and pepper')
      expect(r.quantity.value).toBeNull()
    })

    it('records it after a comma too', () => {
      expect(parse('pepper, to taste').purpose).toBe('to taste')
    })

    // "as needed" was not in the strip list, so it stayed in the name and the
    // proxy lookup for "salt as needed" missed outright — no price AND no image.
    it('strips and records "as needed"', () => {
      const r = parse('salt as needed')
      expect(r.purpose).toBe('as needed')
      expect(r.ingredient.name).toBe('salt')
    })

    it('folds "as required" and "as desired" onto "as needed"', () => {
      expect(parse('salt as required').purpose).toBe('as needed')
      expect(parse('black pepper, as desired').purpose).toBe('as needed')
    })

    it('folds the garnish and serving spellings onto one form each', () => {
      expect(parse('parsley, for garnish').purpose).toBe('for garnish')
      expect(parse('parsley to garnish').purpose).toBe('for garnish')
      expect(parse('lemon wedges, for serving').purpose).toBe('for serving')
      expect(parse('lemon wedges to serve').purpose).toBe('for serving')
      expect(parse('cheese, for topping').purpose).toBe('for topping')
    })

    it('handles the "or to taste" phrasing', () => {
      const r = parse('1 tsp salt, or to taste')
      expect(r.purpose).toBe('to taste')
      expect(r.ingredient.name).toBe('salt')
    })

    it('keeps the quantity when one was given', () => {
      const r = parse('1 tsp salt to taste')
      expect(r.purpose).toBe('to taste')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('teaspoon')
    })

    // The strip only looked at the end of the raw text, so a closing paren hid
    // the phrase, and a trailing parenthetical hid the phrase before it.
    it('reads the phrase from inside a parenthetical', () => {
      const r = parse('salt (to taste)')
      expect(r.purpose).toBe('to taste')
      expect(r.ingredient.name).toBe('salt')
      expect(r.comment).toBeNull()
      const q = parse('1 tsp salt (or to taste)')
      expect(q.purpose).toBe('to taste')
      expect(q.quantity.value).toBe(1)
      expect(q.comment).toBeNull()
    })

    it('keeps the rest of a parenthetical that ends in the phrase', () => {
      const r = parse('black pepper (optional, as needed)')
      expect(r.purpose).toBe('as needed')
      expect(r.ingredient.name).toBe('black pepper')
      expect(r.comment).toBe('optional')
    })

    it('strips the phrase when a parenthetical follows it', () => {
      const r = parse('salt to taste (optional)')
      expect(r.purpose).toBe('to taste')
      expect(r.ingredient.name).toBe('salt')
      expect(r.comment).toBe('optional')
    })

    it('is null when no phrase is present', () => {
      expect(parse('flour').purpose).toBeNull()
      expect(parse('2 cups flour').purpose).toBeNull()
    })

    it('only matches at the end, not mid-string', () => {
      expect(parse('taste of home seasoning').purpose).toBeNull()
    })
  })
})
