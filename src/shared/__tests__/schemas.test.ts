import { describe, it, expect } from 'vitest'
import {
  DeviceSchema,
  DiagnosticResultSchema,
  SettingsDataSchema,
  DependencyCheckResultSchema,
  IdeviceInfoDataSchema,
  safeValidate,
  strictValidate
} from '../schemas'

describe('Zod Schemas', () => {
  describe('DeviceSchema', () => {
    it('validates a valid device', () => {
      const device = {
        id: 'test-device-001',
        type: 'ios',
        name: 'iPhone',
        model: 'iPhone16,1',
        marketingName: 'iPhone 15 Pro',
        connectionStatus: 'connected',
        serialNumber: 'ABC123',
        osVersion: '17.0'
      }

      const result = DeviceSchema.safeParse(device)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.id).toBe('test-device-001')
        expect(result.data.type).toBe('ios')
      }
    })

    it('rejects an invalid device type', () => {
      const device = {
        id: 'test-device-001',
        type: 'windows-phone', // Invalid
        name: 'Phone',
        model: 'Model1',
        marketingName: 'Some Phone',
        connectionStatus: 'connected'
      }

      const result = DeviceSchema.safeParse(device)
      expect(result.success).toBe(false)
    })

    it('rejects an empty id', () => {
      const device = {
        id: '', // Invalid - empty
        type: 'ios',
        name: 'iPhone',
        model: 'iPhone16,1',
        marketingName: 'iPhone 15 Pro',
        connectionStatus: 'connected'
      }

      const result = DeviceSchema.safeParse(device)
      expect(result.success).toBe(false)
    })

    it('allows optional fields to be missing', () => {
      const device = {
        id: 'test-device-001',
        type: 'ios',
        name: 'iPhone',
        model: 'iPhone16,1',
        marketingName: 'iPhone 15 Pro',
        connectionStatus: 'connected'
        // serialNumber and osVersion are optional
      }

      const result = DeviceSchema.safeParse(device)
      expect(result.success).toBe(true)
    })
  })

  describe('DiagnosticResultSchema', () => {
    it('validates a valid diagnostic result', () => {
      const diagnostic = {
        id: 'diag-001',
        name: 'Battery Health',
        value: 90,
        status: 'PASS',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp: Date.now(),
        confidence: 'HIGH',
        rawOutput: 'BatteryCurrentCapacity: 90'
      }

      const result = DiagnosticResultSchema.safeParse(diagnostic)
      expect(result.success).toBe(true)
    })

    it('accepts null value', () => {
      const diagnostic = {
        id: 'diag-001',
        name: 'Unknown Field',
        value: null,
        status: 'UNKNOWN',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp: Date.now(),
        confidence: 'LOW'
      }

      const result = DiagnosticResultSchema.safeParse(diagnostic)
      expect(result.success).toBe(true)
    })

    it('accepts string value', () => {
      const diagnostic = {
        id: 'diag-001',
        name: 'Serial Number',
        value: 'ABC123XYZ',
        status: 'PASS',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp: Date.now(),
        confidence: 'HIGH'
      }

      const result = DiagnosticResultSchema.safeParse(diagnostic)
      expect(result.success).toBe(true)
    })

    it('accepts boolean value', () => {
      const diagnostic = {
        id: 'diag-001',
        name: 'Is Charging',
        value: true,
        status: 'PASS',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp: Date.now(),
        confidence: 'HIGH'
      }

      const result = DiagnosticResultSchema.safeParse(diagnostic)
      expect(result.success).toBe(true)
    })

    it('rejects invalid status', () => {
      const diagnostic = {
        id: 'diag-001',
        name: 'Test',
        value: 'test',
        status: 'INVALID_STATUS',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp: Date.now(),
        confidence: 'HIGH'
      }

      const result = DiagnosticResultSchema.safeParse(diagnostic)
      expect(result.success).toBe(false)
    })

    it('validates all status types', () => {
      const statuses = ['PASS', 'FAIL', 'WARNING', 'UNKNOWN', 'UNSUPPORTED', 'MANUAL_CHECK_REQUIRED']
      
      for (const status of statuses) {
        const diagnostic = {
          id: 'diag-001',
          name: 'Test',
          value: 'test',
          status,
          evidenceSource: 'USB_DIAGNOSTIC',
          timestamp: Date.now(),
          confidence: 'HIGH'
        }

        const result = DiagnosticResultSchema.safeParse(diagnostic)
        expect(result.success).toBe(true)
      }
    })

    it('validates all evidence sources', () => {
      const sources = ['USB_DIAGNOSTIC', 'SYSTEM_QUERY', 'USER_INPUT', 'DEMO_SIMULATED']
      
      for (const source of sources) {
        const diagnostic = {
          id: 'diag-001',
          name: 'Test',
          value: 'test',
          status: 'PASS',
          evidenceSource: source,
          timestamp: Date.now(),
          confidence: 'HIGH'
        }

        const result = DiagnosticResultSchema.safeParse(diagnostic)
        expect(result.success).toBe(true)
      }
    })
  })

  describe('SettingsDataSchema', () => {
    it('validates valid settings', () => {
      const settings = {
        theme: 'dark',
        demoMode: true
      }

      const result = SettingsDataSchema.safeParse(settings)
      expect(result.success).toBe(true)
    })

    it('validates all theme options', () => {
      const themes = ['light', 'dark', 'system']
      
      for (const theme of themes) {
        const settings = {
          theme,
          demoMode: false
        }

        const result = SettingsDataSchema.safeParse(settings)
        expect(result.success).toBe(true)
      }
    })

    it('rejects invalid theme', () => {
      const settings = {
        theme: 'neon',
        demoMode: false
      }

      const result = SettingsDataSchema.safeParse(settings)
      expect(result.success).toBe(false)
    })
  })

  describe('DependencyCheckResultSchema', () => {
    it('validates a valid dependency check result', () => {
      const result = {
        allInstalled: true,
        tools: [
          { tool: 'ios (go-ios)', installed: true, path: '/app/resources/phone-tools/bin/ios', source: 'bundled' },
          { tool: 'adb', installed: true, path: '/app/resources/phone-tools/bin/adb', source: 'bundled' }
        ],
        homebrewInstalled: false,
        toolsBundled: true,
        iosBackend: 'go-ios',
        androidBackend: 'adb'
      }

      const parsed = DependencyCheckResultSchema.safeParse(result)
      expect(parsed.success).toBe(true)
    })

    it('allows optional path', () => {
      const result = {
        allInstalled: false,
        tools: [
          { tool: 'ios (go-ios)', installed: false }
        ],
        homebrewInstalled: false,
        toolsBundled: false,
        iosBackend: 'none',
        androidBackend: 'none'
      }

      const parsed = DependencyCheckResultSchema.safeParse(result)
      expect(parsed.success).toBe(true)
    })
  })

  describe('IdeviceInfoDataSchema', () => {
    it('validates ideviceinfo output data', () => {
      const data = {
        DeviceName: 'iPhone',
        ProductType: 'iPhone16,1',
        ProductVersion: '17.0',
        SerialNumber: 'ABC123',
        BatteryCurrentCapacity: 90,
        BatteryIsCharging: false
      }

      const result = IdeviceInfoDataSchema.safeParse(data)
      expect(result.success).toBe(true)
    })

    it('allows additional unknown properties (passthrough)', () => {
      const data = {
        DeviceName: 'iPhone',
        SomeUnknownField: 'value',
        AnotherField: 42
      }

      const result = IdeviceInfoDataSchema.safeParse(data)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.SomeUnknownField).toBe('value')
      }
    })

    it('validates empty data', () => {
      const data = {}

      const result = IdeviceInfoDataSchema.safeParse(data)
      expect(result.success).toBe(true)
    })
  })

  describe('safeValidate', () => {
    it('returns validated data on success', () => {
      const device = {
        id: 'test-001',
        type: 'ios',
        name: 'iPhone',
        model: 'iPhone16,1',
        marketingName: 'iPhone 15 Pro',
        connectionStatus: 'connected'
      }

      const result = safeValidate(DeviceSchema, device)
      expect(result).not.toBeNull()
      expect(result?.id).toBe('test-001')
    })

    it('returns null on validation failure', () => {
      const invalidDevice = {
        id: '',
        type: 'invalid'
      }

      const result = safeValidate(DeviceSchema, invalidDevice, 'test-context')
      expect(result).toBeNull()
    })
  })

  describe('strictValidate', () => {
    it('returns validated data on success', () => {
      const device = {
        id: 'test-001',
        type: 'ios',
        name: 'iPhone',
        model: 'iPhone16,1',
        marketingName: 'iPhone 15 Pro',
        connectionStatus: 'connected'
      }

      const result = strictValidate(DeviceSchema, device)
      expect(result.id).toBe('test-001')
    })

    it('throws on validation failure', () => {
      const invalidDevice = {
        id: '',
        type: 'invalid'
      }

      expect(() => strictValidate(DeviceSchema, invalidDevice, 'test-context'))
        .toThrow('Validation error (test-context)')
    })
  })
})
