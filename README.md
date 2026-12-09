# @jclind/ingredient-parser

Turns a recipe line like `1 1/2 cups all-purpose flour, sifted` into structured data. It can also look the ingredient up and estimate what that amount costs.

```bash
npm install @jclind/ingredient-parser
```

Needs Node 18 or later. Ships ESM, CommonJS, and TypeScript types.

## Parse a line

`parse` runs offline and synchronously. It throws a `TypeError` for a non-string and never throws for a string.

```ts
import { parse } from '@jclind/ingredient-parser'

parse('1 1/2 cups all-purpose flour, sifted')
// {
//   quantity:   { value: 1.5, min: 1.5, max: 1.5, isRange: false, isApproximate: false },
//   unit:       { name: 'cup', plural: 'cups', symbol: 'c', type: 'volume', system: 'us' },
//   ingredient: { name: 'all-purpose flour', descriptors: [], preparation: ['sifted'] },
//   containerSize: null,
//   purpose:    null,
//   comment:    'sifted',
//   original:   '1 1/2 cups all-purpose flour, sifted'
// }
```

## Look it up and price it

```ts
import { ingredientParser } from '@jclind/ingredient-parser'

const { parsed, data } = await ingredientParser('200 g chicken breast')
// data?.category === 'Meat'
// data?.price === { cents: 178, basis: 'gram', grams: 200, perGramCents: 0.89, confidence: 'high' }
```

`ingredientParser` sends the ingredient name to a hosted lookup server backed by Spoonacular. You don't need an API key. `data` is `null` when the server doesn't know the ingredient. A network failure, or no answer within 10 seconds, throws `EnrichError`.

## API

**`parse(input)`** returns a `ParsedIngredientV2`.

**`ingredientParser(input, options?)`** parses and looks up in one call, and returns `{ parsed, data }`.

**`createEnricher(options?)`** returns an `enrich(parsed)` function, for a line you've already parsed. Pass `provider` in the options to look ingredients up somewhere other than the hosted server. `createProxyProvider(options?)` builds the default one.

**`nameCandidates(name)`** lists the names tried on a miss. `'boneless chicken breast'` tries `'chicken breast'`, then `'breast'`.

**`calculatePrice(quantity, unit, prices, toGrams?, context?)`** prices an amount from per-gram or per-item prices in cents. Its default converter, `defaultToGrams`, handles weights only, so pass your own `toGrams` to price a cup. Build the context from the parse result as `{ container: containerSize, purpose, name: ingredient.name }`. Without it, a can ignores the size on its label and `salt to taste` isn't free.

**`isFreeIngredient(name)`** and **`isNegligibleAmount(purpose, quantity, hasUnit)`** answer the free and "to taste" questions on their own.

**`UNITS`** is the unit registry. **`CONTAINER_UNITS`** is the subset with a size on the label: can, jar, bottle, package, packet, envelope, pack, block, tub, pouch, tube, sleeve, bag, box, tin, carton, container.

**`parseIngredientString(input)`** returns the flat v1 shape, for moving off v1. See [Upgrading from v1](#upgrading-from-v1).

**`EnrichError`** is what a failed lookup throws, with the HTTP `status` when the server sent one.

### Options

| Option | Default | Does |
|---|---|---|
| `serverUrl` | hosted server | Lookup server base URL |
| `imageSize` | `'100x100'` | `'100x100'`, `'250x250'`, or `'500x500'` |
| `includeNutrition` | `false` | Fill in `data.nutrition` |
| `includeRaw` | `false` | Attach the server's response as `data.raw` |
| `nameFallbacks` | `true` | On a miss, retry with shorter names from `nameCandidates` |
| `timeoutMs` | `10000` | Limit per lookup. Each fallback name gets its own. `0` turns it off |
| `toGrams` | weight, then density | Your own `(quantity, unit) => { grams, exact } \| null` |
| `transport` | `fetch` | A fetch-compatible function. It gets `{ signal }`, so it can cancel on timeout |

## Output

### `ParsedIngredientV2`

```ts
{
  quantity: { value: number | null, min: number | null, max: number | null, isRange: boolean, isApproximate: boolean }
  unit: { name, plural, symbol: string | null, type: 'volume' | 'mass' | 'count' | 'informal', system } | null
  ingredient: { name: string, descriptors: string[], preparation: string[] }
  containerSize: { value: number, unit } | null   // "2 cans (15 oz)" is 15 oz, per can
  purpose: 'to taste' | 'as needed' | 'for garnish' | 'for serving' | 'for topping' | null
  comment: string | null   // text after the first comma, anything in parentheses, and sizes or second amounts
  original: string
}
```

`about 2-3 cloves garlic` gives `value: 2, min: 2, max: 3, isRange: true, isApproximate: true`. `ingredient.name` is `''` when a line names no ingredient, like `2 cups`.

### `IngredientData` (the `data` field)

```ts
{
  name: string
  category: string | null
  image: string | null           // full image URL at imageSize
  possibleUnits: string[]
  nutrition: Nutrition | null    // null unless includeNutrition
  price: Price | null
  raw?: unknown                  // only with includeRaw
}
```

### `Price`

```ts
{
  cents: number                  // US cents for the parsed amount, can be fractional
  basis: 'gram' | 'unit-estimate' | 'free'
  grams: number | null
  perGramCents: number | null
  confidence: 'high' | 'low'
}
```

- `gram`: converted to grams and priced per gram. `high` when the unit is a weight, `low` when a volume went through a density estimate.
- `unit-estimate`: a per-item price times a count, like `3 eggs`. Always `low`.
- `free`: tap water, ice, or `salt to taste` with no amount. Always 0 cents.

`price` is `null` when the server has no price or the amount can't be turned into grams or counted, like `1 cup pesto`. Show that as no price, not $0.00.

## Upgrading from v1

- v1 is still on npm as `@jclind/ingredient-parser@1`.
- `ingredientParser(line, apiKey, options)` is now `ingredientParser(line, options)`. `returnNutritionData` is now `includeNutrition`.
- The result is `{ parsed, data }`, not `{ parsedIngredient, ingredientData }`. An unknown ingredient gives `data: null`, and a network failure throws `EnrichError`. v1 returned an `error` object for both.
- `data` renames v1's fields. `aisle` is now `category`, `totalPriceUSACents` is `price.cents`, and `image` is the full URL v1 called `imagePath`. Other Spoonacular fields are gone.
- `parseIngredientString` still returns the flat v1 shape, so you can switch call sites one at a time.
- `comment` holds what's inside the parentheses (`14 oz`), not `(14 oz)`. It's `null` when empty in the v2 shape, `''` in the v1 shape.
- Fractions keep full precision. `1/3` is `0.3333…`, where v1 rounded to `0.33`.
- Some results change because v2 reads lines v1 got wrong. v1 read `large` in `3 large eggs` as the unit, and misread `2 bay leaves`, `juice of 1 lemon`, `a cup of sugar`, and plurals like `pinches`.

## Changes

See [CHANGELOG.md](https://github.com/jclind/ingredient-parser/blob/2.x/CHANGELOG.md).

## Known limitations

A few inputs parse wrong without throwing. `1 cup flour.` keeps the period in the name, so the lookup misses. `one large egg` doesn't read the number, since it's a word. The full list is in [DESIGN.md](https://github.com/jclind/ingredient-parser/blob/2.x/DESIGN.md#7-known-limitations-audited-not-yet-handled).

## License

ISC
