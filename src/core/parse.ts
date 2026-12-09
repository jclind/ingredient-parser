// v2 core parser: a single tokenizing pass, no third-party parser, no
// consecutive-T hack, no Italian "q.b." leakage.
//
// Pipeline (one path; informal units flow through the same cleanup stages):
//   normalize + strip list prefix -> join hyphenated descriptors -> lift parens
//   -> strip trailing purpose -> unwrap comma-plus amounts -> split comment
//   (parens + comma) -> parse head (inverted form, informal or quantity, sizes,
//   unit match, added amounts, slash dual measures) -> early comma recovery ->
//   container-size lift -> descriptor/prep extraction

import { convertFractions } from './fractions.js'
import { firstSplitComma, parseQuantity } from './quantity.js'
import {
  addAmounts,
  makeQuantity,
  readMeasure,
  readSizeAfterCount,
  readSizedHead,
  takeEquivalents,
} from './measures.js'
import {
  CONTAINER_UNITS,
  isFoodNamePrefix,
  isMassOrVolume,
  matchLeadingUnit,
  SELF_NAMING_UNITS,
  toUnit,
  UNITS,
  type UnitDef,
  type UnitMatch,
} from './units.js'
import {
  dedupe,
  extractDescriptors,
  isExcludedEarlyCommaSegment,
  isOnlyAdjectives,
  joinHyphenatedDescriptors,
  preparationFromComment,
  SIZE_WORDS,
  stripTrailingPurpose,
} from './descriptors.js'
import type { ParsedIngredientV2 } from './types.js'

// Upper bound on the text we run regexes over. Real ingredient strings are well
// under this; the cap defends the pipeline against pathological inputs (e.g. an
// unbalanced-paren O(n^2) case) while `original` still preserves the full input.
const MAX_PARSE_LEN = 1000

// Informal units are derived from the registry (single source of truth).
const INFORMAL_DEFS = UNITS.filter(u => u.type === 'informal')
const INFORMAL_RE = new RegExp(
  `^(?:an?\\s+)?(?!drizzle\\s+with\\b)(${INFORMAL_DEFS.map(u => u.name).join('|')})\\b(?:\\s+of\\b)?\\s*(.*)$`,
  'i'
)

// Strip pasted list markers (bullets, checkboxes) and leading zero-width
// characters. Dash bullets (-, en-dash, em-dash) require following whitespace
// so "-2 cups" remains a negative number per DESIGN.md.
const LEADING_ZW_WS_RE = /^[\s\u200B-\u200D\u2060\uFEFF]+/
const LEADING_BULLET_RE = /^(?:[-–—]\s+|[•·▪◦]\s*|\*(?!\*)\s*)/
const LEADING_CHECKBOX_RE = /^(?:[▢☐☑□]|\[[ \t]{0,2}[xX]?[ \t]{0,2}\])\s*/

function stripListPrefix(s: string): string {
  let out = s.replace(LEADING_ZW_WS_RE, '')
  const b = out.match(LEADING_BULLET_RE)
  if (b) out = out.slice(b[0].length).replace(LEADING_ZW_WS_RE, '')
  const cb = out.match(LEADING_CHECKBOX_RE)
  if (cb) out = out.slice(cb[0].length).replace(LEADING_ZW_WS_RE, '')
  return out
}

// Words allowed to trail a container measure inside a parenthetical. "each"
// and "total" are how authors write the multiplier: "each" is per container,
// "total" covers all of them. Anything else means the parenthetical is prose,
// not a measure, so it is ignored.
const MEASURE_TRAILERS = new Set(['', 'each', 'total'])

const CONTAINER_DEFS = UNITS.filter(u => CONTAINER_UNITS.has(u.name))

/**
 * Read a mass or volume measure from a parenthetical: "15 oz", "14.5-ounce",
 * "13.5-fl-oz", "14.5 oz / 411g", "about 14.5 oz each", "15 ounce can".
 * Returns null when the text is not a clean measure.
 *
 * `container` is set when the container word sits INSIDE the parens, as in
 * "1 (15 ounce can) black beans". There the head has no unit at all, so the
 * caller adopts this one.
 */
function parseContainerMeasure(
  text: string
): { value: number; def: UnitDef; container: UnitDef | null; total: boolean } | null {
  const m = readMeasure(text, true)
  if (!m || !isMassOrVolume(m.def)) return null
  const value = m.quantity.value!
  if (!(value > 0)) return null
  const { rest } = takeEquivalents(m.rest, m.def, true)

  const trailer = rest.toLowerCase()
  if (MEASURE_TRAILERS.has(trailer)) {
    return { value, def: m.def, container: null, total: trailer === 'total' }
  }
  const container = CONTAINER_DEFS.find(
    u => u.name === trailer || u.plural === trailer || u.aliases.includes(trailer)
  )
  return container ? { value, def: m.def, container, total: false } : null
}

const SIZE_PREFIX_RE = new RegExp(`^(${SIZE_WORDS.join('|')})\\s+`, 'i')

/**
 * Match a unit at the start of `text`, also past one size word: "large can",
 * "small cloves". The size word is skipped only when a unit follows it, so
 * "large eggs" still reaches the name and its descriptor list.
 */
function matchUnitAfterSize(
  text: string,
  afterNumber: boolean
): (UnitMatch & { size: string | null }) | null {
  const size = matchLeadingUnit(text, afterNumber) ? null : text.match(SIZE_PREFIX_RE)
  // A size word sits between the number and the unit, so "1 large c" isn't a cup.
  const m = size
    ? matchLeadingUnit(text.slice(size[0].length))
    : matchLeadingUnit(text, afterNumber)
  if (!m) return null
  // "1 cup/240ml water" has a unit, "1 can/2 whatever" doesn't
  if (m.attachedSlash && !readMeasure(m.rest.slice(1))) return null
  return { ...m, size: size ? size[1].toLowerCase() : null }
}

/**
 * Drop the commas around an added amount, before the first-comma split sends
 * the food into `comment`:
 *   "1/2 cup, plus 2 tablespoons, yogurt" -> "1/2 cup plus 2 tablespoons yogurt"
 */
function joinAddedAmount(text: string): string {
  const firstComma = firstSplitComma(text)
  if (firstComma === -1) return text
  const before = text.slice(0, firstComma)
  const after = text.slice(firstComma + 1).trim()
  const plus = after.match(/^(?:plus\b|\+)\s*/i)
  const first = plus && readMeasure(before)
  if (!plus || !first || first.rest || !isMassOrVolume(first.def)) return text

  const nextComma = firstSplitComma(after)
  const amount = nextComma === -1 ? after : after.slice(0, nextComma)
  const second = readMeasure(amount.slice(plus[0].length))
  if (!second || second.def.type !== first.def.type) return text
  if (nextComma === -1) return `${before} ${amount}`

  const more = after.slice(nextComma + 1).trim()
  const foodFollows = second.rest === '' && !isExcludedEarlyCommaSegment(more.split(',')[0])
  return `${before} ${amount}${foodFollows ? ' ' : ', '}${more}`
}

interface HeadParseResult {
  formPrep: string[]
  quantity: ParsedIngredientV2['quantity']
  unitDef: UnitDef | null
  unitSize: string | null // a size word read off the front of the unit ("1 large can")
  containerSize: ParsedIngredientV2['containerSize']
  lifted: string[] // sizes and second measures taken out of the name
  split: { name: string; descriptors: string[]; preparation: string[] }
}

/** Parse the part before the comment: amount, unit, size, and name. */
function parseHead(rawHead: string): HeadParseResult {
  let head = rawHead.trim()
  const formPrep: string[] = []

  // 4. inverted form: "juice of 1 lemon" -> form "juice", remainder "1 lemon"
  const inverted = head.match(/^(juice|zest|rind|peel)\s+of\s+(.+)$/i)
  if (inverted) {
    formPrep.push(inverted[1].toLowerCase())
    head = inverted[2].trim()
  }

  // 5. informal unit ("a pinch of salt", "handful spinach"), a size ("15-ounce
  //    can beans"), or a quantity and unit.
  let quantity = makeQuantity(null)
  let unitDef: UnitDef | null = null
  let unitSize: string | null = null
  let containerSize: ParsedIngredientV2['containerSize'] = null
  const lifted: string[] = []
  let rest: string

  const informal = isFoodNamePrefix(head) ? null : head.match(INFORMAL_RE)
  let sized = informal ? null : readSizedHead(head)
  if (informal) {
    quantity = makeQuantity(1)
    unitDef = INFORMAL_DEFS.find(u => u.name === informal[1].toLowerCase()) ?? null
    rest = informal[2].trim()
  } else {
    const q = parseQuantity(head)
    quantity = {
      value: q.value,
      min: q.min,
      max: q.max,
      isRange: q.isRange,
      isApproximate: q.isApproximate,
    }
    rest = q.rest
    let unit = sized ? null : matchUnitAfterSize(rest, q.value !== null)
    if (!sized && !unit && q.value !== null) sized = readSizeAfterCount(quantity, rest)
    // leading indefinite article before a unit ("a cup of sugar",
    // "a tablespoon of oil") -> treat as quantity 1, like "a pinch".
    if (!unit && q.value === null) {
      const article = rest.match(/^an?\s+/i)
      unit = article ? matchUnitAfterSize(rest.slice(article[0].length), false) : null
      if (unit) quantity = makeQuantity(1)
    }

    if (sized) {
      quantity = sized.quantity
      unitDef = sized.unitDef
      containerSize = sized.containerSize
      if (sized.comment) lifted.push(sized.comment)
      rest = sized.rest
    } else if (unit) {
      unitDef = unit.def
      unitSize = unit.size
      rest = unit.rest
      // "15 oz can beans": the measure is the can's. A plural would leave the
      // count unknown, and "1 1/4 ounce package" could be one of 1/4 ounce.
      const isPlural = (m: UnitMatch) => /s\.?$/i.test(m.matched)
      const container = isMassOrVolume(unit.def) ? matchLeadingUnit(rest) : null
      if (
        container?.rest &&
        CONTAINER_UNITS.has(container.def.name) &&
        !isPlural(unit) &&
        !isPlural(container) &&
        q.value! > 0 &&
        !q.isRange &&
        !/^1\s+\d+\//.test(head)
      ) {
        lifted.push(head.slice(0, head.length - rest.length).trim())
        containerSize = { value: q.value!, unit: toUnit(unit.def)! }
        quantity = makeQuantity(1, 1, q.isApproximate)
        unitDef = container.def
        rest = container.rest
      }
    }
  }

  // 5a. amounts and second measures right after the first: "1 cup plus 2
  //     tablespoons butter", "1 cup/240ml water", "1 1/2 cups/300 g plus 1 tsp".
  const amountAt = lifted.length
  if (unitDef) {
    const added = addAmounts(quantity, unitDef, rest)
    const equivalents = takeEquivalents(added.rest, unitDef)
    const more = addAmounts(added.quantity, unitDef, equivalents.rest)
    // A sum keeps its wording in the comment, since "1 1/16 cups" is no use to a cook.
    if (more.quantity !== quantity) lifted.push(head.slice(0, head.length - more.rest.length).trim())
    else if (equivalents.raws.length) lifted.push(equivalents.raws.join(' / '))
    quantity = more.quantity
    rest = more.rest
  }

  // drop a connective "of" left after a real unit ("liter of milk" -> "milk")
  let nameText = rest.replace(/^of\s+/i, '')

  // 5b. the same two at the end of the name: "1 cup milk plus 2 tablespoons",
  //     "3 cups flour/450 grams".
  if (unitDef) {
    for (const m of nameText.matchAll(/ (?:plus|\+)(?= )/gi)) {
      const added = addAmounts(quantity, unitDef, nameText.slice(m.index + 1))
      if (added.rest === '') {
        quantity = added.quantity
        const first = head.slice(0, head.length - rest.length).trim()
        lifted.splice(amountAt, 1, `${first}${nameText.slice(m.index)}`)
        nameText = nameText.slice(0, m.index).trim()
        break
      }
    }
    const slashAt = Math.max(nameText.lastIndexOf('/'), nameText.lastIndexOf('|'))
    const before = nameText.slice(0, Math.max(slashAt, 0)).trim()
    if (/[a-z]$/i.test(before)) {
      const { raws, rest: tail } = takeEquivalents(nameText.slice(slashAt), unitDef)
      if (raws.length && tail === '') {
        lifted.push(...raws)
        nameText = before
      }
    }
  }

  const split = extractDescriptors(nameText.replace(/\s{2,}/g, ' ').trim())
  return { formPrep, quantity, unitDef, unitSize, containerSize, lifted, split }
}

export function parse(input: unknown): ParsedIngredientV2 {
  if (typeof input !== 'string') {
    throw new TypeError('parse expects a string input')
  }
  const original = input

  // 1. normalize: unicode fractions -> ascii, strip list prefix, length-bound.
  //    Keep original case until unit matching finishes so "T" (tablespoon) and
  //    "t" (teaspoon) stay distinct.
  let working = convertFractions(input.slice(0, MAX_PARSE_LEN * 2))
  working = stripListPrefix(working).slice(0, MAX_PARSE_LEN)

  // 2. structural pre-processing (must run before comma split)
  working = joinHyphenatedDescriptors(working)

  // 3. comment = every parenthetical's content + text after the first comma.
  //    Only touch parens when a closing paren exists; an unbalanced "((((" is
  //    otherwise an O(n^2) regex trap.
  const rawParens: string[] = []
  let noParen = working
  if (working.includes('(') && working.includes(')')) {
    for (const m of working.matchAll(/\(([^)]*)\)/g)) {
      const c = m[1].trim()
      if (c) rawParens.push(c)
    }
    noParen = working.replace(/\([^)]*\)/g, ' ').replace(/\s{2,}/g, ' ').trim()
  }

  // 3a. trailing purpose phrase. Stripped after the parens come out, so
  //     "salt to taste (optional)" still ends in the phrase, and also read from
  //     inside a parenthetical, as in "salt (to taste)". The text outside the
  //     parens wins when both carry one.
  const purposeSplit = stripTrailingPurpose(noParen)
  noParen = purposeSplit.text
  let purpose = purposeSplit.purpose
  const parenContents: string[] = []
  for (const c of rawParens) {
    // the leading space lets the phrase match when it is the whole content
    const inner = stripTrailingPurpose(' ' + c)
    if (inner.purpose) purpose ??= inner.purpose
    const kept = inner.text.trim()
    if (kept) parenContents.push(kept)
  }

  // 3b. join comma-delimited added amounts ("1/2 cup, plus 2 tablespoons, yogurt")
  //     before the first-comma split sends the food name into `comment`.
  noParen = joinAddedAmount(noParen)

  let head = noParen
  let afterComma = ''
  // a comma inside "1,000" is part of the number, not the start of a comment
  const commaIdx = firstSplitComma(noParen)
  if (commaIdx !== -1) {
    head = noParen.slice(0, commaIdx).trim()
    afterComma = noParen.slice(commaIdx + 1).replace(/^[,\s]+/, '').trim()
  }

  // 4-5. Parse head (inverted form, informal/quantity, sizes, unit, added
  //      amounts, dual measures, descriptor split).
  let parsed = parseHead(head)

  // 5g. Early comma recovery: when the text before the first comma leaves an
  //     empty name or only non-food adjectives ("2 large, ripe bananas, mashed",
  //     "2 cups cold, unsalted butter, cubed"), join the next comma segment if
  //     it is not prep-only, an alternative, an amount, or a note. Commit only
  //     when joining actually yields a food noun.
  const isSelfNaming = !!parsed.unitDef && SELF_NAMING_UNITS.has(parsed.unitDef.name)
  if (
    afterComma &&
    !isSelfNaming &&
    (parsed.split.name === '' || isOnlyAdjectives(parsed.split.name))
  ) {
    let candHead = head
    let candAfter = afterComma
    let candParsed = parsed

    for (let i = 0; i < 4 && candAfter; i++) {
      const nextComma = firstSplitComma(candAfter)
      const seg = (nextComma === -1 ? candAfter : candAfter.slice(0, nextComma)).trim()
      const restAfter =
        nextComma === -1 ? '' : candAfter.slice(nextComma + 1).replace(/^[,\s]+/, '').trim()

      if (isExcludedEarlyCommaSegment(seg)) break

      candHead = `${candHead} ${seg}`.trim()
      candAfter = restAfter
      candParsed = parseHead(candHead)

      if (candParsed.split.name !== '' && !isOnlyAdjectives(candParsed.split.name)) {
        head = candHead
        afterComma = candAfter
        parsed = candParsed
        break
      }
    }
  }

  // Assemble comment: lifted sizes/second measures come first, followed by
  // comma comment (separated by ", " when both are present) and parens.
  // When nothing was lifted, the layout matches existing output exactly.
  const commentParts: string[] = []
  const liftedText = parsed.lifted.join(' ')
  if (liftedText && afterComma) {
    commentParts.push(`${liftedText}, ${afterComma}`)
  } else if (liftedText) {
    commentParts.push(liftedText)
  } else if (afterComma) {
    commentParts.push(afterComma)
  }
  commentParts.push(...parenContents)
  // lowercasing would turn "1 T" into a teaspoon
  const comment = commentParts.join(' ').trim().replace(/(\d\s*)T(?![\w-])/g, '$1tbsp').toLowerCase() || null

  let unitDef = parsed.unitDef
  let containerSize = parsed.containerSize

  // 5h. container-size lift from parens (when not already lifted from head).
  const unitIsContainer = !!unitDef && CONTAINER_UNITS.has(unitDef.name)
  if (!containerSize && (unitIsContainer || !unitDef)) {
    for (const paren of parenContents) {
      const measure = parseContainerMeasure(paren)
      if (!measure) continue
      let perContainer = measure.value
      if (measure.total) {
        const count = parsed.quantity.value
        if (parsed.quantity.isRange || count === null || !(count > 0)) continue
        perContainer = measure.value / count
      }
      if (!unitIsContainer) {
        if (!measure.container) continue
        unitDef = measure.container
      }
      containerSize = { value: perContainer, unit: toUnit(measure.def)! }
      break
    }
  }

  // 6. ingredient name + structured descriptors / preparation
  const split = parsed.split
  // a self-naming unit ("2 bay leaves") IS the ingredient when nothing else remains
  if (!split.name && unitDef && SELF_NAMING_UNITS.has(unitDef.name)) {
    split.name = unitDef.name
  }
  const preparation = dedupe([
    ...parsed.formPrep,
    ...split.preparation,
    ...preparationFromComment(comment),
  ])

  return {
    quantity: parsed.quantity,
    unit: toUnit(unitDef),
    ingredient: {
      name: split.name,
      descriptors: dedupe([...(parsed.unitSize ? [parsed.unitSize] : []), ...split.descriptors]),
      preparation,
    },
    containerSize,
    purpose,
    comment,
    original,
  }
}
