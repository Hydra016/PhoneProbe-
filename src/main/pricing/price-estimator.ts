import type {
  InspectionFinding,
  MarketListing,
  PriceAdjustment,
  PriceEstimate,
  UserLocation
} from '../../shared/types'
import { getUserLocation } from '../location/location-service'
import { getBatteryMultiplier, getReferencePrice } from '../decision/price-analyzer'
import type { MarketplaceSource } from './sources/types'
import { ssLvSource } from './sources/ss-lv'

export const MARKETPLACE_SOURCES: MarketplaceSource[] = [ssLvSource]

const LISTING_CACHE_TTL_MS = 30 * 60 * 1000
const MIN_SAME_STORAGE_SAMPLES = 5
const MIN_SAMPLES = 3
const STORAGE_TIERS_GB = [16, 32, 64, 128, 256, 512, 1024, 2048]
// Listings are asking prices; private sales typically close somewhat lower
const ASKING_TO_SALE_FACTOR = 0.93

const listingCache = new Map<string, { fetchedAt: number; listings: MarketListing[] }>()

/**
 * Map a measured capacity ("119.2 GB", 238) to the advertised tier (128, 256).
 */
export function nominalStorageGb(storage: string | number | null | undefined): number | null {
  if (storage === null || storage === undefined) return null
  let gb: number
  if (typeof storage === 'number') {
    gb = storage
  } else {
    const match = storage.match(/([\d.]+)\s*(TB|GB)?/i)
    if (!match) return null
    gb = Number(match[1]) * (match[2]?.toUpperCase() === 'TB' ? 1024 : 1)
  }
  if (!Number.isFinite(gb) || gb <= 0) return null
  return STORAGE_TIERS_GB.find(tier => gb <= tier * 1.02) ?? Math.round(gb)
}

function quantile(sorted: number[], q: number): number {
  const pos = (sorted.length - 1) * q
  const base = Math.floor(pos)
  const next = sorted[base + 1]
  return next !== undefined ? sorted[base] + (pos - base) * (next - sorted[base]) : sorted[base]
}

/**
 * Drop listings that are clearly not comparable (broken/parts phones, typos, bundles) using the IQR rule.
 */
export function removePriceOutliers(listings: MarketListing[]): MarketListing[] {
  if (listings.length < 4) return listings
  const prices = listings.map(l => l.price).sort((a, b) => a - b)
  const q1 = quantile(prices, 0.25)
  const q3 = quantile(prices, 0.75)
  const iqr = q3 - q1
  const low = Math.max(q1 - 1.5 * iqr, quantile(prices, 0.5) * 0.35)
  const high = q3 + 1.5 * iqr
  return listings.filter(l => l.price >= low && l.price <= high)
}

function roundPrice(value: number): number {
  return Math.round(value / 5) * 5
}

function manualSearchLinks(model: string, storageGb: number | null, location: UserLocation): PriceEstimate['manualSearchLinks'] {
  const query = encodeURIComponent(`${model}${storageGb ? ` ${storageGb}GB` : ''}`)
  const citySlug = location.city
    ?.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '')
  const ebayDomain: Record<string, string> = { GB: 'ebay.co.uk', DE: 'ebay.de', FR: 'ebay.fr', IT: 'ebay.it', ES: 'ebay.es', CA: 'ebay.ca', AU: 'ebay.com.au' }
  const domain = (location.countryCode && ebayDomain[location.countryCode]) || 'ebay.com'

  return [
    {
      name: 'Facebook Marketplace',
      url: citySlug
        ? `https://www.facebook.com/marketplace/${citySlug}/search?query=${query}`
        : `https://www.facebook.com/marketplace/search?query=${query}`
    },
    {
      name: 'eBay sold listings',
      url: `https://www.${domain}/sch/i.html?_nkw=${query}&LH_Sold=1&LH_Complete=1`
    }
  ]
}

async function fetchListingsCached(source: MarketplaceSource, model: string): Promise<MarketListing[]> {
  const key = `${source.id}:${model.toLowerCase()}`
  const cached = listingCache.get(key)
  if (cached && Date.now() - cached.fetchedAt < LISTING_CACHE_TTL_MS) return cached.listings
  const listings = await source.fetchListings(model)
  listingCache.set(key, { fetchedAt: Date.now(), listings })
  return listings
}

function conditionAdjustments(batteryHealth: number | null, findings: InspectionFinding[]): PriceAdjustment[] {
  const adjustments: PriceAdjustment[] = [
    { reason: 'Listings are asking prices; private sales usually close 5 to 10% lower', factor: ASKING_TO_SALE_FACTOR }
  ]

  const batteryFactor = getBatteryMultiplier(batteryHealth)
  if (batteryFactor !== 1) {
    adjustments.push({
      reason: batteryHealth === null
        ? 'Battery health unknown'
        : `Battery health ${batteryHealth}% (typical listing assumes ~85%)`,
      factor: batteryFactor
    })
  }

  if (findings.some(f => f.category === 'ownership' && f.severity === 'critical')) {
    adjustments.push({ reason: 'Locked to another owner: worth parts value only', factor: 0.35 })
  } else if (findings.some(f => f.category === 'hardware' && f.severity === 'critical')) {
    adjustments.push({ reason: 'Recurring hardware faults (kernel panics) need repair', factor: 0.6 })
  } else if (findings.some(f => f.category === 'hardware' && f.severity === 'major')) {
    adjustments.push({ reason: 'Hardware issue found during inspection', factor: 0.85 })
  }

  return adjustments
}

export interface PriceEstimateInput {
  model: string
  /** Measured or advertised storage, e.g. "119.2 GB" or 128 */
  storage: string | number | null
  batteryHealth: number | null
  findings?: InspectionFinding[]
  askingPrice?: number | null
}

/**
 * Estimate what this phone is worth locally, from live marketplace listings where available.
 */
export async function estimatePrice(input: PriceEstimateInput): Promise<PriceEstimate> {
  const location = await getUserLocation()
  const storageGb = nominalStorageGb(input.storage)
  const notes: string[] = []

  const sources = MARKETPLACE_SOURCES.filter(s => location.countryCode && s.countries.includes(location.countryCode))
  const sourceResults: PriceEstimate['sources'] = []
  const allListings: MarketListing[] = []

  await Promise.all(sources.map(async source => {
    try {
      const listings = await fetchListingsCached(source, input.model)
      allListings.push(...listings)
      const note = source.modelNote?.(input.model)
      if (note) notes.push(note)
      sourceResults.push({ name: source.name, url: source.searchUrl(input.model), listings: listings.length })
    } catch (error) {
      sourceResults.push({
        name: source.name,
        url: source.searchUrl(input.model),
        listings: 0,
        error: error instanceof Error ? error.message : String(error)
      })
    }
  }))

  if (sources.length === 0) {
    notes.push(`No automatically readable marketplace is configured for ${location.country ?? 'your location'} yet.`)
  }

  const seen = new Set<string>()
  const usedListings = allListings.filter(l => {
    const key = `${l.title}|${l.price}`
    if (l.condition === 'new' || seen.has(key)) return false
    seen.add(key)
    return true
  })

  const sameStorage = storageGb ? usedListings.filter(l => l.storageGb === storageGb) : []
  const mixedStorage = sameStorage.length < MIN_SAME_STORAGE_SAMPLES
  const comparablePool = removePriceOutliers(mixedStorage ? usedListings : sameStorage)
  if (mixedStorage && storageGb && usedListings.length > 0) {
    notes.push(`Only ${sameStorage.length} listing(s) with ${storageGb} GB, so other storage sizes were included.`)
  }

  let method: PriceEstimate['method'] = 'none'
  let marketMedian: number | null = null
  let marketRange: PriceEstimate['marketRange'] = null
  let currency = location.currency
  let confidence: PriceEstimate['confidence'] = 'low'

  if (comparablePool.length >= MIN_SAMPLES) {
    const prices = comparablePool.map(l => l.price).sort((a, b) => a - b)
    method = 'live'
    currency = comparablePool[0].currency
    marketMedian = quantile(prices, 0.5)
    marketRange = { low: roundPrice(quantile(prices, 0.25)), high: roundPrice(quantile(prices, 0.75)) }
    confidence = comparablePool.length >= 15 ? 'high' : comparablePool.length >= 6 ? 'medium' : 'low'
    if (mixedStorage && confidence === 'high') confidence = 'medium'
  } else {
    const reference = getReferencePrice(input.model, storageGb ? `${storageGb}GB` : null)
    if (reference !== null) {
      method = 'reference'
      currency = 'EUR'
      marketMedian = reference
      marketRange = { low: roundPrice(reference * 0.85), high: roundPrice(reference * 1.15) }
      notes.push('Based on the built-in EU reference price table (2024), not live listings, so treat it as a rough guide.')
      if (location.currency !== 'EUR') {
        notes.push(`Reference prices are in EUR; your local currency is ${location.currency}.`)
      }
    } else {
      notes.push(`No price data found for ${input.model}.`)
    }
  }

  const adjustments = conditionAdjustments(input.batteryHealth, input.findings ?? [])
  const totalFactor = adjustments.reduce((product, a) => product * a.factor, 1)
  const estimatedValue = marketMedian !== null ? roundPrice(marketMedian * totalFactor) : null
  const estimatedRange = marketRange
    ? { low: roundPrice(marketRange.low * totalFactor), high: roundPrice(marketRange.high * totalFactor) }
    : null

  const comparables = [...comparablePool]
    .sort((a, b) => Math.abs(a.price - (marketMedian ?? 0)) - Math.abs(b.price - (marketMedian ?? 0)))
    .slice(0, 5)

  const estimate: PriceEstimate = {
    model: input.model,
    storageGb,
    currency,
    location,
    method,
    marketMedian: marketMedian !== null ? roundPrice(marketMedian) : null,
    marketRange,
    estimatedValue,
    estimatedRange,
    adjustments,
    sampleSize: comparablePool.length,
    mixedStorage,
    comparables,
    sources: sourceResults,
    manualSearchLinks: manualSearchLinks(input.model, storageGb, location),
    confidence,
    notes
  }

  if (input.askingPrice && estimatedValue) {
    const percentVsEstimate = Math.round(((input.askingPrice - estimatedValue) / estimatedValue) * 100)
    estimate.askingPriceAssessment = {
      askingPrice: input.askingPrice,
      percentVsEstimate,
      verdict: percentVsEstimate <= -10 ? 'great deal'
        : percentVsEstimate <= 5 ? 'fair'
          : percentVsEstimate <= 15 ? 'slightly high'
            : 'overpriced'
    }
  }

  return estimate
}
