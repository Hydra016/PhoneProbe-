import { describe, it, expect } from 'vitest'
import { analyzeListingDiscrepancies } from '../listing-analyzer'
import type { MarketplaceListing } from '../../../shared/types/marketplace'
import type { InspectionData } from '../../../shared/types/decision'
import { createDefaultMarketplaceListing } from '../../../shared/types/marketplace'
import { createDefaultInspectionData } from '../../../shared/types/decision'

describe('analyzeListingDiscrepancies', () => {
  describe('Model comparison', () => {
    it('detects exact model match', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedModel: 'iPhone 14 Pro'
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        model: 'iPhone 14 Pro'
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      expect(result.matchedFields).toContain('model')
      expect(result.discrepancies.filter(d => d.field === 'model')).toHaveLength(0)
    })

    it('detects critical model mismatch', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedModel: 'iPhone 14 Pro'
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        model: 'iPhone 13'
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      expect(result.hasCriticalDiscrepancies).toBe(true)
      const modelDiscrepancy = result.discrepancies.find(d => d.field === 'model')
      expect(modelDiscrepancy).toBeDefined()
      expect(modelDiscrepancy?.severity).toBe('critical')
      expect(modelDiscrepancy?.advertised).toBe('iPhone 14 Pro')
      expect(modelDiscrepancy?.actual).toBe('iPhone 13')
    })

    it('detects partial model match as warning', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedModel: 'iPhone 14'
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        model: 'iPhone 14 Pro'
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      const modelDiscrepancy = result.discrepancies.find(d => d.field === 'model')
      expect(modelDiscrepancy).toBeDefined()
      expect(modelDiscrepancy?.severity).toBe('warning')
    })
  })

  describe('Storage comparison', () => {
    it('detects exact storage match', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedStorage: '256 GB'
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        storage: '256 GB'
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      expect(result.matchedFields).toContain('storage')
    })

    it('handles different storage formatting', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedStorage: '256GB'
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        storage: '256 GB'
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      expect(result.matchedFields).toContain('storage')
    })

    it('detects critical storage mismatch (less than advertised)', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedStorage: '256 GB'
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        storage: '128 GB'
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      expect(result.hasCriticalDiscrepancies).toBe(true)
      const storageDiscrepancy = result.discrepancies.find(d => d.field === 'storage')
      expect(storageDiscrepancy).toBeDefined()
      expect(storageDiscrepancy?.severity).toBe('critical')
      expect(storageDiscrepancy?.description).toContain('misrepresentation')
    })

    it('detects bonus storage (more than advertised) as info', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedStorage: '128 GB'
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        storage: '256 GB'
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      const storageDiscrepancy = result.discrepancies.find(d => d.field === 'storage')
      expect(storageDiscrepancy).toBeDefined()
      expect(storageDiscrepancy?.severity).toBe('info')
      expect(storageDiscrepancy?.description).toContain('Bonus')
    })
  })

  describe('Battery health comparison', () => {
    it('detects exact battery health match', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedBatteryHealth: 90
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        batteryHealth: 90
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      expect(result.matchedFields).toContain('batteryHealth')
    })

    it('allows small battery health variance (±2%)', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedBatteryHealth: 90
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        batteryHealth: 89
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      // 1% difference should be within margin
      expect(result.discrepancies.filter(d => d.field === 'batteryHealth')).toHaveLength(0)
    })

    it('detects critical battery health exaggeration (>10%)', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedBatteryHealth: 95
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        batteryHealth: 82
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      expect(result.hasCriticalDiscrepancies).toBe(true)
      const batteryDiscrepancy = result.discrepancies.find(d => d.field === 'batteryHealth')
      expect(batteryDiscrepancy).toBeDefined()
      expect(batteryDiscrepancy?.severity).toBe('critical')
      expect(batteryDiscrepancy?.description).toContain('misrepresentation')
    })

    it('detects warning-level battery health discrepancy (5-10%)', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedBatteryHealth: 90
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        batteryHealth: 83
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      expect(result.hasWarningDiscrepancies).toBe(true)
      const batteryDiscrepancy = result.discrepancies.find(d => d.field === 'batteryHealth')
      expect(batteryDiscrepancy).toBeDefined()
      expect(batteryDiscrepancy?.severity).toBe('warning')
    })

    it('detects better-than-advertised battery as info', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedBatteryHealth: 85
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        batteryHealth: 92
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      const batteryDiscrepancy = result.discrepancies.find(d => d.field === 'batteryHealth')
      expect(batteryDiscrepancy).toBeDefined()
      expect(batteryDiscrepancy?.severity).toBe('info')
      expect(batteryDiscrepancy?.description).toContain('better than advertised')
    })
  })

  describe('Condition comparison', () => {
    it('detects matching condition', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedCondition: 'good'
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        physicalCondition: 'good'
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      expect(result.matchedFields).toContain('condition')
    })

    it('detects critical condition mismatch (excellent → poor)', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedCondition: 'excellent'
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        physicalCondition: 'fair'
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      expect(result.hasCriticalDiscrepancies).toBe(true)
      const conditionDiscrepancy = result.discrepancies.find(d => d.field === 'condition')
      expect(conditionDiscrepancy).toBeDefined()
      expect(conditionDiscrepancy?.severity).toBe('critical')
    })

    it('detects warning-level condition discrepancy', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedCondition: 'good'
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        physicalCondition: 'fair'
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      expect(result.hasWarningDiscrepancies).toBe(true)
      const conditionDiscrepancy = result.discrepancies.find(d => d.field === 'condition')
      expect(conditionDiscrepancy).toBeDefined()
      expect(conditionDiscrepancy?.severity).toBe('warning')
    })

    it('detects better-than-advertised condition as info', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedCondition: 'fair'
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        physicalCondition: 'excellent'
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      const conditionDiscrepancy = result.discrepancies.find(d => d.field === 'condition')
      expect(conditionDiscrepancy).toBeDefined()
      expect(conditionDiscrepancy?.severity).toBe('info')
    })
  })

  describe('Unverifiable fields', () => {
    it('reports fields not advertised as unverifiable', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedModel: null,
        advertisedBatteryHealth: null
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        model: 'iPhone 14',
        batteryHealth: 90
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      expect(result.unverifiableFields).toContain('model (not advertised)')
      expect(result.unverifiableFields).toContain('battery health (not advertised)')
    })

    it('reports fields not detected as unverifiable', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedModel: 'iPhone 14',
        advertisedStorage: '256 GB'
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        model: null,
        storage: null
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      expect(result.unverifiableFields).toContain('model (not detected)')
      expect(result.unverifiableFields).toContain('storage (not detected)')
    })
  })

  describe('Multiple discrepancies', () => {
    it('detects multiple discrepancies correctly', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedModel: 'iPhone 14 Pro',
        advertisedStorage: '256 GB',
        advertisedBatteryHealth: 95,
        advertisedCondition: 'excellent'
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        model: 'iPhone 13',
        storage: '128 GB',
        batteryHealth: 78,
        physicalCondition: 'fair'
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      expect(result.discrepancies.length).toBe(4)
      expect(result.hasCriticalDiscrepancies).toBe(true)
      
      // Should have critical discrepancies for model, storage, battery, condition
      const criticalCount = result.discrepancies.filter(d => d.severity === 'critical').length
      expect(criticalCount).toBeGreaterThanOrEqual(3)
    })

    it('reports all matched fields when no discrepancies', () => {
      const listing: MarketplaceListing = {
        ...createDefaultMarketplaceListing(),
        advertisedModel: 'iPhone 14',
        advertisedStorage: '128 GB',
        advertisedBatteryHealth: 90,
        advertisedCondition: 'good'
      }

      const inspection: InspectionData = {
        ...createDefaultInspectionData(),
        model: 'iPhone 14',
        storage: '128 GB',
        batteryHealth: 90,
        physicalCondition: 'good'
      }

      const result = analyzeListingDiscrepancies(listing, inspection)

      expect(result.discrepancies).toHaveLength(0)
      expect(result.hasCriticalDiscrepancies).toBe(false)
      expect(result.hasWarningDiscrepancies).toBe(false)
      expect(result.matchedFields).toContain('model')
      expect(result.matchedFields).toContain('storage')
      expect(result.matchedFields).toContain('batteryHealth')
      expect(result.matchedFields).toContain('condition')
    })
  })
})
