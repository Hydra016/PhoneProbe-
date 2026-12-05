import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { 
  parseDumpsysBattery, 
  getAndroidBatteryDiagnostics, 
  androidBatteryDiagnosticsToResults 
} from '../battery-diagnostics'

// Mock the command-runner module
vi.mock('../command-runner', () => ({
  runAdbDumpsys: vi.fn()
}))

import { runAdbDumpsys } from '../command-runner'

const mockedRunAdbDumpsys = vi.mocked(runAdbDumpsys)

// Sample dumpsys battery output
const SAMPLE_DUMPSYS_BATTERY = `Current Battery Service state:
  AC powered: false
  USB powered: true
  Wireless powered: false
  Max charging current: 500000
  Max charging voltage: 5000000
  Charge counter: 2500000
  status: 2
  health: 2
  present: true
  level: 85
  scale: 100
  voltage: 4150
  temperature: 285
  technology: Li-ion`

const SAMPLE_DUMPSYS_BATTERY_DISCHARGING = `Current Battery Service state:
  AC powered: false
  USB powered: false
  Wireless powered: false
  status: 3
  health: 2
  present: true
  level: 42
  scale: 100
  voltage: 3900
  temperature: 310
  technology: Li-poly`

const SAMPLE_DUMPSYS_BATTERY_WIRELESS = `Current Battery Service state:
  AC powered: false
  USB powered: false
  Wireless powered: true
  status: 2
  health: 2
  present: true
  level: 95
  scale: 100
  voltage: 4350
  temperature: 320
  technology: Li-ion`

const SAMPLE_DUMPSYS_BATTERY_OVERHEAT = `Current Battery Service state:
  AC powered: true
  USB powered: false
  Wireless powered: false
  status: 4
  health: 3
  present: true
  level: 50
  scale: 100
  voltage: 4000
  temperature: 450
  technology: Li-ion`

describe('battery-diagnostics (Android)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  describe('parseDumpsysBattery', () => {
    it('should parse battery level, status, and health correctly', () => {
      const result = parseDumpsysBattery(SAMPLE_DUMPSYS_BATTERY)

      expect(result.level).toBe(85)
      expect(result.status).toBe('Charging')
      expect(result.isCharging).toBe(true)
      expect(result.health).toBe('Good')
      expect(result.temperature).toBe(28.5) // 285 / 10
      expect(result.voltage).toBe(4150)
      expect(result.technology).toBe('Li-ion')
      expect(result.pluggedType).toBe('usb')
      expect(result.plugged).toBe(true)
    })

    it('should parse discharging state correctly', () => {
      const result = parseDumpsysBattery(SAMPLE_DUMPSYS_BATTERY_DISCHARGING)

      expect(result.level).toBe(42)
      expect(result.status).toBe('Discharging')
      expect(result.isCharging).toBe(false)
      expect(result.health).toBe('Good')
      expect(result.temperature).toBe(31.0)
      expect(result.voltage).toBe(3900)
      expect(result.technology).toBe('Li-poly')
      expect(result.pluggedType).toBe('none')
      expect(result.plugged).toBe(false)
    })

    it('should detect wireless charging', () => {
      const result = parseDumpsysBattery(SAMPLE_DUMPSYS_BATTERY_WIRELESS)

      expect(result.level).toBe(95)
      expect(result.isCharging).toBe(true)
      expect(result.pluggedType).toBe('wireless')
      expect(result.plugged).toBe(true)
    })

    it('should detect AC charging', () => {
      const result = parseDumpsysBattery(SAMPLE_DUMPSYS_BATTERY_OVERHEAT)

      expect(result.pluggedType).toBe('ac')
      expect(result.plugged).toBe(true)
      expect(result.health).toBe('Overheat')
      expect(result.status).toBe('Not charging') // status: 4
    })

    it('should handle empty output gracefully', () => {
      const result = parseDumpsysBattery('')

      expect(result.level).toBeNull()
      expect(result.isCharging).toBeNull()
      expect(result.status).toBeNull()
      expect(result.health).toBeNull()
      expect(result.temperature).toBeNull()
    })

    it('should mark cycle count and max capacity as unavailable', () => {
      const result = parseDumpsysBattery(SAMPLE_DUMPSYS_BATTERY)

      expect(result.unavailableFields).toContain('cycleCount')
      expect(result.unavailableFields).toContain('maximumCapacity')
      expect(result.unavailableFields).toContain('designCapacity')
      expect(result.unavailableFields).toContain('currentFullChargeCapacity')
    })
  })

  describe('getAndroidBatteryDiagnostics', () => {
    it('should return parsed battery data on success', async () => {
      mockedRunAdbDumpsys.mockResolvedValue({
        stdout: SAMPLE_DUMPSYS_BATTERY,
        stderr: '',
        exitCode: 0
      })

      const result = await getAndroidBatteryDiagnostics('test-device')

      expect(mockedRunAdbDumpsys).toHaveBeenCalledWith('test-device', 'battery')
      expect(result.level).toBe(85)
      expect(result.isCharging).toBe(true)
      expect(result.dataSource).toBe('usb')
    })

    it('should handle dumpsys failure gracefully', async () => {
      mockedRunAdbDumpsys.mockResolvedValue({
        stdout: '',
        stderr: 'Error: device not found',
        exitCode: 1
      })

      const result = await getAndroidBatteryDiagnostics('test-device')

      expect(result.level).toBeNull()
      expect(result.isCharging).toBeNull()
      expect(result.dataSource).toBe('usb')
      expect(result.unavailableFields).toContain('cycleCount')
    })
  })

  describe('androidBatteryDiagnosticsToResults', () => {
    it('should convert battery diagnostics to diagnostic results', () => {
      const battery = parseDumpsysBattery(SAMPLE_DUMPSYS_BATTERY)
      const results = androidBatteryDiagnosticsToResults(battery, Date.now())

      // Find specific results
      const levelResult = results.find(r => r.id === 'battery-level')
      expect(levelResult?.value).toBe('85%')
      expect(levelResult?.status).toBe('PASS')

      const chargingResult = results.find(r => r.id === 'charging-status')
      expect(chargingResult?.value).toBe('Charging')
      expect(chargingResult?.status).toBe('PASS')

      const healthResult = results.find(r => r.id === 'battery-health')
      expect(healthResult?.value).toBe('Good')
      expect(healthResult?.status).toBe('PASS')

      const tempResult = results.find(r => r.id === 'battery-temperature')
      expect(tempResult?.value).toBe('28.5 °C')
      expect(tempResult?.status).toBe('PASS')
    })

    it('should mark cycle count as MANUAL_CHECK_REQUIRED', () => {
      const battery = parseDumpsysBattery(SAMPLE_DUMPSYS_BATTERY)
      const results = androidBatteryDiagnosticsToResults(battery, Date.now())

      const cycleResult = results.find(r => r.id === 'battery-cycle-count')
      expect(cycleResult?.status).toBe('MANUAL_CHECK_REQUIRED')
      expect(cycleResult?.value).toBeNull()
      expect(cycleResult?.rawOutput).toContain('Settings → Battery')
    })

    it('should mark max capacity as MANUAL_CHECK_REQUIRED', () => {
      const battery = parseDumpsysBattery(SAMPLE_DUMPSYS_BATTERY)
      const results = androidBatteryDiagnosticsToResults(battery, Date.now())

      const maxCapResult = results.find(r => r.id === 'battery-max-capacity')
      expect(maxCapResult?.status).toBe('MANUAL_CHECK_REQUIRED')
      expect(maxCapResult?.rawOutput).toContain('Samsung')
    })

    it('should set WARNING for high temperature', () => {
      const battery = parseDumpsysBattery(SAMPLE_DUMPSYS_BATTERY_OVERHEAT)
      const results = androidBatteryDiagnosticsToResults(battery, Date.now())

      const tempResult = results.find(r => r.id === 'battery-temperature')
      expect(tempResult?.status).toBe('WARNING') // 45°C is at the warning threshold (40-45)
    })

    it('should set WARNING for non-Good health', () => {
      const battery = parseDumpsysBattery(SAMPLE_DUMPSYS_BATTERY_OVERHEAT)
      const results = androidBatteryDiagnosticsToResults(battery, Date.now())

      const healthResult = results.find(r => r.id === 'battery-health')
      expect(healthResult?.value).toBe('Overheat')
      expect(healthResult?.status).toBe('WARNING')
    })
  })
})
