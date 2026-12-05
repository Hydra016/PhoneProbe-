import { describe, it, expect } from 'vitest'
import { DemoDiagnosticProvider } from '../demo-diagnostic-provider'
import { DEMO_DEVICE, DEMO_DEVICE_CONTEXT } from '../demo-device-data'

describe('DemoDiagnosticProvider', () => {
  const provider = new DemoDiagnosticProvider()

  describe('listDevices', () => {
    it('should return the demo device', () => {
      const devices = provider.listDevices()
      
      expect(devices).toHaveLength(1)
      expect(devices[0]).toEqual(DEMO_DEVICE)
    })

    it('should return a device with correct demo properties', () => {
      const devices = provider.listDevices()
      const device = devices[0]
      
      expect(device.id).toBe('demo-device-001')
      expect(device.type).toBe('ios')
      expect(device.marketingName).toBe('iPhone 17')
      expect(device.connectionStatus).toBe('connected')
    })
  })

  describe('getDiagnostics', () => {
    it('should return all expected diagnostics', () => {
      const diagnostics = provider.getDiagnostics()
      
      expect(diagnostics.length).toBeGreaterThan(0)
      
      // Check for expected diagnostic IDs
      const ids = diagnostics.map(d => d.id)
      expect(ids).toContain('device-model')
      expect(ids).toContain('serial-number')
      expect(ids).toContain('imei')
      expect(ids).toContain('os-version')
      expect(ids).toContain('storage-capacity')
      expect(ids).toContain('battery-level')
    })

    it('should mark all diagnostics as DEMO_SIMULATED', () => {
      const diagnostics = provider.getDiagnostics()
      
      diagnostics.forEach(diagnostic => {
        expect(diagnostic.evidenceSource).toBe('DEMO_SIMULATED')
      })
    })

    it('should return diagnostics with valid timestamps', () => {
      const before = Date.now()
      const diagnostics = provider.getDiagnostics()
      const after = Date.now()
      
      diagnostics.forEach(diagnostic => {
        expect(diagnostic.timestamp).toBeGreaterThanOrEqual(before)
        expect(diagnostic.timestamp).toBeLessThanOrEqual(after)
      })
    })

    it('should include the simulated iPhone 17 data', () => {
      const diagnostics = provider.getDiagnostics()
      
      const model = diagnostics.find(d => d.id === 'device-model')
      expect(model?.value).toBe('iPhone 17')
      
      const storage = diagnostics.find(d => d.id === 'storage-capacity')
      expect(storage?.value).toBe('256 GB')
      
      const osVersion = diagnostics.find(d => d.id === 'os-version')
      expect(osVersion?.value).toBe('19.0')
    })

    it('should include battery health matching advertised 90%', () => {
      const diagnostics = provider.getDiagnostics()
      
      const batteryHealth = diagnostics.find(d => d.id === 'battery-health')
      expect(batteryHealth?.value).toBe('90%')
      expect(batteryHealth?.rawOutput).toContain('90%')
    })
  })

  describe('supports', () => {
    it('should support any device (demo mode)', () => {
      expect(provider.supports(DEMO_DEVICE)).toBe(true)
      
      expect(provider.supports({
        id: 'any-device',
        type: 'android',
        name: 'Any',
        model: 'Any',
        marketingName: 'Any',
        connectionStatus: 'connected'
      })).toBe(true)
    })
  })

  describe('provider properties', () => {
    it('should have correct name and type', () => {
      expect(provider.name).toBe('demo')
      expect(provider.type).toBe('demo')
    })
  })
})

describe('DEMO_DEVICE_CONTEXT', () => {
  it('should have the Riga, Latvia context', () => {
    expect(DEMO_DEVICE_CONTEXT.location).toBe('Riga, Latvia')
    expect(DEMO_DEVICE_CONTEXT.askingPrice).toBe(700)
    expect(DEMO_DEVICE_CONTEXT.currency).toBe('EUR')
    expect(DEMO_DEVICE_CONTEXT.advertisedBatteryHealth).toBe(90)
  })
})
