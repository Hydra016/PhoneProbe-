import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { getBatteryDiagnostics, batteryDiagnosticsToResults } from '../battery-diagnostics'

// Mock the command-runner module
vi.mock('../command-runner', () => ({
  runIdeviceInfo: vi.fn(),
  runIdeviceDiagnostics: vi.fn()
}))

import { runIdeviceInfo, runIdeviceDiagnostics } from '../command-runner'

const mockedRunIdeviceInfo = vi.mocked(runIdeviceInfo)
const mockedRunIdeviceDiagnostics = vi.mocked(runIdeviceDiagnostics)

describe('battery-diagnostics', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  describe('getBatteryDiagnostics', () => {
    it('should return battery level, charging status, and external power from USB', async () => {
      mockedRunIdeviceInfo.mockResolvedValue({
        stdout: `BatteryCurrentCapacity: 85
BatteryIsCharging: false
ExternalPowerConnected: true`,
        stderr: '',
        exitCode: 0
      })

      mockedRunIdeviceDiagnostics.mockResolvedValue({
        stdout: '',
        stderr: 'Command not supported',
        exitCode: 1
      })

      const result = await getBatteryDiagnostics('test-device-id')

      expect(result.level).toBe(85)
      expect(result.isCharging).toBe(false)
      expect(result.externalPowerConnected).toBe(true)
      expect(result.dataSource).toBe('usb')
    })

    it('should mark advanced fields as unavailable when GasGauge fails', async () => {
      mockedRunIdeviceInfo.mockResolvedValue({
        stdout: `BatteryCurrentCapacity: 100
BatteryIsCharging: true`,
        stderr: '',
        exitCode: 0
      })

      mockedRunIdeviceDiagnostics.mockResolvedValue({
        stdout: '',
        stderr: 'Not supported',
        exitCode: 1
      })

      const result = await getBatteryDiagnostics('test-device-id')

      expect(result.level).toBe(100)
      expect(result.isCharging).toBe(true)
      expect(result.maximumCapacity).toBeNull()
      expect(result.cycleCount).toBeNull()
      expect(result.unavailableFields).toContain('maximumCapacity')
      expect(result.unavailableFields).toContain('cycleCount')
    })

    it('should parse GasGauge data when available', async () => {
      mockedRunIdeviceInfo.mockResolvedValue({
        stdout: `BatteryCurrentCapacity: 75
BatteryIsCharging: false`,
        stderr: '',
        exitCode: 0
      })

      mockedRunIdeviceDiagnostics.mockResolvedValue({
        stdout: `CycleCount: 456
DesignCapacity: 3274
NominalChargeCapacity: 2947
Temperature: 2850
Voltage: 4150`,
        stderr: '',
        exitCode: 0
      })

      const result = await getBatteryDiagnostics('test-device-id')

      expect(result.level).toBe(75)
      expect(result.cycleCount).toBe(456)
      expect(result.designCapacity).toBe(3274)
      expect(result.currentFullChargeCapacity).toBe(2947)
      // Temperature should be converted from centi-degrees
      expect(result.temperature).toBe(28.5)
      expect(result.voltage).toBe(4150)
      // Maximum capacity should be calculated
      expect(result.maximumCapacity).toBe(90) // Math.round(2947/3274 * 100)
    })

    it('should handle empty ideviceinfo response gracefully', async () => {
      mockedRunIdeviceInfo.mockResolvedValue({
        stdout: '',
        stderr: 'No device found',
        exitCode: 1
      })

      mockedRunIdeviceDiagnostics.mockResolvedValue({
        stdout: '',
        stderr: '',
        exitCode: 1
      })

      const result = await getBatteryDiagnostics('test-device-id')

      expect(result.level).toBeNull()
      expect(result.isCharging).toBeNull()
      expect(result.dataSource).toBe('usb')
    })

    it('should handle GasGauge throwing an error', async () => {
      mockedRunIdeviceInfo.mockResolvedValue({
        stdout: 'BatteryCurrentCapacity: 50',
        stderr: '',
        exitCode: 0
      })

      mockedRunIdeviceDiagnostics.mockRejectedValue(new Error('Command failed'))

      const result = await getBatteryDiagnostics('test-device-id')

      // Should still return USB data even if GasGauge fails
      expect(result.level).toBe(50)
      expect(result.cycleCount).toBeNull()
    })
  })

  describe('batteryDiagnosticsToResults', () => {
    it('should convert battery diagnostics to diagnostic results array', () => {
      const battery = {
        level: 85,
        isCharging: false,
        externalPowerConnected: true,
        maximumCapacity: 90,
        cycleCount: 342,
        designCapacity: null,
        currentFullChargeCapacity: null,
        temperature: null,
        voltage: null,
        manufacturer: null,
        manufacturingDate: null,
        firstUseDate: null,
        isReplacement: null,
        dataSource: 'usb' as const,
        unavailableFields: ['designCapacity', 'currentFullChargeCapacity']
      }

      const results = batteryDiagnosticsToResults(battery, Date.now())

      // Should have battery-level, charging-status, external-power, battery-health, battery-cycle-count
      expect(results.length).toBeGreaterThanOrEqual(5)

      const levelResult = results.find(r => r.id === 'battery-level')
      expect(levelResult?.value).toBe('85%')
      expect(levelResult?.status).toBe('PASS')

      const chargingResult = results.find(r => r.id === 'charging-status')
      expect(chargingResult?.value).toBe('Not Charging')
      expect(chargingResult?.status).toBe('PASS')

      const healthResult = results.find(r => r.id === 'battery-health')
      expect(healthResult?.value).toBe('90%')
      expect(healthResult?.status).toBe('PASS')

      const cycleResult = results.find(r => r.id === 'battery-cycle-count')
      expect(cycleResult?.value).toBe(342)
      expect(cycleResult?.status).toBe('PASS') // < 500 cycles
    })

    it('should mark fields as MANUAL_CHECK_REQUIRED when null', () => {
      const battery = {
        level: 50,
        isCharging: true,
        externalPowerConnected: null,
        maximumCapacity: null,
        cycleCount: null,
        designCapacity: null,
        currentFullChargeCapacity: null,
        temperature: null,
        voltage: null,
        manufacturer: null,
        manufacturingDate: null,
        firstUseDate: null,
        isReplacement: null,
        dataSource: 'usb' as const,
        unavailableFields: ['maximumCapacity', 'cycleCount']
      }

      const results = batteryDiagnosticsToResults(battery, Date.now())

      const healthResult = results.find(r => r.id === 'battery-health')
      expect(healthResult?.status).toBe('MANUAL_CHECK_REQUIRED')
      expect(healthResult?.rawOutput).toContain('manual verification')

      const cycleResult = results.find(r => r.id === 'battery-cycle-count')
      expect(cycleResult?.status).toBe('MANUAL_CHECK_REQUIRED')
    })

    it('should set WARNING status for battery health below 80%', () => {
      const battery = {
        level: 50,
        isCharging: false,
        externalPowerConnected: null,
        maximumCapacity: 75,
        cycleCount: 600,
        designCapacity: null,
        currentFullChargeCapacity: null,
        temperature: null,
        voltage: null,
        manufacturer: null,
        manufacturingDate: null,
        firstUseDate: null,
        isReplacement: null,
        dataSource: 'usb' as const,
        unavailableFields: []
      }

      const results = batteryDiagnosticsToResults(battery, Date.now())

      const healthResult = results.find(r => r.id === 'battery-health')
      expect(healthResult?.value).toBe('75%')
      expect(healthResult?.status).toBe('WARNING')

      const cycleResult = results.find(r => r.id === 'battery-cycle-count')
      expect(cycleResult?.status).toBe('WARNING') // 500-800 cycles
    })

    it('should set FAIL status for battery health below 60% or cycles > 800', () => {
      const battery = {
        level: 20,
        isCharging: false,
        externalPowerConnected: null,
        maximumCapacity: 55,
        cycleCount: 900,
        designCapacity: null,
        currentFullChargeCapacity: null,
        temperature: null,
        voltage: null,
        manufacturer: null,
        manufacturingDate: null,
        firstUseDate: null,
        isReplacement: null,
        dataSource: 'usb' as const,
        unavailableFields: []
      }

      const results = batteryDiagnosticsToResults(battery, Date.now())

      const healthResult = results.find(r => r.id === 'battery-health')
      expect(healthResult?.status).toBe('FAIL')

      const cycleResult = results.find(r => r.id === 'battery-cycle-count')
      expect(cycleResult?.status).toBe('FAIL') // > 800 cycles
    })
  })
})
