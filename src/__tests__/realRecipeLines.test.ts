import { parse } from '../core/parse'
import { CONTAINER_UNITS } from '../core/units'
import { volumeToMl, makeDensityToGrams } from '../enrich/volume'

describe('real recipe line fixes', () => {
  describe('1. missing units and food-start guards', () => {
    it('parses the new count units', () => {
      const cases: [string, number, string, string][] = [
        ['1 bunch fresh cilantro, roughly chopped', 1, 'bunch', 'cilantro'],
        ['2 bunches scallions, thinly sliced', 2, 'bunch', 'scallions'],
        ['1 head garlic, top sliced off', 1, 'head', 'garlic'],
        ['3 stalks celery, finely diced', 3, 'stalk', 'celery'],
        ['2 ribs celery, chopped', 2, 'rib', 'celery'],
        ['4 ears sweet corn, shucked', 4, 'ear', 'sweet corn'],
        ['1 bulb fennel, thinly sliced', 1, 'bulb', 'fennel'],
        ['1 packet active dry yeast', 1, 'packet', 'active dry yeast'],
        ['2 envelopes unflavored gelatin', 2, 'envelope', 'unflavored gelatin'],
        ['1 pack ramen noodles', 1, 'pack', 'ramen noodles'],
        ['2 blocks firm tofu', 2, 'block', 'firm tofu'],
        ['1 tub ricotta cheese', 1, 'tub', 'ricotta cheese'],
        ['1 pouch brown rice', 1, 'pouch', 'brown rice'],
        ['1 tube tomato paste', 1, 'tube', 'tomato paste'],
        ['1 sleeve saltine crackers', 1, 'sleeve', 'saltine crackers'],
        ['1 loaf French bread', 1, 'loaf', 'french bread'],
        ['2 loaves sourdough bread', 2, 'loaf', 'sourdough bread'],
        ['2 cubes chicken bouillon', 2, 'cube', 'chicken bouillon'],
      ]
      for (const [input, qty, unit, name] of cases) {
        const r = parse(input)
        expect(r.quantity.value).toBe(qty)
        expect(r.unit?.name).toBe(unit)
        expect(r.unit?.type).toBe('count')
        expect(r.ingredient.name).toBe(name)
      }
    })

    it('registers container units and lifts their parenthetical sizes', () => {
      const containers = ['packet', 'envelope', 'pack', 'block', 'tub', 'pouch', 'tube', 'sleeve']
      for (const word of containers) {
        expect(CONTAINER_UNITS.has(word)).toBe(true)
        const r = parse(`1 (14 oz) ${word} tofu`)
        expect(r.unit?.name).toBe(word)
        expect(r.containerSize).toEqual({
          value: 14,
          unit: expect.objectContaining({ name: 'ounce', type: 'mass' }),
        })
        expect(r.ingredient.name).toBe('tofu')
      }
    })

    it('parses the new informal units, bare and with numbers/plurals', () => {
      expect(parse('a splash of heavy cream')).toMatchObject({
        quantity: { value: 1 },
        unit: { name: 'splash', type: 'informal' },
        ingredient: { name: 'heavy cream' },
      })
      expect(parse('a drizzle of sesame oil')).toMatchObject({
        quantity: { value: 1 },
        unit: { name: 'drizzle', type: 'informal' },
        ingredient: { name: 'sesame oil' },
      })
      expect(parse('a squeeze of fresh lemon juice')).toMatchObject({
        quantity: { value: 1 },
        unit: { name: 'squeeze', type: 'informal' },
        ingredient: { name: 'lemon juice', descriptors: ['fresh'] },
      })
      expect(parse('a knob of unsalted butter')).toMatchObject({
        quantity: { value: 1 },
        unit: { name: 'knob', type: 'informal' },
        ingredient: { name: 'unsalted butter' },
      })
      expect(parse('3 drops vanilla')).toMatchObject({
        quantity: { value: 3 },
        unit: { name: 'drop', type: 'informal' },
        ingredient: { name: 'vanilla' },
      })
      expect(parse('2 splashes red wine vinegar')).toMatchObject({
        quantity: { value: 2 },
        unit: { name: 'splash', type: 'informal' },
        ingredient: { name: 'red wine vinegar' },
      })
      expect(parse('2 knobs ginger')).toMatchObject({
        quantity: { value: 2 },
        unit: { name: 'knob', type: 'informal' },
        ingredient: { name: 'ginger' },
      })
    })

    it('parses deciliter and centiliter and converts them to milliliters', () => {
      const dl = parse('2 dl heavy cream')
      expect(dl.quantity.value).toBe(2)
      expect(dl.unit).toMatchObject({ name: 'deciliter', symbol: 'dl', type: 'volume', system: 'metric' })
      expect(dl.ingredient.name).toBe('heavy cream')

      const cl = parse('10 cl dry sherry')
      expect(cl.quantity.value).toBe(10)
      expect(cl.unit).toMatchObject({ name: 'centiliter', symbol: 'cl', type: 'volume', system: 'metric' })
      expect(cl.ingredient.name).toBe('dry sherry')

      expect(volumeToMl(2, 'deciliter')).toBe(200)
      expect(volumeToMl(10, 'centiliter')).toBe(100)
      expect(makeDensityToGrams('water')(2, { name: 'deciliter', type: 'volume' })).toEqual({
        grams: 200,
        exact: false,
      })
      expect(makeDensityToGrams('water')(5, { name: 'centiliter', type: 'volume' })).toEqual({
        grams: 50,
        exact: false,
      })
    })

    it('keeps food names that start with unit words intact with unit null', () => {
      const foods = [
        ['1 rib eye steak', 'rib eye steak'],
        ['2 rib-eye steaks', 'rib-eye steaks'],
        ['1 rib roast', 'rib roast'],
        ['2 rib steaks', 'rib steaks'],
        ['4 rib chops', 'rib chops'],
        ['4 rib lamb chops', 'rib lamb chops'],
        ['2 cube steaks', 'cube steaks'],
        ['2 strip steaks (about 12 oz each)', 'strip steaks'],
        ['1 head cheese', 'head cheese'],
        ['1 knob celery', 'knob celery'],
        ['knob celery', 'knob celery'],
        ['1 bottle gourd, peeled and cubed', 'bottle gourd'],
        ['1 loaf cake', 'loaf cake'],
      ]
      for (const [input, expectedName] of foods) {
        const r = parse(input)
        expect(r.unit).toBeNull()
        expect(r.ingredient.name).toBe(expectedName)
      }
    })

    it('leaves out dozen and leaves, and leaves bare "drizzle with" untouched', () => {
      expect(parse('1 dozen eggs').unit).toBeNull()
      expect(parse('6 basil leaves').unit).toBeNull()
      expect(parse('6 leaves basil').unit).toBeNull()
      const d = parse('Drizzle with olive oil')
      expect(d.unit).toBeNull()
      expect(d.quantity.value).toBeNull()
      expect(d.ingredient.name).toBe('drizzle with olive oil')
    })
  })

  describe('2. sizes before the food', () => {
    it('parses count + container size without parens and keeps size in comment', () => {
      const a = parse('1 15-oz can beans')
      expect(a.quantity.value).toBe(1)
      expect(a.unit?.name).toBe('can')
      expect(a.containerSize).toEqual({
        value: 15,
        unit: expect.objectContaining({ name: 'ounce' }),
      })
      expect(a.ingredient.name).toBe('beans')
      expect(a.comment).toBe('15-oz')

      const b = parse('1 28 oz can tomatoes')
      expect(b.quantity.value).toBe(1)
      expect(b.unit?.name).toBe('can')
      expect(b.containerSize?.value).toBe(28)
      expect(b.containerSize?.unit.name).toBe('ounce')
      expect(b.ingredient.name).toBe('tomatoes')
      expect(b.comment).toBe('28 oz')

      const c = parse('2 14 1/2-ounce cans broth')
      expect(c.quantity.value).toBe(2)
      expect(c.unit?.name).toBe('can')
      expect(c.containerSize?.value).toBe(14.5)
      expect(c.containerSize?.unit.name).toBe('ounce')
      expect(c.ingredient.name).toBe('broth')
      expect(c.comment).toBe('14 1/2-ounce')
    })

    it('parses leading container size without count and hyphenated parens', () => {
      const a = parse('15-ounce can beans')
      expect(a.quantity.value).toBe(1)
      expect(a.unit?.name).toBe('can')
      expect(a.containerSize?.value).toBe(15)
      expect(a.containerSize?.unit.name).toBe('ounce')
      expect(a.ingredient.name).toBe('beans')
      expect(a.comment).toBe('15-ounce')

      const b = parse('1 (14.5-ounce) can diced tomatoes')
      expect(b.quantity.value).toBe(1)
      expect(b.unit?.name).toBe('can')
      expect(b.containerSize?.value).toBe(14.5)
      expect(b.containerSize?.unit.name).toBe('ounce')
      expect(b.ingredient.name).toBe('diced tomatoes')

      const c = parse('1 (13.5-fl-oz) can coconut milk')
      expect(c.containerSize?.value).toBe(13.5)
      expect(c.containerSize?.unit.name).toBe('fluid ounce')

      const d = parse('1 (15-oz can) red kidney beans')
      expect(d.unit?.name).toBe('can')
      expect(d.containerSize?.value).toBe(15)
      expect(d.containerSize?.unit.name).toBe('ounce')
    })

    it('lifts length and non-container sizes into comment and reads unit words after them', () => {
      const a = parse('1 3-inch piece ginger')
      expect(a.quantity.value).toBe(1)
      expect(a.unit?.name).toBe('piece')
      expect(a.ingredient.name).toBe('ginger')
      expect(a.comment).toBe('3-inch')

      const b = parse('4 2-inch cinnamon sticks')
      expect(b.quantity.value).toBe(4)
      expect(b.unit).toBeNull()
      expect(b.ingredient.name).toBe('cinnamon sticks')
      expect(b.comment).toBe('2-inch')

      const c = parse('1 2 1/2-pound lobster')
      expect(c.quantity.value).toBe(1)
      expect(c.unit).toBeNull()
      expect(c.ingredient.name).toBe('lobster')
      expect(c.comment).toBe('2 1/2-pound')

      const d = parse('1-inch piece ginger')
      expect(d.quantity.value).toBe(1)
      expect(d.unit?.name).toBe('piece')
      expect(d.ingredient.name).toBe('ginger')
      expect(d.comment).toBe('1-inch')

      const e = parse('2 to 3-inch piece fresh ginger, peeled')
      expect(e.quantity.value).toBe(1)
      expect(e.unit?.name).toBe('piece')
      expect(e.ingredient.name).toBe('ginger')
      expect(e.comment).toBe('2 to 3-inch, peeled')
    })

    it('treats hyphenated mass/volume with no count before non-containers as quantity + unit', () => {
      const a = parse('12-pound turkey')
      expect(a.quantity.value).toBe(12)
      expect(a.unit?.name).toBe('pound')
      expect(a.ingredient.name).toBe('turkey')
      expect(a.comment).toBeNull()

      const b = parse('8-ounce salmon fillet')
      expect(b.quantity.value).toBe(8)
      expect(b.unit?.name).toBe('ounce')
      expect(b.ingredient.name).toBe('salmon fillet')
      expect(b.comment).toBeNull()
    })

    it('disambiguates whole + fraction + hyphen by plural vs singular noun', () => {
      const a = parse('16 1/4-inch slices bread')
      expect(a.quantity.value).toBe(16)
      expect(a.unit?.name).toBe('slice')
      expect(a.ingredient.name).toBe('bread')
      expect(a.comment).toBe('1/4-inch')

      const b = parse('2 3/4-pound pieces salmon')
      expect(b.quantity.value).toBe(2)
      expect(b.unit?.name).toBe('piece')
      expect(b.ingredient.name).toBe('salmon')
      expect(b.comment).toBe('3/4-pound')

      const c = parse('1 1/2-inch piece ginger')
      expect(c.quantity.value).toBe(1)
      expect(c.unit?.name).toBe('piece')
      expect(c.ingredient.name).toBe('ginger')
      expect(c.comment).toBe('1 1/2-inch')
      expect(c.containerSize).toBeNull()

      const d = parse('1 1/4-ounce package yeast')
      expect(d.quantity.value).toBe(1)
      expect(d.unit?.name).toBe('package')
      expect(d.ingredient.name).toBe('yeast')
      expect(d.comment).toBe('1 1/4-ounce')
      expect(d.containerSize).toBeNull()
    })

    it('supports -thick, -long, and -wide suffixes', () => {
      const a = parse('1/4-inch-thick slices')
      expect(a.unit?.name).toBe('slice')
      expect(a.comment).toBe('1/4-inch-thick')

      const b = parse('2 2-inch-long strips lemon zest')
      expect(b.quantity.value).toBe(2)
      expect(b.unit?.name).toBe('strip')
      expect(b.ingredient.name).toBe('lemon zest')
      expect(b.comment).toBe('2-inch-long')

      const c = parse('1/2-inch-wide strips bacon')
      expect(c.unit?.name).toBe('strip')
      expect(c.ingredient.name).toBe('bacon')
      expect(c.comment).toBe('1/2-inch-wide')

      const d = parse('1/2-inch thick slices sourdough bread')
      expect(d.unit?.name).toBe('slice')
      expect(d.ingredient.name).toBe('sourdough bread')
      expect(d.comment).toBe('1/2-inch thick')
    })

    it('does not touch non-size hyphenated compounds like 5-spice', () => {
      const r = parse('1 tsp 5-spice powder')
      expect(r.quantity.value).toBe(1)
      expect(r.unit?.name).toBe('teaspoon')
      expect(r.ingredient.name).toBe('5-spice powder')
    })
  })

  describe('3. early commas', () => {
    it('joins the next segment when text before the first comma leaves empty or only adjectives', () => {
      const a = parse('2 large, ripe bananas, mashed')
      expect(a.quantity.value).toBe(2)
      expect(a.ingredient.name).toBe('ripe bananas')
      expect(a.ingredient.descriptors).toEqual(['large'])
      expect(a.comment).toBe('mashed')
      expect(a.ingredient.preparation).toEqual(['mashed'])

      const b = parse('2 cups cold, unsalted butter, cubed')
      expect(b.quantity.value).toBe(2)
      expect(b.unit?.name).toBe('cup')
      expect(b.ingredient.name).toBe('cold unsalted butter')
      expect(b.comment).toBe('cubed')
      expect(b.ingredient.preparation).toEqual(['cubed'])

      const c = parse('1 cup warm, whole milk')
      expect(c.ingredient.name).toBe('warm whole milk')
      expect(c.comment).toBeNull()

      const d = parse('2 cups fresh, chopped spinach')
      expect(d.ingredient.name).toBe('spinach')
      expect(d.ingredient.descriptors).toEqual(['fresh'])
      expect(d.ingredient.preparation).toEqual(['chopped'])
      expect(d.comment).toBeNull()

      const e = parse('1/2 cup, sifted cake flour')
      expect(e.quantity.value).toBe(0.5)
      expect(e.unit?.name).toBe('cup')
      expect(e.ingredient.name).toBe('sifted cake flour')
      expect(e.comment).toBeNull()

      const f = parse('1 firm, red, ripe, unblemished tomato')
      expect(f.ingredient.name).toBe('firm red ripe unblemished tomato')
      expect(f.comment).toBeNull()
    })

    it('does not join prep-only segments, alternatives, amounts, notes, or food names', () => {
      const prepOnly = parse('1 clove, ground')
      expect(prepOnly.unit?.name).toBe('clove')
      expect(prepOnly.ingredient.name).toBe('')
      expect(prepOnly.comment).toBe('ground')

      const prepPhrase = parse('4 cloves, ground in a spice mill')
      expect(prepPhrase.ingredient.name).toBe('')
      expect(prepPhrase.comment).toBe('ground in a spice mill')

      const alt = parse('1 cup, or 1 package')
      expect(alt.ingredient.name).toBe('')
      expect(alt.comment).toBe('or 1 package')

      const amt1 = parse('1 large, about 1 pound')
      expect(amt1.ingredient.name).toBe('')
      expect(amt1.comment).toBe('about 1 pound')

      const amt2 = parse('1 cup flour, plus 2 tablespoons')
      expect(amt2.ingredient.name).toBe('flour')
      expect(amt2.comment).toBe('plus 2 tablespoons')

      const note1 = parse('1 cup, preferably whole')
      expect(note1.ingredient.name).toBe('')
      expect(note1.comment).toBe('preferably whole')

      const note2 = parse('1 cup, such as cheddar')
      expect(note2.ingredient.name).toBe('')
      expect(note2.comment).toBe('such as cheddar')

      const note3 = parse('1 cup, for dusting')
      expect(note3.ingredient.name).toBe('')
      expect(note3.comment).toBe('for dusting')

      const note4 = parse('1 large, cut into cubes')
      expect(note4.ingredient.name).toBe('')
      expect(note4.comment).toBe('cut into cubes')

      // Food names that look like adjectives must not be treated as adjectives
      const orange = parse('1 orange, zested')
      expect(orange.ingredient.name).toBe('orange')
      expect(orange.comment).toBe('zested')

      const savory = parse('1/2 teaspoon dried savory, sage or thyme')
      expect(savory.ingredient.name).toBe('savory')
      expect(savory.comment).toBe('sage or thyme')
    })
  })

  describe('4. two measures with a slash or bar', () => {
    it('keeps the first measure and puts the second in comment', () => {
      const a = parse('1 cup/240ml water')
      expect(a.quantity.value).toBe(1)
      expect(a.unit?.name).toBe('cup')
      expect(a.ingredient.name).toBe('water')
      expect(a.comment).toBe('240ml')

      const b = parse('1 cup / 120g flour')
      expect(b.quantity.value).toBe(1)
      expect(b.unit?.name).toBe('cup')
      expect(b.ingredient.name).toBe('flour')
      expect(b.comment).toBe('120g')

      const c = parse('1 cup | 240 ml cream')
      expect(c.quantity.value).toBe(1)
      expect(c.unit?.name).toBe('cup')
      expect(c.ingredient.name).toBe('cream')
      expect(c.comment).toBe('240 ml')

      const d = parse('500g / 1lb 2oz beef')
      expect(d.quantity.value).toBe(500)
      expect(d.unit?.name).toBe('gram')
      expect(d.ingredient.name).toBe('beef')
      expect(d.comment).toBe('1lb 2oz')

      const e = parse('2 1/2 cups/325 grams flour')
      expect(e.quantity.value).toBe(2.5)
      expect(e.unit?.name).toBe('cup')
      expect(e.ingredient.name).toBe('flour')
      expect(e.comment).toBe('325 grams')

      const f = parse('200 g / 7 oz bittersweet chocolate, finely chopped')
      expect(f.quantity.value).toBe(200)
      expect(f.unit?.name).toBe('gram')
      expect(f.ingredient.name).toBe('bittersweet chocolate')
      expect(f.comment).toBe('7 oz, finely chopped')
    })

    it('supports slash dual measures inside container parens and leaves non-measures alone', () => {
      const a = parse('1 (14.5 oz / 411g) can diced tomatoes')
      expect(a.containerSize?.value).toBe(14.5)
      expect(a.containerSize?.unit.name).toBe('ounce')

      const b = parse('1 can (400g / 14 oz) butter beans, drained')
      expect(b.containerSize?.value).toBe(400)
      expect(b.containerSize?.unit.name).toBe('gram')

      const nonMeasure = parse('1 can/jar tomatoes')
      expect(nonMeasure.unit).toBeNull()
      expect(nonMeasure.ingredient.name).toBe('can/jar tomatoes')
    })
  })

  describe('5. added amounts', () => {
    it('adds compatible mass or volume measures in the first unit', () => {
      const a = parse('1 cup plus 2 tablespoons butter')
      expect(a.quantity.value).toBe(1.125)
      expect(a.unit?.name).toBe('cup')
      expect(a.ingredient.name).toBe('butter')
      expect(a.comment).toBe('1 cup plus 2 tablespoons')

      const b = parse('1/2 cup + 2 tbsp sugar')
      expect(b.quantity.value).toBe(0.625)
      expect(b.unit?.name).toBe('cup')
      expect(b.ingredient.name).toBe('sugar')

      const c = parse('1 cup milk plus 2 tablespoons')
      expect(c.quantity.value).toBe(1.125)
      expect(c.unit?.name).toBe('cup')
      expect(c.ingredient.name).toBe('milk')
      expect(c.comment).toBe('1 cup plus 2 tablespoons')
      expect(parse('1 T plus 1 t vanilla').comment).toBe('1 tbsp plus 1 t')
      expect(parse('1 cup plus 2 tbsp milk plus 1 tsp').comment).toBe('1 cup plus 2 tbsp plus 1 tsp')

      const d = parse('1 pound 2 ounces beef')
      expect(d.quantity.value).toBe(1.125)
      expect(d.unit?.name).toBe('pound')
      expect(d.ingredient.name).toBe('beef')

      const e = parse('1/2 cup, plus 2 tablespoons, yogurt')
      expect(e.quantity.value).toBe(0.625)
      expect(e.unit?.name).toBe('cup')
      expect(e.ingredient.name).toBe('yogurt')
      expect(e.comment).toBe('1/2 cup plus 2 tablespoons')
    })

    it('handles "and" between two measures and in "1 and 1/2 cups"', () => {
      const a = parse('1 cup and 2 tablespoons oil')
      expect(a.quantity.value).toBe(1.125)
      expect(a.unit?.name).toBe('cup')
      expect(a.ingredient.name).toBe('oil')

      const b = parse('1 and 1/2 cups flour')
      expect(b.quantity.value).toBe(1.5)
      expect(b.unit?.name).toBe('cup')
      expect(b.ingredient.name).toBe('flour')
    })

    it('leaves incompatible units and "plus more for dusting" untouched', () => {
      const a = parse('1 cup flour, plus more for dusting')
      expect(a.quantity.value).toBe(1)
      expect(a.unit?.name).toBe('cup')
      expect(a.ingredient.name).toBe('flour')
      expect(a.comment).toBe('plus more for dusting')

      const b = parse('1 stick plus 2 tablespoons butter')
      expect(b.quantity.value).toBe(1)
      expect(b.unit?.name).toBe('stick')
      expect(b.ingredient.name).toBe('plus 2 tablespoons butter')

      const c = parse('1 pound butter plus 2 tablespoons')
      expect(c.quantity.value).toBe(1)
      expect(c.unit?.name).toBe('pound')
      expect(c.ingredient.name).toBe('butter plus 2 tablespoons')

      const d = parse('1 cup salt and pepper')
      expect(d.quantity.value).toBe(1)
      expect(d.ingredient.name).toBe('salt and pepper')
    })
  })

  describe('6. "or" amounts', () => {
    it('parses ascending "or" ranges between two numbers', () => {
      const a = parse('1 or 2 tablespoons capers')
      expect(a.quantity).toMatchObject({ value: 1, min: 1, max: 2, isRange: true })
      expect(a.unit?.name).toBe('tablespoon')
      expect(a.ingredient.name).toBe('capers')

      const b = parse('1/2 or 3/4 cup chicken stock')
      expect(b.quantity).toMatchObject({ value: 0.5, min: 0.5, max: 0.75, isRange: true })
      expect(b.unit?.name).toBe('cup')
      expect(b.ingredient.name).toBe('chicken stock')
    })

    it('rejects non-ascending "or" numbers and alternative ingredients', () => {
      const desc = parse('2 or 1 tablespoons capers')
      expect(desc.quantity).toMatchObject({ value: 2, min: 2, max: 2, isRange: false })

      const eq = parse('2 or 2 tablespoons capers')
      expect(eq.quantity).toMatchObject({ value: 2, min: 2, max: 2, isRange: false })

      const alt = parse('2 cups milk or 1 cup cream')
      expect(alt.quantity).toMatchObject({ value: 2, min: 2, max: 2, isRange: false })
      expect(alt.unit?.name).toBe('cup')
      expect(alt.ingredient.name).toBe('milk or 1 cup cream')
    })
  })

  describe('7. pasted list marks and zero-width characters', () => {
    it('strips leading bullets, checkboxes, and zero-width characters while preserving original', () => {
      const cases = [
        '- 2 cups rolled oats',
        '• 1 cup whole milk',
        '* 3 tablespoons honey',
        '· 1/2 teaspoon kosher salt',
        '▪ 1 cup flour',
        '◦ 2 eggs',
        '– 1 cup sugar',
        '— 1 cup water',
        '▢ 1 tablespoon olive oil',
        '☐ 2 cloves garlic, minced',
        '☑ 1 cup rice',
        '□ 1 cup broth',
        '[ ] 1 cup granulated sugar',
        '[x] 2 cups milk',
        '[X] 1 tsp salt',
        '- [ ] 1 cup butter',
        '\u200B1 cup buttermilk',
        '\uFEFF1 cup flour',
      ]
      for (const input of cases) {
        const r = parse(input)
        expect(r.quantity.value).not.toBeNull()
        expect(r.original).toBe(input)
      }
    })

    it('keeps "-2 cups" without a space as a negative number per DESIGN.md', () => {
      const r = parse('-2 cups flour')
      expect(r.quantity.value).toBeNull()
      expect(r.unit).toBeNull()
      expect(r.ingredient.name).toBe('-2 cups flour')
      expect(r.original).toBe('-2 cups flour')
    })
  })

  describe('8. short units', () => {
    it('matches the new multi-letter short aliases in any case', () => {
      const cases: [string, string][] = [
        ['2 tbsps olive oil', 'tablespoon'],
        ['3 Tbsps heavy cream', 'tablespoon'],
        ['2 tbs. maple syrup', 'tablespoon'],
        ['1 tbl tomato paste', 'tablespoon'],
        ['1 tbl. tomato paste', 'tablespoon'],
        ['2 tbls vinegar', 'tablespoon'],
        ['2 TBLS. vinegar', 'tablespoon'],
        ['2 tsps. vanilla extract', 'teaspoon'],
        ['1 fl. oz dark rum', 'fluid ounce'],
        ['2 qts. cold water', 'quart'],
        ['2 pts. strawberries', 'pint'],
        ['250 gms flour', 'gram'],
        ['150 gr butter', 'gram'],
        ['1.5 kgs potatoes', 'kilogram'],
        ['1 pkg. cream cheese', 'package'],
        ['2 pkgs. yeast', 'package'],
      ]
      for (const [input, unit] of cases) {
        const r = parse(input)
        expect(r.unit?.name).toBe(unit)
      }
    })

    it('matches one-letter units right after a written number, with T/t case-sensitive', () => {
      expect(parse('2 l cold water').unit?.name).toBe('liter')
      expect(parse('1.5 L vegetable broth').unit?.name).toBe('liter')
      expect(parse('1 c whole milk').unit?.name).toBe('cup')
      expect(parse('1 C whole milk').unit?.name).toBe('cup')
      expect(parse('2 c. granulated sugar').unit?.name).toBe('cup')
      expect(parse('1/2 C. sour cream').unit?.name).toBe('cup')
      expect(parse('1 T unsalted butter').unit?.name).toBe('tablespoon')
      expect(parse('2 T. soy sauce').unit?.name).toBe('tablespoon')
      expect(parse('1 t ground cumin').unit?.name).toBe('teaspoon')
      expect(parse('1/2 t. baking powder').unit?.name).toBe('teaspoon')
    })

    it('does not match one-letter units without a written number or in T-bone steak', () => {
      expect(parse('c salt').unit).toBeNull()
      expect(parse('T butter').unit).toBeNull()
      expect(parse('t cumin').unit).toBeNull()
      expect(parse('l water').unit).toBeNull()
      expect(parse('a c milk').unit).toBeNull()
      expect(parse('1 large c milk').unit).toBeNull()

      const tboneHyphen = parse('1 T-bone steak')
      expect(tboneHyphen.unit).toBeNull()
      expect(tboneHyphen.ingredient.name).toBe('t-bone steak')

      const tboneSpace = parse('1 T bone steak')
      expect(tboneSpace.unit).toBeNull()
      expect(tboneSpace.ingredient.name).toBe('t bone steak')
    })
  })

  describe('found while reviewing', () => {
    const cases: [string, number | null, string | null, string, number | null][] = [
      // line, quantity, unit, name, containerSize
      ['15 oz can beans', 1, 'can', 'beans', 15],
      ['400g tin tomatoes', 1, 'tin', 'tomatoes', 400],
      ['1 1/4 ounce package yeast', 1.25, 'ounce', 'package yeast', null], // could be 1/4 ounce
      ['1-14 1/2-ounce can tomatoes', 1, 'can', 'tomatoes', 14.5],
      ['3-13 1/2-ounce cans coconut milk', 3, 'can', 'coconut milk', 13.5],
      ['14-16-ounce can tomatoes', 1, 'can', 'tomatoes', 14],
      ['10 -ounce package frozen peas', 1, 'package', 'frozen peas', 10],
      ['8 ounces can beans', 8, 'ounce', 'can beans', null],
      ['1/2 cup, plus 2 tablespoons, extra-virgin olive oil', 0.625, 'cup', 'extra-virgin olive oil', null],
      ['1 1/2 cups/300 grams plus 1 tablespoon sugar', 1.5625, 'cup', 'sugar', null],
      ['320 grams / 2 1/2 cups plus 1 tablespoon flour', 320, 'gram', 'flour', null],
      ['1 cup / 240 ml plus 1 tablespoon milk', 1.0625, 'cup', 'milk', null],
      ['1 loaf crusty, peasant-style bread', 1, 'loaf', 'crusty peasant-style bread', null],
      ['1 cup flour plus 2 tablespoons plus 1 teaspoon', 1 + 7 / 48, 'cup', 'flour', null],
      ['1 cup milk plus cream plus 2 tablespoons', 1.125, 'cup', 'milk plus cream', null],
      ['1 1/2-pound ground beef', 1.5, 'pound', 'ground beef', null],
      ['1 1/2-cup milk', 1.5, 'cup', 'milk', null],
      ['4 rib or loin chops', 4, null, 'rib or loin chops', null],
      ['4 bulb onions', 4, null, 'bulb onions', null],
      ['12 drop biscuits', 12, null, 'drop biscuits', null],
      ['1 squeeze bottle mustard', 1, null, 'squeeze bottle mustard', null],
    ]
    it.each(cases)('%s', (line, quantity, unit, name, size) => {
      const r = parse(line)
      if (quantity === null) expect(r.quantity.value).toBeNull()
      else expect(r.quantity.value).toBeCloseTo(quantity)
      expect(r.unit?.name ?? null).toBe(unit)
      expect(r.ingredient.name).toBe(name)
      expect(r.containerSize?.value ?? null).toBe(size)
    })

    it('keeps "about" from an added amount', () => {
      expect(parse('1 cup plus about 2 tablespoons flour').quantity.isApproximate).toBe(true)
    })

    it('reads a range of weights as a range', () => {
      expect(parse('3- to 4-pound chicken').quantity).toMatchObject({ value: 3, max: 4, isRange: true })
      expect(parse('1to 2 cups flour').quantity).toMatchObject({ value: 1, max: 2, isRange: true })
    })
  })

  describe('performance on hostile 1,000-character inputs', () => {
    it('stays fast without quadratic regex backtracking', () => {
      const inputs = [
        '1 '.repeat(500),
        'cold, '.repeat(166) + 'butter',
        '1 cup / '.repeat(125) + 'water',
        '1 cup plus '.repeat(90) + 'butter',
        '1 1/2-'.repeat(166) + 'inch slices',
        '- '.repeat(500) + '1 cup flour',
        '[ ] '.repeat(250) + '1 cup flour',
        '1 or '.repeat(200) + '2 cups',
        '1 cup ' + 'plus '.repeat(180) + 'more for dusting',
      ]
      const start = Date.now()
      for (const s of inputs) {
        const r = parse(s)
        expect(r.original).toBe(s)
      }
      expect(Date.now() - start).toBeLessThan(1000)
    })
  })
})
