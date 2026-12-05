/**
 * Purchase decision types for the deterministic rules engine.
 */

import type { PurchaseRecommendationZ } from '../schemas'

export type PurchaseRecommendation = PurchaseRecommendationZ

export type OwnershipRiskLevel = 'low' | 'medium' | 'high' | 'critical'
export type PriceAttractiveness = 'excellent' | 'fair' | 'overpriced' | 'unknown'
export type ConfidenceLevel = 'high' | 'medium' | 'low'

export interface PurchaseDecision {
  /** Final purchase recommendation */
  recommendation: PurchaseRecommendation
  
  /** Overall device condition score (0-100) */
  deviceConditionScore: number
  
  /** Battery condition score (0-100) */
  batteryConditionScore: number
  
  /** Hardware condition score (0-100) */
  hardwareConditionScore: number
  
  /** Risk level for ownership/security issues */
  ownershipRiskLevel: OwnershipRiskLevel
  
  /** How attractive is the price */
  priceAttractiveness: PriceAttractiveness
  
  /** How complete is the inspection (0-100) */
  inspectionCompleteness: number
  
  /** Confidence in the recommendation */
  confidenceLevel: ConfidenceLevel
  
  /** Critical issues that must be addressed */
  criticalIssues: string[]
  
  /** Warnings to consider */
  warnings: string[]
  
  /** Checks that passed */
  passedChecks: string[]
  
  /** Suggested fair price (if calculable) */
  suggestedPrice: number | null
  
  /** Negotiation tips for the buyer */
  negotiationStrategy: string | null
  
  /** Detailed reasoning for the recommendation */
  reasoning: string
}

export interface InspectionData {
  /** Device model (e.g., "iPhone 14 Pro") */
  model: string | null
  
  /** Storage capacity (e.g., "256 GB") */
  storage: string | null
  
  /** iOS version */
  osVersion: string | null
  
  /** Battery health percentage (0-100) */
  batteryHealth: number | null
  
  /** Battery cycle count */
  batteryCycleCount: number | null
  
  /** Whether device is activated */
  isActivated: boolean | null
  
  /** Activation Lock status */
  activationLockStatus: 'locked' | 'unlocked' | 'unknown'
  
  /** Find My iPhone status */
  findMyStatus: 'enabled' | 'disabled' | 'unknown'
  
  /** MDM enrollment status */
  mdmEnrolled: boolean | null
  
  /** Carrier lock status */
  carrierLockStatus: 'unlocked' | 'locked' | 'unknown'
  
  /** IMEI blacklist status */
  imeiBlacklistStatus: 'clean' | 'blacklisted' | 'unknown'
  
  /** Physical condition overall */
  physicalCondition: 'excellent' | 'good' | 'fair' | 'poor' | null
  
  /** Whether parts are all genuine */
  allPartsGenuine: boolean | null
  
  /** Whether there are replaced parts */
  hasReplacedParts: boolean
  
  /** Whether there are unknown parts */
  hasUnknownParts: boolean
  
  /** Number of diagnostic warnings */
  warningCount: number
  
  /** Number of diagnostic failures */
  failCount: number
  
  /** Number of passed diagnostics */
  passCount: number
  
  /** Number of unknown/manual check required diagnostics */
  unknownCount: number
  
  /** Asking price */
  askingPrice: number | null
  
  /** Currency */
  currency: string
  
  /** Location */
  location: string
}

/** Create default inspection data */
export function createDefaultInspectionData(): InspectionData {
  return {
    model: null,
    storage: null,
    osVersion: null,
    batteryHealth: null,
    batteryCycleCount: null,
    isActivated: null,
    activationLockStatus: 'unknown',
    findMyStatus: 'unknown',
    mdmEnrolled: null,
    carrierLockStatus: 'unknown',
    imeiBlacklistStatus: 'unknown',
    physicalCondition: null,
    allPartsGenuine: null,
    hasReplacedParts: false,
    hasUnknownParts: false,
    warningCount: 0,
    failCount: 0,
    passCount: 0,
    unknownCount: 0,
    askingPrice: null,
    currency: 'EUR',
    location: 'Riga, Latvia'
  }
}
