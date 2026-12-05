/**
 * Decision rules engine for generating purchase recommendations.
 * Uses deterministic rules based on inspection data to produce structured recommendations.
 */

import type {
  PurchaseDecision,
  InspectionData,
  PurchaseRecommendation,
  OwnershipRiskLevel,
  ConfidenceLevel
} from '../../shared/types/decision'
import { analyzePriceAttractiveness } from './price-analyzer'

/**
 * Hard blockers that always result in DO_NOT_BUY.
 */
const HARD_BLOCKERS = {
  activationLock: 'Device has Activation Lock enabled - cannot be used without original owner credentials',
  blacklistedIMEI: 'IMEI is blacklisted - device may be stolen, lost, or have outstanding payments',
  mdmEnrolled: 'Device is enrolled in MDM (Mobile Device Management) - may be a corporate device with restrictions',
  notActivated: 'Device is not activated - may have issues or be carrier-locked'
}

/**
 * Critical checks that must be verified - if unknown, results in FURTHER_VERIFICATION_REQUIRED.
 */
const CRITICAL_CHECKS = [
  'activationLockStatus',
  'imeiBlacklistStatus'
]

/**
 * Calculate battery condition score (0-100).
 */
function calculateBatteryScore(data: InspectionData): { score: number; notes: string[] } {
  const notes: string[] = []
  
  if (data.batteryHealth === null) {
    notes.push('Battery health not verified')
    return { score: 50, notes }
  }
  
  let score = data.batteryHealth
  
  // Adjust for cycle count if available
  if (data.batteryCycleCount !== null) {
    if (data.batteryCycleCount > 1000) {
      score -= 15
      notes.push(`High cycle count (${data.batteryCycleCount}) - battery heavily used`)
    } else if (data.batteryCycleCount > 500) {
      score -= 8
      notes.push(`Moderate cycle count (${data.batteryCycleCount})`)
    } else {
      notes.push(`Battery cycle count (${data.batteryCycleCount}) is healthy`)
    }
  }
  
  // Add assessment notes
  if (data.batteryHealth >= 90) {
    notes.push('Excellent battery health')
  } else if (data.batteryHealth >= 80) {
    notes.push('Good battery health')
  } else if (data.batteryHealth >= 70) {
    notes.push('Battery may need replacement soon')
  } else {
    notes.push('Battery needs replacement')
  }
  
  return { score: Math.max(0, Math.min(100, score)), notes }
}

/**
 * Calculate hardware condition score (0-100).
 */
function calculateHardwareScore(data: InspectionData): { score: number; notes: string[] } {
  const notes: string[] = []
  let score = 100
  
  // Physical condition
  if (data.physicalCondition) {
    switch (data.physicalCondition) {
      case 'excellent':
        notes.push('Excellent physical condition')
        break
      case 'good':
        score -= 5
        notes.push('Good physical condition with minor wear')
        break
      case 'fair':
        score -= 15
        notes.push('Fair physical condition - visible wear')
        break
      case 'poor':
        score -= 30
        notes.push('Poor physical condition - significant damage')
        break
    }
  } else {
    score -= 10
    notes.push('Physical condition not assessed')
  }
  
  // Parts verification
  if (data.allPartsGenuine === true) {
    notes.push('All parts verified as genuine Apple')
  } else if (data.allPartsGenuine === false) {
    if (data.hasReplacedParts) {
      score -= 10
      notes.push('Has replaced parts')
    }
    if (data.hasUnknownParts) {
      score -= 15
      notes.push('Has unverified or third-party parts')
    }
  } else {
    score -= 5
    notes.push('Parts authenticity not fully verified')
  }
  
  // Diagnostic results
  if (data.failCount > 0) {
    score -= data.failCount * 10
    notes.push(`${data.failCount} diagnostic check(s) failed`)
  }
  
  if (data.warningCount > 0) {
    score -= data.warningCount * 3
    notes.push(`${data.warningCount} warning(s) in diagnostics`)
  }
  
  return { score: Math.max(0, Math.min(100, score)), notes }
}

/**
 * Assess ownership risk level.
 */
function assessOwnershipRisk(data: InspectionData): { level: OwnershipRiskLevel; notes: string[] } {
  const notes: string[] = []
  
  // Critical: Activation Lock or blacklisted IMEI
  if (data.activationLockStatus === 'locked') {
    notes.push('CRITICAL: Activation Lock is ON')
    return { level: 'critical', notes }
  }
  
  if (data.imeiBlacklistStatus === 'blacklisted') {
    notes.push('CRITICAL: IMEI is blacklisted')
    return { level: 'critical', notes }
  }
  
  // High risk: Unknown critical statuses
  const unknownCritical: string[] = []
  if (data.activationLockStatus === 'unknown') {
    unknownCritical.push('Activation Lock status unknown')
  }
  if (data.imeiBlacklistStatus === 'unknown') {
    unknownCritical.push('IMEI blacklist status unknown')
  }
  
  if (unknownCritical.length > 0) {
    notes.push(...unknownCritical)
    return { level: 'high', notes }
  }
  
  // Medium risk: Other concerns
  const mediumRiskFactors: string[] = []
  
  if (data.mdmEnrolled === true) {
    mediumRiskFactors.push('MDM enrolled - possible corporate device')
  } else if (data.mdmEnrolled === null) {
    mediumRiskFactors.push('MDM status unknown')
  }
  
  if (data.findMyStatus === 'enabled') {
    mediumRiskFactors.push('Find My is enabled - should be disabled before purchase')
  } else if (data.findMyStatus === 'unknown') {
    mediumRiskFactors.push('Find My status unknown')
  }
  
  if (data.carrierLockStatus === 'locked') {
    mediumRiskFactors.push('Carrier locked - may not work with all carriers')
  } else if (data.carrierLockStatus === 'unknown') {
    mediumRiskFactors.push('Carrier lock status unknown')
  }
  
  if (mediumRiskFactors.length >= 2) {
    notes.push(...mediumRiskFactors)
    return { level: 'medium', notes }
  }
  
  if (mediumRiskFactors.length === 1) {
    notes.push(...mediumRiskFactors)
    // Single medium-risk factor is still medium
    return { level: 'medium', notes }
  }
  
  // Low risk: All checks passed
  notes.push('No ownership concerns detected')
  if (data.activationLockStatus === 'unlocked') {
    notes.push('Activation Lock is OFF')
  }
  if (data.imeiBlacklistStatus === 'clean') {
    notes.push('IMEI is clean')
  }
  if (data.findMyStatus === 'disabled') {
    notes.push('Find My is disabled')
  }
  if (data.carrierLockStatus === 'unlocked') {
    notes.push('Device is carrier unlocked')
  }
  
  return { level: 'low', notes }
}

/**
 * Calculate inspection completeness (0-100).
 */
function calculateCompleteness(data: InspectionData): number {
  const checks = [
    // Identity & System
    data.model !== null,
    data.storage !== null,
    data.osVersion !== null,
    data.isActivated !== null,
    
    // Security
    data.activationLockStatus !== 'unknown',
    data.findMyStatus !== 'unknown',
    data.mdmEnrolled !== null,
    data.carrierLockStatus !== 'unknown',
    data.imeiBlacklistStatus !== 'unknown',
    
    // Battery
    data.batteryHealth !== null,
    data.batteryCycleCount !== null,
    
    // Hardware
    data.physicalCondition !== null,
    data.allPartsGenuine !== null
  ]
  
  const completedChecks = checks.filter(Boolean).length
  return Math.round((completedChecks / checks.length) * 100)
}

/**
 * Determine confidence level based on completeness and verification status.
 */
function determineConfidence(completeness: number, data: InspectionData): ConfidenceLevel {
  // Critical checks must be verified for high confidence
  const criticalVerified = data.activationLockStatus !== 'unknown' && 
                          data.imeiBlacklistStatus !== 'unknown'
  
  if (completeness >= 80 && criticalVerified) {
    return 'high'
  }
  
  if (completeness >= 50 || criticalVerified) {
    return 'medium'
  }
  
  return 'low'
}

/**
 * Generate negotiation strategy based on findings.
 */
function generateNegotiationStrategy(
  data: InspectionData,
  priceAssessment: string,
  criticalIssues: string[],
  warnings: string[]
): string | null {
  const points: string[] = []
  
  // Price-based negotiation
  if (priceAssessment === 'overpriced') {
    points.push('Price is above market value - negotiate down')
  }
  
  // Battery-based negotiation
  if (data.batteryHealth !== null) {
    if (data.batteryHealth < 80) {
      points.push(`Battery at ${data.batteryHealth}% will need replacement soon (€50-100 cost) - factor into price`)
    } else if (data.batteryHealth < 85) {
      points.push(`Battery at ${data.batteryHealth}% is acceptable but below ideal - slight discount justified`)
    }
  } else {
    points.push('Battery health unverified - ask for screenshot of Settings > Battery > Battery Health')
  }
  
  // Condition-based negotiation
  if (data.physicalCondition === 'fair' || data.physicalCondition === 'poor') {
    points.push('Physical condition shows wear - negotiate based on cosmetic issues')
  }
  
  // Parts-based negotiation
  if (data.hasReplacedParts) {
    points.push('Has replaced parts - verify if repairs were done by Apple/authorized provider')
  }
  if (data.hasUnknownParts) {
    points.push('Has unverified parts - ask about repair history, justify discount')
  }
  
  // Verification-based
  if (warnings.length > 0 || criticalIssues.length > 0) {
    points.push('Request seller to demonstrate all issues are resolved before finalizing')
  }
  
  if (points.length === 0) {
    return 'Device looks good. Fair market price is appropriate. Consider small discount for cash payment.'
  }
  
  return points.join('. ') + '.'
}

/**
 * Decision Engine class for evaluating inspection data and generating purchase recommendations.
 */
export class DecisionEngine {
  /**
   * Evaluate inspection data and generate a purchase decision.
   */
  evaluate(data: InspectionData): PurchaseDecision {
    const criticalIssues: string[] = []
    const warnings: string[] = []
    const passedChecks: string[] = []
    
    // Check for hard blockers
    if (data.activationLockStatus === 'locked') {
      criticalIssues.push(HARD_BLOCKERS.activationLock)
    }
    
    if (data.imeiBlacklistStatus === 'blacklisted') {
      criticalIssues.push(HARD_BLOCKERS.blacklistedIMEI)
    }
    
    if (data.mdmEnrolled === true) {
      criticalIssues.push(HARD_BLOCKERS.mdmEnrolled)
    }
    
    if (data.isActivated === false) {
      warnings.push('Device is not activated - verify activation is possible')
    }
    
    // Check for unverified critical items
    const unverifiedCritical: string[] = []
    if (data.activationLockStatus === 'unknown') {
      unverifiedCritical.push('Activation Lock status not verified')
    }
    if (data.imeiBlacklistStatus === 'unknown') {
      unverifiedCritical.push('IMEI blacklist status not verified')
    }
    
    // Calculate scores
    const batteryResult = calculateBatteryScore(data)
    const hardwareResult = calculateHardwareScore(data)
    const ownershipResult = assessOwnershipRisk(data)
    
    // Calculate overall device score
    const deviceConditionScore = Math.round(
      batteryResult.score * 0.35 + 
      hardwareResult.score * 0.65
    )
    
    // Calculate completeness and confidence
    const inspectionCompleteness = calculateCompleteness(data)
    const confidenceLevel = determineConfidence(inspectionCompleteness, data)
    
    // Analyze price if available
    let priceAssessment = 'unknown'
    let suggestedPrice: number | null = null
    
    if (data.askingPrice !== null && data.model && data.storage) {
      const priceAnalysis = analyzePriceAttractiveness(
        data.askingPrice,
        data.model,
        data.storage,
        data.batteryHealth,
        data.physicalCondition,
        data.location
      )
      priceAssessment = priceAnalysis.assessment
      suggestedPrice = priceAnalysis.suggestedMinPrice !== null && priceAnalysis.suggestedMaxPrice !== null
        ? Math.round((priceAnalysis.suggestedMinPrice + priceAnalysis.suggestedMaxPrice) / 2)
        : null
    }
    
    // Add passed checks
    if (data.activationLockStatus === 'unlocked') {
      passedChecks.push('Activation Lock is OFF')
    }
    if (data.imeiBlacklistStatus === 'clean') {
      passedChecks.push('IMEI is clean')
    }
    if (data.findMyStatus === 'disabled') {
      passedChecks.push('Find My is disabled')
    }
    if (data.carrierLockStatus === 'unlocked') {
      passedChecks.push('Device is carrier unlocked')
    }
    if (data.isActivated === true) {
      passedChecks.push('Device is activated')
    }
    if (data.batteryHealth !== null && data.batteryHealth >= 80) {
      passedChecks.push(`Battery health is good (${data.batteryHealth}%)`)
    }
    if (data.allPartsGenuine === true) {
      passedChecks.push('All parts verified as genuine')
    }
    if (data.physicalCondition === 'excellent' || data.physicalCondition === 'good') {
      passedChecks.push(`Physical condition is ${data.physicalCondition}`)
    }
    
    // Add warnings
    if (data.findMyStatus === 'enabled') {
      warnings.push('Find My iPhone is enabled - must be disabled before purchase')
    } else if (data.findMyStatus === 'unknown') {
      warnings.push('Find My status unknown - verify before purchase')
    }
    
    if (data.carrierLockStatus === 'locked') {
      warnings.push('Device is carrier locked - may not work with all carriers')
    } else if (data.carrierLockStatus === 'unknown') {
      warnings.push('Carrier lock status unknown')
    }
    
    if (data.batteryHealth !== null && data.batteryHealth < 80) {
      warnings.push(`Battery health is low (${data.batteryHealth}%) - may need replacement`)
    }
    
    if (data.hasUnknownParts) {
      warnings.push('Device has unverified parts')
    }
    
    if (data.physicalCondition === 'fair') {
      warnings.push('Physical condition shows wear')
    } else if (data.physicalCondition === 'poor') {
      warnings.push('Physical condition is poor - significant damage')
    }
    
    // Determine recommendation
    let recommendation: PurchaseRecommendation
    let reasoning: string
    
    if (criticalIssues.length > 0) {
      // Hard blockers present
      recommendation = 'DO_NOT_BUY'
      reasoning = `Critical issues detected: ${criticalIssues.join('; ')}. This device cannot be recommended for purchase.`
    } else if (unverifiedCritical.length > 0) {
      // Critical checks not verified
      recommendation = 'FURTHER_VERIFICATION_REQUIRED'
      reasoning = `Critical ownership checks not verified: ${unverifiedCritical.join('; ')}. Verify these before proceeding with purchase.`
    } else if (ownershipResult.level === 'high' || ownershipResult.level === 'critical') {
      // High ownership risk
      recommendation = 'FURTHER_VERIFICATION_REQUIRED'
      reasoning = `Ownership risk is ${ownershipResult.level}. ${ownershipResult.notes.join('. ')}. Additional verification recommended.`
    } else if (deviceConditionScore < 50 || warnings.length >= 4) {
      // Poor condition or many warnings
      recommendation = 'BUY_IF_DISCOUNTED'
      reasoning = `Device condition score is ${deviceConditionScore}/100 with ${warnings.length} warning(s). Consider only at a significant discount.`
    } else if (deviceConditionScore < 70 || warnings.length >= 2 || priceAssessment === 'overpriced') {
      // Moderate issues or overpriced
      recommendation = 'BUY_IF_DISCOUNTED'
      if (priceAssessment === 'overpriced') {
        reasoning = `Price is above market value. Device score: ${deviceConditionScore}/100. Negotiate for a better price or look elsewhere.`
      } else {
        reasoning = `Device has some concerns (score: ${deviceConditionScore}/100, ${warnings.length} warning(s)). Consider negotiating the price.`
      }
    } else {
      // Good device
      recommendation = 'BUY'
      reasoning = `Device passes all critical checks with a condition score of ${deviceConditionScore}/100. ${passedChecks.length} checks passed. ${priceAssessment === 'excellent' ? 'Price is attractive.' : 'Fair market price.'}`
    }
    
    // Generate negotiation strategy
    const negotiationStrategy = generateNegotiationStrategy(
      data,
      priceAssessment,
      criticalIssues,
      warnings
    )
    
    return {
      recommendation,
      deviceConditionScore,
      batteryConditionScore: batteryResult.score,
      hardwareConditionScore: hardwareResult.score,
      ownershipRiskLevel: ownershipResult.level,
      priceAttractiveness: priceAssessment as any,
      inspectionCompleteness,
      confidenceLevel,
      criticalIssues,
      warnings,
      passedChecks,
      suggestedPrice,
      negotiationStrategy,
      reasoning
    }
  }
}
