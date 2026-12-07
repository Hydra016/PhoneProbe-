/**
 * Market valuation engine for used smartphones.
 * Calculates fair market value based on device condition and local market data.
 */

import type {
  ValuationInput,
  MarketValuation,
  ValuationComparison,
  RepairCostEstimate,
  ComparableListing,
  PhysicalConditionGrade
} from '../../shared/types/valuation'
import { estimatePrice, nominalStorageGb } from '../pricing/price-estimator'
import { getUserLocation } from '../location/location-service'

/** Apple repair cost estimates (EUR, Latvia/EU market) */
const APPLE_REPAIR_COSTS: Record<string, { apple: number; thirdParty: number }> = {
  'battery': { apple: 99, thirdParty: 50 },
  'screen': { apple: 329, thirdParty: 150 },
  'back-glass': { apple: 199, thirdParty: 80 },
  'camera': { apple: 169, thirdParty: 100 },
  'charging-port': { apple: 99, thirdParty: 40 }
}

/** Condition multipliers for valuation */
const CONDITION_MULTIPLIERS: Record<PhysicalConditionGrade, number> = {
  excellent: 1.05,
  good: 1.0,
  fair: 0.85,
  poor: 0.65
}

/** Accessory value additions (EUR) */
const ACCESSORY_VALUES = {
  originalBox: 15,
  charger: 10,
  cable: 5,
  earphones: 10
}

function roundToFive(value: number): number {
  return Math.round(value / 5) * 5
}

function calculateBatteryAdjustment(batteryHealth: number | null): { percentage: number; reason: string } {
  if (batteryHealth === null) {
    return { percentage: -5, reason: 'Battery health unknown (assumed ~80%)' }
  }
  
  // Reference point is 85% (typical for used phones)
  const referenceHealth = 85
  const difference = batteryHealth - referenceHealth
  
  if (batteryHealth >= 90) {
    return { percentage: Math.min(difference * 0.3, 5), reason: `Excellent battery health (${batteryHealth}%)` }
  } else if (batteryHealth >= 80) {
    return { percentage: difference * 0.3, reason: `Good battery health (${batteryHealth}%)` }
  } else if (batteryHealth >= 70) {
    return { percentage: -10, reason: `Battery needs replacement soon (${batteryHealth}%)` }
  } else {
    return { percentage: -20, reason: `Battery in poor condition (${batteryHealth}%), replacement required` }
  }
}

function calculateCycleCountAdjustment(cycleCount: number | null): { percentage: number; reason: string } | null {
  if (cycleCount === null) return null
  
  if (cycleCount < 300) {
    return { percentage: 2, reason: `Low cycle count (${cycleCount})` }
  } else if (cycleCount > 800) {
    return { percentage: -5, reason: `High cycle count (${cycleCount})` }
  }
  return null
}

function estimateRepairCosts(input: ValuationInput): RepairCostEstimate[] {
  const repairs: RepairCostEstimate[] = []
  
  // Battery replacement needed if health below 80%
  if (input.batteryHealth !== null && input.batteryHealth < 80) {
    repairs.push({
      component: 'Battery',
      cost: APPLE_REPAIR_COSTS.battery.thirdParty,
      currency: 'EUR',
      isAppleAuthorized: false,
      notes: `Battery at ${input.batteryHealth}% - replacement recommended`
    })
  }
  
  // Non-original parts may need replacement
  if (!input.hasOriginalParts) {
    repairs.push({
      component: 'Unknown Parts',
      cost: 50,
      currency: 'EUR',
      isAppleAuthorized: false,
      notes: 'Device has non-genuine parts that may cause issues'
    })
  }
  
  // Physical condition repairs
  if (input.physicalCondition === 'fair' || input.physicalCondition === 'poor') {
    repairs.push({
      component: 'Cosmetic Repairs',
      cost: input.physicalCondition === 'poor' ? 100 : 30,
      currency: 'EUR',
      isAppleAuthorized: false,
      notes: input.physicalCondition === 'poor' 
        ? 'Significant cosmetic damage present'
        : 'Minor cosmetic issues'
    })
  }
  
  return repairs
}

type PriceEstimateLinks = Pick<Awaited<ReturnType<typeof estimatePrice>>, 'sources' | 'manualSearchLinks'>

function buildManualCheckLinks(
  model: string,
  storageGb: number | null,
  countryCode: string | null,
  estimate: PriceEstimateLinks
): { name: string; url: string }[] {
  const query = encodeURIComponent(`${model}${storageGb ? ` ${storageGb}GB` : ''}`)
  // Model-specific marketplace pages and location-aware search links come from the price estimator
  const links: { name: string; url: string }[] = [
    ...estimate.sources.map(s => ({ name: s.name, url: s.url })),
    ...estimate.manualSearchLinks
  ]

  if (countryCode === 'LV') {
    links.push(
      { name: 'KurPirkt.lv', url: `https://www.kurpirkt.lv/meklet?q=${query}` },
      { name: 'Salidzini.lv', url: `https://www.salidzini.lv/search.php?q=${query}` }
    )
  }
  links.push({ name: 'Apple Refurbished (Price Ceiling)', url: 'https://www.apple.com/shop/refurbished' })

  const seen = new Set<string>()
  return links.filter(link => !seen.has(link.url) && seen.add(link.url))
}

/**
 * Calculate market valuation for a device.
 */
export async function calculateValuation(input: ValuationInput): Promise<MarketValuation> {
  const location = await getUserLocation()
  const storageGb = typeof input.storageGb === 'number' ? input.storageGb : nominalStorageGb(input.storageGb)
  
  // Get base market price from price estimator
  const priceEstimate = await estimatePrice({
    model: input.model,
    storage: storageGb,
    batteryHealth: input.batteryHealth,
    findings: [],
    askingPrice: null
  })
  
  const adjustments: MarketValuation['adjustments'] = []
  let baseValue = priceEstimate.estimatedValue ?? priceEstimate.marketMedian ?? null
  
  // If locked to another account, worth parts value only
  if (input.isLocked) {
    const partsValue = baseValue ? roundToFive(baseValue * 0.3) : null
    return {
      model: input.model,
      storageGb,
      valuatedAt: Date.now(),
      currency: priceEstimate.currency,
      location: {
        city: location.city,
        country: location.country,
        countryCode: location.countryCode
      },
      marketPrices: {
        marketMedian: priceEstimate.marketMedian,
        marketRange: priceEstimate.marketRange,
        sampleSize: priceEstimate.sampleSize,
        sources: priceEstimate.sources.map(s => s.name)
      },
      estimatedValue: {
        fairValue: partsValue,
        valueRange: partsValue ? { low: roundToFive(partsValue * 0.8), high: roundToFive(partsValue * 1.2) } : null,
        suggestedOffer: partsValue ? roundToFive(partsValue * 0.7) : null,
        maxRecommendedPrice: partsValue
      },
      adjustments: [{ reason: 'Device locked to another account - parts value only', percentageChange: -70, amountChange: baseValue ? -(baseValue * 0.7) : 0 }],
      confidence: 'low',
      confidenceReason: 'Locked device significantly limits usability and resale options',
      priceTrend: 'unknown',
      comparables: [],
      manualCheckLinks: buildManualCheckLinks(input.model, storageGb, location.countryCode, priceEstimate),
      repairEstimates: [],
      totalRepairCost: 0,
      notes: ['⚠️ This device is locked to another account and cannot be activated.', 'Value is based on parts/scrap value only.'],
      warnings: ['DO NOT BUY - Device is iCloud/Activation locked']
    }
  }
  
  if (baseValue === null) {
    return {
      model: input.model,
      storageGb,
      valuatedAt: Date.now(),
      currency: priceEstimate.currency,
      location: {
        city: location.city,
        country: location.country,
        countryCode: location.countryCode
      },
      marketPrices: {
        marketMedian: null,
        marketRange: null,
        sampleSize: 0,
        sources: []
      },
      estimatedValue: {
        fairValue: null,
        valueRange: null,
        suggestedOffer: null,
        maxRecommendedPrice: null
      },
      adjustments: [],
      confidence: 'low',
      confidenceReason: `No price data available for ${input.model}`,
      priceTrend: 'unknown',
      comparables: [],
      manualCheckLinks: buildManualCheckLinks(input.model, storageGb, location.countryCode, priceEstimate),
      repairEstimates: [],
      totalRepairCost: 0,
      notes: [`Unable to find market data for ${input.model}. Please check manual sources.`],
      warnings: []
    }
  }
  
  // Apply condition multiplier
  const conditionMultiplier = CONDITION_MULTIPLIERS[input.physicalCondition]
  if (conditionMultiplier !== 1.0) {
    const change = (conditionMultiplier - 1) * 100
    adjustments.push({
      reason: `Physical condition: ${input.physicalCondition}`,
      percentageChange: change,
      amountChange: baseValue * (conditionMultiplier - 1)
    })
  }
  
  // Battery adjustments (only add extra battery adjustments not covered by price estimator)
  if (input.batteryHealth !== null && input.batteryHealth < 70) {
    // Additional penalty for very poor battery
    const batteryAdj = calculateBatteryAdjustment(input.batteryHealth)
    adjustments.push({
      reason: batteryAdj.reason,
      percentageChange: batteryAdj.percentage,
      amountChange: baseValue * (batteryAdj.percentage / 100)
    })
  }
  
  // Cycle count adjustment
  const cycleAdj = calculateCycleCountAdjustment(input.cycleCount)
  if (cycleAdj) {
    adjustments.push({
      reason: cycleAdj.reason,
      percentageChange: cycleAdj.percentage,
      amountChange: baseValue * (cycleAdj.percentage / 100)
    })
  }
  
  // Non-original parts
  if (!input.hasOriginalParts) {
    adjustments.push({
      reason: 'Device has non-genuine parts',
      percentageChange: -10,
      amountChange: baseValue * -0.10
    })
  }
  
  // Repair history
  if (input.hasRepairHistory) {
    adjustments.push({
      reason: 'Previous repair history',
      percentageChange: -5,
      amountChange: baseValue * -0.05
    })
  }
  
  // Carrier locked
  if (input.carrierLocked) {
    adjustments.push({
      reason: 'Carrier locked (limits resale)',
      percentageChange: -10,
      amountChange: baseValue * -0.10
    })
  }
  
  // Warranty bonus
  if (input.warrantyStatus === 'active') {
    adjustments.push({
      reason: 'Active warranty coverage',
      percentageChange: 5,
      amountChange: baseValue * 0.05
    })
  }
  
  // Accessory bonuses
  const { includedAccessories } = input
  let accessoryValue = 0
  const accessoryReasons: string[] = []
  
  if (includedAccessories.originalBox) {
    accessoryValue += ACCESSORY_VALUES.originalBox
    accessoryReasons.push('original box')
  }
  if (includedAccessories.charger) {
    accessoryValue += ACCESSORY_VALUES.charger
    accessoryReasons.push('charger')
  }
  if (includedAccessories.cable) {
    accessoryValue += ACCESSORY_VALUES.cable
    accessoryReasons.push('cable')
  }
  if (includedAccessories.earphones) {
    accessoryValue += ACCESSORY_VALUES.earphones
    accessoryReasons.push('earphones')
  }
  
  if (accessoryValue > 0) {
    adjustments.push({
      reason: `Included accessories: ${accessoryReasons.join(', ')}`,
      percentageChange: (accessoryValue / baseValue) * 100,
      amountChange: accessoryValue
    })
  }
  
  // Calculate final value
  const totalAdjustment = adjustments.reduce((sum, adj) => sum + adj.amountChange, 0)
  const fairValue = roundToFive(baseValue + totalAdjustment)
  
  // Repair cost estimates
  const repairEstimates = estimateRepairCosts(input)
  const totalRepairCost = repairEstimates.reduce((sum, r) => sum + r.cost, 0)
  
  // Suggested offer and max price
  const suggestedOffer = roundToFive(fairValue * 0.85) // Start negotiations 15% below fair value
  const maxRecommendedPrice = roundToFive(fairValue * 1.05) // Don't pay more than 5% above fair value
  
  // Build comparables from price estimate
  const comparables: ComparableListing[] = priceEstimate.comparables.map(c => ({
    source: c.source,
    title: c.title,
    price: c.price,
    currency: c.currency,
    url: c.url,
    storageGb: c.storageGb,
    condition: c.condition,
    location: c.location,
    daysAgo: null
  }))
  
  // Build notes
  const notes: string[] = [...priceEstimate.notes]
  
  if (input.physicalCondition === 'excellent') {
    notes.push('Device in excellent condition commands premium pricing.')
  } else if (input.physicalCondition === 'poor') {
    notes.push('Poor physical condition significantly impacts resale value.')
  }
  
  // Build warnings
  const warnings: string[] = []
  
  if (input.batteryHealth !== null && input.batteryHealth < 80) {
    warnings.push(`Battery health at ${input.batteryHealth}% - factor in replacement cost of ~€${APPLE_REPAIR_COSTS.battery.thirdParty}`)
  }
  
  if (!input.hasOriginalParts) {
    warnings.push('Non-genuine parts detected - may affect reliability and future repairs')
  }
  
  if (input.carrierLocked) {
    warnings.push('Carrier locked devices have limited resale market')
  }
  
  // Determine confidence
  let confidence = priceEstimate.confidence
  let confidenceReason = ''
  
  if (priceEstimate.sampleSize >= 10) {
    confidenceReason = `Based on ${priceEstimate.sampleSize} recent listings`
  } else if (priceEstimate.sampleSize >= 5) {
    confidence = 'medium'
    confidenceReason = `Based on ${priceEstimate.sampleSize} listings (limited data)`
  } else if (priceEstimate.method === 'reference') {
    confidence = 'medium'
    confidenceReason = 'Based on reference price table, not live market data'
  } else {
    confidence = 'low'
    confidenceReason = 'Limited market data available'
  }
  
  return {
    model: input.model,
    storageGb,
    valuatedAt: Date.now(),
    currency: priceEstimate.currency,
    location: {
      city: location.city,
      country: location.country,
      countryCode: location.countryCode
    },
    marketPrices: {
      marketMedian: priceEstimate.marketMedian,
      marketRange: priceEstimate.marketRange,
      sampleSize: priceEstimate.sampleSize,
      sources: priceEstimate.sources.map(s => s.name)
    },
    estimatedValue: {
      fairValue,
      valueRange: { low: roundToFive(fairValue * 0.9), high: roundToFive(fairValue * 1.1) },
      suggestedOffer,
      maxRecommendedPrice
    },
    adjustments,
    confidence,
    confidenceReason,
    priceTrend: 'stable', // Would need historical data to determine trend
    comparables,
    manualCheckLinks: buildManualCheckLinks(input.model, storageGb, location.countryCode, priceEstimate),
    repairEstimates,
    totalRepairCost,
    notes,
    warnings
  }
}

/**
 * Compare asking price against valuation.
 */
export function compareAskingPrice(askingPrice: number, valuation: MarketValuation): ValuationComparison {
  if (valuation.estimatedValue.fairValue === null) {
    return {
      askingPrice,
      fairValue: null,
      priceDifference: null,
      percentageDifference: null,
      verdict: 'unknown',
      explanation: 'Unable to compare - no valuation data available'
    }
  }
  
  const fairValue = valuation.estimatedValue.fairValue
  const priceDifference = askingPrice - fairValue
  const percentageDifference = Math.round((priceDifference / fairValue) * 100)
  
  let verdict: ValuationComparison['verdict']
  let explanation: string
  
  if (percentageDifference <= -15) {
    verdict = 'great-deal'
    explanation = `Asking price is ${Math.abs(percentageDifference)}% below fair value - excellent deal if device checks out!`
  } else if (percentageDifference <= 5) {
    verdict = 'fair-price'
    explanation = `Asking price is within 5% of fair value - reasonable for the market.`
  } else if (percentageDifference <= 15) {
    verdict = 'slightly-high'
    explanation = `Asking price is ${percentageDifference}% above fair value - negotiate down to €${fairValue} or less.`
  } else {
    verdict = 'overpriced'
    explanation = `Asking price is ${percentageDifference}% above fair value - significantly overpriced. Fair price would be around €${fairValue}.`
  }
  
  return {
    askingPrice,
    fairValue,
    priceDifference,
    percentageDifference,
    verdict,
    explanation
  }
}
