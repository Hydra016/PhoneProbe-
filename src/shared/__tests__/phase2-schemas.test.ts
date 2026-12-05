import { describe, it, expect } from 'vitest'
import {
  LLMProviderSchema,
  LLMSettingsSchema,
  LLMSettingsResponseSchema,
  BatteryHealthDataSchema,
  ComponentStatusSchema,
  PartsServiceHistorySchema,
  PurchaseRecommendationSchema,
  ScoreBreakdownSchema,
  InspectionReportSchema,
  ApiKeyProviderSchema,
  safeValidate
} from '../schemas'

describe('Phase 2 Zod Schemas', () => {
  describe('LLMProviderSchema', () => {
    it('validates valid LLM providers', () => {
      const providers = ['openai', 'ollama', 'none']
      
      for (const provider of providers) {
        const result = LLMProviderSchema.safeParse(provider)
        expect(result.success).toBe(true)
      }
    })

    it('rejects invalid LLM provider', () => {
      const result = LLMProviderSchema.safeParse('claude')
      expect(result.success).toBe(false)
    })
  })

  describe('LLMSettingsSchema', () => {
    it('validates valid LLM settings with endpoint', () => {
      const settings = {
        provider: 'ollama',
        ollamaEndpoint: 'http://localhost:11434'
      }

      const result = LLMSettingsSchema.safeParse(settings)
      expect(result.success).toBe(true)
    })

    it('validates settings without optional endpoint', () => {
      const settings = {
        provider: 'openai'
      }

      const result = LLMSettingsSchema.safeParse(settings)
      expect(result.success).toBe(true)
    })

    it('rejects invalid endpoint URL', () => {
      const settings = {
        provider: 'ollama',
        ollamaEndpoint: 'not-a-url'
      }

      const result = LLMSettingsSchema.safeParse(settings)
      expect(result.success).toBe(false)
    })
  })

  describe('LLMSettingsResponseSchema', () => {
    it('validates complete LLM settings response', () => {
      const response = {
        provider: 'openai',
        ollamaEndpoint: 'http://localhost:11434',
        hasOpenAIKey: true,
        hasOllamaKey: false
      }

      const result = LLMSettingsResponseSchema.safeParse(response)
      expect(result.success).toBe(true)
    })

    it('rejects response without required fields', () => {
      const response = {
        provider: 'openai'
        // Missing other required fields
      }

      const result = LLMSettingsResponseSchema.safeParse(response)
      expect(result.success).toBe(false)
    })
  })

  describe('BatteryHealthDataSchema', () => {
    it('validates complete battery health data', () => {
      const data = {
        maximumCapacity: 87,
        cycleCount: 342,
        batteryLevel: 65,
        isCharging: false,
        designCapacity: 3200,
        currentCapacity: 2784,
        temperature: 28.5,
        voltage: 3.85
      }

      const result = BatteryHealthDataSchema.safeParse(data)
      expect(result.success).toBe(true)
    })

    it('validates partial battery health data', () => {
      const data = {
        maximumCapacity: 92,
        cycleCount: 150
      }

      const result = BatteryHealthDataSchema.safeParse(data)
      expect(result.success).toBe(true)
    })

    it('validates empty battery health data', () => {
      const data = {}

      const result = BatteryHealthDataSchema.safeParse(data)
      expect(result.success).toBe(true)
    })

    it('rejects invalid maximum capacity', () => {
      const data = {
        maximumCapacity: 150 // Over 100%
      }

      const result = BatteryHealthDataSchema.safeParse(data)
      expect(result.success).toBe(false)
    })

    it('rejects negative cycle count', () => {
      const data = {
        cycleCount: -10
      }

      const result = BatteryHealthDataSchema.safeParse(data)
      expect(result.success).toBe(false)
    })
  })

  describe('ComponentStatusSchema', () => {
    it('validates all component status values', () => {
      const statuses = [
        'genuine',
        'genuine_replacement',
        'previously_used_genuine',
        'unknown',
        'repair_incomplete',
        'potential_inconsistency',
        'not_verified',
        'not_supported'
      ]

      for (const status of statuses) {
        const result = ComponentStatusSchema.safeParse(status)
        expect(result.success).toBe(true)
      }
    })

    it('rejects invalid component status', () => {
      const result = ComponentStatusSchema.safeParse('fake')
      expect(result.success).toBe(false)
    })
  })

  describe('PartsServiceHistorySchema', () => {
    it('validates complete parts history', () => {
      const history = {
        battery: 'genuine',
        display: 'genuine_replacement',
        camera: 'unknown',
        faceId: 'not_verified'
      }

      const result = PartsServiceHistorySchema.safeParse(history)
      expect(result.success).toBe(true)
    })

    it('validates empty parts history', () => {
      const history = {}

      const result = PartsServiceHistorySchema.safeParse(history)
      expect(result.success).toBe(true)
    })

    it('validates all component types', () => {
      const history = {
        battery: 'genuine',
        display: 'genuine',
        camera: 'genuine',
        wirelessCharging: 'genuine',
        faceId: 'genuine',
        touchId: 'genuine',
        speaker: 'genuine',
        microphone: 'genuine',
        rearCamera: 'genuine',
        frontCamera: 'genuine',
        haptics: 'genuine'
      }

      const result = PartsServiceHistorySchema.safeParse(history)
      expect(result.success).toBe(true)
    })
  })

  describe('PurchaseRecommendationSchema', () => {
    it('validates all recommendation values', () => {
      const recommendations = [
        'BUY',
        'BUY_IF_DISCOUNTED',
        'FURTHER_VERIFICATION_REQUIRED',
        'DO_NOT_BUY'
      ]

      for (const rec of recommendations) {
        const result = PurchaseRecommendationSchema.safeParse(rec)
        expect(result.success).toBe(true)
      }
    })

    it('rejects invalid recommendation', () => {
      const result = PurchaseRecommendationSchema.safeParse('MAYBE')
      expect(result.success).toBe(false)
    })
  })

  describe('ScoreBreakdownSchema', () => {
    it('validates valid score breakdown', () => {
      const breakdown = {
        category: 'Battery Health',
        score: 85,
        weight: 0.3,
        findings: ['Battery at 87% capacity', 'Cycle count: 342']
      }

      const result = ScoreBreakdownSchema.safeParse(breakdown)
      expect(result.success).toBe(true)
    })

    it('rejects score over 100', () => {
      const breakdown = {
        category: 'Test',
        score: 150,
        weight: 0.5,
        findings: []
      }

      const result = ScoreBreakdownSchema.safeParse(breakdown)
      expect(result.success).toBe(false)
    })

    it('rejects weight over 1', () => {
      const breakdown = {
        category: 'Test',
        score: 80,
        weight: 1.5,
        findings: []
      }

      const result = ScoreBreakdownSchema.safeParse(breakdown)
      expect(result.success).toBe(false)
    })
  })

  describe('InspectionReportSchema', () => {
    it('validates complete inspection report', () => {
      const report = {
        deviceId: 'device-001',
        overallScore: 78,
        recommendation: 'BUY_IF_DISCOUNTED',
        confidence: 'HIGH',
        scoreBreakdown: [
          {
            category: 'Battery',
            score: 70,
            weight: 0.3,
            findings: ['Battery at 87%']
          },
          {
            category: 'Display',
            score: 90,
            weight: 0.25,
            findings: ['No visible damage']
          }
        ],
        redFlags: ['Battery below 90%'],
        positiveNotes: ['Original display', 'No water damage'],
        aiInterpretations: ['Based on battery cycle count, expect replacement in 1-2 years'],
        measuredFacts: ['Battery capacity: 87%', 'Cycle count: 342'],
        createdAt: Date.now(),
        deviceSummary: {
          model: 'iPhone 15 Pro',
          osVersion: '17.0',
          storageCapacity: '256GB',
          batteryHealth: '87%'
        }
      }

      const result = InspectionReportSchema.safeParse(report)
      expect(result.success).toBe(true)
    })

    it('validates report without optional aiInterpretations', () => {
      const report = {
        deviceId: 'device-001',
        overallScore: 85,
        recommendation: 'BUY',
        confidence: 'MEDIUM',
        scoreBreakdown: [],
        redFlags: [],
        positiveNotes: ['Good condition'],
        measuredFacts: ['Battery: 95%'],
        createdAt: Date.now(),
        deviceSummary: {
          model: 'iPhone 14'
        }
      }

      const result = InspectionReportSchema.safeParse(report)
      expect(result.success).toBe(true)
    })

    it('rejects report with invalid overall score', () => {
      const report = {
        deviceId: 'device-001',
        overallScore: -5, // Invalid
        recommendation: 'BUY',
        confidence: 'HIGH',
        scoreBreakdown: [],
        redFlags: [],
        positiveNotes: [],
        measuredFacts: [],
        createdAt: Date.now(),
        deviceSummary: {
          model: 'iPhone 15'
        }
      }

      const result = InspectionReportSchema.safeParse(report)
      expect(result.success).toBe(false)
    })

    it('rejects report with empty deviceId', () => {
      const report = {
        deviceId: '', // Invalid
        overallScore: 80,
        recommendation: 'BUY',
        confidence: 'HIGH',
        scoreBreakdown: [],
        redFlags: [],
        positiveNotes: [],
        measuredFacts: [],
        createdAt: Date.now(),
        deviceSummary: {
          model: 'iPhone 15'
        }
      }

      const result = InspectionReportSchema.safeParse(report)
      expect(result.success).toBe(false)
    })
  })

  describe('ApiKeyProviderSchema', () => {
    it('validates valid API key providers', () => {
      const providers = ['openai', 'ollama']

      for (const provider of providers) {
        const result = ApiKeyProviderSchema.safeParse(provider)
        expect(result.success).toBe(true)
      }
    })

    it('rejects none as API key provider', () => {
      const result = ApiKeyProviderSchema.safeParse('none')
      expect(result.success).toBe(false)
    })

    it('rejects invalid API key provider', () => {
      const result = ApiKeyProviderSchema.safeParse('anthropic')
      expect(result.success).toBe(false)
    })
  })

  describe('safeValidate with Phase 2 schemas', () => {
    it('validates battery health data with safeValidate', () => {
      const data = {
        maximumCapacity: 92,
        cycleCount: 100,
        batteryLevel: 80
      }

      const result = safeValidate(BatteryHealthDataSchema, data, 'batteryHealth')
      expect(result).not.toBeNull()
      expect(result?.maximumCapacity).toBe(92)
    })

    it('returns null for invalid data', () => {
      const data = {
        maximumCapacity: 'not-a-number'
      }

      const result = safeValidate(BatteryHealthDataSchema, data, 'batteryHealth')
      expect(result).toBeNull()
    })
  })
})
