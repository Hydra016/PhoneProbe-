import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { MarketListing, UserLocation } from '../../../shared/types'

const riga: UserLocation = {
  city: 'Riga', country: 'Latvia', countryCode: 'LV', currency: 'EUR',
  latitude: null, longitude: null, source: 'ip', detectedAt: 0
}

const mockLocation = vi.fn(async (): Promise<UserLocation> => riga)
const mockFetchListings = vi.fn(async (): Promise<MarketListing[]> => [])

vi.mock('../../location/location-service', () => ({
  getUserLocation: () => mockLocation()
}))

vi.mock('../sources/ss-lv', () => ({
  ssLvSource: {
    id: 'ss-lv',
    name: 'ss.lv',
    countries: ['LV'],
    supportsModel: (model: string) => model.startsWith('iPhone'),
    searchUrl: (model: string) => `https://www.ss.lv/${model}`,
    fetchListings: () => mockFetchListings()
  }
}))

const { estimatePrice, nominalStorageGb, removePriceOutliers } = await import('../price-estimator')

let counter = 0
const listing = (price: number, storageGb: number | null = 128, condition: MarketListing['condition'] = 'used'): MarketListing => ({
  source: 'ss.lv', title: `listing ${counter++}`, price, currency: 'EUR', storageGb, condition, location: 'Rīga', url: 'https://www.ss.lv/x'
})

describe('nominalStorageGb', () => {
  it('rounds measured capacity up to the advertised tier', () => {
    expect(nominalStorageGb('119.2 GB')).toBe(128)
    expect(nominalStorageGb('238.4 GB')).toBe(256)
    expect(nominalStorageGb('59.5 GB')).toBe(64)
    expect(nominalStorageGb(512)).toBe(512)
    expect(nominalStorageGb('1 TB')).toBe(1024)
    expect(nominalStorageGb(null)).toBeNull()
  })
})

describe('removePriceOutliers', () => {
  it('drops parts-only and bundle prices', () => {
    const kept = removePriceOutliers([20, 130, 135, 140, 145, 150, 155, 900].map(p => listing(p)))
    expect(kept.map(l => l.price)).toEqual([130, 135, 140, 145, 150, 155])
  })
})

describe('estimatePrice', () => {
  beforeEach(() => {
    mockLocation.mockResolvedValue(riga)
    mockFetchListings.mockReset()
  })

  it('estimates from live listings of the same storage and adjusts for a worn battery', async () => {
    mockFetchListings.mockResolvedValue([
      ...[120, 130, 135, 135, 140, 150, 160].map(p => listing(p, 128)),
      listing(300, 256),
      listing(700, 128, 'new')
    ])

    const estimate = await estimatePrice({ model: 'iPhone 12', storage: '119.2 GB', batteryHealth: 74, askingPrice: 160 })

    expect(estimate.method).toBe('live')
    expect(estimate.sampleSize).toBe(7)
    expect(estimate.mixedStorage).toBe(false)
    expect(estimate.marketMedian).toBe(135)
    // 135 * 0.93 (asking → sale) * 0.80 (74% battery) ≈ 100
    expect(estimate.estimatedValue).toBe(100)
    expect(estimate.adjustments.map(a => a.factor)).toEqual([0.93, 0.8])
    expect(estimate.askingPriceAssessment?.verdict).toBe('overpriced')
    expect(estimate.manualSearchLinks[0].url).toContain('facebook.com/marketplace/riga')
  })

  it('discounts heavily for recurring hardware faults', async () => {
    mockFetchListings.mockResolvedValue([140, 140, 140, 140, 140].map(p => listing(p)))
    // Each test uses a different model because listings are cached per model
    const estimate = await estimatePrice({
      model: 'iPhone 12 Pro',
      storage: 128,
      batteryHealth: 85,
      findings: [{ severity: 'critical', category: 'hardware', title: 'panics', detail: '' }]
    })
    expect(estimate.adjustments.at(-1)?.factor).toBe(0.6)
    expect(estimate.estimatedValue).toBe(80)
  })

  it('falls back to the reference table when there is no marketplace for the country', async () => {
    mockLocation.mockResolvedValue({ ...riga, city: 'Lahore', country: 'Pakistan', countryCode: 'PK', currency: 'PKR' })

    const estimate = await estimatePrice({ model: 'iPhone 12', storage: 128, batteryHealth: 90 })

    expect(mockFetchListings).not.toHaveBeenCalled()
    expect(estimate.method).toBe('reference')
    expect(estimate.currency).toBe('EUR')
    expect(estimate.notes.join(' ')).toContain('PKR')
  })

  it('records source errors without failing', async () => {
    mockFetchListings.mockRejectedValue(new Error('ss.lv responded 503'))
    const estimate = await estimatePrice({ model: 'iPhone 13', storage: 128, batteryHealth: null })
    expect(estimate.sources[0].error).toBe('ss.lv responded 503')
    expect(estimate.method).toBe('reference')
  })

  it('skips marketplaces that do not list the model', async () => {
    const estimate = await estimatePrice({ model: 'Samsung Galaxy S24 Ultra', storage: 256, batteryHealth: null })
    expect(mockFetchListings).not.toHaveBeenCalled()
    expect(estimate.sources).toEqual([])
    expect(estimate.notes.join(' ')).toContain("doesn't cover this model")
  })
})
