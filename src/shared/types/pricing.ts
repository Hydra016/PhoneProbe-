export interface UserLocation {
  city: string | null
  country: string | null
  /** ISO 3166-1 alpha-2, e.g. "LV" */
  countryCode: string | null
  currency: string
  latitude: number | null
  longitude: number | null
  source: 'ip' | 'manual' | 'default'
  detectedAt: number
}

export type ListingCondition = 'used' | 'new' | 'unknown'

export interface MarketListing {
  source: string
  title: string
  price: number
  currency: string
  storageGb: number | null
  condition: ListingCondition
  location: string | null
  url: string
}

export interface PriceAdjustment {
  reason: string
  /** Multiplier applied, e.g. 0.88 for -12% */
  factor: number
}

export interface PriceEstimate {
  model: string
  storageGb: number | null
  currency: string
  location: UserLocation
  /** 'live' = computed from current marketplace listings; 'reference' = built-in price table */
  method: 'live' | 'reference' | 'none'
  /** Typical asking price for this model/storage in good working order */
  marketMedian: number | null
  marketRange: { low: number; high: number } | null
  /** Estimated fair price for this specific phone after condition adjustments */
  estimatedValue: number | null
  estimatedRange: { low: number; high: number } | null
  adjustments: PriceAdjustment[]
  sampleSize: number
  /** True when listings of other storage sizes were included because too few matched */
  mixedStorage: boolean
  comparables: MarketListing[]
  sources: { name: string; url: string; listings: number; error?: string }[]
  /** Marketplaces that can't be read automatically, for the buyer to check by hand */
  manualSearchLinks: { name: string; url: string }[]
  confidence: 'high' | 'medium' | 'low'
  notes: string[]
  askingPriceAssessment?: {
    askingPrice: number
    percentVsEstimate: number
    verdict: 'great deal' | 'fair' | 'slightly high' | 'overpriced'
  }
}
