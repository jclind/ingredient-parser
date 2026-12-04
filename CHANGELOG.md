# Changelog

## 2.4.0 (2026-12-02)

**Lookups have a deadline.** A lookup with no answer within 10 seconds throws `EnrichError`. Before, it waited as long as the transport did. Each name fallback gets its own 10 seconds. Set `timeoutMs` to change the limit, or `0` to wait as before. A custom `transport` now receives `{ signal }` as a second argument and can pass it to `fetch` to cancel the request.

**Quantities.** `1,000 g water` reads as 1000 grams, where 2.3 read a quantity of 1 and lost the name. `1-1/2 cups` reads as 1.5, where 2.3 read a range. `2 cans (30 oz total)` is 15 oz a can. A unit after a size word counts, so `1 large can coconut milk` is one can of coconut milk.

**`purpose` inside parentheses.** `1 avocado (for topping)` sets `purpose`, and `comment` stays `null`.

**Densities follow the head noun.** `almond milk` weighs as milk (1.03 g/ml, was 0.5), `butter beans` as beans (0.72, was 0.911), and `sugar snap peas` as peas (0.57, was 0.85). The name before a trailing "with" or "in" wins, so `beans in tomato sauce` weighs as beans. A price estimated from a volume moves with its density.

Code that compiles against 2.3 compiles against 2.4. `timeoutMs` is optional and the exports are the same. Results for inputs like the ones above differ from 2.3.

## 2.3.0 (2026-11-01)

Densities for chia seeds, granola, feta, edamame, mixed and frozen berries, and more shredded cheeses, so a cup of each gets a price.

## 2.2.0 (2026-08-27)

**Containers price by the size on the label.** `1 can (15 oz) black beans` used to price as one can, and a can of a bulk good has no honest per-item price, so it got no price. `parse` now records the parenthetical as `containerSize`, and pricing multiplies it by the count, so `2 cans (14.5 oz)` is 29 oz. The measure stays in `comment` too. `jar`, `bottle`, `tin`, `carton`, and `container` joined the unit registry. Before, `1 jar (16 oz) salsa` looked up "jar salsa".

**A `free` price basis.** A provider price of 0 means "no data", so a real zero needs its own basis. `basis: 'free'` at high confidence covers tap water and `salt and pepper to taste`. Only exact names count as water, so coconut, sparkling, tonic, and rose water still get a price. A free row doesn't need a successful lookup.

**`purpose` is recorded instead of deleted.** `1 tsp salt to taste` still prices normally, a bare `flour` stays unknown rather than free, and `for garnish` is not free, since a garnish is a small amount of a real ingredient. `as needed` joined the phrases `parse` strips, so `salt as needed` no longer misses the lookup.

**Ground spices have densities.** Milled spices are 0.5 g/ml and dried leaf herbs 0.17, so `1 tbsp <spice>` gets a price. Herbs sold as often fresh as dried are left out, because `parse` strips "dried" and "fresh" alike.

New fields are additive, and `calculatePrice`'s new argument is optional.

## 2.1.0 (2026-08-25)

A measure that can't be converted to grams gets `price: null` instead of a guess. The per-item fallback applies only to units that count items, and a per-item price equal to the per-gram price is discarded. Before, `1 1/3 cup salsa` priced at $0.01.

## 2.0.0 (2026-06-25)

A rewrite. v2 has its own tokenizer in place of `recipe-ingredient-parser-v3`, and the client needs no API key. Descriptors like `large` and preparation like `chopped` now land in `ingredient.descriptors` and `ingredient.preparation`, where v1 dropped them. Run side by side on 57,697 lines, v2 matched or beat v1 on every realistic one. See "Upgrading from v1" in the README for what breaks.
