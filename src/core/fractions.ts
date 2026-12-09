// Unicode → ASCII fraction conversion.
//
// Ported verbatim from v1 (it already handles the digit-adjacent case, e.g.
// "2½" → "2 1/2", despite the v1 CLAUDE.md describing that as a known bug).
// Kept as its own module so the unit registry / quantity parser stay clean.

// U+00BC..U+00BE: ¼ ½ ¾
const FRAC_LATIN = ['1/4', '1/2', '3/4']

// U+2150..U+215E: ⅐ ⅑ ⅒ ⅓ ⅔ ⅕ ⅖ ⅗ ⅘ ⅙ ⅚ ⅛ ⅜ ⅝ ⅞
const FRAC_NUM = [
  '1/7',  // 0x2150 ⅐
  '1/9',  // 0x2151 ⅑
  '1/10', // 0x2152 ⅒
  '1/3',  // 0x2153 ⅓
  '2/3',  // 0x2154 ⅔
  '1/5',  // 0x2155 ⅕
  '2/5',  // 0x2156 ⅖
  '3/5',  // 0x2157 ⅗
  '4/5',  // 0x2158 ⅘
  '1/6',  // 0x2159 ⅙
  '5/6',  // 0x215A ⅚
  '1/8',  // 0x215B ⅛
  '3/8',  // 0x215C ⅜
  '5/8',  // 0x215D ⅝
  '7/8',  // 0x215E ⅞
]

export const convertFractions = (str: string): string => {
  const len = str.length
  let out = ''
  let last = 0
  for (let i = 0; i < len; i++) {
    const c = str.charCodeAt(i)
    if (c >= 0xbc && (c <= 0xbe || (c >= 0x2150 && c <= 0x215e))) {
      const value = c <= 0xbe ? FRAC_LATIN[c - 0xbc] : FRAC_NUM[c - 0x2150]
      if (i > last) out += str.slice(last, i)
      // After a digit ("2½" → "2 1/2") or another fraction ("¼½" → "1/4 1/2").
      if (i > 0) {
        const prev = str.charCodeAt(i - 1)
        if ((prev >= 48 && prev <= 57) || (i === last && last > 0)) out += ' '
      }
      out += value
      last = i + 1
    }
  }
  if (last === 0) return str
  if (last < len) out += str.slice(last)
  return out
}
