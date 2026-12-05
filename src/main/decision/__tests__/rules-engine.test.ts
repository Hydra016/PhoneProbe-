import { describe, it, expect } from 'vitest'
import { DecisionEngine } from '../rules-engine'
import { createDefaultInspectionData } from '../../../shared/types/decision'
import type { InspectionData } from '../../../shared/types/decision'

describe('DecisionEngine', () => {
  const engine = new DecisionEngine()

  describe('Hard blockers - DO_NOT_BUY', () => {
    it('returns DO_NOT_BUY when activation lock is locked', () => {
      const data: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'locked',
        imeiBlacklistStatus: 'clean'
      }

      const decision = engine.evaluate(data)

      expect(decision.recommendation).toBe('DO_NOT_BUY')
      expect(decision.criticalIssues).toContain(
        'Device has Activation Lock enabled - cannot be used without original owner credentials'
      )
      expect(decision.ownershipRiskLevel).toBe('critical')
    })

    it('returns DO_NOT_BUY when IMEI is blacklisted', () => {
      const data: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unlocked',
        imeiBlacklistStatus: 'blacklisted'
      }

      const decision = engine.evaluate(data)

      expect(decision.recommendation).toBe('DO_NOT_BUY')
      expect(decision.criticalIssues).toContain(
        'IMEI is blacklisted - device may be stolen, lost, or have outstanding payments'
      )
      expect(decision.ownershipRiskLevel).toBe('critical')
    })

    it('returns DO_NOT_BUY when MDM is enrolled', () => {
      const data: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        mdmEnrolled: true
      }

      const decision = engine.evaluate(data)

      expect(decision.recommendation).toBe('DO_NOT_BUY')
      expect(decision.criticalIssues).toContain(
        'Device is enrolled in MDM (Mobile Device Management) - may be a corporate device with restrictions'
      )
    })

    it('returns DO_NOT_BUY with multiple hard blockers', () => {
      const data: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'locked',
        imeiBlacklistStatus: 'blacklisted',
        mdmEnrolled: true
      }

      const decision = engine.evaluate(data)

      expect(decision.recommendation).toBe('DO_NOT_BUY')
      expect(decision.criticalIssues.length).toBeGreaterThanOrEqual(3)
    })
  })

  describe('Unknown critical checks - FURTHER_VERIFICATION_REQUIRED', () => {
    it('returns FURTHER_VERIFICATION_REQUIRED when activation lock is unknown', () => {
      const data: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unknown',
        imeiBlacklistStatus: 'clean'
      }

      const decision = engine.evaluate(data)

      expect(decision.recommendation).toBe('FURTHER_VERIFICATION_REQUIRED')
      expect(decision.ownershipRiskLevel).toBe('high')
    })

    it('returns FURTHER_VERIFICATION_REQUIRED when IMEI status is unknown', () => {
      const data: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unlocked',
        imeiBlacklistStatus: 'unknown'
      }

      const decision = engine.evaluate(data)

      expect(decision.recommendation).toBe('FURTHER_VERIFICATION_REQUIRED')
      expect(decision.ownershipRiskLevel).toBe('high')
    })

    it('returns FURTHER_VERIFICATION_REQUIRED when both critical checks are unknown', () => {
      const data: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unknown',
        imeiBlacklistStatus: 'unknown'
      }

      const decision = engine.evaluate(data)

      expect(decision.recommendation).toBe('FURTHER_VERIFICATION_REQUIRED')
      expect(decision.reasoning).toContain('not verified')
    })
  })

  describe('Score calculations', () => {
    it('calculates battery score based on health', () => {
      const dataGoodBattery: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        batteryHealth: 95,
        batteryCycleCount: 100
      }

      const decisionGood = engine.evaluate(dataGoodBattery)
      expect(decisionGood.batteryConditionScore).toBeGreaterThanOrEqual(90)

      const dataBadBattery: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        batteryHealth: 70,
        batteryCycleCount: 1200
      }

      const decisionBad = engine.evaluate(dataBadBattery)
      expect(decisionBad.batteryConditionScore).toBeLessThan(70)
    })

    it('calculates hardware score based on condition and parts', () => {
      const dataExcellent: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        physicalCondition: 'excellent',
        allPartsGenuine: true,
        hasReplacedParts: false,
        hasUnknownParts: false,
        failCount: 0,
        warningCount: 0
      }

      const decisionExcellent = engine.evaluate(dataExcellent)
      expect(decisionExcellent.hardwareConditionScore).toBeGreaterThanOrEqual(90)

      const dataPoor: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        physicalCondition: 'poor',
        allPartsGenuine: false,
        hasReplacedParts: true,
        hasUnknownParts: true,
        failCount: 2,
        warningCount: 3
      }

      const decisionPoor = engine.evaluate(dataPoor)
      expect(decisionPoor.hardwareConditionScore).toBeLessThan(50)
    })

    it('calculates overall device score as weighted average', () => {
      const data: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        batteryHealth: 85,
        physicalCondition: 'good',
        allPartsGenuine: true
      }

      const decision = engine.evaluate(data)
      
      // Device score should be between battery and hardware scores
      expect(decision.deviceConditionScore).toBeGreaterThan(0)
      expect(decision.deviceConditionScore).toBeLessThanOrEqual(100)
    })
  })

  describe('Inspection completeness', () => {
    it('reports low completeness when most data is missing', () => {
      const data = createDefaultInspectionData()

      const decision = engine.evaluate(data)

      expect(decision.inspectionCompleteness).toBeLessThan(50)
      expect(decision.confidenceLevel).toBe('low')
    })

    it('reports high completeness when all data is provided', () => {
      const data: InspectionData = {
        model: 'iPhone 14 Pro',
        storage: '256 GB',
        osVersion: '17.0',
        batteryHealth: 90,
        batteryCycleCount: 300,
        isActivated: true,
        activationLockStatus: 'unlocked',
        findMyStatus: 'disabled',
        mdmEnrolled: false,
        carrierLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        physicalCondition: 'good',
        allPartsGenuine: true,
        hasReplacedParts: false,
        hasUnknownParts: false,
        warningCount: 0,
        failCount: 0,
        passCount: 10,
        unknownCount: 0,
        askingPrice: 700,
        currency: 'EUR',
        location: 'Riga, Latvia'
      }

      const decision = engine.evaluate(data)

      expect(decision.inspectionCompleteness).toBeGreaterThanOrEqual(80)
      expect(decision.confidenceLevel).toBe('high')
    })
  })

  describe('Good device - BUY recommendation', () => {
    it('returns BUY for a device with no issues', () => {
      const data: InspectionData = {
        model: 'iPhone 14 Pro',
        storage: '256 GB',
        osVersion: '17.0',
        batteryHealth: 92,
        batteryCycleCount: 200,
        isActivated: true,
        activationLockStatus: 'unlocked',
        findMyStatus: 'disabled',
        mdmEnrolled: false,
        carrierLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        physicalCondition: 'excellent',
        allPartsGenuine: true,
        hasReplacedParts: false,
        hasUnknownParts: false,
        warningCount: 0,
        failCount: 0,
        passCount: 15,
        unknownCount: 0,
        askingPrice: 650,
        currency: 'EUR',
        location: 'Riga, Latvia'
      }

      const decision = engine.evaluate(data)

      expect(decision.recommendation).toBe('BUY')
      expect(decision.criticalIssues).toHaveLength(0)
      expect(decision.passedChecks.length).toBeGreaterThan(0)
      expect(decision.ownershipRiskLevel).toBe('low')
    })
  })

  describe('BUY_IF_DISCOUNTED scenarios', () => {
    it('returns BUY_IF_DISCOUNTED for device with low battery health', () => {
      const data: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        findMyStatus: 'disabled',
        batteryHealth: 72,
        batteryCycleCount: 800,
        physicalCondition: 'good',
        model: 'iPhone 13',
        storage: '128 GB',
        askingPrice: 400
      }

      const decision = engine.evaluate(data)

      expect(decision.recommendation).toBe('BUY_IF_DISCOUNTED')
      // Case insensitive check for "battery health is low"
      expect(decision.warnings.some(w => w.toLowerCase().includes('battery health') && w.toLowerCase().includes('low'))).toBe(true)
    })

    it('returns BUY_IF_DISCOUNTED for overpriced device', () => {
      const data: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        findMyStatus: 'disabled',
        batteryHealth: 85,
        physicalCondition: 'good',
        model: 'iPhone 12',
        storage: '64 GB',
        askingPrice: 600, // Overpriced for iPhone 12 64GB
        allPartsGenuine: true
      }

      const decision = engine.evaluate(data)

      expect(decision.recommendation).toBe('BUY_IF_DISCOUNTED')
      expect(decision.priceAttractiveness).toBe('overpriced')
    })
  })

  describe('Warnings generation', () => {
    it('warns about Find My being enabled', () => {
      const data: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        findMyStatus: 'enabled'
      }

      const decision = engine.evaluate(data)

      expect(decision.warnings).toContain(
        'Find My iPhone is enabled - must be disabled before purchase'
      )
    })

    it('warns about carrier lock', () => {
      const data: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        carrierLockStatus: 'locked'
      }

      const decision = engine.evaluate(data)

      expect(decision.warnings).toContain(
        'Device is carrier locked - may not work with all carriers'
      )
    })

    it('warns about unknown parts', () => {
      const data: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        hasUnknownParts: true
      }

      const decision = engine.evaluate(data)

      expect(decision.warnings).toContain('Device has unverified parts')
    })
  })

  describe('Negotiation strategy', () => {
    it('provides negotiation tips for battery issues', () => {
      const data: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        batteryHealth: 75,
        model: 'iPhone 13',
        storage: '128 GB'
      }

      const decision = engine.evaluate(data)

      // Case insensitive check - "Battery" or "battery"
      expect(decision.negotiationStrategy?.toLowerCase()).toContain('battery')
      expect(decision.negotiationStrategy?.toLowerCase()).toContain('replacement')
    })

    it('provides price negotiation tips when overpriced', () => {
      const data: InspectionData = {
        ...createDefaultInspectionData(),
        activationLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        model: 'iPhone 12',
        storage: '64 GB',
        askingPrice: 500
      }

      const decision = engine.evaluate(data)

      expect(decision.negotiationStrategy).not.toBeNull()
    })
  })
})
