/**
 * Market valuation types for used smartphone pricing.
 */

export type PhysicalConditionGrade = 'excellent' | 'good' | 'fair' | 'poor'
export type PriceConfidenceLevel = 'high' | 'medium' | 'low'
export type PriceTrend = 'rising' | 'stable' | 'falling' | 'unknown'

export interface ValuationInput {
  /** Device model (e.g., "iPhone 14 Pro") */
  model: string
  /** Storage capacity in GB */
  storageGb: number | null
  /** Battery health percentage (0-100) */
  batteryHealth: number | null
  /** Battery cycle count */
  cycleCount: number | null
  /** Physical condition grade */
  physicalCondition: PhysicalConditionGrade
  /** Whether device has original parts */
  hasOriginalParts: boolean
  /** Whether there are known repairs */
  hasRepairHistory: boolean
  /** Included accessories */
  includedAccessories: {
    originalBox: boolean
    charger: boolean
    cable: boolean
    earphones: boolean
  }
  /** Warranty status */
  warrantyStatus: 'active' | 'expired' | 'unknown'
  /** Carrier lock status */
  carrierLocked: boolean
  /** Activation/iCloud lock status - device is locked to another account */
  isLocked: boolean
}

export interface ComparableListing {
  /** Marketplace source name */
  source: string
  /** Listing title */
  title: string
  /** Listing price */
  price: number
  /** Currency */
  currency: string
  /** URL to listing */
  url: string
  /** Storage capacity */
  storageGb: number | null
  /** Condition as listed */
  condition: string | null
  /** Location */
  location: string | null
  /** Days ago listed (approximate) */
  daysAgo: number | null
}

export interface RepairCostEstimate {
  /** Component needing repair */
  component: string
  /** Estimated repair cost */
  cost: number
  /** Currency */
  currency: string
  /** Whether this is Apple authorized repair */
  isAppleAuthorized: boolean
  /** Notes about the repair */
  notes: string | null
}

export interface MarketValuation {
  /** Device being valued */
  model: string
  storageGb: number | null
  
  /** Valuation timestamp */
  valuatedAt: number
  
  /** Currency for all prices */
  currency: string
  
  /** User's location */
  location: {
    city: string | null
    country: string | null
    countryCode: string | null
  }
  
  /** Market prices (before condition adjustment) */
  marketPrices: {
    /** Typical market price for this model in good condition */
    marketMedian: number | null
    /** Market price range */
    marketRange: { low: number; high: number } | null
    /** Number of listings analyzed */
    sampleSize: number
    /** Data sources used */
    sources: string[]
  }
  
  /** This device's estimated value (after condition adjustment) */
  estimatedValue: {
    /** Fair market value - typical price for this condition */
    fairValue: number | null
    /** Range of fair values */
    valueRange: { low: number; high: number } | null
    /** Suggested offer price - starting negotiation point */
    suggestedOffer: number | null
    /** Maximum recommended purchase price */
    maxRecommendedPrice: number | null
  }
  
  /** Price adjustments applied */
  adjustments: {
    reason: string
    /** Positive = adds value, negative = reduces value */
    percentageChange: number
    /** Absolute amount change */
    amountChange: number
  }[]
  
  /** Confidence in the valuation */
  confidence: PriceConfidenceLevel
  
  /** Confidence explanation */
  confidenceReason: string
  
  /** Price trend indicator */
  priceTrend: PriceTrend
  
  /** Comparable listings found */
  comparables: ComparableListing[]
  
  /** Links for manual price checking */
  manualCheckLinks: { name: string; url: string }[]
  
  /** Estimated repair costs if issues found */
  repairEstimates: RepairCostEstimate[]
  
  /** Total estimated repair cost */
  totalRepairCost: number
  
  /** Notes and explanations */
  notes: string[]
  
  /** Warnings about the valuation */
  warnings: string[]
}

export interface ValuationComparison {
  /** Asking price from seller */
  askingPrice: number
  /** Our estimated fair value */
  fairValue: number | null
  /** Difference from fair value (positive = overpriced) */
  priceDifference: number | null
  /** Percentage difference from fair value */
  percentageDifference: number | null
  /** Assessment verdict */
  verdict: 'great-deal' | 'fair-price' | 'slightly-high' | 'overpriced' | 'unknown'
  /** Human-readable explanation */
  explanation: string
}

/** Create default valuation input */
export function createDefaultValuationInput(): ValuationInput {
  return {
    model: '',
    storageGb: null,
    batteryHealth: null,
    cycleCount: null,
    physicalCondition: 'good',
    hasOriginalParts: true,
    hasRepairHistory: false,
    includedAccessories: {
      originalBox: false,
      charger: true,
      cable: true,
      earphones: false
    },
    warrantyStatus: 'unknown',
    carrierLocked: false,
    isLocked: false
  }
}
