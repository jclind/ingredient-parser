// Config-driven unit registry.
//
// This is the single source of truth that replaces v1's three parallel maps
// (`unitNormalizations`, `unrecognizedUnits`, `unitSingular`) plus the upstream
// parser's hardcoded `engUnits`/`engPluralUnits`/`engNameToSymbol` tables.
//
// To add a unit you add ONE entry here. No regex layers to touch.

export type UnitType = 'volume' | 'mass' | 'count' | 'informal'
export type UnitSystem = 'metric' | 'us' | 'imperial' | 'none'

export interface UnitDef {
  name: string // canonical singular
  plural: string
  symbol: string | null
  type: UnitType
  system: UnitSystem
  /** every spelling/abbreviation that should resolve to this unit */
  aliases: string[]
}

export const UNITS: UnitDef[] = [
  // ---- volume (US/imperial) ----
  { name: 'teaspoon', plural: 'teaspoons', symbol: 'tsp', type: 'volume', system: 'us',
    aliases: ['teaspoon', 'teaspoons', 'tsp', 'tsps', 'tsp.', 'tsps.', 'tspn'] },
  { name: 'tablespoon', plural: 'tablespoons', symbol: 'tbs', type: 'volume', system: 'us',
    aliases: [
      'tablespoon', 'tablespoons', 'tbsp', 'tbsps', 'tbsp.', 'tbs', 'tbs.',
      'tbl', 'tbl.', 'tbls', 'tbls.', 'tbspn', 'tblsp',
    ] },
  { name: 'dessertspoon', plural: 'dessertspoons', symbol: null, type: 'volume', system: 'imperial',
    aliases: ['dessertspoon', 'dessertspoons'] },
  { name: 'cup', plural: 'cups', symbol: 'c', type: 'volume', system: 'us',
    aliases: ['cup', 'cups'] },
  { name: 'pint', plural: 'pints', symbol: 'pt', type: 'volume', system: 'us',
    aliases: ['pint', 'pints', 'pt', 'pt.', 'pts', 'pts.'] },
  { name: 'quart', plural: 'quarts', symbol: 'qt', type: 'volume', system: 'us',
    aliases: ['quart', 'quarts', 'qt', 'qt.', 'qts', 'qts.'] },
  { name: 'gallon', plural: 'gallons', symbol: 'gal', type: 'volume', system: 'us',
    aliases: ['gallon', 'gallons', 'gal', 'gal.'] },
  { name: 'fluid ounce', plural: 'fluid ounces', symbol: 'fl oz', type: 'volume', system: 'us',
    aliases: ['fluid ounce', 'fluid ounces', 'fluid oz', 'fl oz', 'fl. oz', 'fl. oz.', 'fl oz.'] },
  // ---- volume (metric) ----
  { name: 'milliliter', plural: 'milliliters', symbol: 'ml', type: 'volume', system: 'metric',
    aliases: ['milliliter', 'milliliters', 'millilitre', 'millilitres', 'ml', 'ml.'] },
  { name: 'centiliter', plural: 'centiliters', symbol: 'cl', type: 'volume', system: 'metric',
    aliases: ['centiliter', 'centiliters', 'centilitre', 'centilitres', 'cl', 'cl.'] },
  { name: 'deciliter', plural: 'deciliters', symbol: 'dl', type: 'volume', system: 'metric',
    aliases: ['deciliter', 'deciliters', 'decilitre', 'decilitres', 'dl', 'dl.'] },
  { name: 'liter', plural: 'liters', symbol: 'lt', type: 'volume', system: 'metric',
    aliases: ['liter', 'liters', 'litre', 'litres', 'lt'] },

  // ---- mass (metric) ----
  { name: 'milligram', plural: 'milligrams', symbol: 'mg', type: 'mass', system: 'metric',
    aliases: ['milligram', 'milligrams', 'mg', 'mg.'] },
  { name: 'gram', plural: 'grams', symbol: 'g', type: 'mass', system: 'metric',
    aliases: ['gram', 'grams', 'g', 'g.', 'gms', 'gr'] },
  { name: 'kilogram', plural: 'kilograms', symbol: 'kg', type: 'mass', system: 'metric',
    aliases: ['kilogram', 'kilograms', 'kg', 'kg.', 'kgs'] },
  // ---- mass (us/imperial) ----
  { name: 'ounce', plural: 'ounces', symbol: 'oz', type: 'mass', system: 'us',
    aliases: ['ounce', 'ounces', 'oz', 'oz.'] },
  { name: 'pound', plural: 'pounds', symbol: 'lb', type: 'mass', system: 'us',
    aliases: ['pound', 'pounds', 'lb', 'lb.', 'lbs', 'lbs.'] },

  // ---- count / container ----
  { name: 'can', plural: 'cans', symbol: null, type: 'count', system: 'none', aliases: ['can', 'cans'] },
  { name: 'package', plural: 'packages', symbol: null, type: 'count', system: 'none',
    aliases: ['package', 'packages', 'pkg', 'pkg.', 'pkgs', 'pkgs.'] },
  { name: 'packet', plural: 'packets', symbol: null, type: 'count', system: 'none',
    aliases: ['packet', 'packets'] },
  { name: 'envelope', plural: 'envelopes', symbol: null, type: 'count', system: 'none',
    aliases: ['envelope', 'envelopes'] },
  { name: 'pack', plural: 'packs', symbol: null, type: 'count', system: 'none',
    aliases: ['pack', 'packs'] },
  { name: 'block', plural: 'blocks', symbol: null, type: 'count', system: 'none',
    aliases: ['block', 'blocks'] },
  { name: 'tub', plural: 'tubs', symbol: null, type: 'count', system: 'none',
    aliases: ['tub', 'tubs'] },
  { name: 'pouch', plural: 'pouches', symbol: null, type: 'count', system: 'none',
    aliases: ['pouch', 'pouches'] },
  { name: 'tube', plural: 'tubes', symbol: null, type: 'count', system: 'none',
    aliases: ['tube', 'tubes'] },
  { name: 'sleeve', plural: 'sleeves', symbol: null, type: 'count', system: 'none',
    aliases: ['sleeve', 'sleeves'] },
  { name: 'bag', plural: 'bags', symbol: null, type: 'count', system: 'none', aliases: ['bag', 'bags'] },
  { name: 'box', plural: 'boxes', symbol: null, type: 'count', system: 'none', aliases: ['box', 'boxes'] },
  { name: 'jar', plural: 'jars', symbol: null, type: 'count', system: 'none', aliases: ['jar', 'jars'] },
  { name: 'bottle', plural: 'bottles', symbol: null, type: 'count', system: 'none',
    aliases: ['bottle', 'bottles'] },
  { name: 'tin', plural: 'tins', symbol: null, type: 'count', system: 'none', aliases: ['tin', 'tins'] },
  { name: 'carton', plural: 'cartons', symbol: null, type: 'count', system: 'none',
    aliases: ['carton', 'cartons'] },
  { name: 'container', plural: 'containers', symbol: null, type: 'count', system: 'none',
    aliases: ['container', 'containers'] },
  { name: 'bunch', plural: 'bunches', symbol: null, type: 'count', system: 'none',
    aliases: ['bunch', 'bunches'] },
  { name: 'head', plural: 'heads', symbol: null, type: 'count', system: 'none',
    aliases: ['head', 'heads'] },
  { name: 'stalk', plural: 'stalks', symbol: null, type: 'count', system: 'none',
    aliases: ['stalk', 'stalks'] },
  { name: 'rib', plural: 'ribs', symbol: null, type: 'count', system: 'none',
    aliases: ['rib', 'ribs'] },
  { name: 'ear', plural: 'ears', symbol: null, type: 'count', system: 'none',
    aliases: ['ear', 'ears'] },
  { name: 'bulb', plural: 'bulbs', symbol: null, type: 'count', system: 'none',
    aliases: ['bulb', 'bulbs'] },
  { name: 'loaf', plural: 'loaves', symbol: null, type: 'count', system: 'none',
    aliases: ['loaf', 'loaves'] },
  { name: 'cube', plural: 'cubes', symbol: null, type: 'count', system: 'none',
    aliases: ['cube', 'cubes'] },
  { name: 'stick', plural: 'sticks', symbol: null, type: 'count', system: 'none', aliases: ['stick', 'sticks'] },
  { name: 'clove', plural: 'cloves', symbol: null, type: 'count', system: 'none', aliases: ['clove', 'cloves'] },
  { name: 'slice', plural: 'slices', symbol: null, type: 'count', system: 'none', aliases: ['slice', 'slices'] },
  { name: 'piece', plural: 'pieces', symbol: null, type: 'count', system: 'none',
    aliases: ['piece', 'pieces', 'pcs', 'pcs.'] },
  { name: 'strip', plural: 'strips', symbol: null, type: 'count', system: 'none', aliases: ['strip', 'strips'] },
  { name: 'sheet', plural: 'sheets', symbol: null, type: 'count', system: 'none', aliases: ['sheet', 'sheets'] },
  { name: 'sprig', plural: 'sprigs', symbol: null, type: 'count', system: 'none', aliases: ['sprig', 'sprigs'] },
  { name: 'bay leaf', plural: 'bay leaves', symbol: null, type: 'count', system: 'none',
    aliases: ['bay leaf', 'bay leaves'] },

  // ---- informal ----
  { name: 'pinch', plural: 'pinches', symbol: null, type: 'informal', system: 'none',
    aliases: ['pinch', 'pinches'] },
  { name: 'dash', plural: 'dashes', symbol: null, type: 'informal', system: 'none',
    aliases: ['dash', 'dashes'] },
  { name: 'handful', plural: 'handfuls', symbol: null, type: 'informal', system: 'none',
    aliases: ['handful', 'handfuls'] },
  { name: 'splash', plural: 'splashes', symbol: null, type: 'informal', system: 'none',
    aliases: ['splash', 'splashes'] },
  { name: 'drizzle', plural: 'drizzles', symbol: null, type: 'informal', system: 'none',
    aliases: ['drizzle', 'drizzles'] },
  { name: 'squeeze', plural: 'squeezes', symbol: null, type: 'informal', system: 'none',
    aliases: ['squeeze', 'squeezes'] },
  { name: 'knob', plural: 'knobs', symbol: null, type: 'informal', system: 'none',
    aliases: ['knob', 'knobs'] },
  { name: 'drop', plural: 'drops', symbol: null, type: 'informal', system: 'none',
    aliases: ['drop', 'drops'] },
]

// Build an alias -> UnitDef lookup, with aliases sorted longest-first so that
// multi-word units ("fluid ounce", "bay leaf") win over their prefixes and a
// short alias never shadows a longer match.
interface AliasEntry {
  alias: string
  def: UnitDef
}
export const ALIAS_TABLE: AliasEntry[] = UNITS.flatMap(def =>
  def.aliases.map(alias => ({ alias: alias.toLowerCase(), def }))
).sort((a, b) => b.alias.length - a.alias.length)

// The same table by first letter, so a word is only tried against units it could be.
const ALIASES_BY_LETTER = new Map<string, AliasEntry[]>()
for (const entry of ALIAS_TABLE) {
  const list = ALIASES_BY_LETTER.get(entry.alias[0])
  if (list) list.push(entry)
  else ALIASES_BY_LETTER.set(entry.alias[0], [entry])
}

const UNIT_BY_NAME = new Map<string, UnitDef>(UNITS.map(u => [u.name, u]))

// One-letter unit aliases are restricted to immediately after a written number
// so bare letters in food names ("vitamin c", "t bone steak") do not match.
// T/T. and t/t. are matched case-sensitively (uppercase = tablespoon).
interface OneLetterAliasEntry {
  alias: string
  caseSensitive: boolean
  def: UnitDef
}
const ONE_LETTER_ALIASES: OneLetterAliasEntry[] = [
  { alias: 'T.', caseSensitive: true, def: UNIT_BY_NAME.get('tablespoon')! },
  { alias: 't.', caseSensitive: true, def: UNIT_BY_NAME.get('teaspoon')! },
  { alias: 'c.', caseSensitive: false, def: UNIT_BY_NAME.get('cup')! },
  { alias: 'T', caseSensitive: true, def: UNIT_BY_NAME.get('tablespoon')! },
  { alias: 't', caseSensitive: true, def: UNIT_BY_NAME.get('teaspoon')! },
  { alias: 'c', caseSensitive: false, def: UNIT_BY_NAME.get('cup')! },
  { alias: 'l', caseSensitive: false, def: UNIT_BY_NAME.get('liter')! },
]

// Containers a shopper buys as one item, whose real measure is usually written
// alongside it: "1 can (15 oz) black beans". The container name alone can't be
// priced (nobody sells "one can" of anything in the abstract), so when a
// parenthetical or leading size carries a mass or volume the parser records it
// as `containerSize` and pricing uses that instead.
//
// `stick` is deliberately out: "1 stick (1/2 cup) butter" would work, but the
// word also means celery and cinnamon, and butter is the only common case.
export const CONTAINER_UNITS = new Set([
  'can',
  'jar',
  'bottle',
  'package',
  'packet',
  'envelope',
  'pack',
  'block',
  'tub',
  'pouch',
  'tube',
  'sleeve',
  'bag',
  'box',
  'tin',
  'carton',
  'container',
])

// Count units where the unit IS the ingredient (e.g. "2 bay leaves" has no
// separate noun). When one of these consumes the whole line, the parser uses
// the unit name as the ingredient name rather than leaving it empty. Contrast
// "2 cloves" / "1 can": those are genuinely incomplete ("of what?").
export const SELF_NAMING_UNITS = new Set(['bay leaf'])

/** words that modify a measurement but are not themselves the unit */
export const UNIT_MODIFIERS = new Set([
  'heaped',
  'heaping',
  'rounded',
  'level',
  'scant',
  'generous',
])

// Food names that start with a unit word and must stay whole with unit null.
export const FOOD_NAME_PREFIX_RE =
  /^(?:rib[-\s]+(?:(?:lamb|pork|veal|beef)\s+)?(?:eyes?|roasts?|steaks?|chops?|or|and)|cube\s+steaks?|strip\s+steaks?|head\s+cheeses?|knob\s+celery|bottle\s+gourds?|loaf\s+cakes?|bulb\s+onions?|drop\s+(?:biscuits?|cookies?)|squeeze\s+bottles?|t[-\s]+bones?)\b/i

export function isFoodNamePrefix(text: string): boolean {
  return FOOD_NAME_PREFIX_RE.test(text)
}

// Slash or pipe is accepted right after a unit only when a number follows it,
// so "1 cup/240ml water" splits while "1 can/jar tomatoes" stays intact.
const SLASH_MEASURE_START_RE =
  /^[\/|]\s*(?:(?:about|approximately|approx\.?|around|roughly)\s+)?(?:\d|\.\d)/i

export interface UnitMatch {
  def: UnitDef
  rest: string
  matched: string
  /** True when the unit ended directly against `/` or `|` with no space. */
  attachedSlash: boolean
}

function unitBoundary(tail: string): 'space' | 'slash' | null {
  if (tail.length === 0 || tail[0] === ' ') return 'space'
  return SLASH_MEASURE_START_RE.test(tail) ? 'slash' : null
}

/**
 * Try to match a unit at the very start of `text` (original case preserved).
 * Returns the unit, the spelling that matched, and the remaining text, or null
 * if no unit. `afterNumber` says a written number came right before `text`,
 * which is what lets a single letter count as a unit.
 */
export function matchLeadingUnit(text: string, afterNumber = false): UnitMatch | null {
  // skip any run of leading unit modifiers ("heaped level tablespoon")
  let working = text
  let modMatch: RegExpMatchArray | null
  while ((modMatch = working.match(/^(\w+)\b\s*/)) && UNIT_MODIFIERS.has(modMatch[1].toLowerCase())) {
    working = working.slice(modMatch[0].length)
  }

  if (isFoodNamePrefix(working)) return null
  // "Drizzle with oil" is an instruction, not a unit.
  if (!afterNumber && /^drizzle\s+with\b/i.test(working)) return null

  const lower = working.toLowerCase()
  const matchAlias = (alias: string, hay: string): Omit<UnitMatch, 'def'> | null => {
    if (!hay.startsWith(alias)) return null
    const bound = unitBoundary(working.slice(alias.length))
    if (!bound) return null
    return {
      matched: working.slice(0, alias.length),
      rest: working.slice(alias.length).trim(),
      attachedSlash: bound === 'slash',
    }
  }

  for (const { alias, def } of ALIASES_BY_LETTER.get(lower[0]) ?? []) {
    const m = matchAlias(alias, lower)
    if (m) return { def, ...m }
  }
  if (afterNumber && working === text) {
    for (const { alias, caseSensitive, def } of ONE_LETTER_ALIASES) {
      const m = matchAlias(alias, caseSensitive ? working : lower)
      if (m) return { def, ...m }
    }
  }
  return null
}

/** The public shape of a unit. */
export function toUnit(def: UnitDef | null | undefined) {
  if (!def) return null
  return {
    name: def.name,
    plural: def.plural,
    symbol: def.symbol,
    type: def.type,
    system: def.system,
  }
}

export const isMassOrVolume = (def: UnitDef): boolean =>
  def.type === 'mass' || def.type === 'volume'

// Each unit's size in the smallest unit of its own system, so adding within a
// system stays exact: 1 cup plus 2 tablespoons is 1.125 cups.
const UNIT_SIZE: Record<string, { system: 'us' | 'metric'; size: number }> = {
  teaspoon: { system: 'us', size: 1 },
  tablespoon: { system: 'us', size: 3 },
  'fluid ounce': { system: 'us', size: 6 },
  cup: { system: 'us', size: 48 },
  pint: { system: 'us', size: 96 },
  quart: { system: 'us', size: 192 },
  gallon: { system: 'us', size: 768 },
  ounce: { system: 'us', size: 1 },
  pound: { system: 'us', size: 16 },
  milliliter: { system: 'metric', size: 1 },
  centiliter: { system: 'metric', size: 10 },
  dessertspoon: { system: 'metric', size: 10 },
  deciliter: { system: 'metric', size: 100 },
  liter: { system: 'metric', size: 1000 },
  milligram: { system: 'metric', size: 0.001 },
  gram: { system: 'metric', size: 1 },
  kilogram: { system: 'metric', size: 1000 },
}
const TEASPOON_ML = 4.92892159375
const OUNCE_G = 28.349523125

/** A unit's size in ml or grams, to tell which of two is bigger. */
export function unitBaseSize(def: UnitDef): number | null {
  const u = UNIT_SIZE[def.name]
  if (!u) return null
  return u.system === 'metric' ? u.size : u.size * (def.type === 'mass' ? OUNCE_G : TEASPOON_ML)
}

/** `value` of one unit in another, or null unless both are mass or both are volume. */
export function convertSameType(value: number, from: UnitDef, to: UnitDef): number | null {
  const a = UNIT_SIZE[from.name]
  const b = UNIT_SIZE[to.name]
  if (!a || !b || from.type !== to.type) return null
  if (a.system === b.system) return (value * a.size) / b.size
  return (value * unitBaseSize(from)!) / unitBaseSize(to)!
}
