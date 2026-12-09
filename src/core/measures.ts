// Reading amounts: a measure ("2 tablespoons"), amounts added to one ("plus 2
// tablespoons"), the same amount said twice ("/ 240 ml"), and a size in front
// of the food ("15-ounce can", "1/4-inch slices").

import { parseQuantity, readNumber, type QuantityResult } from './quantity.js'
import {
  CONTAINER_UNITS,
  convertSameType,
  isMassOrVolume,
  matchLeadingUnit,
  toUnit,
  unitBaseSize,
  type UnitDef,
} from './units.js'
import type { ParsedIngredientV2 } from './types.js'

type Quantity = ParsedIngredientV2['quantity']

export const makeQuantity = (
  value: number | null,
  max: number | null = value,
  isApproximate = false
): Quantity => ({ value, min: value, max, isRange: max !== value, isApproximate })

// "13.5-fl-oz": the hyphen inside the unit. Swapped for a space, so lengths hold.
const splitFluidOunce = (s: string) => s.replace(/^(fl\.?|fluid)-(?=o)/i, '$1 ')

export interface Measure {
  quantity: QuantityResult
  def: UnitDef
  raw: string
  rest: string
}

/** A number and its unit at the start of `text`. `hyphen` also takes "15-oz". */
export function readMeasure(text: string, hyphen = false): Measure | null {
  const t = text.trim()
  const quantity = parseQuantity(t)
  if (quantity.value === null) return null
  const unitText =
    hyphen && quantity.rest.startsWith('-') ? splitFluidOunce(quantity.rest.slice(1)) : quantity.rest
  const unit = matchLeadingUnit(unitText, true)
  if (!unit) return null
  const raw = t.slice(0, t.length - unit.rest.length).trim()
  return { quantity, def: unit.def, raw, rest: unit.rest }
}

const CONNECTOR_RE = /^(?:plus\b|\+|and\b)\s*/i

/**
 * Add up the amounts at the start of `text` into `quantity`, in its own unit:
 * "plus 2 tablespoons butter" after 1 cup gives 1.125 cups and "butter".
 */
export function addAmounts(
  quantity: Quantity,
  def: UnitDef,
  text: string,
  allowConnector = true
): { quantity: Quantity; rest: string } {
  let rest = text
  while (isMassOrVolume(def) && quantity.min !== null && quantity.max !== null) {
    const connector = allowConnector ? rest.match(CONNECTOR_RE) : null
    if (!connector && !/^\d/.test(rest)) break
    const added = readMeasure(connector ? rest.slice(connector[0].length) : rest)
    if (!added) break
    const { min, max, isRange } = added.quantity
    const addMin = convertSameType(min!, added.def, def)
    const addMax = convertSameType(max!, added.def, def)
    if (addMin === null || addMax === null) break
    // With no word between them, only a smaller unit adds on: "1 pound 2 ounces".
    if (!connector && (isRange || unitBaseSize(added.def)! >= unitBaseSize(def)!)) break
    quantity = {
      ...quantity,
      value: quantity.min + addMin,
      min: quantity.min + addMin,
      max: quantity.max + addMax,
      isRange: quantity.isRange || isRange,
      isApproximate: quantity.isApproximate || added.quantity.isApproximate,
    }
    rest = added.rest
  }
  return { quantity, rest }
}

/**
 * Take the second measures off the start of `text`: "/ 120g / 4 oz flour"
 * gives ["120g", "4 oz"] and "flour".
 */
export function takeEquivalents(
  text: string,
  main: UnitDef,
  hyphen = false
): { raws: string[]; rest: string } {
  const raws: string[] = []
  let rest = text
  for (;;) {
    const slash = rest.match(/^\s*[/|]\s*/)
    const body = slash ? rest.slice(slash[0].length) : ''
    const measure = slash ? readMeasure(body, hyphen) : null
    if (!measure) return { raws, rest }
    // "320 g / 2 cups plus 1 tablespoon": the tablespoon belongs to the cups.
    // "1 cup / 240 ml plus 1 tablespoon" could go to either, so the main one gets it.
    const tail = addAmounts(
      measure.quantity,
      measure.def,
      measure.rest,
      measure.def.type !== main.type
    )
    raws.push(body.slice(0, body.length - tail.rest.length).trim())
    rest = tail.rest
  }
}

// Lengths only ever describe a size, so they stay out of the unit registry.
const LENGTH = 'centimet(?:er|re)s?|millimet(?:er|re)s?|inch(?:es)?|in\\.|feet|foot|cm|mm|ft'
const LENGTH_TAIL = '(?:(?:-|\\s+)(?:thick|long|wide))?(?=[\\s/|]|$)'
const LENGTH_RE = new RegExp(`^(?:${LENGTH})${LENGTH_TAIL}`, 'i')
// Bare "in" is a preposition unless a hyphen ties it to the number ("2-in").
const HYPHEN_LENGTH_RE = new RegExp(`^(?:${LENGTH}|in)${LENGTH_TAIL}`, 'i')

// "10- to 12-pound", "2 to 3-inch", "14-16-ounce"
const SIZE_RANGE_RE = /^(?:\s*-\s*(?:to|or)\s+|\s+(?:to|or)\s+|\s*[-–—]\s*)/i

interface Size {
  value: number
  max: number | null // the top of a range
  def: UnitDef | null // null for a length
  raw: string
  rest: string
}

/** A size at the start of `text`: "15-oz can", "3-inch piece", "28 oz can". */
function readSize(text: string, hyphenOnly: boolean): Size | null {
  const first = readNumber(text)
  if (!first || first.value <= 0) return null
  let at = first.len
  let max: number | null = null

  const sep = text.slice(at).match(SIZE_RANGE_RE)
  if (sep) {
    const second = readNumber(text.slice(at + sep[0].length))
    const end = second ? at + sep[0].length + second.len : 0
    if (second && text[end] === '-') {
      // "16- to 9-pound" is a typo, so keep the first number and drop the range.
      if (second.value > first.value) max = second.value
      at = end
    }
  }

  const hyphen = text.slice(at).match(/^\s?-/)
  if (!hyphen && hyphenOnly) return null
  const unitText = hyphen
    ? splitFluidOunce(text.slice(at + hyphen[0].length))
    : text.slice(at).trimStart()

  let def: UnitDef | null = null
  let rest: string
  const length = unitText.match(hyphen ? HYPHEN_LENGTH_RE : LENGTH_RE)
  if (length) {
    rest = unitText.slice(length[0].length).trim()
  } else {
    const unit = matchLeadingUnit(unitText, true)
    if (!unit || !isMassOrVolume(unit.def)) return null
    def = unit.def
    rest = unit.rest
  }
  if (!rest) return null
  return { value: first.value, max, def, raw: text.slice(0, text.length - rest.length).trim(), rest }
}

const NOUN_STOP_RE = /^(?:of|with|from|in|for|to|on|or|and)$/

/** True when the food after a size is plural: "slices bread", "salmon steaks". */
function startsPlural(text: string): boolean {
  const unit = matchLeadingUnit(text)
  if (unit) return /s\.?$/i.test(unit.matched)
  const words = text.toLowerCase().split(/\s+/)
  const stop = words.findIndex(w => NOUN_STOP_RE.test(w))
  return words
    .slice(0, stop === -1 ? 4 : Math.min(stop, 4))
    .some(w => /[a-z]{2}s$/.test(w) && !/(?:ss|us|is|os)$/.test(w))
}

export interface SizedHead {
  quantity: Quantity
  unitDef: UnitDef | null
  containerSize: ParsedIngredientV2['containerSize']
  comment: string | null
  rest: string
}

/** `quantity` of something that comes in this size, like 2 of "8-oz packages". */
function withSize(quantity: Quantity, size: Size): SizedHead {
  const unit = matchLeadingUnit(size.rest)
  const counted = unit && !isMassOrVolume(unit.def) ? unit : null
  const isContainer = !!counted && CONTAINER_UNITS.has(counted.def.name)
  return {
    quantity,
    unitDef: counted?.def ?? null,
    containerSize: isContainer && size.def ? { value: size.value, unit: toUnit(size.def)! } : null,
    comment: size.raw,
    rest: counted?.rest ?? size.rest,
  }
}

/** A count already read, then a size: the "15-oz can beans" of "1 15-oz can beans". */
export function readSizeAfterCount(quantity: Quantity, text: string): SizedHead | null {
  const size = readSize(text, false)
  return size && withSize(quantity, size)
}

const APPROX_RE = /^(?:about|approximately|approx\.?|around|roughly)\s+/i
// "16 1/4-inch", "6 to 8 3/4-inch": a count, or the whole part of a mixed size
const COUNT_THEN_FRACTION_RE = /^(\d+)(?:(?:\s*[-–—]\s*|\s+(?:to|or)\s+)(\d+))?\s+(?=\d+\/\d+\s?-)/i

/**
 * A line that opens with a hyphenated size. Whether the first number counts
 * things or measures them depends on what follows:
 *
 *   "16 1/4-inch slices bread"  16 slices, since the noun is plural
 *   "1 1/2-inch piece ginger"   1 piece; the size could be 1 1/2 or 1/2
 *   "15-ounce can beans"        1 can of 15 oz
 *   "12-pound turkey"           12 pounds of turkey
 */
export function readSizedHead(head: string): SizedHead | null {
  if (!head.includes('-')) return null
  const approx = head.match(APPROX_RE)
  const text = approx ? head.slice(approx[0].length) : head
  const isApprox = approx !== null

  const counted = text.match(COUNT_THEN_FRACTION_RE)
  let fraction = counted && readSize(text.slice(counted[0].length), true)
  // "3-13 1/2-ounce cans" isn't 3 to 13 of anything. The pair rule below reads it.
  if (counted && fraction?.def && /^\d+-\d/.test(counted[0])) fraction = null
  // A proper fraction only: "2 5/4-inch" isn't a way anyone writes a size.
  if (counted && fraction && fraction.value < 1) {
    const low = parseInt(counted[1], 10)
    const high = counted[2] ? parseInt(counted[2], 10) : low
    const plural = startsPlural(fraction.rest)
    if (plural && high > 1 && high >= low) {
      return withSize(makeQuantity(low, high, isApprox), fraction)
    }
    // A weight is left to the rules below: "1 1/2-pound ground beef" is 1 1/2 pounds.
    const noun = matchLeadingUnit(fraction.rest)
    const isWeight = fraction.def && !(noun && CONTAINER_UNITS.has(noun.def.name))
    if (!plural && high === 1 && low === 1 && !isWeight) {
      const raw = `${counted[0].trim()} ${fraction.raw}`
      const one = withSize(makeQuantity(1, 1, isApprox), { ...fraction, raw })
      return { ...one, containerSize: null }
    }
  }

  const size = readSize(text, true)
  if (!size) return null
  const unit = matchLeadingUnit(size.rest)
  const isContainer = !!unit && CONTAINER_UNITS.has(unit.def.name)

  if (size.def && !isContainer) {
    return {
      quantity: makeQuantity(size.value, size.max ?? size.value, isApprox),
      unitDef: size.def,
      containerSize: null,
      comment: null,
      rest: size.rest,
    }
  }

  // "2-16-ounce cans" is two cans. "14-16-ounce can" is a can of 14 to 16.
  const pair = text.match(/^(\d+)-(?=\d)/)
  if (isContainer && pair && size.max !== null && size.max > size.value * 1.5) {
    const raw = size.raw.slice(pair[0].length)
    return withSize(makeQuantity(size.value, size.value, isApprox), { ...size, value: size.max, raw })
  }

  return withSize(startsPlural(size.rest) ? makeQuantity(null) : makeQuantity(1, 1, isApprox), size)
}
