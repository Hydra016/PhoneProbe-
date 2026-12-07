import * as plist from 'plist'
import type { BatteryDiagnosticsResult } from '../../../shared/types/battery'
import { MANUAL_CHECK_REQUIRED_FIELDS } from '../../../shared/types/battery'
import { runIdeviceInfo, runIdeviceDiagnostics } from './command-runner'
import { parseIdeviceInfo } from './ideviceinfo-parser'
import { parseGoIosJson } from './go-ios'

type PlistDict = Record<string, unknown>

/**
 * Parse idevicediagnostics output (an XML plist) and return the dict under `rootKey`.
 * Also accepts go-ios JSON (batteryregistry / batterycheck), which has no plist wrapper.
 */
export function parseDiagnosticsPlist(output: string, rootKey: string): PlistDict | null {
  if (!output?.trim()) return null
  if (output.trim().startsWith('<?xml')) {
    try {
      const parsed = plist.parse(output) as PlistDict
      const root = parsed?.[rootKey]
      return root && typeof root === 'object' ? (root as PlistDict) : null
    } catch {
      return null
    }
  }

  const json = parseGoIosJson(output)
  if (!json) return null
  const nested = json[rootKey]
  if (nested && typeof nested === 'object') return nested as PlistDict
  // go-ios batteryregistry returns the battery fields at the top level
  return json
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function bool(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/**
 * Fill battery fields from the AppleSmartBattery IORegistry entry.
 * This is the same data source coconutBattery / iMazing use and works on non-jailbroken devices.
 */
function applySmartBatteryData(result: BatteryDiagnosticsResult, ioreg: PlistDict): void {
  const batteryData = (ioreg.BatteryData ?? {}) as PlistDict
  const lifetime = (batteryData.LifetimeData ?? {}) as PlistDict

  result.level ??= num(ioreg.CurrentCapacity)
  result.isCharging ??= bool(ioreg.IsCharging)
  result.externalPowerConnected ??= bool(ioreg.ExternalConnected)

  result.cycleCount = num(ioreg.CycleCount) ?? num(batteryData.CycleCount)
  result.designCapacity = num(ioreg.DesignCapacity) ?? num(batteryData.DesignCapacity)
  // NominalChargeCapacity tracks Settings → Battery Health most closely; AppleRawMaxCapacity is the fallback
  result.currentFullChargeCapacity = num(ioreg.NominalChargeCapacity) ?? num(ioreg.AppleRawMaxCapacity)

  // Temperature is reported in centi-degrees Celsius
  const temperature = num(ioreg.Temperature)
  result.temperature = temperature !== null ? temperature / 100 : null
  result.voltage = num(ioreg.Voltage) ?? num(ioreg.AppleRawBatteryVoltage)

  result.serialNumber = str(ioreg.Serial) ?? str(batteryData.Serial)
  // Lifetime min/max temperatures are reported in deci-degrees Celsius
  const maxTemp = num(lifetime.MaximumTemperature)
  result.lifetimeMaxTemperature = maxTemp !== null ? maxTemp / 10 : null
  result.operatingTimeHours = num(lifetime.TotalOperatingTime)
}

/**
 * Fill battery fields from the GasGauge diagnostics plist (fallback; fewer fields).
 */
function applyGasGaugeData(result: BatteryDiagnosticsResult, gasGauge: PlistDict): void {
  result.cycleCount ??= num(gasGauge.CycleCount)
  result.designCapacity ??= num(gasGauge.DesignCapacity)
  // GasGauge's FullChargeCapacity is a percentage, not mAh, so it is not used as a capacity
}

/**
 * Get comprehensive battery diagnostics from a device.
 * Sources, in order: com.apple.mobile.battery lockdown domain, the AppleSmartBattery
 * IORegistry entry, and the GasGauge diagnostics plist as a fallback.
 */
export async function getBatteryDiagnostics(deviceId: string): Promise<BatteryDiagnosticsResult> {
  const result: BatteryDiagnosticsResult = {
    level: null,
    isCharging: null,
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
    serialNumber: null,
    lifetimeMaxTemperature: null,
    operatingTimeHours: null,
    dataSource: 'usb',
    unavailableFields: []
  }

  const batteryInfo = await runIdeviceInfo(deviceId, 'com.apple.mobile.battery')
  if (batteryInfo.exitCode === 0 && batteryInfo.stdout) {
    const data = parseIdeviceInfo(batteryInfo.stdout)
    if (data.BatteryCurrentCapacity !== undefined) {
      result.level = Number(data.BatteryCurrentCapacity)
    }
    if (data.BatteryIsCharging !== undefined) {
      result.isCharging = Boolean(data.BatteryIsCharging)
    }
    if (data.ExternalPowerConnected !== undefined) {
      result.externalPowerConnected = Boolean(data.ExternalPowerConnected)
    }
  }

  try {
    const ioregResult = await runIdeviceDiagnostics('ioregentry', ['AppleSmartBattery'], deviceId)
    const ioreg = ioregResult.exitCode === 0
      ? parseDiagnosticsPlist(ioregResult.stdout, 'IORegistry')
      : null
    if (ioreg) {
      applySmartBatteryData(result, ioreg)
    }
  } catch (error) {
    console.log('[BatteryDiagnostics] AppleSmartBattery IORegistry not available:', error)
  }

  if (result.cycleCount === null || result.designCapacity === null) {
    try {
      const gasGaugeResult = await runIdeviceDiagnostics('diagnostics', ['GasGauge'], deviceId)
      const gasGauge = gasGaugeResult.exitCode === 0
        ? parseDiagnosticsPlist(gasGaugeResult.stdout, 'GasGauge')
        : null
      if (gasGauge) {
        applyGasGaugeData(result, gasGauge)
      }
    } catch (error) {
      console.log('[BatteryDiagnostics] GasGauge not available:', error)
    }
  }

  if (result.designCapacity && result.currentFullChargeCapacity) {
    result.maximumCapacity = Math.min(
      100,
      Math.round((result.currentFullChargeCapacity / result.designCapacity) * 100)
    )
  }

  result.unavailableFields = MANUAL_CHECK_REQUIRED_FIELDS.filter(field => result[field] === null)

  return result
}

/**
 * Convert battery diagnostics result to diagnostic results array
 * For integration with the existing diagnostic provider
 */
export function batteryDiagnosticsToResults(
  battery: BatteryDiagnosticsResult,
  timestamp: number
): Array<{
  id: string
  name: string
  value: string | number | boolean | null
  status: 'PASS' | 'FAIL' | 'WARNING' | 'UNKNOWN' | 'UNSUPPORTED' | 'MANUAL_CHECK_REQUIRED'
  evidenceSource: 'USB_DIAGNOSTIC' | 'SYSTEM_QUERY' | 'USER_INPUT' | 'DEMO_SIMULATED'
  timestamp: number
  confidence: 'HIGH' | 'MEDIUM' | 'LOW'
  rawOutput?: string
}> {
  const results: Array<{
    id: string
    name: string
    value: string | number | boolean | null
    status: 'PASS' | 'FAIL' | 'WARNING' | 'UNKNOWN' | 'UNSUPPORTED' | 'MANUAL_CHECK_REQUIRED'
    evidenceSource: 'USB_DIAGNOSTIC' | 'SYSTEM_QUERY' | 'USER_INPUT' | 'DEMO_SIMULATED'
    timestamp: number
    confidence: 'HIGH' | 'MEDIUM' | 'LOW'
    rawOutput?: string
  }> = []
  
  // Battery Level - available via USB
  results.push({
    id: 'battery-level',
    name: 'Battery Level',
    value: battery.level !== null ? `${battery.level}%` : null,
    status: battery.level !== null ? 'PASS' : 'UNSUPPORTED',
    evidenceSource: 'USB_DIAGNOSTIC',
    timestamp,
    confidence: 'HIGH'
  })
  
  // Charging Status - available via USB
  results.push({
    id: 'charging-status',
    name: 'Charging Status',
    value: battery.isCharging !== null
      ? (battery.isCharging ? 'Charging' : 'Not Charging')
      : null,
    status: battery.isCharging !== null ? 'PASS' : 'UNSUPPORTED',
    evidenceSource: 'USB_DIAGNOSTIC',
    timestamp,
    confidence: 'HIGH'
  })
  
  // External Power - available via USB
  if (battery.externalPowerConnected !== null) {
    results.push({
      id: 'external-power',
      name: 'External Power',
      value: battery.externalPowerConnected ? 'Connected' : 'Not Connected',
      status: 'PASS',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'HIGH'
    })
  }
  
  // Battery Health (Maximum Capacity) - requires manual check
  results.push({
    id: 'battery-health',
    name: 'Battery Health',
    value: battery.maximumCapacity !== null ? `${battery.maximumCapacity}%` : null,
    status: battery.maximumCapacity !== null ? 
      (battery.maximumCapacity >= 80 ? 'PASS' : battery.maximumCapacity >= 60 ? 'WARNING' : 'FAIL') 
      : 'MANUAL_CHECK_REQUIRED',
    evidenceSource: 'USB_DIAGNOSTIC',
    timestamp,
    // Computed from gauge capacities; Settings may differ by a few percent
    confidence: battery.maximumCapacity !== null ? 'MEDIUM' : 'LOW',
    rawOutput: battery.maximumCapacity === null 
      ? 'Battery health requires manual verification. Navigate to Settings → Battery → Battery Health on the device.'
      : `${battery.currentFullChargeCapacity} mAh of ${battery.designCapacity} mAh design capacity (from battery gauge). Compare with Settings → Battery → Battery Health.`
  })

  if (battery.designCapacity !== null && battery.currentFullChargeCapacity !== null) {
    results.push({
      id: 'battery-capacity',
      name: 'Full Charge Capacity',
      value: `${battery.currentFullChargeCapacity} / ${battery.designCapacity} mAh`,
      status: 'PASS',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'HIGH'
    })
  }

  if (battery.temperature !== null) {
    results.push({
      id: 'battery-temperature',
      name: 'Battery Temperature',
      value: `${battery.temperature.toFixed(1)} °C`,
      status: battery.temperature <= 40 ? 'PASS' : battery.temperature <= 45 ? 'WARNING' : 'FAIL',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'HIGH'
    })
  }

  if (battery.lifetimeMaxTemperature != null) {
    results.push({
      id: 'battery-lifetime-max-temperature',
      name: 'Highest Recorded Temperature',
      value: `${battery.lifetimeMaxTemperature.toFixed(1)} °C`,
      status: battery.lifetimeMaxTemperature <= 60 ? 'PASS' : 'WARNING',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'MEDIUM',
      rawOutput: 'Lifetime maximum logged by the battery gauge. Repeated exposure above 60 °C accelerates wear.'
    })
  }

  if (battery.operatingTimeHours != null) {
    results.push({
      id: 'battery-operating-time',
      name: 'Battery Operating Time',
      value: `${(battery.operatingTimeHours / 24 / 365).toFixed(1)} years (${battery.operatingTimeHours.toLocaleString('en-US')} h)`,
      status: 'PASS',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'MEDIUM'
    })
  }

  if (battery.serialNumber) {
    results.push({
      id: 'battery-serial',
      name: 'Battery Serial Number',
      value: battery.serialNumber,
      status: 'PASS',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'HIGH'
    })
  }
  
  // Cycle Count - requires manual check
  results.push({
    id: 'battery-cycle-count',
    name: 'Cycle Count',
    value: battery.cycleCount,
    status: battery.cycleCount !== null ?
      (battery.cycleCount < 500 ? 'PASS' : battery.cycleCount < 800 ? 'WARNING' : 'FAIL')
      : 'MANUAL_CHECK_REQUIRED',
    evidenceSource: 'USB_DIAGNOSTIC',
    timestamp,
    confidence: battery.cycleCount !== null ? 'HIGH' : 'LOW',
    rawOutput: battery.cycleCount === null
      ? 'Cycle count not available via USB. Check Settings → General → About → Battery (iPhone 15 and later).'
      : undefined
  })
  
  return results
}
