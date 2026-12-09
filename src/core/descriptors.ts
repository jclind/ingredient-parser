// Descriptor & preparation handling.
//
// v1 deleted these words and threw them away. v2 SEPARATES them: they come out
// of the ingredient name into structured arrays, so a consumer can keep "fresh"
// / "bone-in" for display or pricing and get a normalized prep list, while still
// looking the base name up.
//
// Single vocabulary, used for both inline (in the name) and comment text — so
// "minced garlic" and "garlic, minced" produce the same `preparation: ['minced']`.

// Size words. Also allowed between a number and its unit ("1 large can").
export const SIZE_WORDS = ['small', 'medium', 'large']

// Size + quality words → ingredient.descriptors. Removed from the name.
export const DESCRIPTOR_WORDS = [...SIZE_WORDS, 'fresh', 'dried', 'canned']

// Prep verbs stripped from the name when they appear INLINE (before the noun).
// Kept deliberately tiny. A word before the noun is usually part of the product
// identity ("diced tomatoes", "minced garlic" are canonical grocery items), so
// stripping it would break ingredient lookup. Only the two words v1 stripped
// inline are removed here; everything else stays in the name.
export const INLINE_PREP_VERBS = ['grated', 'chopped']

// Prep verbs recognized in COMMENT text (after a comma). Here the word is an
// instruction, not part of the name ("tomatoes, diced" = dice the tomatoes), so
// the full vocabulary applies. Excludes identity-changing words like "ground".
export const COMMENT_PREP_VERBS = [
  'chopped',
  'diced',
  'minced',
  'sliced',
  'grated',
  'shredded',
  'crushed',
  'mashed',
  'cubed',
  'julienned',
  'melted',
  'softened',
  'sifted',
  'beaten',
  'whisked',
  'drained',
  'rinsed',
  'peeled',
  'seeded',
  'cored',
  'trimmed',
  'toasted',
  'crumbled',
  'halved',
  'quartered',
  'zested',
  'juiced',
  'packed',
  'divided',
]

// Adverbs that modify a prep verb. Stripped from the name (inline) but not
// themselves recorded as a preparation (the verb they modify is).
export const PREP_ADVERBS = ['freshly', 'finely', 'roughly', 'coarsely', 'thinly', 'thickly', 'lightly']

/** hyphenated descriptors that may appear comma-separated before a noun */
export const HYPHENATED_DESCRIPTORS = [
  'bone-in',
  'boneless',
  'skin-on',
  'skinless',
  'free-range',
  'cage-free',
  'grass-fed',
  'wild-caught',
  'pasture-raised',
]

// Match a word that is NOT part of a hyphenated compound ("sun-dried",
// "extra-virgin" stay intact). Built only from hardcoded constants.
const buildInlineRe = (words: string[]) =>
  new RegExp('(?<!-)\\b(' + words.join('|') + ')\\b(?!-)', 'gi')

const DESCRIPTOR_RE = buildInlineRe(DESCRIPTOR_WORDS)
const INLINE_PREP_RE = buildInlineRe(INLINE_PREP_VERBS)
const PREP_ADVERB_RE = buildInlineRe(PREP_ADVERBS)
// global, reused across calls (no per-call allocation)
const COMMENT_PREP_RE = new RegExp('\\b(' + COMMENT_PREP_VERBS.join('|') + ')\\b', 'gi')

export interface SplitName {
  name: string
  descriptors: string[]
  preparation: string[]
}

/**
 * Pull descriptor + prep words out of a name, returning the cleaned name plus
 * the two structured lists.
 */
export function extractDescriptors(raw: string): SplitName {
  const descriptors: string[] = []
  const preparation: string[] = []

  const name = raw
    .replace(DESCRIPTOR_RE, m => {
      descriptors.push(m.toLowerCase())
      return ''
    })
    .replace(INLINE_PREP_RE, m => {
      preparation.push(m.toLowerCase())
      return ''
    })
    .replace(PREP_ADVERB_RE, '') // stripped from name, not recorded
    .replace(/\s{2,}/g, ' ')
    .trim()
    .toLowerCase()

  return { name, descriptors, preparation }
}

/** Classify recognized prep verbs in raw comment text (does not mutate it). */
export function preparationFromComment(comment: string | null): string[] {
  if (!comment) return []
  return (comment.toLowerCase().match(COMMENT_PREP_RE) ?? []).map(w => w.toLowerCase())
}

/**
 * Join comma-separated hyphenated descriptors so the comma-split heuristic
 * doesn't chop the name: "bone-in, skin-on chicken" → "bone-in skin-on chicken"
 */
export function joinHyphenatedDescriptors(text: string): string {
  const pattern = HYPHENATED_DESCRIPTORS.join('|')
  const re = new RegExp(`\\b(${pattern}),\\s+(?=(?:${pattern})\\b)`, 'gi')
  return text.replace(re, '$1 ')
}

// Canonical purpose phrases. The spellings authors use collapse onto these:
// "to serve" and "for serving" are the same instruction, and a consumer
// shouldn't have to know both.
export type Purpose = 'to taste' | 'as needed' | 'for garnish' | 'for serving' | 'for topping'

const PURPOSE_RE =
  /[,\s]+(?:or\s+)?(for\s+(?:the\s+)?(?:garnish|serving|topping)|to\s+(?:garnish|serve|taste)|as\s+(?:needed|required|desired))\s*$/i

const PURPOSE_CANON: Record<string, Purpose> = {
  'to taste': 'to taste',
  'as needed': 'as needed',
  'as required': 'as needed',
  'as desired': 'as needed',
  'for garnish': 'for garnish',
  'to garnish': 'for garnish',
  'for the garnish': 'for garnish',
  'for serving': 'for serving',
  'to serve': 'for serving',
  'for the serving': 'for serving',
  'for topping': 'for topping',
  'for the topping': 'for topping',
}

/**
 * Strip a trailing purpose phrase and report which one it was.
 *
 * The phrase used to be deleted outright. It carries real meaning though:
 * "salt to taste" states that no amount exists, which is different from an
 * author who forgot one, and only the phrase tells the two apart.
 */
export function stripTrailingPurpose(text: string): { text: string; purpose: Purpose | null } {
  const m = text.match(PURPOSE_RE)
  if (!m) return { text, purpose: null }
  const canon = PURPOSE_CANON[m[1].toLowerCase().replace(/\s+/g, ' ')] ?? null
  return { text: text.replace(PURPOSE_RE, ''), purpose: canon }
}

/** dedupe preserving first-seen order */
export function dedupe(items: string[]): string[] {
  return [...new Set(items)]
}

// Adjectives and prep participles that are never a food on their own.
// Used to detect early-comma splits like "2 cups cold, unsalted butter, cubed"
// where the text before the first comma left only modifiers, not a noun.
const EARLY_COMMA_ADJECTIVES = new Set([
  // size and descriptor words
  ...DESCRIPTOR_WORDS,
  'extra-large', 'extra-small', 'jumbo', 'tiny', 'mini', 'baby',
  // temperature and state
  'cold', 'warm', 'hot', 'cool', 'chilled', 'frozen', 'lukewarm', 'tepid',
  'boiling', 'iced', 'ice-cold', 'thawed', 'defrosted', 'room-temperature',
  'well-chilled',
  // texture, ripeness, quality
  'ripe', 'unripe', 'firm', 'soft', 'tender', 'crisp', 'crispy', 'crunchy', 'crusty',
  'plump', 'dense', 'flaky', 'moist', 'juicy', 'meaty', 'stale', 'day-old',
  'smooth', 'creamy', 'chunky', 'fine', 'coarse', 'plain', 'raw', 'cooked',
  'uncooked', 'unbaked', 'baked', 'clean', 'cleaned', 'organic', 'natural',
  'pure', 'good', 'best', 'regular', 'instant', 'unblemished', 'whole',
  'lean', 'fatty', 'rich', 'mild', 'sharp', 'aged', 'young', 'heavy', 'light',
  'dark', 'pale', 'deep', 'bright', 'dry', 'wet', 'thin', 'thick', 'long',
  'wide', 'narrow', 'tall', 'flat',
  // flavor (non-food adjectives only)
  'sweet', 'unsweetened', 'sweetened', 'unsalted', 'salted', 'unflavored',
  'flavored', 'sour', 'bitter', 'spicy',
  // color (non-food words only; orange/olive/plum/etc. stay out)
  'red', 'white', 'green', 'yellow', 'black', 'brown', 'golden', 'purple',
  'pink',
  // processing, packaging, nutrition
  ...HYPHENATED_DESCRIPTORS,
  ...COMMENT_PREP_VERBS,
  'unpacked', 'unsifted', 'unbleached', 'bleached', 'shelled', 'unshelled',
  'unpeeled', 'pitted', 'unpitted', 'seedless', 'unseeded', 'hulled',
  'unhulled', 'stemmed', 'untrimmed', 'washed', 'unwashed', 'undrained',
  'well-drained', 'well-rinsed', 'well-washed', 'deveined', 'shucked',
  'skinned', 'boned', 'scaled', 'gutted', 'blanched', 'roasted', 'untoasted',
  'unroasted', 'smoked', 'cured', 'pickled', 'marinated', 'brined', 'boiled',
  'poached', 'steamed', 'braised', 'grilled', 'broiled', 'fried', 'sauteed',
  'whipped', 'slivered', 'flaked', 'ground', 'cracked', 'bruised', 'smashed',
  'pressed', 'squeezed', 'strained', 'pureed', 'split', 'low-fat', 'nonfat',
  'full-fat', 'fat-free', 'reduced-fat', 'low-sodium', 'no-salt-added',
  'unsulfured', 'refined', 'unrefined', 'virgin', 'extra-virgin', 'homemade',
  'store-bought', 'prepared', 'condensed', 'evaporated', 'powdered',
  'granulated', 'superfine', 'all-purpose', 'self-rising', 'stone-ground',
  'steel-cut', 'quick-cooking', 'whole-wheat', 'whole-grain',
  // adverbs that modify a leading adjective ("very cold", "lightly packed")
  ...PREP_ADVERBS,
  'very', 'well', 'extra', 'loosely', 'firmly', 'tightly', 'moderately',
  'slightly', 'heavily', 'generously',
])

/** True when `name` is non-empty and every word is a non-food adjective/modifier. */
export function isOnlyAdjectives(name: string): boolean {
  const trimmed = name.trim().toLowerCase()
  if (!trimmed) return false
  const words = trimmed.split(/\s+/)
  return words.every(w => EARLY_COMMA_ADJECTIVES.has(w))
}

// Words that make a comma segment pure preparation/state (never a food name).
const PREP_ONLY_WORDS = new Set([
  ...COMMENT_PREP_VERBS,
  ...PREP_ADVERBS,
  'ground', 'boiled', 'roasted', 'baked', 'steamed', 'blanched', 'poached',
  'fried', 'sauteed', 'grilled', 'broiled', 'smoked', 'pitted', 'hulled',
  'stemmed', 'washed', 'cleaned', 'scrubbed', 'shelled', 'skinned', 'boned',
  'deveined', 'shucked', 'slivered', 'cracked', 'bruised', 'smashed',
  'pressed', 'squeezed', 'strained', 'pureed', 'whipped', 'flaked', 'thawed',
  'defrosted', 'chilled', 'cooled', 'warmed', 'heated', 'unpeeled',
  'unseeded', 'uncooked', 'unbaked', 'unsifted', 'untrimmed', 'unwashed',
  'undrained', 'optional', 'reserved', 'tightly', 'loosely', 'firmly',
  'very', 'well', 'and', 'or', 'not', 'at', 'room', 'temperature',
])

const EXCLUDED_ALT_RE = /^(?:or|and\/or)\b/i
const EXCLUDED_AMOUNT_RE =
  /^(?:\d|(?:about|approx\.?|approximately|around|roughly|nearly|almost|at\s+least|up\s+to|plus|\+|less|minus|more|extra(?!-)|additional|each|total|divided)\b|(?:an?|one|two|three|four|five|six|half)\s+(?:couple|few|little|bit|pinch|dash|splash|drop|tablespoons?|teaspoons?|cups?|ounces?|pounds?|grams?|kilograms?|liters?|milliliters?|inches?|cans?|packages?|jars?|bottles?|sticks?|cloves?|sprigs?|slices?|pieces?|bunches?|heads?|stalks?|ribs?|ears?|bulbs?|packets?|envelopes?|packs?|blocks?|tubs?|pouches?|tubes?|sleeves?|loaves?|loaf|cubes?)\b)/i
const EXCLUDED_NOTE_RE =
  /^(?:(?:preferably|ideally|especially|particularly|specifically|optional|note|see|available|depending|such\s+as|like|including|excluding|except|without|with|for|to|if|when|as|from|at|in|on|leaving|discarding|reserving|using|making|yielding|e\.g\.|i\.e\.)\b|(?:cut|torn|broken)\s+(?:in|into|crosswise|lengthwise|diagonally|on|up|off|away|out|from|through)\b|(?:sliced|chopped|diced|shredded|grated|julienned|halved|quartered)\s+(?:in|into|crosswise|lengthwise|diagonally|on)\b|(?:ground|crushed|mashed|beaten|whisked|melted|softened|sifted|drained|rinsed|peeled|seeded|cored|trimmed|toasted|roasted|cooked|boiled|steamed|soaked)\s+(?:in|into|with|on|to|over|under|until|at|from)\b)/i

/**
 * True when a comma segment is prep-only, an alternative, an amount, or a note,
 * so it must stay in `comment` rather than joining the ingredient name.
 */
export function isExcludedEarlyCommaSegment(segment: string): boolean {
  const s = segment.trim()
  if (!s) return true
  if (EXCLUDED_ALT_RE.test(s)) return true
  if (EXCLUDED_AMOUNT_RE.test(s)) return true
  if (EXCLUDED_NOTE_RE.test(s)) return true

  const words = s.toLowerCase().replace(/[.;:!?]+$/g, '').split(/\s+/)
  if (words.length > 0 && words.every(w => PREP_ONLY_WORDS.has(w))) return true

  return false
}
