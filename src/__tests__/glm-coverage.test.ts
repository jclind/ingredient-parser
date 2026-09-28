import { parse } from '../core/parse'

// Broad coverage of the v2 parse contract (DESIGN.md §2). Every assertion is
// grounded in DESIGN.md, README.md, or the behaviour the existing suites pin.
// Inputs where the parser looks wrong live in glm-suspected-bugs.test.ts.

describe('parse — GLM coverage suite', () => {
  describe('whole numbers', () => {
    it('parses "1 cup flour" in full', () => {
      const r = parse('1 cup flour')
      expect(r.quantity).toMatchObject({
        value: 1,
        min: 1,
        max: 1,
        isRange: false,
        isApproximate: false,
      })
      expect(r.unit).toMatchObject({ name: 'cup', type: 'volume', system: 'us' })
      expect(r.ingredient.name).toBe('flour')
      expect(r.containerSize).toBeNull()
      expect(r.purpose).toBeNull()
      expect(r.comment).toBeNull()
      expect(r.original).toBe('1 cup flour')
    })

    it('parses "2 cups chicken broth"', () => {
      const r = parse('2 cups chicken broth')
      expect(r.quantity.value).toBe(2)
      expect(r.unit?.name).toBe('cup')
      expect(r.ingredient.name).toBe('chicken broth')
    })

    it('parses "3 eggs" with no unit', () => {
      const r = parse('3 eggs')
      expect(r.quantity.value).toBe(3)
      expect(r.unit).toBeNull()
      expect(r.ingredient.name).toBe('eggs')
    })

    it('parses "10 cups stock"', () => {
      expect(parse('10 cups stock').quantity.value).toBe(10)
    })

    it('parses "100 grams chocolate"', () => {
      const r = parse('100 grams chocolate')
      expect(r.quantity.value).toBe(100)
      expect(r.unit?.name).toBe('gram')
    })

    it('parses "12 oz chocolate chips"', () => {
      const r = parse('12 oz chocolate chips')
      expect(r.quantity.value).toBe(12)
      expect(r.unit?.name).toBe('ounce')
    })

    it('parses "1000 g flour"', () => {
      const r = parse('1000 g flour')
      expect(r.quantity.value).toBe(1000)
      expect(r.unit?.name).toBe('gram')
    })

    it('literal zero stays zero (not null)', () => {
      expect(parse('0 cups flour').quantity.value).toBe(0)
    })

    it('parses "1 onion" with no unit', () => {
      const r = parse('1 onion')
      expect(r.quantity.value).toBe(1)
      expect(r.unit).toBeNull()
      expect(r.ingredient.name).toBe('onion')
    })

    it('counts across joined comma-separated descriptors', () => {
      const r = parse('6 bone-in, skin-on, free-range chicken thighs')
      expect(r.quantity.value).toBe(6)
      expect(r.ingredient.name).toBe('bone-in skin-on free-range chicken thighs')
    })
  })

  describe('decimals', () => {
    it('parses "1.5 cups rice"', () => {
      expect(parse('1.5 cups rice').quantity.value).toBe(1.5)
    })

    it('parses "0.5 cups cream"', () => {
      expect(parse('0.5 cups cream').quantity.value).toBe(0.5)
    })

    it('parses "0.25 teaspoon nutmeg"', () => {
      expect(parse('0.25 teaspoon nutmeg').quantity.value).toBe(0.25)
    })

    it('parses "2.75 cups flour"', () => {
      expect(parse('2.75 cups flour').quantity.value).toBe(2.75)
    })

    it('parses "1.25 cups milk"', () => {
      expect(parse('1.25 cups milk').quantity.value).toBe(1.25)
    })

    it('parses a leading-dot decimal ".5 cup sugar"', () => {
      const r = parse('.5 cup sugar')
      expect(r.quantity.value).toBe(0.5)
      expect(r.unit?.name).toBe('cup')
    })

    it('parses a leading-dot fraction ".25 tsp salt"', () => {
      expect(parse('.25 tsp salt').quantity.value).toBe(0.25)
    })

    it('parses "1.5 lbs shrimp" as pounds', () => {
      const r = parse('1.5 lbs shrimp')
      expect(r.quantity.value).toBe(1.5)
      expect(r.unit?.name).toBe('pound')
    })

    it('parses "8.0 oz cheese"', () => {
      expect(parse('8.0 oz cheese').quantity.value).toBe(8)
    })

    it('parses "3.5 tablespoons butter"', () => {
      const r = parse('3.5 tablespoons butter')
      expect(r.quantity.value).toBe(3.5)
      expect(r.unit?.name).toBe('tablespoon')
    })
  })

  describe('ascii fractions', () => {
    it('parses "1/2 cup sugar"', () => {
      const r = parse('1/2 cup sugar')
      expect(r.quantity.value).toBe(0.5)
      expect(r.unit?.name).toBe('cup')
    })

    it('parses "1/4 tsp salt"', () => {
      expect(parse('1/4 tsp salt').quantity.value).toBe(0.25)
    })

    it('parses "3/4 cup milk"', () => {
      expect(parse('3/4 cup milk').quantity.value).toBe(0.75)
    })

    it('parses "1/3 cup honey" at full precision', () => {
      expect(parse('1/3 cup honey').quantity.value).toBeCloseTo(0.3333, 3)
    })

    it('parses "2/3 cup breadcrumbs" at full precision', () => {
      expect(parse('2/3 cup breadcrumbs').quantity.value).toBeCloseTo(0.6667, 3)
    })

    it('parses "1/8 tsp pepper"', () => {
      expect(parse('1/8 tsp pepper').quantity.value).toBe(0.125)
    })

    it('parses "3/8 cup oil"', () => {
      expect(parse('3/8 cup oil').quantity.value).toBe(0.375)
    })

    it('parses "7/8 cup walnuts"', () => {
      expect(parse('7/8 cup walnuts').quantity.value).toBe(0.875)
    })

    it('treats "1/0" as 0, not Infinity', () => {
      expect(parse('1/0 cups milk').quantity.value).toBe(0)
    })
  })

  describe('mixed numbers', () => {
    it('parses "1 1/2 cups broth"', () => {
      expect(parse('1 1/2 cups broth').quantity.value).toBe(1.5)
    })

    it('parses "2 1/4 teaspoons yeast"', () => {
      expect(parse('2 1/4 teaspoons yeast').quantity.value).toBe(2.25)
    })

    it('parses "1 3/4 cups flour"', () => {
      expect(parse('1 3/4 cups flour').quantity.value).toBe(1.75)
    })

    it('parses "3 1/3 cups water" at full precision', () => {
      expect(parse('3 1/3 cups water').quantity.value).toBeCloseTo(3.3333, 3)
    })

    it('parses "2 2/3 cups sugar" at full precision', () => {
      expect(parse('2 2/3 cups sugar').quantity.value).toBeCloseTo(2.6667, 3)
    })

    it('parses "5 1/2 lbs flour" as pounds', () => {
      const r = parse('5 1/2 lbs flour')
      expect(r.quantity.value).toBe(5.5)
      expect(r.unit?.name).toBe('pound')
    })

    it('fills min/max for a mixed number like a scalar', () => {
      const q = parse('1 1/2 cups broth').quantity
      expect(q).toMatchObject({ value: 1.5, min: 1.5, max: 1.5, isRange: false })
    })

    it('parses "2 1/2 tablespoons oil"', () => {
      expect(parse('2 1/2 tablespoons oil').quantity.value).toBe(2.5)
    })
  })

  describe('unicode fractions', () => {
    it('parses a leading "½ cup milk"', () => {
      expect(parse('½ cup milk').quantity.value).toBe(0.5)
    })

    it('parses a leading "¼ cup sugar"', () => {
      expect(parse('¼ cup sugar').quantity.value).toBe(0.25)
    })

    it('parses a leading "¾ tsp salt"', () => {
      expect(parse('¾ tsp salt').quantity.value).toBe(0.75)
    })

    it('parses "⅓ cup oil" at full precision', () => {
      expect(parse('⅓ cup oil').quantity.value).toBeCloseTo(0.3333, 3)
    })

    it('parses "⅔ cup sugar" at full precision', () => {
      expect(parse('⅔ cup sugar').quantity.value).toBeCloseTo(0.6667, 3)
    })

    it('parses "⅛ tsp cinnamon"', () => {
      expect(parse('⅛ tsp cinnamon').quantity.value).toBe(0.125)
    })

    it('parses "⅜ tsp allspice"', () => {
      expect(parse('⅜ tsp allspice').quantity.value).toBe(0.375)
    })

    it('parses "⅝ cup raisins"', () => {
      expect(parse('⅝ cup raisins').quantity.value).toBe(0.625)
    })

    it('parses "⅞ cup pecans"', () => {
      expect(parse('⅞ cup pecans').quantity.value).toBe(0.875)
    })

    it('parses "⅒ tsp vanilla"', () => {
      expect(parse('⅒ tsp vanilla').quantity.value).toBeCloseTo(0.1, 3)
    })

    it('parses "1 ¼ cups flour" (spaced mixed)', () => {
      expect(parse('1 ¼ cups flour').quantity.value).toBe(1.25)
    })

    it('parses "2 ⅔ cups sugar" (spaced mixed)', () => {
      expect(parse('2 ⅔ cups sugar').quantity.value).toBeCloseTo(2.6667, 3)
    })

    it('parses "1½ cups flour" (digit-glued mixed)', () => {
      expect(parse('1½ cups flour').quantity.value).toBe(1.5)
    })

    it('parses "2½ cups sugar" (digit-glued mixed)', () => {
      expect(parse('2½ cups sugar').quantity.value).toBe(2.5)
    })

    it('parses "3⅓ cups water" (digit-glued mixed)', () => {
      expect(parse('3⅓ cups water').quantity.value).toBeCloseTo(3.3333, 3)
    })
  })

  describe('ranges', () => {
    it('parses "1-2 cups pasta"', () => {
      const q = parse('1-2 cups pasta').quantity
      expect(q).toMatchObject({ value: 1, min: 1, max: 2, isRange: true })
    })

    it('parses "2 to 3 tablespoons capers"', () => {
      const q = parse('2 to 3 tablespoons capers').quantity
      expect(q).toMatchObject({ value: 2, min: 2, max: 3, isRange: true })
    })

    it('parses "2-3 cups water"', () => {
      expect(parse('2-3 cups water').quantity).toMatchObject({
        min: 2,
        max: 3,
        isRange: true,
      })
    })

    it('parses an en dash "2–3 cups water"', () => {
      expect(parse('2–3 cups water').quantity).toMatchObject({
        min: 2,
        max: 3,
        isRange: true,
      })
    })

    it('parses an em dash "2—3 cups water"', () => {
      expect(parse('2—3 cups water').quantity).toMatchObject({
        min: 2,
        max: 3,
        isRange: true,
      })
    })

    it('parses spaces around the hyphen "2 - 3 cups water"', () => {
      expect(parse('2 - 3 cups water').quantity).toMatchObject({
        min: 2,
        max: 3,
        isRange: true,
      })
    })

    it('parses a mixed-number low bound "1 1/2-2 cups flour"', () => {
      expect(parse('1 1/2-2 cups flour').quantity).toMatchObject({
        value: 1.5,
        min: 1.5,
        max: 2,
        isRange: true,
      })
    })

    it('parses "1 1/2 to 2 cups broth"', () => {
      expect(parse('1 1/2 to 2 cups broth').quantity).toMatchObject({
        min: 1.5,
        max: 2,
        isRange: true,
      })
    })

    it('parses a decimal range "0.5-1 cup milk"', () => {
      expect(parse('0.5-1 cup milk').quantity).toMatchObject({
        min: 0.5,
        max: 1,
        isRange: true,
      })
    })

    it('parses a unicode-fraction range "½-1 cup milk"', () => {
      expect(parse('½-1 cup milk').quantity).toMatchObject({
        min: 0.5,
        max: 1,
        isRange: true,
      })
    })

    it('keeps unit and name on a range "2-3 tbsp soy sauce"', () => {
      const r = parse('2-3 tbsp soy sauce')
      expect(r.unit?.name).toBe('tablespoon')
      expect(r.ingredient.name).toBe('soy sauce')
    })

    it('a scalar fills min = max and isRange false', () => {
      expect(parse('2 cups rice').quantity).toMatchObject({
        value: 2,
        min: 2,
        max: 2,
        isRange: false,
      })
    })
  })

  describe('approximation qualifiers', () => {
    it('"about 1 cup oats"', () => {
      const r = parse('about 1 cup oats')
      expect(r.quantity.value).toBe(1)
      expect(r.quantity.isApproximate).toBe(true)
    })

    it('"approximately 2 cups rice"', () => {
      expect(parse('approximately 2 cups rice').quantity.isApproximate).toBe(true)
    })

    it('"approx 2 tbsp oil"', () => {
      expect(parse('approx 2 tbsp oil').quantity.isApproximate).toBe(true)
    })

    it('"approx. 2 tbsp oil" (with period)', () => {
      expect(parse('approx. 2 tbsp oil').quantity.isApproximate).toBe(true)
    })

    it('"around 3 cups flour"', () => {
      expect(parse('around 3 cups flour').quantity.isApproximate).toBe(true)
    })

    it('"roughly 2 tablespoons butter"', () => {
      const r = parse('roughly 2 tablespoons butter')
      expect(r.quantity.value).toBe(2)
      expect(r.quantity.isApproximate).toBe(true)
    })

    it('"about 1/2 cup sugar" keeps the fraction value', () => {
      const r = parse('about 1/2 cup sugar')
      expect(r.quantity.value).toBe(0.5)
      expect(r.quantity.isApproximate).toBe(true)
    })

    it('a qualifier with no number is not approximate ("about salt")', () => {
      const r = parse('about salt')
      expect(r.quantity.value).toBeNull()
      expect(r.quantity.isApproximate).toBe(false)
    })

    it('isApproximate false without a qualifier', () => {
      expect(parse('1 cup oats').quantity.isApproximate).toBe(false)
    })
  })

  describe('unit registry — every alias resolves', () => {
    // [alias as written in input, canonical name, plural, symbol, type, system]
    const UNIT_ALIAS_CASES: Array<
      [string, string, string, string | null, string, string]
    > = [
      // teaspoon
      ['teaspoon', 'teaspoon', 'teaspoons', 'tsp', 'volume', 'us'],
      ['teaspoons', 'teaspoon', 'teaspoons', 'tsp', 'volume', 'us'],
      ['tsp', 'teaspoon', 'teaspoons', 'tsp', 'volume', 'us'],
      ['tsps', 'teaspoon', 'teaspoons', 'tsp', 'volume', 'us'],
      ['tsp.', 'teaspoon', 'teaspoons', 'tsp', 'volume', 'us'],
      ['tspn', 'teaspoon', 'teaspoons', 'tsp', 'volume', 'us'],
      // tablespoon
      ['tablespoon', 'tablespoon', 'tablespoons', 'tbs', 'volume', 'us'],
      ['tablespoons', 'tablespoon', 'tablespoons', 'tbs', 'volume', 'us'],
      ['tbsp', 'tablespoon', 'tablespoons', 'tbs', 'volume', 'us'],
      ['Tbsp', 'tablespoon', 'tablespoons', 'tbs', 'volume', 'us'],
      ['tbsp.', 'tablespoon', 'tablespoons', 'tbs', 'volume', 'us'],
      ['tbs', 'tablespoon', 'tablespoons', 'tbs', 'volume', 'us'],
      ['tbspn', 'tablespoon', 'tablespoons', 'tbs', 'volume', 'us'],
      ['tblsp', 'tablespoon', 'tablespoons', 'tbs', 'volume', 'us'],
      // dessertspoon
      ['dessertspoon', 'dessertspoon', 'dessertspoons', null, 'volume', 'imperial'],
      ['dessertspoons', 'dessertspoon', 'dessertspoons', null, 'volume', 'imperial'],
      // cup
      ['cup', 'cup', 'cups', 'c', 'volume', 'us'],
      ['cups', 'cup', 'cups', 'c', 'volume', 'us'],
      // pint
      ['pint', 'pint', 'pints', 'pt', 'volume', 'us'],
      ['pints', 'pint', 'pints', 'pt', 'volume', 'us'],
      ['pt', 'pint', 'pints', 'pt', 'volume', 'us'],
      ['pt.', 'pint', 'pints', 'pt', 'volume', 'us'],
      ['pts', 'pint', 'pints', 'pt', 'volume', 'us'],
      // quart
      ['quart', 'quart', 'quarts', 'qt', 'volume', 'us'],
      ['quarts', 'quart', 'quarts', 'qt', 'volume', 'us'],
      ['qt', 'quart', 'quarts', 'qt', 'volume', 'us'],
      ['qt.', 'quart', 'quarts', 'qt', 'volume', 'us'],
      ['qts', 'quart', 'quarts', 'qt', 'volume', 'us'],
      // gallon
      ['gallon', 'gallon', 'gallons', 'gal', 'volume', 'us'],
      ['gallons', 'gallon', 'gallons', 'gal', 'volume', 'us'],
      ['gal', 'gallon', 'gallons', 'gal', 'volume', 'us'],
      ['gal.', 'gallon', 'gallons', 'gal', 'volume', 'us'],
      // fluid ounce
      ['fluid ounce', 'fluid ounce', 'fluid ounces', 'fl oz', 'volume', 'us'],
      ['fluid ounces', 'fluid ounce', 'fluid ounces', 'fl oz', 'volume', 'us'],
      ['fluid oz', 'fluid ounce', 'fluid ounces', 'fl oz', 'volume', 'us'],
      ['fl oz', 'fluid ounce', 'fluid ounces', 'fl oz', 'volume', 'us'],
      ['fl. oz.', 'fluid ounce', 'fluid ounces', 'fl oz', 'volume', 'us'],
      ['fl oz.', 'fluid ounce', 'fluid ounces', 'fl oz', 'volume', 'us'],
      // milliliter
      ['milliliter', 'milliliter', 'milliliters', 'ml', 'volume', 'metric'],
      ['milliliters', 'milliliter', 'milliliters', 'ml', 'volume', 'metric'],
      ['millilitre', 'milliliter', 'milliliters', 'ml', 'volume', 'metric'],
      ['millilitres', 'milliliter', 'milliliters', 'ml', 'volume', 'metric'],
      ['ml', 'milliliter', 'milliliters', 'ml', 'volume', 'metric'],
      ['ml.', 'milliliter', 'milliliters', 'ml', 'volume', 'metric'],
      // liter
      ['liter', 'liter', 'liters', 'lt', 'volume', 'metric'],
      ['liters', 'liter', 'liters', 'lt', 'volume', 'metric'],
      ['litre', 'liter', 'liters', 'lt', 'volume', 'metric'],
      ['litres', 'liter', 'liters', 'lt', 'volume', 'metric'],
      ['lt', 'liter', 'liters', 'lt', 'volume', 'metric'],
      // milligram
      ['milligram', 'milligram', 'milligrams', 'mg', 'mass', 'metric'],
      ['milligrams', 'milligram', 'milligrams', 'mg', 'mass', 'metric'],
      ['mg', 'milligram', 'milligrams', 'mg', 'mass', 'metric'],
      ['mg.', 'milligram', 'milligrams', 'mg', 'mass', 'metric'],
      // gram
      ['gram', 'gram', 'grams', 'g', 'mass', 'metric'],
      ['grams', 'gram', 'grams', 'g', 'mass', 'metric'],
      ['g', 'gram', 'grams', 'g', 'mass', 'metric'],
      ['g.', 'gram', 'grams', 'g', 'mass', 'metric'],
      // kilogram
      ['kilogram', 'kilogram', 'kilograms', 'kg', 'mass', 'metric'],
      ['kilograms', 'kilogram', 'kilograms', 'kg', 'mass', 'metric'],
      ['kg', 'kilogram', 'kilograms', 'kg', 'mass', 'metric'],
      ['kg.', 'kilogram', 'kilograms', 'kg', 'mass', 'metric'],
      // ounce
      ['ounce', 'ounce', 'ounces', 'oz', 'mass', 'us'],
      ['ounces', 'ounce', 'ounces', 'oz', 'mass', 'us'],
      ['oz', 'ounce', 'ounces', 'oz', 'mass', 'us'],
      ['oz.', 'ounce', 'ounces', 'oz', 'mass', 'us'],
      // pound
      ['pound', 'pound', 'pounds', 'lb', 'mass', 'us'],
      ['pounds', 'pound', 'pounds', 'lb', 'mass', 'us'],
      ['lb', 'pound', 'pounds', 'lb', 'mass', 'us'],
      ['lb.', 'pound', 'pounds', 'lb', 'mass', 'us'],
      ['lbs', 'pound', 'pounds', 'lb', 'mass', 'us'],
      ['lbs.', 'pound', 'pounds', 'lb', 'mass', 'us'],
      // can
      ['can', 'can', 'cans', null, 'count', 'none'],
      ['cans', 'can', 'cans', null, 'count', 'none'],
      // package
      ['package', 'package', 'packages', null, 'count', 'none'],
      ['packages', 'package', 'packages', null, 'count', 'none'],
      ['pkg', 'package', 'packages', null, 'count', 'none'],
      ['pkgs', 'package', 'packages', null, 'count', 'none'],
      // bag
      ['bag', 'bag', 'bags', null, 'count', 'none'],
      ['bags', 'bag', 'bags', null, 'count', 'none'],
      // box
      ['box', 'box', 'boxes', null, 'count', 'none'],
      ['boxes', 'box', 'boxes', null, 'count', 'none'],
      // jar
      ['jar', 'jar', 'jars', null, 'count', 'none'],
      ['jars', 'jar', 'jars', null, 'count', 'none'],
      // bottle
      ['bottle', 'bottle', 'bottles', null, 'count', 'none'],
      ['bottles', 'bottle', 'bottles', null, 'count', 'none'],
      // tin
      ['tin', 'tin', 'tins', null, 'count', 'none'],
      ['tins', 'tin', 'tins', null, 'count', 'none'],
      // carton
      ['carton', 'carton', 'cartons', null, 'count', 'none'],
      ['cartons', 'carton', 'cartons', null, 'count', 'none'],
      // container
      ['container', 'container', 'containers', null, 'count', 'none'],
      ['containers', 'container', 'containers', null, 'count', 'none'],
      // stick
      ['stick', 'stick', 'sticks', null, 'count', 'none'],
      ['sticks', 'stick', 'sticks', null, 'count', 'none'],
      // clove
      ['clove', 'clove', 'cloves', null, 'count', 'none'],
      ['cloves', 'clove', 'cloves', null, 'count', 'none'],
      // slice
      ['slice', 'slice', 'slices', null, 'count', 'none'],
      ['slices', 'slice', 'slices', null, 'count', 'none'],
      // piece
      ['piece', 'piece', 'pieces', null, 'count', 'none'],
      ['pieces', 'piece', 'pieces', null, 'count', 'none'],
      ['pcs', 'piece', 'pieces', null, 'count', 'none'],
      ['pcs.', 'piece', 'pieces', null, 'count', 'none'],
      // strip
      ['strip', 'strip', 'strips', null, 'count', 'none'],
      ['strips', 'strip', 'strips', null, 'count', 'none'],
      // sheet
      ['sheet', 'sheet', 'sheets', null, 'count', 'none'],
      ['sheets', 'sheet', 'sheets', null, 'count', 'none'],
      // sprig
      ['sprig', 'sprig', 'sprigs', null, 'count', 'none'],
      ['sprigs', 'sprig', 'sprigs', null, 'count', 'none'],
      // pinch
      ['pinch', 'pinch', 'pinches', null, 'informal', 'none'],
      ['pinches', 'pinch', 'pinches', null, 'informal', 'none'],
      // dash
      ['dash', 'dash', 'dashes', null, 'informal', 'none'],
      ['dashes', 'dash', 'dashes', null, 'informal', 'none'],
      // handful
      ['handful', 'handful', 'handfuls', null, 'informal', 'none'],
      ['handfuls', 'handful', 'handfuls', null, 'informal', 'none'],
    ]

    it.each(UNIT_ALIAS_CASES)(
      '"1 %s salt" resolves to %s',
      (alias, name, plural, symbol, type, system) => {
        const r = parse(`1 ${alias} salt`)
        expect(r.unit).toEqual({ name, plural, symbol, type, system })
        expect(r.ingredient.name).toBe('salt')
        expect(r.quantity.value).toBe(1)
      }
    )

    it('self-naming unit "2 bay leaves" names the ingredient', () => {
      const r = parse('2 bay leaves')
      expect(r.unit).toEqual({
        name: 'bay leaf',
        plural: 'bay leaves',
        symbol: null,
        type: 'count',
        system: 'none',
      })
      expect(r.ingredient.name).toBe('bay leaf')
      expect(r.quantity.value).toBe(2)
    })

    it('self-naming unit singular "1 bay leaf"', () => {
      const r = parse('1 bay leaf')
      expect(r.unit?.name).toBe('bay leaf')
      expect(r.ingredient.name).toBe('bay leaf')
    })

    it('self-naming unit still reads a comment "3 bay leaves, crushed"', () => {
      const r = parse('3 bay leaves, crushed')
      expect(r.ingredient.name).toBe('bay leaf')
      expect(r.comment).toBe('crushed')
      expect(r.ingredient.preparation).toContain('crushed')
    })
  })

  describe('unit spelling and case variants', () => {
    it('parses "1 TBSP salt" (all caps)', () => {
      const r = parse('1 TBSP salt')
      expect(r.unit?.name).toBe('tablespoon')
      expect(r.ingredient.name).toBe('salt')
    })

    it('parses "2 Tbsp butter" (title case)', () => {
      expect(parse('2 Tbsp butter').unit?.name).toBe('tablespoon')
    })

    it('parses "1 Tbsp. olive oil" (title case with period)', () => {
      expect(parse('1 Tbsp. olive oil').unit?.name).toBe('tablespoon')
    })

    it('parses "2 CUPS flour" (all caps)', () => {
      expect(parse('2 CUPS flour').unit?.name).toBe('cup')
    })

    it('parses "1 Cup Sugar" (title case)', () => {
      const r = parse('1 Cup Sugar')
      expect(r.unit?.name).toBe('cup')
      expect(r.ingredient.name).toBe('sugar')
    })

    it('parses "1 TABLESPOON PAPRIKA" (all caps)', () => {
      const r = parse('1 TABLESPOON PAPRIKA')
      expect(r.unit?.name).toBe('tablespoon')
      expect(r.ingredient.name).toBe('paprika')
    })

    it('parses "1 Gallon Water" (title case)', () => {
      expect(parse('1 Gallon Water').unit?.name).toBe('gallon')
    })

    it('parses "1tbsp salt" with no space after the quantity', () => {
      const r = parse('1tbsp salt')
      expect(r.unit?.name).toBe('tablespoon')
      expect(r.ingredient.name).toBe('salt')
    })

    it('parses "1cup flour" with no space after the quantity', () => {
      const r = parse('1cup flour')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('cup')
      expect(r.ingredient.name).toBe('flour')
    })

    it('parses "1/2cup milk" with no space after the fraction', () => {
      const r = parse('1/2cup milk')
      expect(r.quantity.value).toBe(0.5)
      expect(r.unit?.name).toBe('cup')
      expect(r.ingredient.name).toBe('milk')
    })

    it('parses "1.5cups oats" with no space after the decimal', () => {
      const r = parse('1.5cups oats')
      expect(r.quantity.value).toBe(1.5)
      expect(r.unit?.name).toBe('cup')
      expect(r.ingredient.name).toBe('oats')
    })
  })

  describe('unit modifiers', () => {
    it('skips "heaped" before the unit', () => {
      const r = parse('1 heaped tablespoon flour')
      expect(r.unit?.name).toBe('tablespoon')
      expect(r.ingredient.name).toBe('flour')
    })

    it('skips "level" before the unit', () => {
      expect(parse('2 level teaspoons sugar').unit?.name).toBe('teaspoon')
    })

    it('skips "rounded" before the unit', () => {
      expect(parse('1 rounded teaspoon baking soda').unit?.name).toBe('teaspoon')
    })

    it('skips "scant" before the unit', () => {
      expect(parse('1 scant cup milk').unit?.name).toBe('cup')
    })

    it('skips a run of stacked modifiers', () => {
      expect(parse('1 heaped level tablespoon flour').unit?.name).toBe('tablespoon')
    })

    it('modifier before an informal unit with an article still reads quantity 1', () => {
      const r = parse('a generous pinch of salt')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('pinch')
      expect(r.ingredient.name).toBe('salt')
    })
  })

  describe('connective "of" after a unit', () => {
    it('"1 liter of milk"', () => {
      const r = parse('1 liter of milk')
      expect(r.unit?.name).toBe('liter')
      expect(r.ingredient.name).toBe('milk')
    })

    it('"2 cups of flour"', () => {
      const r = parse('2 cups of flour')
      expect(r.ingredient.name).toBe('flour')
    })

    it('"2 pinches of salt"', () => {
      const r = parse('2 pinches of salt')
      expect(r.quantity.value).toBe(2)
      expect(r.unit?.name).toBe('pinch')
      expect(r.ingredient.name).toBe('salt')
    })

    it('"1 sprig of thyme"', () => {
      const r = parse('1 sprig of thyme')
      expect(r.unit?.name).toBe('sprig')
      expect(r.ingredient.name).toBe('thyme')
    })
  })

  describe('no quantity', () => {
    it('"butter"', () => {
      const r = parse('butter')
      expect(r.quantity.value).toBeNull()
      expect(r.unit).toBeNull()
      expect(r.ingredient.name).toBe('butter')
    })

    it('"water"', () => {
      const r = parse('water')
      expect(r.quantity.value).toBeNull()
      expect(r.ingredient.name).toBe('water')
    })

    it('"flour" has no purpose (unknown amount, not free)', () => {
      const r = parse('flour')
      expect(r.quantity.value).toBeNull()
      expect(r.purpose).toBeNull()
    })

    it('"pepper"', () => {
      const r = parse('pepper')
      expect(r.quantity.value).toBeNull()
      expect(r.unit).toBeNull()
      expect(r.ingredient.name).toBe('pepper')
    })

    it('"ice"', () => {
      expect(parse('ice').ingredient.name).toBe('ice')
    })

    it('"salt and pepper to taste" keeps the compound name', () => {
      const r = parse('salt and pepper to taste')
      expect(r.quantity.value).toBeNull()
      expect(r.purpose).toBe('to taste')
      expect(r.ingredient.name).toBe('salt and pepper')
    })

    it('"salt to taste"', () => {
      const r = parse('salt to taste')
      expect(r.purpose).toBe('to taste')
      expect(r.ingredient.name).toBe('salt')
      expect(r.quantity.value).toBeNull()
    })

    it('"fresh basil" without a quantity still separates the descriptor', () => {
      const r = parse('fresh basil')
      expect(r.quantity.value).toBeNull()
      expect(r.ingredient.name).toBe('basil')
      expect(r.ingredient.descriptors).toContain('fresh')
    })

    it('"olive oil"', () => {
      const r = parse('olive oil')
      expect(r.quantity.value).toBeNull()
      expect(r.ingredient.name).toBe('olive oil')
    })

    it('leading article without a unit is not a quantity ("a banana")', () => {
      const r = parse('a banana')
      expect(r.quantity.value).toBeNull()
      expect(r.unit).toBeNull()
      expect(r.ingredient.name).toContain('banana')
    })
  })

  describe('informal units', () => {
    it('"a pinch of salt"', () => {
      const r = parse('a pinch of salt')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('pinch')
      expect(r.ingredient.name).toBe('salt')
    })

    it('"a dash of pepper"', () => {
      const r = parse('a dash of pepper')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('dash')
      expect(r.ingredient.name).toBe('pepper')
    })

    it('"a handful of parsley"', () => {
      const r = parse('a handful of parsley')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('handful')
      expect(r.ingredient.name).toBe('parsley')
    })

    it('"pinch of salt" without an article', () => {
      const r = parse('pinch of salt')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('pinch')
      expect(r.ingredient.name).toBe('salt')
    })

    it('"handful spinach" without an article', () => {
      const r = parse('handful spinach')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('handful')
      expect(r.ingredient.name).toBe('spinach')
    })

    it('"2 dashes hot sauce" carries a real quantity', () => {
      const r = parse('2 dashes hot sauce')
      expect(r.quantity.value).toBe(2)
      expect(r.unit?.name).toBe('dash')
      expect(r.ingredient.name).toBe('hot sauce')
    })

    it('informal unit with no ingredient ("a pinch")', () => {
      const r = parse('a pinch')
      expect(r.unit?.name).toBe('pinch')
      expect(r.ingredient.name).toBe('')
    })

    it('informal path lifts a parenthetical to comment', () => {
      const r = parse('a pinch of salt (about 1/4 tsp)')
      expect(r.ingredient.name).toBe('salt')
      expect(r.comment).toBe('about 1/4 tsp')
    })
  })

  describe('inverted forms', () => {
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

    it('"rind of 1 lime"', () => {
      const r = parse('rind of 1 lime')
      expect(r.quantity.value).toBe(1)
      expect(r.ingredient.name).toBe('lime')
      expect(r.ingredient.preparation).toContain('rind')
    })

    it('"peel of 2 apples"', () => {
      const r = parse('peel of 2 apples')
      expect(r.quantity.value).toBe(2)
      expect(r.ingredient.name).toBe('apples')
      expect(r.ingredient.preparation).toContain('peel')
    })

    it('"juice of 1/2 lemon" keeps the fraction', () => {
      const r = parse('juice of 1/2 lemon')
      expect(r.quantity.value).toBe(0.5)
      expect(r.ingredient.name).toBe('lemon')
    })

    it('inverted form plus comment "zest of 1 orange, finely grated"', () => {
      const r = parse('zest of 1 orange, finely grated')
      expect(r.ingredient.name).toBe('orange')
      expect(r.ingredient.preparation).toEqual(expect.arrayContaining(['zest', 'grated']))
    })
  })

  describe('descriptors', () => {
    it('size "large" is kept out of the name ("3 large eggs")', () => {
      const r = parse('3 large eggs')
      expect(r.ingredient.name).toBe('eggs')
      expect(r.ingredient.descriptors).toContain('large')
      expect(r.unit).toBeNull()
    })

    it('size "small"', () => {
      const r = parse('3 small onions')
      expect(r.ingredient.name).toBe('onions')
      expect(r.ingredient.descriptors).toContain('small')
    })

    it('size "medium"', () => {
      const r = parse('2 medium onions')
      expect(r.ingredient.name).toBe('onions')
      expect(r.ingredient.descriptors).toContain('medium')
    })

    it('quality "fresh"', () => {
      const r = parse('1 cup fresh basil')
      expect(r.ingredient.name).toBe('basil')
      expect(r.ingredient.descriptors).toContain('fresh')
    })

    it('quality "dried" (lookup depends on the base name)', () => {
      const r = parse('1 tsp dried oregano')
      expect(r.ingredient.name).toBe('oregano')
      expect(r.ingredient.descriptors).toContain('dried')
    })

    it('quality "canned"', () => {
      const r = parse('1 can canned beans')
      expect(r.ingredient.name).toBe('beans')
      expect(r.ingredient.descriptors).toContain('canned')
    })

    it('multiple descriptors are kept in order', () => {
      const r = parse('1 cup fresh canned tomatoes')
      expect(r.ingredient.name).toBe('tomatoes')
      expect(r.ingredient.descriptors).toEqual(['fresh', 'canned'])
    })

    it('"ground" stays in the name (identity-changing)', () => {
      expect(parse('2 lbs ground beef').ingredient.name).toBe('ground beef')
    })

    it('"sun-dried" stays intact (hyphen guards the descriptor match)', () => {
      expect(parse('1/4 cup sun-dried tomatoes').ingredient.name).toBe('sun-dried tomatoes')
    })

    it('"extra-virgin" stays intact', () => {
      expect(parse('1 tbsp extra-virgin olive oil').ingredient.name).toBe(
        'extra-virgin olive oil'
      )
    })

    it('"all-purpose" stays intact', () => {
      expect(parse('2 cups all-purpose flour').ingredient.name).toBe('all-purpose flour')
    })

    it('"low-fat" stays intact (and lowercases)', () => {
      expect(parse('1 cup low-fat Greek yogurt').ingredient.name).toBe(
        'low-fat greek yogurt'
      )
    })

    it('"self-rising" stays intact', () => {
      expect(parse('2 cups self-rising flour').ingredient.name).toBe('self-rising flour')
    })

    it('"boneless" stays intact', () => {
      const r = parse('2 boneless chicken breasts')
      expect(r.quantity.value).toBe(2)
      expect(r.ingredient.name).toBe('boneless chicken breasts')
    })

    it('comma-separated hyphenated descriptors join into the name', () => {
      const r = parse('4 bone-in, skin-on chicken thighs')
      expect(r.quantity.value).toBe(4)
      expect(r.ingredient.name).toBe('bone-in skin-on chicken thighs')
    })
  })

  describe('inline preparation (before the noun)', () => {
    it('"grated" is lifted out of the name', () => {
      const r = parse('1 cup grated parmesan')
      expect(r.ingredient.name).toBe('parmesan')
      expect(r.ingredient.preparation).toContain('grated')
    })

    it('"chopped" is lifted out of the name', () => {
      const r = parse('2 chopped onions')
      expect(r.ingredient.name).toBe('onions')
      expect(r.ingredient.preparation).toContain('chopped')
    })

    it('the adverb "freshly" is stripped but not recorded as preparation', () => {
      const r = parse('1 cup freshly grated parmesan')
      expect(r.ingredient.name).toBe('parmesan')
      expect(r.ingredient.preparation).toEqual(['grated'])
    })

    it('"diced" before the noun is product identity, not preparation', () => {
      const r = parse('1 can diced tomatoes')
      expect(r.ingredient.name).toBe('diced tomatoes')
      expect(r.ingredient.preparation).toEqual([])
    })

    it('"minced" before the noun is product identity, not preparation', () => {
      const r = parse('1 tbsp minced garlic')
      expect(r.ingredient.name).toBe('minced garlic')
      expect(r.ingredient.preparation).toEqual([])
    })

    it('an unknown prep-ish word keeps its adverb stripped only ("freshly squeezed")', () => {
      const r = parse('1 cup freshly squeezed orange juice')
      expect(r.ingredient.name).toBe('squeezed orange juice')
      expect(r.ingredient.preparation).toEqual([])
    })
  })

  describe('comments and preparation after a comma', () => {
    it('"1 cup flour, sifted"', () => {
      const r = parse('1 cup flour, sifted')
      expect(r.ingredient.name).toBe('flour')
      expect(r.comment).toBe('sifted')
      expect(r.ingredient.preparation).toContain('sifted')
    })

    it('"1 onion, finely chopped" records the verb, not the adverb', () => {
      const r = parse('1 onion, finely chopped')
      expect(r.ingredient.name).toBe('onion')
      expect(r.comment).toBe('finely chopped')
      expect(r.ingredient.preparation).toEqual(['chopped'])
    })

    it('"2 tomatoes, seeded and diced" records both verbs', () => {
      const r = parse('2 tomatoes, seeded and diced')
      expect(r.ingredient.preparation).toEqual(expect.arrayContaining(['seeded', 'diced']))
    })

    it('"1 lemon, zested and juiced"', () => {
      const r = parse('1 lemon, zested and juiced')
      expect(r.comment).toBe('zested and juiced')
      expect(r.ingredient.preparation).toEqual(expect.arrayContaining(['zested', 'juiced']))
    })

    it('"1 cup spinach, packed"', () => {
      expect(parse('1 cup spinach, packed').ingredient.preparation).toContain('packed')
    })

    it('"1 cup heavy cream, divided"', () => {
      expect(parse('1 cup heavy cream, divided').ingredient.preparation).toContain('divided')
    })

    it('"1/2 cup nuts, roughly chopped" records the verb, not the adverb', () => {
      const r = parse('1/2 cup nuts, roughly chopped')
      expect(r.comment).toBe('roughly chopped')
      expect(r.ingredient.preparation).toEqual(['chopped'])
    })

    it('"2 eggs, beaten - room temperature" keeps the full comment', () => {
      const r = parse('2 eggs, beaten - room temperature')
      expect(r.comment).toBe('beaten - room temperature')
      expect(r.ingredient.preparation).toContain('beaten')
    })

    it('"1 cup cheese, shredded (optional)" merges comma text and parenthetical', () => {
      const r = parse('1 cup cheese, shredded (optional)')
      expect(r.comment).toBe('shredded optional')
      expect(r.ingredient.preparation).toContain('shredded')
    })

    it('"1 lb chicken breast, cut into cubes" keeps the instruction in the comment', () => {
      const r = parse('1 lb chicken breast, cut into cubes')
      expect(r.unit?.name).toBe('pound')
      expect(r.ingredient.name).toBe('chicken breast')
      expect(r.comment).toBe('cut into cubes')
      // "cut into cubes" has no verb in the comment vocabulary, so nothing is
      // lifted — the instruction survives verbatim in the comment.
      expect(r.ingredient.preparation).toEqual([])
    })

    it('inline and comment prep dedupe ("grated cheese, grated")', () => {
      const prep = parse('1 cup grated cheese, grated').ingredient.preparation
      expect(prep.filter(p => p === 'grated')).toHaveLength(1)
    })

    it('"butter, softened" with no quantity', () => {
      const r = parse('butter, softened')
      expect(r.ingredient.name).toBe('butter')
      expect(r.comment).toBe('softened')
      expect(r.ingredient.preparation).toContain('softened')
    })

    it('a trailing comma with nothing after it is not a comment', () => {
      expect(parse('1 cup flour,').comment).toBeNull()
    })

    it('comment is null (not "") when absent', () => {
      expect(parse('1 cup flour').comment).toBeNull()
    })

    it('comment holds parenthetical content without the parens', () => {
      const r = parse('1 cup flour (sifted)')
      expect(r.comment).toBe('sifted')
      expect(r.ingredient.name).toBe('flour')
    })

    it('"2 onions (diced)" lifts prep from the parenthetical', () => {
      const r = parse('2 onions (diced)')
      expect(r.quantity.value).toBe(2)
      expect(r.unit).toBeNull()
      expect(r.ingredient.name).toBe('onions')
      expect(r.comment).toBe('diced')
      expect(r.ingredient.preparation).toEqual(['diced'])
    })

    it('multiple parentheticals join into one comment', () => {
      const r = parse('1 cup flour (sifted) (packed)')
      expect(r.comment).toBe('sifted packed')
    })

    it('a later parenthetical does not leak into the name', () => {
      expect(parse('1 onion (about 1 cup) (diced)').ingredient.name).toBe('onion')
    })
  })

  describe('containers and sizes', () => {
    it('lifts the parenthetical measure off a can', () => {
      const r = parse('1 can (15 oz) black beans, drained and rinsed')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('can')
      expect(r.containerSize).toEqual({
        value: 15,
        unit: expect.objectContaining({ name: 'ounce', type: 'mass' }),
      })
      expect(r.ingredient.name).toBe('black beans')
      expect(r.comment).toContain('15 oz')
      expect(r.comment).toContain('drained')
    })

    it('parenthetical before the unit "1 (15 ounce) can black beans"', () => {
      const r = parse('1 (15 ounce) can black beans')
      expect(r.containerSize?.value).toBe(15)
      expect(r.containerSize?.unit.name).toBe('ounce')
      expect(r.unit?.name).toBe('can')
    })

    it('container word inside the parens "1 (15 ounce can) black beans"', () => {
      const r = parse('1 (15 ounce can) black beans')
      expect(r.containerSize?.value).toBe(15)
      expect(r.containerSize?.unit.name).toBe('ounce')
    })

    it('"1 (14 oz) can tomatoes"', () => {
      const r = parse('1 (14 oz) can tomatoes')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('can')
      expect(r.containerSize?.value).toBe(14)
      expect(r.ingredient.name).toBe('tomatoes')
    })

    it('is per container — "2 cans (14.5 oz each)"', () => {
      const r = parse('2 cans (14.5 oz each) diced tomatoes')
      expect(r.quantity.value).toBe(2)
      expect(r.containerSize?.value).toBe(14.5)
    })

    it('bare plural reads the same "2 cans (14.5 oz)"', () => {
      const r = parse('2 cans (14.5 oz) diced tomatoes')
      expect(r.containerSize?.value).toBe(14.5)
    })

    it('approximate size "1 package (about 10 oz)"', () => {
      const r = parse('1 package (about 10 oz) frozen spinach')
      expect(r.containerSize?.value).toBe(10)
      // "frozen" is not a descriptor word, so it stays — it names a distinct product
      expect(r.ingredient.name).toBe('frozen spinach')
    })

    it('volume measures count too "1 bottle (12 fl oz) beer"', () => {
      const r = parse('1 bottle (12 fl oz) beer')
      expect(r.unit?.name).toBe('bottle')
      expect(r.containerSize?.unit.name).toBe('fluid ounce')
    })

    it.each(['jar', 'bottle', 'tin', 'carton', 'container', 'box', 'bag'])(
      'works across the container vocabulary: "1 %s (16 oz) salsa"',
      word => {
        const r = parse(`1 ${word} (16 oz) salsa`)
        expect(r.unit?.name).toBe(word)
        expect(r.containerSize?.value).toBe(16)
        expect(r.ingredient.name).toBe('salsa')
      }
    )

    it('null when the container has no size', () => {
      expect(parse('1 can black beans').containerSize).toBeNull()
    })

    it('null when the unit is not a container ("1 large onion (about 200 g), diced")', () => {
      const r = parse('1 large onion (about 200 g), diced')
      expect(r.containerSize).toBeNull()
      expect(r.ingredient.descriptors).toContain('large')
      expect(r.comment).toBe('diced about 200 g')
    })

    it('null when a real unit already exists ("2 cups (500 ml) milk")', () => {
      const r = parse('2 cups (500 ml) milk')
      expect(r.containerSize).toBeNull()
      expect(r.unit?.name).toBe('cup')
      expect(r.comment).toBe('500 ml')
    })

    it('null for prose parentheticals ("(optional)")', () => {
      expect(parse('1 can (optional) black beans').containerSize).toBeNull()
    })

    it('null for a count measure in the parens ("(2 cloves)")', () => {
      expect(parse('1 jar (2 cloves) garlic').containerSize).toBeNull()
    })

    it('null for a zero quantity in the parens ("(0 oz)")', () => {
      expect(parse('1 can (0 oz) black beans').containerSize).toBeNull()
    })

    it('null for a missing quantity in the parens ("(oz)")', () => {
      expect(parse('1 can (oz) black beans').containerSize).toBeNull()
    })

    it('an equivalence parenthetical stays a comment ("8 oz (1 cup) sour cream")', () => {
      const r = parse('8 oz (1 cup) sour cream')
      expect(r.quantity.value).toBe(8)
      expect(r.unit?.name).toBe('ounce')
      expect(r.comment).toBe('1 cup')
      expect(r.containerSize).toBeNull()
    })

    it('"2 large eggs" is a descriptor, not a container or unit', () => {
      const r = parse('2 large eggs')
      expect(r.quantity.value).toBe(2)
      expect(r.unit).toBeNull()
      expect(r.containerSize).toBeNull()
      expect(r.ingredient.name).toBe('eggs')
      expect(r.ingredient.descriptors).toContain('large')
    })

    it('"1 (8 oz) can tomatoes" parses via the quantity path', () => {
      const r = parse('1 (8 oz) can tomatoes')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('can')
      expect(r.containerSize?.value).toBe(8)
      expect(r.ingredient.name).toBe('tomatoes')
    })
  })

  describe('purpose phrases', () => {
    it('"to taste" recorded and stripped', () => {
      const r = parse('salt to taste')
      expect(r.purpose).toBe('to taste')
      expect(r.ingredient.name).toBe('salt')
    })

    it('"to taste" after a comma', () => {
      expect(parse('pepper, to taste').purpose).toBe('to taste')
    })

    it('"as needed"', () => {
      const r = parse('salt as needed')
      expect(r.purpose).toBe('as needed')
      expect(r.ingredient.name).toBe('salt')
    })

    it('"as required" folds onto "as needed"', () => {
      expect(parse('salt as required').purpose).toBe('as needed')
    })

    it('"as desired" folds onto "as needed"', () => {
      expect(parse('black pepper, as desired').purpose).toBe('as needed')
    })

    it('"for garnish"', () => {
      expect(parse('parsley, for garnish').purpose).toBe('for garnish')
    })

    it('"to garnish" folds onto "for garnish"', () => {
      expect(parse('parsley to garnish').purpose).toBe('for garnish')
    })

    it('"for the garnish" folds onto "for garnish"', () => {
      expect(parse('parsley for the garnish').purpose).toBe('for garnish')
    })

    it('"for serving"', () => {
      const r = parse('olive oil for serving')
      expect(r.purpose).toBe('for serving')
      expect(r.ingredient.name).toBe('olive oil')
    })

    it('"to serve" folds onto "for serving"', () => {
      expect(parse('lemon wedges to serve').purpose).toBe('for serving')
    })

    it('"for topping"', () => {
      expect(parse('cheese, for topping').purpose).toBe('for topping')
    })

    it('"for the topping" folds onto "for topping" and strips inline prep', () => {
      const r = parse('grated parmesan for the topping')
      expect(r.purpose).toBe('for topping')
      expect(r.ingredient.name).toBe('parmesan')
      expect(r.ingredient.preparation).toContain('grated')
    })

    it('the quantity is kept when one was given', () => {
      const r = parse('1 tsp salt to taste')
      expect(r.purpose).toBe('to taste')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('teaspoon')
    })

    it('the "or to taste" phrasing', () => {
      const r = parse('1 tsp salt, or to taste')
      expect(r.purpose).toBe('to taste')
      expect(r.ingredient.name).toBe('salt')
    })

    it('null when no phrase is present', () => {
      expect(parse('flour').purpose).toBeNull()
      expect(parse('2 cups flour').purpose).toBeNull()
    })

    it('only matches at the end, not mid-string', () => {
      expect(parse('taste of home seasoning').purpose).toBeNull()
    })
  })

  describe('messy input', () => {
    it('leading and trailing whitespace', () => {
      const r = parse('  2 cups rice  ')
      expect(r.quantity.value).toBe(2)
      expect(r.unit?.name).toBe('cup')
      expect(r.ingredient.name).toBe('rice')
      expect(r.original).toBe('  2 cups rice  ')
    })

    it('doubled internal spaces', () => {
      const r = parse('2  cups  rice')
      expect(r.quantity.value).toBe(2)
      expect(r.unit?.name).toBe('cup')
      expect(r.ingredient.name).toBe('rice')
    })

    it('a tab between quantity and unit is trimmed away', () => {
      const r = parse('1\tcup flour')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('cup')
      expect(r.ingredient.name).toBe('flour')
    })

    it('uppercased line with mixed case comment, lowercased fields, original kept', () => {
      const input = '  2 CUPS  Rice, RINSED  '
      const r = parse(input)
      expect(r.quantity.value).toBe(2)
      expect(r.ingredient.name).toBe('rice')
      expect(r.comment).toBe('rinsed')
      expect(r.original).toBe(input)
    })

    it('accented characters', () => {
      const r = parse('1 cup café au lait')
      expect(r.ingredient.name).toBe('café au lait')
    })

    it('ñ in an ingredient name', () => {
      const r = parse('1 tsp jalapeño powder')
      expect(r.ingredient.name).toBe('jalapeño powder')
    })

    it('empty string parses to the empty shape', () => {
      const r = parse('')
      expect(r.quantity.value).toBeNull()
      expect(r.unit).toBeNull()
      expect(r.ingredient.name).toBe('')
      expect(r.comment).toBeNull()
      expect(r.purpose).toBeNull()
      expect(r.containerSize).toBeNull()
      expect(r.original).toBe('')
    })

    it('whitespace-only string', () => {
      const r = parse('   ')
      expect(r.quantity.value).toBeNull()
      expect(r.ingredient.name).toBe('')
      expect(r.original).toBe('   ')
    })

    it('symbols only do not throw', () => {
      expect(() => parse('!!! $$$')).not.toThrow()
    })

    it('non-English ingredient names still parse (Kurkuma)', () => {
      const r = parse('1 gram Kurkuma')
      expect(r.unit?.name).toBe('gram')
      expect(r.ingredient.name).toBe('kurkuma')
    })

    it('non-English with a metric abbreviation (200 ml Milch)', () => {
      const r = parse('200 ml Milch')
      expect(r.unit?.name).toBe('milliliter')
      expect(r.ingredient.name).toBe('milch')
    })

    it('CJK name with an attached unit (100g 砂糖)', () => {
      const r = parse('100g 砂糖')
      expect(r.quantity.value).toBe(100)
      expect(r.unit?.name).toBe('gram')
      expect(r.ingredient.name).toBe('砂糖')
    })

    it('a leading comma routes everything to the comment without throwing', () => {
      const input = ',1 cup flour'
      const r = parse(input)
      expect(r.original).toBe(input)
      expect(r.quantity.value).toBeNull()
      expect(r.ingredient.name).toBe('')
    })

    it('SQL-injection-ish input does not throw', () => {
      const input = '1 cup; DROP TABLE ingredients;--'
      expect(() => parse(input)).not.toThrow()
      expect(parse(input).original).toBe(input)
    })

    it('script-tag input does not throw', () => {
      expect(() => parse("<script>alert('xss')</script>")).not.toThrow()
    })

    it('repeated unit words do not throw', () => {
      expect(() => parse('cup cup cup')).not.toThrow()
    })

    it('an embedded newline does not throw and preserves original', () => {
      const input = '1 cup flour\nmalicious: true'
      const r = parse(input)
      expect(r.original).toBe(input)
    })
  })

  describe('documented limitations (DESIGN.md §7) — degrade predictably', () => {
    it('a negative quantity degrades to null and stays in the name', () => {
      const r = parse('-2 cups flour')
      expect(r.quantity.value).toBeNull()
      expect(r.ingredient.name).toBe('-2 cups flour')
    })

    it('scientific notation parses the leading integer', () => {
      const r = parse('1e3 cups flour')
      expect(r.quantity.value).toBe(1)
      expect(r.ingredient.name).toBe('e3 cups flour')
    })

    it('a malformed multi-dot number parses the first decimal', () => {
      const r = parse('1.2.3 cups water')
      expect(r.quantity.value).toBe(1.2)
      expect(r.ingredient.name).toBe('.3 cups water')
    })

    it('a unit glued to the next word is not split ("1 tbsp.salt")', () => {
      const r = parse('1 tbsp.salt')
      expect(r.quantity.value).toBe(1)
      expect(r.unit).toBeNull()
      expect(r.ingredient.name).toBe('tbsp.salt')
    })

    it('a stray article after a fraction stays in the name ("1/2 a lemon")', () => {
      const r = parse('1/2 a lemon')
      expect(r.quantity.value).toBe(0.5)
      expect(r.ingredient.name).toBe('a lemon')
    })

    it('a descending range is accepted as-is (min > max)', () => {
      const q = parse('5-2 cups sugar').quantity
      expect(q).toMatchObject({ min: 5, max: 2, isRange: true })
    })

    it('a compound inverted form is not split', () => {
      const r = parse('zest and juice of 1 lime')
      expect(r.quantity.value).toBeNull()
      expect(r.ingredient.name).toBe('zest and juice of 1 lime')
    })

    it('a giant numeric token degrades to null quantity (not Infinity)', () => {
      const r = parse('9'.repeat(400) + ' cups flour')
      expect(r.quantity.value).toBeNull()
    })
  })

  describe('contract invariants', () => {
    it('preserves original byte-for-byte', () => {
      const input = '1 cup rice (about 185g)'
      expect(parse(input).original).toBe(input)
    })

    it('throws TypeError on null', () => {
      expect(() => parse(null)).toThrow(TypeError)
    })

    it('throws TypeError on a number', () => {
      expect(() => parse(42)).toThrow(TypeError)
    })

    it('throws TypeError on undefined', () => {
      expect(() => parse(undefined)).toThrow(TypeError)
    })

    it('a quantity and unit with no ingredient leaves the name empty', () => {
      const r = parse('2 cups')
      expect(r.quantity.value).toBe(2)
      expect(r.unit?.name).toBe('cup')
      expect(r.ingredient.name).toBe('')
    })

    it('a genuinely incomplete count line leaves the name empty ("2 cloves")', () => {
      const r = parse('2 cloves')
      expect(r.quantity.value).toBe(2)
      expect(r.unit?.name).toBe('clove')
      expect(r.ingredient.name).toBe('')
    })

    it('does not throw on gibberish', () => {
      expect(() => parse('asdfghjkl')).not.toThrow()
    })
  })
})
