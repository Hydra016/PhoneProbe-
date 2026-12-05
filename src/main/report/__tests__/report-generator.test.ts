import { describe, it, expect, beforeEach } from 'vitest'
import { ReportGenerator } from '../report-generator'
import type { ReportGenerationInput } from '../../../shared/types/report'
import type { Device, DiagnosticResult } from '../../../shared/types'
import type { SecurityVerification } from '../../../shared/types/security'
import type { BatteryDiagnosticsResult } from '../../../shared/types/battery'

describe('ReportGenerator', () => {
  let generator: ReportGenerator
  let mockDevice: Device
  let mockDiagnostics: DiagnosticResult[]

  beforeEach(() => {
    generator = new ReportGenerator()
    
    mockDevice = {
      id: 'test-device-001',
      type: 'ios',
      name: 'Test iPhone',
      model: 'iPhone15,2',
      marketingName: 'iPhone 14 Pro',
      connectionStatus: 'connected',
      serialNumber: 'TEST123',
      osVersion: '17.0'
    }

    mockDiagnostics = [
      {
        id: 'activation_state',
        name: 'Activation State',
        value: 'Activated',
        status: 'PASS',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp: Date.now(),
        confidence: 'HIGH'
      },
      {
        id: 'battery_level',
        name: 'Battery Level',
        value: 85,
        status: 'PASS',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp: Date.now(),
        confidence: 'HIGH'
      },
      {
        id: 'storage_capacity',
        name: 'Storage Capacity',
        value: '256 GB',
        status: 'PASS',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp: Date.now(),
        confidence: 'HIGH'
      }
    ]
  })

  describe('generateReport', () => {
    it('should generate a report with all provided data', () => {
      const input: ReportGenerationInput = {
        device: mockDevice,
        diagnostics: mockDiagnostics,
        isDemo: false
      }

      const report = generator.generateReport(input)

      expect(report.id).toMatch(/^report-/)
      expect(report.createdAt).toBeGreaterThan(0)
      expect(report.deviceInfo).toEqual(mockDevice)
      expect(report.diagnosticResults).toEqual(mockDiagnostics)
      expect(report.purchaseDecision).toBeDefined()
      expect(report.purchaseDecision.recommendation).toBeDefined()
    })

    it('should include battery diagnostics when provided', () => {
      const batteryDiagnostics: BatteryDiagnosticsResult = {
        level: 85,
        isCharging: false,
        externalPowerConnected: false,
        maximumCapacity: 92,
        cycleCount: 150,
        designCapacity: null,
        currentFullChargeCapacity: null,
        temperature: null,
        voltage: null,
        manufacturer: null,
        manufacturingDate: null,
        firstUseDate: null,
        isReplacement: null,
        dataSource: 'screenshot',
        unavailableFields: ['temperature', 'voltage']
      }

      const input: ReportGenerationInput = {
        device: mockDevice,
        diagnostics: mockDiagnostics,
        batteryDiagnostics,
        isDemo: false
      }

      const report = generator.generateReport(input)

      expect(report.batteryDiagnostics).toEqual(batteryDiagnostics)
      expect(report.evidenceSources.batteryDiagnostics).toBe('SCREENSHOT_AI')
    })

    it('should include security verification when provided', () => {
      const securityVerification: SecurityVerification = {
        activationLockStatus: 'unlocked',
        findMyStatus: 'disabled',
        mdmEnrolled: false,
        carrierLockStatus: 'unlocked',
        imeiBlacklistStatus: 'clean',
        verificationSources: {
          activationLock: 'usb',
          findMy: 'usb',
          mdm: 'usb',
          carrierLock: null,
          imeiBlacklist: null
        },
        manualCheckLinks: {
          appleCoverage: 'https://checkcoverage.apple.com',
          imeiCheck: 'https://www.numuri.lv',
          lmtCheck: 'https://www.lmt.lv',
          tele2Check: 'https://www.tele2.lv',
          biteCheck: 'https://www.bite.lv'
        }
      }

      const input: ReportGenerationInput = {
        device: mockDevice,
        diagnostics: mockDiagnostics,
        securityVerification,
        isDemo: false
      }

      const report = generator.generateReport(input)

      expect(report.securityVerification).toEqual(securityVerification)
      expect(report.evidenceSources.securityVerification).toBe('USB_DIAGNOSTIC')
    })

    it('should list unverified checks for missing data', () => {
      const input: ReportGenerationInput = {
        device: mockDevice,
        diagnostics: mockDiagnostics,
        isDemo: false
      }

      const report = generator.generateReport(input)

      expect(report.unverifiedChecks.length).toBeGreaterThan(0)
      expect(report.unverifiedChecks.some(c => c.includes('Battery maximum capacity'))).toBe(true)
      expect(report.unverifiedChecks.some(c => c.includes('Parts & service history'))).toBe(true)
      expect(report.unverifiedChecks.some(c => c.includes('Physical condition'))).toBe(true)
    })

    it('should not list battery as unverified when battery data provided', () => {
      const batteryDiagnostics: BatteryDiagnosticsResult = {
        level: 85,
        isCharging: false,
        externalPowerConnected: false,
        maximumCapacity: 92,
        cycleCount: 150,
        designCapacity: null,
        currentFullChargeCapacity: null,
        temperature: null,
        voltage: null,
        manufacturer: null,
        manufacturingDate: null,
        firstUseDate: null,
        isReplacement: null,
        dataSource: 'screenshot',
        unavailableFields: []
      }

      const input: ReportGenerationInput = {
        device: mockDevice,
        diagnostics: mockDiagnostics,
        batteryDiagnostics,
        isDemo: false
      }

      const report = generator.generateReport(input)

      expect(report.unverifiedChecks.some(c => c.includes('Battery maximum capacity'))).toBe(false)
      expect(report.unverifiedChecks.some(c => c.includes('Battery cycle count'))).toBe(false)
    })

    it('should track evidence sources correctly', () => {
      const input: ReportGenerationInput = {
        device: mockDevice,
        diagnostics: mockDiagnostics,
        isDemo: false
      }

      const report = generator.generateReport(input)

      expect(report.evidenceSources.deviceInfo).toBe('USB_DIAGNOSTIC')
      expect(report.evidenceSources.diagnostics).toBe('USB_DIAGNOSTIC')
      expect(report.evidenceSources.batteryDiagnostics).toBeNull()
      expect(report.evidenceSources.partsServiceHistory).toBeNull()
      expect(report.evidenceSources.aiAnalysis).toBeNull()
    })

    it('should mark evidence sources as DEMO_SIMULATED in demo mode', () => {
      const input: ReportGenerationInput = {
        device: mockDevice,
        diagnostics: mockDiagnostics,
        isDemo: true
      }

      const report = generator.generateReport(input)

      expect(report.evidenceSources.deviceInfo).toBe('DEMO_SIMULATED')
      expect(report.evidenceSources.diagnostics).toBe('DEMO_SIMULATED')
    })
  })

  describe('exportToJson', () => {
    it('should export a valid JSON string', () => {
      const input: ReportGenerationInput = {
        device: mockDevice,
        diagnostics: mockDiagnostics,
        isDemo: false
      }

      const report = generator.generateReport(input)
      const json = generator.exportToJson(report)

      expect(() => JSON.parse(json)).not.toThrow()
    })

    it('should include metadata with disclaimer', () => {
      const input: ReportGenerationInput = {
        device: mockDevice,
        diagnostics: mockDiagnostics,
        isDemo: false
      }

      const report = generator.generateReport(input)
      const json = generator.exportToJson(report)
      const parsed = JSON.parse(json)

      expect(parsed._metadata).toBeDefined()
      expect(parsed._metadata.reportId).toBe(report.id)
      expect(parsed._metadata.version).toBe('0.2.0')
      expect(parsed._metadata.disclaimer).toContain('measured facts')
      expect(parsed._metadata.disclaimer).toContain('AI interpretations')
    })

    it('should include device summary without sensitive data', () => {
      const input: ReportGenerationInput = {
        device: mockDevice,
        diagnostics: mockDiagnostics,
        isDemo: false
      }

      const report = generator.generateReport(input)
      const json = generator.exportToJson(report)
      const parsed = JSON.parse(json)

      expect(parsed.device.name).toBe(mockDevice.name)
      expect(parsed.device.model).toBe(mockDevice.model)
      expect(parsed.device.marketingName).toBe(mockDevice.marketingName)
      // Serial number should NOT be in export
      expect(parsed.device.serialNumber).toBeUndefined()
    })

    it('should include diagnostics summary with counts', () => {
      const input: ReportGenerationInput = {
        device: mockDevice,
        diagnostics: mockDiagnostics,
        isDemo: false
      }

      const report = generator.generateReport(input)
      const json = generator.exportToJson(report)
      const parsed = JSON.parse(json)

      expect(parsed.diagnostics.summary).toBeDefined()
      expect(parsed.diagnostics.summary.total).toBe(3)
      expect(parsed.diagnostics.summary.passed).toBe(3)
      expect(parsed.diagnostics.results).toHaveLength(3)
    })

    it('should include purchase decision details', () => {
      const input: ReportGenerationInput = {
        device: mockDevice,
        diagnostics: mockDiagnostics,
        isDemo: false
      }

      const report = generator.generateReport(input)
      const json = generator.exportToJson(report)
      const parsed = JSON.parse(json)

      expect(parsed.purchaseDecision).toBeDefined()
      expect(parsed.purchaseDecision.recommendation).toBeDefined()
      expect(parsed.purchaseDecision.deviceConditionScore).toBeDefined()
      expect(parsed.purchaseDecision.reasoning).toBeDefined()
    })

    it('should include unverified checks list', () => {
      const input: ReportGenerationInput = {
        device: mockDevice,
        diagnostics: mockDiagnostics,
        isDemo: false
      }

      const report = generator.generateReport(input)
      const json = generator.exportToJson(report)
      const parsed = JSON.parse(json)

      expect(Array.isArray(parsed.unverifiedChecks)).toBe(true)
      expect(parsed.unverifiedChecks.length).toBeGreaterThan(0)
    })

    it('should include evidence sources mapping', () => {
      const input: ReportGenerationInput = {
        device: mockDevice,
        diagnostics: mockDiagnostics,
        isDemo: false
      }

      const report = generator.generateReport(input)
      const json = generator.exportToJson(report)
      const parsed = JSON.parse(json)

      expect(parsed.evidenceSources).toBeDefined()
      expect(parsed.evidenceSources.deviceInfo).toBe('USB_DIAGNOSTIC')
      expect(parsed.evidenceSources.diagnostics).toBe('USB_DIAGNOSTIC')
    })

    it('should mark AI analysis as AI_INTERPRETATION when present', () => {
      const mockAIAnalysis = {
        findings: [],
        risk_factors: [],
        data_consistency: { has_inconsistencies: false, inconsistencies: [] },
        follow_up_questions: [],
        estimated_repair_costs: { total_minimum: null, total_maximum: null, currency: 'EUR', breakdown: [] },
        overall_assessment: {
          condition_rating: 'GOOD' as const,
          purchase_recommendation: 'BUY' as const,
          confidence: 'MEDIUM' as const,
          summary: 'Test summary',
          key_positives: [],
          key_concerns: []
        }
      }

      const input: ReportGenerationInput = {
        device: mockDevice,
        diagnostics: mockDiagnostics,
        aiAnalysis: mockAIAnalysis,
        isDemo: false
      }

      const report = generator.generateReport(input)
      const json = generator.exportToJson(report)
      const parsed = JSON.parse(json)

      expect(parsed.evidenceSources.aiAnalysis).toBe('AI_INTERPRETATION')
      expect(parsed.aiAnalysis).toBeDefined()
      expect(parsed.aiAnalysis._note).toContain('AI-generated interpretations')
    })
  })
})
