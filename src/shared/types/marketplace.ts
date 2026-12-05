/**
 * Marketplace listing types for comparing seller claims against inspection results.
 */

export interface MarketplaceListing {
  /** URL of the marketplace listing (optional) */
  listingUrl: string | null
  
  /** Pasted description from the seller (optional) */
  pastedDescription: string | null
  
  /** Asking price for the device */
  askingPrice: number
  
  /** Advertised battery health percentage (if stated) */
  advertisedBatteryHealth: number | null
  
  /** Advertised model name (e.g., "iPhone 14 Pro") */
  advertisedModel: string | null
  
  /** Advertised storage capacity (e.g., "256 GB") */
  advertisedStorage: string | null
  
  /** Advertised condition (e.g., "Excellent", "Good", "Fair") */
  advertisedCondition: string | null
  
  /** Seller location */
  sellerLocation: string
  
  /** Currency for the price */
  currency: string
}

export type DiscrepancySeverity = 'info' | 'warning' | 'critical'

export interface ListingDiscrepancy {
  /** Field that has a discrepancy */
  field: 'model' | 'storage' | 'batteryHealth' | 'condition' | 'other'
  
  /** What the seller claimed */
  advertised: string
  
  /** What was actually detected/measured */
  actual: string
  
  /** How serious is this discrepancy */
  severity: DiscrepancySeverity
  
  /** Human-readable description of the discrepancy */
  description: string
}

export interface ListingAnalysisResult {
  /** All detected discrepancies */
  discrepancies: ListingDiscrepancy[]
  
  /** Whether there are any critical discrepancies */
  hasCriticalDiscrepancies: boolean
  
  /** Whether there are any warning-level discrepancies */
  hasWarningDiscrepancies: boolean
  
  /** Fields that matched correctly */
  matchedFields: string[]
  
  /** Fields that couldn't be compared (not advertised or not detected) */
  unverifiableFields: string[]
}

export interface PriceAnalysis {
  /** Price attractiveness assessment */
  assessment: 'excellent' | 'fair' | 'overpriced' | 'unknown'
  
  /** Suggested minimum price for this device */
  suggestedMinPrice: number | null
  
  /** Suggested maximum price for this device */
  suggestedMaxPrice: number | null
  
  /** Percentage difference from market average (positive = above average) */
  percentFromAverage: number | null
  
  /** Human-readable explanation */
  explanation: string
  
  /** Reference data source */
  source: string
}

/** Create a default marketplace listing with Latvian defaults */
export function createDefaultMarketplaceListing(): MarketplaceListing {
  return {
    listingUrl: null,
    pastedDescription: null,
    askingPrice: 0,
    advertisedBatteryHealth: null,
    advertisedModel: null,
    advertisedStorage: null,
    advertisedCondition: null,
    sellerLocation: 'Riga, Latvia',
    currency: 'EUR'
  }
}
