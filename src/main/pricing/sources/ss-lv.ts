import type { MarketListing, ListingCondition } from '../../../shared/types'
import type { MarketplaceSource } from './types'

const BASE_URL = 'https://www.ss.lv'
const CATEGORY_PATH = '/lv/electronics/phones/mobile-phones/apple'
const MAX_PAGES = 3
const REQUEST_TIMEOUT_MS = 8000

/** ss.lv category slugs that don't follow the plain "iphone-<model>" pattern */
const SLUG_OVERRIDES: Record<string, string> = {
  'iphone-14-plus': 'iphone-14-max',
  'iphone-se-1st-generation': 'iphone-se',
  'iphone-se-2nd-generation': 'iphone-se',
  'iphone-se-3rd-generation': 'iphone-se'
}

export function ssLvModelSlug(model: string): string {
  const slug = model
    .toLowerCase()
    .replace(/[()]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
  return SLUG_OVERRIDES[slug] ?? slug
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()
}

function parseCondition(text: string): ListingCondition {
  const lower = text.toLowerCase()
  if (lower.startsWith('liet')) return 'used'
  if (lower.startsWith('jaun')) return 'new'
  return 'unknown'
}

/**
 * Parse an ss.lv category page into listings. Rows without a plain euro price
 * ("pērku" = wanted to buy, "maiņai" = exchange, monthly rent) are skipped.
 */
export function parseSsLvListings(html: string): MarketListing[] {
  const listings: MarketListing[] = []
  const rows = html.match(/<tr id="tr_\d+"[\s\S]*?<\/tr>/g) ?? []

  for (const row of rows) {
    const link = row.match(/<a[^>]*class="am"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/)
      ?? row.match(/<a[^>]*href="([^"]+)"[^>]*class="am"[^>]*>([\s\S]*?)<\/a>/)
    if (!link) continue

    const cells = [...row.matchAll(/<td class="msga2-o[^"]*"[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1])
    if (cells.length < 3) continue

    const priceCell = cells[cells.length - 1]
    const priceText = stripTags(priceCell)
    if (!priceText.includes('€') || /mēn|dienā|maiņ/i.test(priceText)) continue
    const price = Number(priceText.replace(/[^\d]/g, ''))
    if (!price) continue

    const storage = Number(stripTags(cells[cells.length - 3]).replace(/[^\d]/g, ''))
    const region = row.match(/<div class="ads_region">([\s\S]*?)<\/div>/)

    listings.push({
      source: 'ss.lv',
      title: stripTags(link[2]).slice(0, 140),
      price,
      currency: 'EUR',
      storageGb: storage || null,
      condition: parseCondition(stripTags(cells[cells.length - 2])),
      location: region ? stripTags(region[1]) : null,
      url: `${BASE_URL}${link[1]}`
    })
  }

  return listings
}

async function fetchPage(url: string, expectedPath: string): Promise<string> {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (PhoneCheck AI price estimator)' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    redirect: 'follow'
  })
  if (!res.ok) throw new Error(`ss.lv responded ${res.status}`)
  // Unknown model slugs redirect to a broader category, whose listings would be wrong comparables
  if (!new URL(res.url).pathname.startsWith(expectedPath)) {
    throw new Error('Model has no category on ss.lv')
  }
  return res.text()
}

export const ssLvSource: MarketplaceSource = {
  id: 'ss-lv',
  name: 'ss.lv',
  countries: ['LV'],

  supportsModel(model: string) {
    return /^iphone\b/i.test(model.trim())
  },

  searchUrl(model: string) {
    return `${BASE_URL}${CATEGORY_PATH}/${ssLvModelSlug(model)}/`
  },

  modelNote(model: string) {
    return ssLvModelSlug(model) === 'iphone-se'
      ? 'ss.lv lists all iPhone SE generations together, so this estimate is less precise.'
      : null
  },

  async fetchListings(model: string): Promise<MarketListing[]> {
    const categoryUrl = this.searchUrl(model)
    const expectedPath = new URL(categoryUrl).pathname
    const listings: MarketListing[] = []

    for (let page = 1; page <= MAX_PAGES; page++) {
      const url = page === 1 ? categoryUrl : `${categoryUrl}page${page}.html`
      const html = await fetchPage(url, expectedPath)
      const pageListings = parseSsLvListings(html)
      listings.push(...pageListings)
      if (!html.includes(`page${page + 1}.html`) || pageListings.length === 0) break
    }

    return listings
  }
}
