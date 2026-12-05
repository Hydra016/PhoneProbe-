/**
 * Marketplace listing analyzer - compares seller claims against inspection results.
 */

import type {
  MarketplaceListing,
  ListingDiscrepancy,
  ListingAnalysisResult,
  DiscrepancySeverity
} from '../../shared/types/marketplace'
import type { InspectionData } from '../../shared/types/decision'

/**
 * Normalize model name for comparison.
 */
function normalizeModel(model: string | null): string | null {
  if (!model) return null
  return model
    .toLowerCase()
    .replace(/[,._-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Normalize storage string for comparison.
 */
function normalizeStorage(storage: string | null): string | null {
  if (!storage) return null
  
  // Extract the number and unit
  const match = storage.match(/(\d+)\s*(gb|tb)/i)
  if (!match) return storage.toLowerCase().trim()
  
  const value = parseInt(match[1], 10)
  const unit = match[2].toLowerCase()
  
  return `${value}${unit}`
}

/**
 * Compare model names and detect discrepancy.
 */
function compareModels(advertised: string | null, actual: string | null): ListingDiscrepancy | null {
  if (!advertised || !actual) return null
  
  const normalizedAdvertised = normalizeModel(advertised)
  const normalizedActual = normalizeModel(actual)
  
  if (!normalizedAdvertised || !normalizedActual) return null
  
  // Check if they're the same
  if (normalizedAdvertised === normalizedActual) return null
  
  // Check if one contains the other (partial match)
  if (normalizedActual.includes(normalizedAdvertised) || normalizedAdvertised.includes(normalizedActual)) {
    // Partial match - might be version difference (e.g., "iPhone 14" vs "iPhone 14 Pro")
    const isMoreSpecific = normalizedActual.length > normalizedAdvertised.length
    
    return {
      field: 'model',
      advertised,
      actual,
      severity: 'warning',
      description: isMoreSpecific 
        ? `Actual model (${actual}) is more specific than advertised (${advertised})`
        : `Advertised model (${advertised}) is more specific than detected (${actual})`
    }
  }
  
  // Completely different models
  return {
    field: 'model',
    advertised,
    actual,
    severity: 'critical',
    description: `Model mismatch: Seller advertised "${advertised}" but device is "${actual}". This is a significant discrepancy.`
  }
}

/**
 * Compare storage capacities and detect discrepancy.
 */
function compareStorage(advertised: string | null, actual: string | null): ListingDiscrepancy | null {
  if (!advertised || !actual) return null
  
  const normalizedAdvertised = normalizeStorage(advertised)
  const normalizedActual = normalizeStorage(actual)
  
  if (!normalizedAdvertised || !normalizedActual) return null
  
  if (normalizedAdvertised === normalizedActual) return null
  
  // Parse to numbers for comparison
  const extractSize = (s: string): number => {
    const match = s.match(/(\d+)(gb|tb)/i)
    if (!match) return 0
    const value = parseInt(match[1], 10)
    const unit = match[2].toLowerCase()
    return unit === 'tb' ? value * 1024 : value
  }
  
  const advertisedSize = extractSize(normalizedAdvertised)
  const actualSize = extractSize(normalizedActual)
  
  if (advertisedSize === 0 || actualSize === 0) return null
  
  if (actualSize < advertisedSize) {
    // Actual is LESS than advertised - bad!
    return {
      field: 'storage',
      advertised,
      actual,
      severity: 'critical',
      description: `Storage mismatch: Seller advertised ${advertised} but device only has ${actual}. This is a significant misrepresentation.`
    }
  } else if (actualSize > advertisedSize) {
    // Actual is MORE than advertised - good for buyer
    return {
      field: 'storage',
      advertised,
      actual,
      severity: 'info',
      description: `Bonus: Device has ${actual} storage but was advertised as ${advertised}. You're getting more than expected.`
    }
  }
  
  return null
}

/**
 * Compare battery health and detect discrepancy.
 */
function compareBatteryHealth(advertised: number | null, actual: number | null): ListingDiscrepancy | null {
  if (advertised === null || actual === null) return null
  
  const difference = advertised - actual
  
  if (Math.abs(difference) <= 2) {
    // Within margin of error
    return null
  }
  
  if (difference > 0) {
    // Advertised is HIGHER than actual - seller exaggerated
    let severity: DiscrepancySeverity = 'warning'
    let description = ''
    
    if (difference > 10) {
      severity = 'critical'
      description = `Battery health misrepresentation: Seller claimed ${advertised}% but actual is ${actual}%. This is a significant ${difference}% difference.`
    } else if (difference > 5) {
      severity = 'warning'
      description = `Battery health discrepancy: Seller claimed ${advertised}% but actual is ${actual}%. ${difference}% lower than advertised.`
    } else {
      severity = 'info'
      description = `Minor battery health difference: Advertised ${advertised}%, actual ${actual}%. Difference may be within measurement variance.`
    }
    
    return {
      field: 'batteryHealth',
      advertised: `${advertised}%`,
      actual: `${actual}%`,
      severity,
      description
    }
  } else {
    // Actual is HIGHER than advertised - good for buyer
    return {
      field: 'batteryHealth',
      advertised: `${advertised}%`,
      actual: `${actual}%`,
      severity: 'info',
      description: `Battery better than advertised: Seller claimed ${advertised}% but actual is ${actual}%. You're getting a better battery.`
    }
  }
}

/**
 * Compare condition claims.
 */
function compareCondition(advertised: string | null, actual: string | null): ListingDiscrepancy | null {
  if (!advertised || !actual) return null
  
  const normalizedAdvertised = advertised.toLowerCase().trim()
  const normalizedActual = actual.toLowerCase().trim()
  
  if (normalizedAdvertised === normalizedActual) return null
  
  // Define condition hierarchy
  const conditionRanking: Record<string, number> = {
    'excellent': 4,
    'mint': 4,
    'like new': 4,
    'very good': 3,
    'good': 3,
    'fair': 2,
    'acceptable': 2,
    'poor': 1,
    'bad': 1,
    'for parts': 0
  }
  
  const advertisedRank = conditionRanking[normalizedAdvertised] ?? -1
  const actualRank = conditionRanking[normalizedActual] ?? -1
  
  if (advertisedRank === -1 || actualRank === -1) {
    // Can't compare unknown condition terms
    return {
      field: 'condition',
      advertised,
      actual,
      severity: 'info',
      description: `Condition terms differ: Advertised as "${advertised}", inspected as "${actual}".`
    }
  }
  
  const rankDifference = advertisedRank - actualRank
  
  if (rankDifference > 1) {
    // Advertised much better than actual
    return {
      field: 'condition',
      advertised,
      actual,
      severity: 'critical',
      description: `Condition mismatch: Seller claimed "${advertised}" but device is actually in "${actual}" condition. Significant difference.`
    }
  } else if (rankDifference > 0) {
    // Advertised slightly better than actual
    return {
      field: 'condition',
      advertised,
      actual,
      severity: 'warning',
      description: `Condition discrepancy: Advertised as "${advertised}" but inspected as "${actual}".`
    }
  } else if (rankDifference < -1) {
    // Actual is much better than advertised
    return {
      field: 'condition',
      advertised,
      actual,
      severity: 'info',
      description: `Better than advertised: Seller described it as "${advertised}" but it's actually in "${actual}" condition.`
    }
  }
  
  return null
}

/**
 * Analyze marketplace listing discrepancies against inspection data.
 * 
 * @param listing - The marketplace listing with seller claims
 * @param inspection - The inspection data with actual detected values
 * @returns Analysis result with discrepancies and matches
 */
export function analyzeListingDiscrepancies(
  listing: MarketplaceListing,
  inspection: InspectionData
): ListingAnalysisResult {
  const discrepancies: ListingDiscrepancy[] = []
  const matchedFields: string[] = []
  const unverifiableFields: string[] = []
  
  // Compare model
  const modelDiscrepancy = compareModels(listing.advertisedModel, inspection.model)
  if (modelDiscrepancy) {
    discrepancies.push(modelDiscrepancy)
  } else if (listing.advertisedModel && inspection.model) {
    matchedFields.push('model')
  } else {
    if (!listing.advertisedModel) unverifiableFields.push('model (not advertised)')
    if (!inspection.model) unverifiableFields.push('model (not detected)')
  }
  
  // Compare storage
  const storageDiscrepancy = compareStorage(listing.advertisedStorage, inspection.storage)
  if (storageDiscrepancy) {
    discrepancies.push(storageDiscrepancy)
  } else if (listing.advertisedStorage && inspection.storage) {
    matchedFields.push('storage')
  } else {
    if (!listing.advertisedStorage) unverifiableFields.push('storage (not advertised)')
    if (!inspection.storage) unverifiableFields.push('storage (not detected)')
  }
  
  // Compare battery health
  const batteryDiscrepancy = compareBatteryHealth(
    listing.advertisedBatteryHealth,
    inspection.batteryHealth
  )
  if (batteryDiscrepancy) {
    discrepancies.push(batteryDiscrepancy)
  } else if (listing.advertisedBatteryHealth !== null && inspection.batteryHealth !== null) {
    matchedFields.push('batteryHealth')
  } else {
    if (listing.advertisedBatteryHealth === null) unverifiableFields.push('battery health (not advertised)')
    if (inspection.batteryHealth === null) unverifiableFields.push('battery health (not measured)')
  }
  
  // Compare condition
  const conditionDiscrepancy = compareCondition(
    listing.advertisedCondition,
    inspection.physicalCondition
  )
  if (conditionDiscrepancy) {
    discrepancies.push(conditionDiscrepancy)
  } else if (listing.advertisedCondition && inspection.physicalCondition) {
    matchedFields.push('condition')
  } else {
    if (!listing.advertisedCondition) unverifiableFields.push('condition (not advertised)')
    if (!inspection.physicalCondition) unverifiableFields.push('condition (not assessed)')
  }
  
  return {
    discrepancies,
    hasCriticalDiscrepancies: discrepancies.some(d => d.severity === 'critical'),
    hasWarningDiscrepancies: discrepancies.some(d => d.severity === 'warning'),
    matchedFields,
    unverifiableFields
  }
}
