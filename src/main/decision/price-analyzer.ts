/**
 * Price analysis module for evaluating asking prices against market references.
 * Uses hardcoded reference prices for the Latvia/EU market (can be expanded later).
 */

import type { PriceAnalysis } from '../../shared/types/marketplace'

/**
 * Reference prices for iPhone models in EUR (Latvia/EU market).
 * Base prices are for 128GB storage in "Good" condition with ~85% battery.
 * These are approximate used market prices and should be updated periodically.
 */
const IPHONE_REFERENCE_PRICES: Record<string, { base: number; storageMultiplier: Record<string, number> }> = {
  // iPhone 15 series (2023)
  'iphone 15 pro max': { base: 950, storageMultiplier: { '256gb': 1.0, '512gb': 1.12, '1tb': 1.25 } },
  'iphone 15 pro': { base: 850, storageMultiplier: { '128gb': 0.95, '256gb': 1.0, '512gb': 1.1, '1tb': 1.2 } },
  'iphone 15 plus': { base: 700, storageMultiplier: { '128gb': 0.95, '256gb': 1.0, '512gb': 1.1 } },
  'iphone 15': { base: 650, storageMultiplier: { '128gb': 0.95, '256gb': 1.0, '512gb': 1.1 } },
  
  // iPhone 14 series (2022)
  'iphone 14 pro max': { base: 750, storageMultiplier: { '128gb': 0.95, '256gb': 1.0, '512gb': 1.1, '1tb': 1.18 } },
  'iphone 14 pro': { base: 650, storageMultiplier: { '128gb': 0.95, '256gb': 1.0, '512gb': 1.1, '1tb': 1.18 } },
  'iphone 14 plus': { base: 550, storageMultiplier: { '128gb': 0.95, '256gb': 1.0, '512gb': 1.1 } },
  'iphone 14': { base: 500, storageMultiplier: { '128gb': 0.95, '256gb': 1.0, '512gb': 1.1 } },
  
  // iPhone 13 series (2021)
  'iphone 13 pro max': { base: 580, storageMultiplier: { '128gb': 0.95, '256gb': 1.0, '512gb': 1.08, '1tb': 1.15 } },
  'iphone 13 pro': { base: 500, storageMultiplier: { '128gb': 0.95, '256gb': 1.0, '512gb': 1.08, '1tb': 1.15 } },
  'iphone 13': { base: 400, storageMultiplier: { '128gb': 0.95, '256gb': 1.0, '512gb': 1.08 } },
  'iphone 13 mini': { base: 350, storageMultiplier: { '128gb': 0.95, '256gb': 1.0, '512gb': 1.08 } },
  
  // iPhone 12 series (2020)
  'iphone 12 pro max': { base: 450, storageMultiplier: { '128gb': 0.95, '256gb': 1.0, '512gb': 1.08 } },
  'iphone 12 pro': { base: 380, storageMultiplier: { '128gb': 0.95, '256gb': 1.0, '512gb': 1.08 } },
  'iphone 12': { base: 300, storageMultiplier: { '64gb': 0.9, '128gb': 0.95, '256gb': 1.0 } },
  'iphone 12 mini': { base: 250, storageMultiplier: { '64gb': 0.9, '128gb': 0.95, '256gb': 1.0 } },
  
  // iPhone 11 series (2019)
  'iphone 11 pro max': { base: 350, storageMultiplier: { '64gb': 0.9, '256gb': 1.0, '512gb': 1.08 } },
  'iphone 11 pro': { base: 300, storageMultiplier: { '64gb': 0.9, '256gb': 1.0, '512gb': 1.08 } },
  'iphone 11': { base: 220, storageMultiplier: { '64gb': 0.9, '128gb': 0.95, '256gb': 1.0 } },
  
  // iPhone SE series
  'iphone se 3': { base: 280, storageMultiplier: { '64gb': 0.9, '128gb': 0.95, '256gb': 1.0 } },
  'iphone se 2': { base: 150, storageMultiplier: { '64gb': 0.9, '128gb': 0.95, '256gb': 1.0 } },
  'iphone se': { base: 80, storageMultiplier: { '16gb': 0.8, '32gb': 0.9, '64gb': 0.95, '128gb': 1.0 } },
  
  // Older models
  'iphone xr': { base: 180, storageMultiplier: { '64gb': 0.9, '128gb': 0.95, '256gb': 1.0 } },
  'iphone xs max': { base: 220, storageMultiplier: { '64gb': 0.9, '256gb': 1.0, '512gb': 1.08 } },
  'iphone xs': { base: 180, storageMultiplier: { '64gb': 0.9, '256gb': 1.0, '512gb': 1.08 } },
  'iphone x': { base: 150, storageMultiplier: { '64gb': 0.95, '256gb': 1.0 } },
  'iphone 8 plus': { base: 120, storageMultiplier: { '64gb': 0.95, '128gb': 1.0, '256gb': 1.05 } },
  'iphone 8': { base: 90, storageMultiplier: { '64gb': 0.95, '128gb': 1.0, '256gb': 1.05 } },
  
  // Demo/Future models (placeholder)
  'iphone 17': { base: 850, storageMultiplier: { '128gb': 0.95, '256gb': 1.0, '512gb': 1.1 } },
  'iphone 16': { base: 750, storageMultiplier: { '128gb': 0.95, '256gb': 1.0, '512gb': 1.1 } }
}

/**
 * Condition multipliers - affect the reference price.
 */
const CONDITION_MULTIPLIERS: Record<string, number> = {
  'excellent': 1.1,
  'good': 1.0,
  'fair': 0.85,
  'poor': 0.7,
  'unknown': 0.9
}

/**
 * Battery health price adjustments.
 * Base price assumes ~85% battery health.
 */
export function getBatteryMultiplier(batteryHealth: number | null): number {
  if (batteryHealth === null) {
    return 0.95 // Unknown battery = slight discount
  }
  
  if (batteryHealth >= 95) return 1.08  // Near-new battery premium
  if (batteryHealth >= 90) return 1.03  // Good battery
  if (batteryHealth >= 85) return 1.0   // Reference point
  if (batteryHealth >= 80) return 0.95  // Acceptable
  if (batteryHealth >= 75) return 0.88  // May need replacement soon
  if (batteryHealth >= 70) return 0.80  // Needs replacement consideration
  return 0.70  // Poor battery, definite replacement needed
}

/**
 * Normalize model name for lookup.
 */
function normalizeModelName(model: string): string {
  return model
    .toLowerCase()
    .replace(/[,._-]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(\d+)\s*(pro|plus|max|mini)/gi, '$1 $2')
    .trim()
}

/**
 * Normalize storage string for lookup.
 */
function normalizeStorage(storage: string): string {
  return storage
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/,/g, '')
}

/**
 * Analyze price attractiveness for a device.
 * 
 * @param askingPrice - The seller's asking price
 * @param model - Device model name
 * @param storage - Storage capacity (e.g., "256 GB")
 * @param batteryHealth - Battery health percentage (optional)
 * @param condition - Device condition (optional)
 * @param location - Buyer location (for regional adjustments)
 * @returns Price analysis result
 */
export function analyzePriceAttractiveness(
  askingPrice: number,
  model: string,
  storage: string,
  batteryHealth: number | null,
  condition: string | null,
  location: string
): PriceAnalysis {
  // Normalize inputs for lookup
  const normalizedModel = normalizeModelName(model)
  const normalizedStorage = normalizeStorage(storage)
  const normalizedCondition = (condition || 'unknown').toLowerCase()
  
  // Find reference price data
  const refData = IPHONE_REFERENCE_PRICES[normalizedModel]
  
  if (!refData) {
    return {
      assessment: 'unknown',
      suggestedMinPrice: null,
      suggestedMaxPrice: null,
      percentFromAverage: null,
      explanation: `No reference price data available for "${model}". Cannot assess price.`,
      source: 'No data'
    }
  }
  
  // Calculate base reference price
  let referencePrice = refData.base
  
  // Apply storage multiplier
  const storageMultiplier = refData.storageMultiplier[normalizedStorage] || 1.0
  referencePrice *= storageMultiplier
  
  // Apply condition multiplier
  const conditionMultiplier = CONDITION_MULTIPLIERS[normalizedCondition] || CONDITION_MULTIPLIERS['unknown']
  referencePrice *= conditionMultiplier
  
  // Apply battery health multiplier
  const batteryMultiplier = getBatteryMultiplier(batteryHealth)
  referencePrice *= batteryMultiplier
  
  // Calculate price range (±15% from reference)
  const suggestedMinPrice = Math.round(referencePrice * 0.85)
  const suggestedMaxPrice = Math.round(referencePrice * 1.15)
  
  // Calculate percent difference from reference
  const percentFromAverage = Math.round(((askingPrice - referencePrice) / referencePrice) * 100)
  
  // Determine assessment
  let assessment: PriceAnalysis['assessment']
  let explanation: string
  
  if (askingPrice <= suggestedMinPrice * 0.9) {
    assessment = 'excellent'
    explanation = `Asking price (€${askingPrice}) is well below market value. This is an excellent deal if the device checks out. Fair market range: €${suggestedMinPrice}-€${suggestedMaxPrice}.`
  } else if (askingPrice <= referencePrice) {
    assessment = 'excellent'
    explanation = `Asking price (€${askingPrice}) is at or below the typical market value (€${Math.round(referencePrice)}). Good value. Fair market range: €${suggestedMinPrice}-€${suggestedMaxPrice}.`
  } else if (askingPrice <= suggestedMaxPrice) {
    assessment = 'fair'
    explanation = `Asking price (€${askingPrice}) is within the typical market range (€${suggestedMinPrice}-€${suggestedMaxPrice}). Consider negotiating toward €${Math.round(referencePrice)}.`
  } else if (askingPrice <= suggestedMaxPrice * 1.2) {
    assessment = 'overpriced'
    explanation = `Asking price (€${askingPrice}) is above the typical market range. Fair value would be €${suggestedMinPrice}-€${suggestedMaxPrice}. Try negotiating down.`
  } else {
    assessment = 'overpriced'
    explanation = `Asking price (€${askingPrice}) is significantly overpriced. Fair market value is €${suggestedMinPrice}-€${suggestedMaxPrice}. This may not be a good deal unless there are exceptional extras.`
  }
  
  // Add battery context if relevant
  if (batteryHealth !== null && batteryHealth < 80) {
    explanation += ` Note: Battery health (${batteryHealth}%) may require replacement soon (€50-€100 at Apple).`
  }
  
  return {
    assessment,
    suggestedMinPrice,
    suggestedMaxPrice,
    percentFromAverage,
    explanation,
    source: 'Latvia/EU used market reference (2024)'
  }
}

/**
 * Built-in reference price (EUR, good condition, ~85% battery) for a model and storage, or null if unknown.
 */
export function getReferencePrice(model: string, storage: string | null): number | null {
  const refData = IPHONE_REFERENCE_PRICES[normalizeModelName(model)]
  if (!refData) return null
  const storageMultiplier = storage ? refData.storageMultiplier[normalizeStorage(storage)] ?? 1.0 : 1.0
  return refData.base * storageMultiplier
}

/**
 * Get a list of supported models for price analysis.
 */
export function getSupportedModels(): string[] {
  return Object.keys(IPHONE_REFERENCE_PRICES).map(key => 
    key.split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  )
}
