// Enrichment orchestration.
//
// Architecture (DESIGN §6): the client never holds a provider API key. It talks
// to a proxy that holds the key, hits the provider, and caches per-name results.
// The proxy is reached through an injectable `Transport` (fetch-compatible) so
// the whole flow is unit-testable with a fake — no live server needed.

import type { ParsedIngredientV2 } from '../core/types.js'
import { calculatePrice, type ToGrams } from './price.js'
import { lookupDensity, makeDensityToGrams } from './volume.js'
import { buildImageUrl } from './spoonacular.js'
import { freePrice, isFreeIngredient, isNegligibleAmount } from './free.js'
import type {
  IngredientData,
  IngredientProvider,
  ImageSize,
  NeutralIngredient,
} from './types.js'

const DEFAULT_SERVER_URL =
  'https://ingredient-parser-service-production-2635.up.railway.app'

export interface TransportResponse {
  ok: boolean
  status: number
  json(): Promise<unknown>
}
/**
 * A fetch-compatible transport. `init.signal` aborts when a lookup passes its
 * deadline; a transport that ignores it still gets rejected on time, it just
 * can't cancel the request underneath.
 */
export type Transport = (
  url: string,
  init?: { signal?: AbortSignal }
) => Promise<TransportResponse>

/** Raised for transport/proxy failures (distinct from a clean "not found"). */
export class EnrichError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message)
    this.name = 'EnrichError'
  }
}

export interface EnricherOptions {
  serverUrl?: string
  transport?: Transport
  imageSize?: ImageSize
  includeNutrition?: boolean
  includeRaw?: boolean
  /**
   * Deadline for one proxy lookup, request and body read together, in
   * milliseconds. Each name fallback is its own lookup with its own deadline.
   * Default: 10000. Set 0 to wait as long as the transport does.
   */
  timeoutMs?: number
  /** override the unit→grams converter (defaults to mass-only) */
  toGrams?: ToGrams
  /**
   * On a lookup miss, retry with progressively shorter names by dropping leading
   * modifier words ("boneless chicken breast" → "chicken breast" → "breast").
   * The real proxy is an exact-match cache, so richer parsed names miss without
   * this. Default: true. Set false to look up only the exact parsed name.
   */
  nameFallbacks?: boolean
}

// Cap the fallback attempts so a pathologically long name can't fan out into
// many sequential lookups. Real ingredient names are ≤4 words.
const MAX_NAME_CANDIDATES = 4

const DEFAULT_TIMEOUT_MS = 10_000

/**
 * Lookup candidates from most- to least-specific: the full name, then the same
 * with each leading word dropped. English head nouns trail ("olive oil" → "oil"),
 * so dropping from the front preserves the most meaningful remainder.
 */
export function nameCandidates(name: string): string[] {
  const words = name.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean)
  if (words.length === 0) return []
  const out: string[] = []
  for (let i = 0; i < words.length && out.length < MAX_NAME_CANDIDATES; i++) {
    out.push(words.slice(i).join(' '))
  }
  return out
}

// A transport can reject with anything, including null.
const errorMessage = (err: unknown): string =>
  err instanceof Error ? err.message : String(err)

const defaultTransport: Transport = (url, init) =>
  (globalThis as unknown as { fetch: Transport }).fetch(url, init)

/**
 * Proxy-backed provider. Calls the server's `/v2/ingredient/:name` route, which
 * returns the vendor-neutral shape (`{ data: NeutralIngredient | null }`). The
 * server owns vendor mapping; the client only resolves the image URL at its
 * chosen size and applies the `includeNutrition` preference.
 */
export function createProxyProvider(opts: EnricherOptions = {}): IngredientProvider {
  const serverUrl = (opts.serverUrl ?? DEFAULT_SERVER_URL).replace(/\/$/, '')
  const transport = opts.transport ?? defaultTransport
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS

  const request = async (url: string, signal?: AbortSignal) => {
    let res: TransportResponse
    try {
      res = await transport(url, { signal })
    } catch (err) {
      throw new EnrichError(
        `Network error contacting ingredient proxy: ${errorMessage(err)}`
      )
    }
    if (res.status === 404) return null
    if (!res.ok) throw new EnrichError('Ingredient proxy request failed', res.status)

    // A malformed or cut-off body rejects here. Callers catch EnrichError,
    // so the SyntaxError must not escape as itself.
    let body: { data?: NeutralIngredient | null } | null
    try {
      body = (await res.json()) as { data?: NeutralIngredient | null } | null
    } catch (err) {
      throw new EnrichError(
        `Unreadable response from ingredient proxy: ${errorMessage(err)}`,
        res.status
      )
    }
    const n = body?.data
    if (!n || !n.name) return null

    return {
      data: {
        name: n.name,
        category: n.category ?? null,
        image: buildImageUrl(n.imageFilename ?? null, opts.imageSize),
        possibleUnits: Array.isArray(n.possibleUnits) ? n.possibleUnits : [],
        nutrition: opts.includeNutrition ? (n.nutrition ?? null) : null,
        ...(opts.includeRaw ? { raw: n } : {}),
      },
      estimatedPrices: n.estimatedPrices ?? {},
    }
  }

  return {
    async lookup(name) {
      const url = `${serverUrl}/v2/ingredient/${encodeURIComponent(name)}`
      if (!(timeoutMs > 0) || !Number.isFinite(timeoutMs)) return request(url)

      // The race rejects on time even if the transport ignores the signal.
      const controller = typeof AbortController === 'function' ? new AbortController() : null
      let timer: ReturnType<typeof setTimeout> | undefined
      const deadline = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller?.abort()
          reject(new EnrichError(`Ingredient proxy did not answer within ${timeoutMs} ms`))
        }, timeoutMs)
      })
      try {
        return await Promise.race([request(url, controller?.signal), deadline])
      } finally {
        clearTimeout(timer)
      }
    },
  }
}

// A cup of it mashed, cooked or dried isn't a cup of it raw.
const FORM_RE =
  /\b(?:mashed|pur[eé]ed|pickled|instant|dried|dehydrated|canned|cooked|boiled|steamed|roasted|baked)\b/i

/**
 * The name to look a density up by. parse() moves words like "dried" and
 * "mashed" out of the name, so they go back in front: "potatoes, mashed" is
 * mashed potatoes. It strips "chopped" and "grated" too, while the table has
 * entries like "chopped tomatoes" and "grated cheese", so when the bare name has
 * no density each preparation word is tried in front of it. The bare name wins
 * when it has one.
 */
function densityName({ name, descriptors, preparation }: ParsedIngredientV2['ingredient'], comment: string | null): string {
  const form = FORM_RE.exec([...descriptors, ...preparation, comment].join(' '))
  const before = form ? `${form[0]} ` : ''
  const names = [name, ...preparation.map(prep => `${prep} ${name}`)].map(n => before + n)
  return names.find(n => lookupDensity(n) !== null) ?? names[0]
}

/**
 * Build an `enrich(parsed)` function. Looks the parsed ingredient name up via
 * the provider and attaches a quantity-aware `price`. Returns `null` when the
 * ingredient can't be looked up or isn't found.
 */
export function createEnricher(
  opts: EnricherOptions & { provider?: IngredientProvider } = {}
): (parsed: ParsedIngredientV2) => Promise<IngredientData | null> {
  const provider = opts.provider ?? createProxyProvider(opts)

  return async (parsed) => {
    const name = parsed.ingredient.name.trim()
    if (!name) return null

    // Try the full name first, then fall back to progressively shorter names so
    // a richer parsed name ("boneless chicken breast") can still hit a cache that
    // only indexes the base noun ("chicken breast"). First hit wins.
    // Whether this row costs nothing is knowable without the provider: tap
    // water is free however much you use, and "to taste" states outright that
    // there's no amount to price.
    const free =
      isFreeIngredient(name) ||
      isNegligibleAmount(parsed.purpose, parsed.quantity.value, parsed.unit !== null)

    const candidates = opts.nameFallbacks === false ? [name] : nameCandidates(name)
    let result = null
    for (const candidate of candidates) {
      result = await provider.lookup(candidate)
      if (result) break
    }
    // The lookup still runs for a free row, because the metadata is worth
    // having (Prepify shows the ingredient thumbnail). It just isn't allowed to
    // decide the price. Returning null on a miss would render tap water as
    // "needs price", which is the bug this exists to fix. The proxy has no
    // `water` entry at all today.
    if (!result) {
      if (!free) return null
      return {
        name,
        category: null,
        image: null,
        possibleUnits: [],
        nutrition: null,
        price: freePrice(),
      }
    }

    // Default to a density-aware converter bound to this ingredient, so volume
    // units (cup of flour) get an estimated gram price; opt out via opts.toGrams.
    const toGrams: ToGrams =
      opts.toGrams ?? makeDensityToGrams(densityName(parsed.ingredient, parsed.comment))
    const price = calculatePrice(
      parsed.quantity.value,
      parsed.unit,
      result.estimatedPrices,
      toGrams,
      {
        container: parsed.containerSize ?? null,
        purpose: parsed.purpose ?? null,
        name,
      }
    )

    return { ...result.data, price }
  }
}
