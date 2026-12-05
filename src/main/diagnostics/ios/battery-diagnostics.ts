import type { BatteryDiagnosticsResult } from '../../../shared/types/battery'
import { MANUAL_CHECK_REQUIRED_FIELDS } from '../../../shared/types/battery'
import { runIdeviceInfo, runIdeviceDiagnostics } from './command-runner'
import { parseIdeviceInfo } from './ideviceinfo-parser'

/**
 * Parse GasGauge diagnostics output for battery information
 * The GasGauge output has a different format than ideviceinfo
 */
function parseGasGaugeOutput(output: string): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  const lines = output.split('\n')
  
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || !trimmed.includes(':')) continue
    
    // Handle indented key-value pairs (GasGauge format)
    const colonIndex = trimmed.indexOf(':')
    if (colonIndex === -1) continue
    
    const key = trimmed.substring(0, colonIndex).trim()
    const rawValue = trimmed.substring(colonIndex + 1).trim()
    
    if (!key) continue
    
    // Convert common value types
    if (rawValue === 'true') {
      result[key] = true
    } else if (rawValue === 'false') {
      result[key] = false
    } else if (!isNaN(Number(rawValue)) && rawValue !== '') {
      result[key] = Number(rawValue)
    } else {
      result[key] = rawValue
    }
  }
  
  return result
}

/**
 * Get comprehensive battery diagnostics from a device
 * Queries multiple sources: com.apple.mobile.battery domain and idevicediagnostics GasGauge
 * 
 * Note: Most advanced battery data (cycle count, maximum capacity, etc.) is NOT available
 * via USB without jailbreak. This function documents what can and cannot be retrieved.
 */
export async function getBatteryDiagnostics(deviceId: string): Promise<BatteryDiagnosticsResult> {
  const unavailableFields: string[] = []
  
  // Initialize result with null values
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
    dataSource: 'usb',
    unavailableFields: []
  }
  
  // Query com.apple.mobile.battery domain
  const batteryInfo = await runIdeviceInfo(deviceId, 'com.apple.mobile.battery')
  if (batteryInfo.exitCode === 0 && batteryInfo.stdout) {
    const data = parseIdeviceInfo(batteryInfo.stdout)
    
    // Extract available USB data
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
  
  // Try GasGauge diagnostics for additional data (may not work without special access)
  try {
    const gasGaugeInfo = await runIdeviceDiagnostics('diagnostics', ['GasGauge'], deviceId)
    if (gasGaugeInfo.exitCode === 0 && gasGaugeInfo.stdout) {
      const gaugeData = parseGasGaugeOutput(gasGaugeInfo.stdout)
      
      // Try to extract any available GasGauge data
      // These fields are typically NOT available without jailbreak, but we try anyway
      if (gaugeData.CycleCount !== undefined) {
        result.cycleCount = Number(gaugeData.CycleCount)
      }
      if (gaugeData.DesignCapacity !== undefined) {
        result.designCapacity = Number(gaugeData.DesignCapacity)
      }
      if (gaugeData.NominalChargeCapacity !== undefined) {
        result.currentFullChargeCapacity = Number(gaugeData.NominalChargeCapacity)
      }
      if (gaugeData.FullChargeCapacity !== undefined && result.currentFullChargeCapacity === null) {
        result.currentFullChargeCapacity = Number(gaugeData.FullChargeCapacity)
      }
      if (gaugeData.Temperature !== undefined) {
        // Temperature is usually in centi-degrees, convert to Celsius
        const temp = Number(gaugeData.Temperature)
        result.temperature = temp > 100 ? temp / 100 : temp
      }
      if (gaugeData.Voltage !== undefined) {
        result.voltage = Number(gaugeData.Voltage)
      }
      
      // Calculate maximum capacity percentage if we have design and current capacity
      if (result.designCapacity && result.currentFullChargeCapacity) {
        result.maximumCapacity = Math.round(
          (result.currentFullChargeCapacity / result.designCapacity) * 100
        )
      }
    }
  } catch (error) {
    // GasGauge diagnostics not available, expected on non-jailbroken devices
    console.log('[BatteryDiagnostics] GasGauge not available:', error)
  }
  
  // Determine which fields are unavailable
  for (const field of MANUAL_CHECK_REQUIRED_FIELDS) {
    if (result[field] === null) {
      unavailableFields.push(field)
    }
  }
  
  result.unavailableFields = unavailableFields
  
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
    confidence: battery.maximumCapacity !== null ? 'HIGH' : 'LOW',
    rawOutput: battery.maximumCapacity === null 
      ? 'Battery health requires manual verification. Navigate to Settings → Battery → Battery Health on the device.'
      : undefined
  })
  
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
      ? 'Cycle count not available via USB. Check Settings → Battery → Battery Health → Cycle Count (iOS 17.4+).'
      : undefined
  })
  
  return results
}
