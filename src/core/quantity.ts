// Quantity / range extraction from the start of an ingredient string.
//
// One generic "read a number token" primitive (mixed / fraction / decimal /
// integer) is reused for both ends of a range, so a mixed-number low bound like
// "1 1/2-2" parses correctly instead of leaking "-2 ..." into the name.

export interface QuantityResult {
  value: number | null // primary value (min of a range); null when absent
  min: number | null
  max: number | null
  isRange: boolean
  isApproximate: boolean
  rest: string // text after the consumed quantity
}

// A number written with comma thousands separators: 1 to 3 digits, then one or
// more groups of exactly 3. English only, so "1,500" is fifteen hundred.
const GROUPED_NUMBER = '\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?'
const THOUSANDS_RE = new RegExp(`^(${GROUPED_NUMBER})(?!\\d|,\\d)`)
const GROUPED_ANYWHERE_RE = new RegExp(`(?<![\\d.,])${GROUPED_NUMBER}(?!\\d|,\\d)`, 'g')

/**
 * Index of the first comma that separates text, skipping the commas inside a
 * grouped number like "1,000". Returns -1 when there is none.
 */
export function firstSplitComma(text: string): number {
  const masked = text.replace(GROUPED_ANYWHERE_RE, n => n.replace(/,/g, ' '))
  return masked.indexOf(',')
}

/** safe fraction eval: "1/2" -> 0.5, "1/0" -> 0 */
function evalFraction(numerator: number, denominator: number): number {
  if (denominator === 0) return 0
  return numerator / denominator
}

/** Read one numeric token at the start: mixed number, fraction, or decimal/int. */
export function readNumber(s: string): { value: number; len: number } | null {
  // A value that overflows to Infinity (e.g. a 309+ digit token) is not a usable
  // quantity -> return null so it degrades to "no quantity" rather than Infinity.
  const mk = (value: number, len: number) =>
    Number.isFinite(value) ? { value, len } : null

  let m = s.match(/^(\d+)\s+(\d+)\/(\d+)/) // mixed number: "1 1/2"
  if (m) {
    return mk(parseInt(m[1], 10) + evalFraction(parseInt(m[2], 10), parseInt(m[3], 10)), m[0].length)
  }
  // "1 and 1/2" mixed number: whole >= 1 + "and" + proper fraction
  m = s.match(/^(\d+)\s+and\s+(\d+)\/(\d+)/i)
  if (m) {
    const whole = parseInt(m[1], 10)
    const num = parseInt(m[2], 10)
    const den = parseInt(m[3], 10)
    if (whole >= 1 && den > 0 && num < den) {
      return mk(whole + num / den, m[0].length)
    }
  }
  // hyphenated mixed number: "1-1/2". Read as one and a half, not a range
  // from 1 down to 1/2. Only a whole number of at least 1 followed by a
  // proper fraction qualifies, since that range would always descend.
  m = s.match(/^(\d+)-(\d+)\/(\d+)/)
  if (m) {
    const whole = parseInt(m[1], 10)
    const num = parseInt(m[2], 10)
    const den = parseInt(m[3], 10)
    if (whole >= 1 && den > 0 && num < den) {
      return mk(whole + num / den, m[0].length)
    }
  }
  m = s.match(/^(\d+)\/(\d+)/) // fraction: "1/2", "1/0"
  if (m) {
    return mk(evalFraction(parseInt(m[1], 10), parseInt(m[2], 10)), m[0].length)
  }
  m = s.match(THOUSANDS_RE) // thousands separators: "1,000", "1,500.5"
  if (m) return mk(parseFloat(m[1].replace(/,/g, '')), m[0].length)
  m = s.match(/^(\d*\.\d+|\d+)/) // decimal or integer, incl. leading-dot ".5"
  if (m) return mk(parseFloat(m[1]), m[0].length)
  return null
}

export function parseQuantity(input: string): QuantityResult {
  let rest = input.trim()
  let isApproximate = false

  // leading approximation qualifiers ("about 1 cup", "roughly 2 tbsp")
  const approx = rest.match(/^(about|approximately|approx\.?|around|roughly)\s+/i)
  if (approx) {
    isApproximate = true
    rest = rest.slice(approx[0].length)
  }

  const first = readNumber(rest)
  if (!first) {
    // No number -> an "about"/"roughly" qualifier has nothing to approximate.
    return { value: null, min: null, max: null, isRange: false, isApproximate: false, rest }
  }
  const after = rest.slice(first.len)

  // range separator: hyphen / en/em dash, " to ", or " or " followed by a 2nd number.
  // "or" only counts as a range when the second number is strictly larger.
  const sep = after.match(/^(?:\s*(?:[-–—]|to\b)|\s+(or)\b)\s*/i)
  if (sep) {
    const isOr = Boolean(sep[1])
    const second = readNumber(after.slice(sep[0].length))
    if (second && (!isOr || second.value > first.value)) {
      return {
        value: first.value,
        min: first.value,
        max: second.value,
        isRange: true,
        isApproximate,
        rest: after.slice(sep[0].length + second.len).trim(),
      }
    }
  }

  return {
    value: first.value,
    min: first.value,
    max: first.value,
    isRange: false,
    isApproximate,
    rest: after.trim(),
  }
}
