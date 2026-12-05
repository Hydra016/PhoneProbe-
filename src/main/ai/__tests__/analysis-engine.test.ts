import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AIAnalysisEngine } from '../analysis-engine'

// Mock the LLMClient
vi.mock('../llm-client', () => ({
  LLMClient: vi.fn().mockImplementation(() => ({
    isConfigured: vi.fn().mockReturnValue(true),
    analyzeText: vi.fn(),
    analyzeImage: vi.fn()
  }))
}))

describe('AIAnalysisEngine', () => {
  let engine: AIAnalysisEngine

  beforeEach(() => {
    engine = new AIAnalysisEngine({
      provider: 'openai',
      apiKey: 'test-key'
    })
  })

  describe('constructor', () => {
    it('should create engine with OpenAI provider', () => {
      const openaiEngine = new AIAnalysisEngine({
        provider: 'openai',
        apiKey: 'test-key'
      })
      expect(openaiEngine).toBeDefined()
      expect(openaiEngine.isConfigured()).toBe(true)
    })

    it('should create engine with Ollama provider', () => {
      const ollamaEngine = new AIAnalysisEngine({
        provider: 'ollama',
        ollamaEndpoint: 'http://localhost:11434'
      })
      expect(ollamaEngine).toBeDefined()
    })
  })

  describe('analyzeBatteryScreenshot', () => {
    it('should return valid battery analysis structure on success', async () => {
      const mockResponse = JSON.stringify({
        extracted_data: {
          maximum_capacity_percent: 87,
          cycle_count: 450,
          peak_performance_status: 'Normal',
          health_message: null,
          optimized_charging_enabled: true
        },
        confidence: 'HIGH',
        warnings: [],
        raw_text_observed: 'Maximum Capacity 87%'
      })

      // Access the mocked client
      const mockClient = (engine as any).client
      mockClient.analyzeImage.mockResolvedValue(mockResponse)

      const result = await engine.analyzeBatteryScreenshot('base64data')

      expect(result).toHaveProperty('extracted_data')
      expect(result.extracted_data).toHaveProperty('maximum_capacity_percent')
      expect(result).toHaveProperty('confidence')
      expect(result).toHaveProperty('warnings')
    })

    it('should return default structure on parse failure', async () => {
      const mockClient = (engine as any).client
      mockClient.analyzeImage.mockResolvedValue('invalid json response')

      const result = await engine.analyzeBatteryScreenshot('base64data')

      expect(result.confidence).toBe('LOW')
      expect(result.extracted_data.maximum_capacity_percent).toBeNull()
      expect(result.warnings).toContain('Analysis could not be completed - please verify manually')
    })
  })

  describe('analyzePartsScreenshot', () => {
    it('should return valid parts analysis structure on success', async () => {
      const mockResponse = JSON.stringify({
        components: [
          {
            name: 'Battery',
            status: 'genuine',
            original_status_text: 'Genuine Apple Part',
            has_warning: false,
            warning_text: null
          }
        ],
        device_info: {
          ios_version_visible: '17.0',
          device_model_visible: 'iPhone 14'
        },
        overall_assessment: {
          all_genuine: true,
          has_replaced_parts: false,
          has_unknown_parts: false,
          has_warnings: false
        },
        confidence: 'HIGH',
        concerns: [],
        raw_text_observed: 'Battery - Genuine Apple Part'
      })

      const mockClient = (engine as any).client
      mockClient.analyzeImage.mockResolvedValue(mockResponse)

      const result = await engine.analyzePartsScreenshot('base64data')

      expect(result).toHaveProperty('components')
      expect(result.components).toBeInstanceOf(Array)
      expect(result).toHaveProperty('overall_assessment')
      expect(result.overall_assessment).toHaveProperty('all_genuine')
    })

    it('should return default structure on parse failure', async () => {
      const mockClient = (engine as any).client
      mockClient.analyzeImage.mockResolvedValue('not valid json')

      const result = await engine.analyzePartsScreenshot('base64data')

      expect(result.confidence).toBe('LOW')
      expect(result.components).toHaveLength(0)
    })
  })

  describe('analyzePhysicalCondition', () => {
    it('should return valid physical condition structure on success', async () => {
      const mockResponse = JSON.stringify({
        identified_issues: [
          {
            category: 'SCREEN',
            issue: 'Minor scratch on display',
            severity: 'MINOR',
            location: 'Top right corner',
            repair_recommended: false
          }
        ],
        overall_condition: 'GOOD',
        condition_summary: 'Device is in good condition with minor cosmetic wear.',
        photo_quality: {
          adequate_for_assessment: true,
          issues: []
        },
        signs_of_refurbishment: {
          detected: false,
          indicators: []
        },
        confidence: 'HIGH',
        recommendations: ['Normal wear for used device']
      })

      const mockClient = (engine as any).client
      mockClient.analyzeImage.mockResolvedValue(mockResponse)

      const result = await engine.analyzePhysicalCondition(['base64image'])

      expect(result).toHaveProperty('identified_issues')
      expect(result).toHaveProperty('overall_condition')
      expect(result.overall_condition).toBe('GOOD')
    })

    it('should return default structure for empty images array', async () => {
      const result = await engine.analyzePhysicalCondition([])

      expect(result.overall_condition).toBe('FAIR')
      expect(result.photo_quality.adequate_for_assessment).toBe(false)
    })
  })

  describe('analyzeFullInspection', () => {
    it('should return valid inspection analysis structure on success', async () => {
      const mockResponse = JSON.stringify({
        findings: [
          {
            id: 'finding-1',
            category: 'BATTERY',
            title: 'Good battery health',
            description: 'Battery is at 87% capacity',
            severity: 'INFO',
            evidence_source: 'USB_DIAGNOSTIC',
            is_verified_fact: true
          }
        ],
        risk_factors: [],
        data_consistency: {
          has_inconsistencies: false,
          inconsistencies: []
        },
        follow_up_questions: [],
        estimated_repair_costs: {
          total_minimum: null,
          total_maximum: null,
          currency: 'USD',
          breakdown: []
        },
        overall_assessment: {
          condition_rating: 'GOOD',
          purchase_recommendation: 'BUY',
          confidence: 'HIGH',
          summary: 'Device is in good condition.',
          key_positives: ['Good battery health'],
          key_concerns: []
        }
      })

      const mockClient = (engine as any).client
      mockClient.analyzeText.mockResolvedValue(mockResponse)

      const diagnostics = [
        {
          id: 'battery-level',
          name: 'Battery Level',
          value: '85%',
          status: 'PASS' as const,
          evidenceSource: 'USB_DIAGNOSTIC' as const,
          timestamp: Date.now(),
          confidence: 'HIGH' as const
        }
      ]

      const result = await engine.analyzeFullInspection(diagnostics)

      expect(result).toHaveProperty('findings')
      expect(result).toHaveProperty('overall_assessment')
      expect(result.overall_assessment).toHaveProperty('purchase_recommendation')
    })

    it('should redact sensitive data before sending to LLM', async () => {
      const mockClient = (engine as any).client
      let capturedPrompt = ''
      mockClient.analyzeText.mockImplementation((_sys: string, user: string) => {
        capturedPrompt = user
        return JSON.stringify({
          findings: [],
          risk_factors: [],
          data_consistency: { has_inconsistencies: false, inconsistencies: [] },
          follow_up_questions: [],
          estimated_repair_costs: { total_minimum: null, total_maximum: null, currency: 'USD', breakdown: [] },
          overall_assessment: {
            condition_rating: 'GOOD',
            purchase_recommendation: 'BUY',
            confidence: 'MEDIUM',
            summary: 'Test',
            key_positives: [],
            key_concerns: []
          }
        })
      })

      const diagnostics = [
        {
          id: 'imei',
          name: 'IMEI',
          value: '353456789012345',
          status: 'PASS' as const,
          evidenceSource: 'USB_DIAGNOSTIC' as const,
          timestamp: Date.now(),
          confidence: 'HIGH' as const
        }
      ]

      await engine.analyzeFullInspection(diagnostics)

      // The IMEI should be redacted
      expect(capturedPrompt).not.toContain('353456789012345')
      expect(capturedPrompt).toContain('[REDACTED_IMEI]')
    })

    it('should return default structure on parse failure', async () => {
      const mockClient = (engine as any).client
      mockClient.analyzeText.mockResolvedValue('invalid response')

      const result = await engine.analyzeFullInspection([])

      expect(result.overall_assessment.purchase_recommendation).toBe('FURTHER_VERIFICATION_REQUIRED')
      expect(result.overall_assessment.confidence).toBe('LOW')
    })
  })

  describe('JSON parsing', () => {
    it('should extract JSON from markdown code blocks', async () => {
      const mockResponse = `
Here's the analysis:

\`\`\`json
{
  "extracted_data": {
    "maximum_capacity_percent": 92,
    "cycle_count": 200,
    "peak_performance_status": "Normal",
    "health_message": null,
    "optimized_charging_enabled": true
  },
  "confidence": "HIGH",
  "warnings": [],
  "raw_text_observed": "92%"
}
\`\`\`

That's the analysis.
`
      const mockClient = (engine as any).client
      mockClient.analyzeImage.mockResolvedValue(mockResponse)

      const result = await engine.analyzeBatteryScreenshot('base64data')

      expect(result.extracted_data.maximum_capacity_percent).toBe(92)
      expect(result.confidence).toBe('HIGH')
    })

    it('should extract JSON object from plain text response', async () => {
      const mockResponse = `The analysis shows {"extracted_data":{"maximum_capacity_percent":88,"cycle_count":null,"peak_performance_status":"Normal","health_message":null,"optimized_charging_enabled":null},"confidence":"MEDIUM","warnings":[]}`
      
      const mockClient = (engine as any).client
      mockClient.analyzeImage.mockResolvedValue(mockResponse)

      const result = await engine.analyzeBatteryScreenshot('base64data')

      expect(result.extracted_data.maximum_capacity_percent).toBe(88)
    })
  })
})
