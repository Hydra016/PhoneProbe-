/**
 * Android battery diagnostics via ADB dumpsys battery.
 * 
 * Note: Android doesn't expose cycle count or maximum capacity percentage
 * via standard ADB commands on non-rooted devices. These require manual
 * verification through Settings > Battery.
 */

import type { DiagnosticResult } from '../../../shared/types'
import { runAdbDumpsys } from './command-runner'

export interface AndroidBatteryDiagnosticsResult {
  /** Battery level percentage (0-100) */
  level: number | null
  /** Whether the battery is currently charging */
  isCharging: boolean | null
  /** Charging status string (e.g., 'Charging', 'Discharging', 'Not charging', 'Full') */
  status: string | null
  /** Health status (e.g., 'Good', 'Overheat', 'Dead', 'Over voltage', 'Cold') */
  health: string | null
  /** Battery temperature in Celsius (tenths converted to degrees) */
  temperature: number | null
  /** Battery voltage in mV */
  voltage: number | null
  /** Battery technology (e.g., 'Li-ion', 'Li-poly') */
  technology: string | null
  /** Power source: 'ac', 'usb', 'wireless', 'none' */
  pluggedType: 'ac' | 'usb' | 'wireless' | 'none' | null
  /** Whether device is plugged in */
  plugged: boolean | null
  /** Data source */
  dataSource: 'usb' | 'manual'
  /** Fields requiring manual verification */
  unavailableFields: string[]
}

/** Battery health constants from Android BatteryManager */
const BATTERY_HEALTH: Record<number, string> = {
  1: 'Unknown',
  2: 'Good',
  3: 'Overheat',
  4: 'Dead',
  5: 'Over voltage',
  6: 'Unspecified failure',
  7: 'Cold',
}

/** Battery status constants from Android BatteryManager */
const BATTERY_STATUS: Record<number, string> = {
  1: 'Unknown',
  2: 'Charging',
  3: 'Discharging',
  4: 'Not charging',
  5: 'Full',
}

/** Plugged type constants */
const PLUGGED_TYPE: Record<number, 'ac' | 'usb' | 'wireless' | 'none'> = {
  0: 'none',
  1: 'ac',
  2: 'usb',
  4: 'wireless',
}

/**
 * Parse `dumpsys battery` output.
 * Example output:
 * Current Battery Service state:
 *   AC powered: false
 *   USB powered: true
 *   Wireless powered: false
 *   Max charging current: 500000
 *   Max charging voltage: 5000000
 *   Charge counter: 2500000
 *   status: 2
 *   health: 2
 *   present: true
 *   level: 85
 *   scale: 100
 *   voltage: 4150
 *   temperature: 285
 *   technology: Li-ion
 */
export function parseDumpsysBattery(output: string): AndroidBatteryDiagnosticsResult {
  const result: AndroidBatteryDiagnosticsResult = {
    level: null,
    isCharging: null,
    status: null,
    health: null,
    temperature: null,
    voltage: null,
    technology: null,
    pluggedType: null,
    plugged: null,
    dataSource: 'usb',
    unavailableFields: ['cycleCount', 'maximumCapacity', 'designCapacity', 'currentFullChargeCapacity']
  }
  
  if (!output) {
    return result
  }
  
  const lines = output.split('\n')
  
  let acPowered = false
  let usbPowered = false
  let wirelessPowered = false
  
  for (const line of lines) {
    const trimmed = line.trim()
    
    // Parse key: value format
    const colonIndex = trimmed.indexOf(':')
    if (colonIndex === -1) continue
    
    const key = trimmed.substring(0, colonIndex).trim().toLowerCase()
    const value = trimmed.substring(colonIndex + 1).trim()
    
    switch (key) {
      case 'level':
        result.level = parseInt(value, 10)
        if (isNaN(result.level)) result.level = null
        break
        
      case 'status': {
        const statusCode = parseInt(value, 10)
        result.status = BATTERY_STATUS[statusCode] || value
        result.isCharging = statusCode === 2 || statusCode === 5 // Charging or Full
        break
      }
        
      case 'health': {
        const healthCode = parseInt(value, 10)
        result.health = BATTERY_HEALTH[healthCode] || value
        break
      }
        
      case 'temperature':
        // Temperature is in tenths of degrees Celsius
        result.temperature = parseInt(value, 10) / 10
        if (isNaN(result.temperature)) result.temperature = null
        break
        
      case 'voltage':
        result.voltage = parseInt(value, 10)
        if (isNaN(result.voltage)) result.voltage = null
        break
        
      case 'technology':
        result.technology = value
        break
        
      case 'ac powered':
        acPowered = value.toLowerCase() === 'true'
        break
        
      case 'usb powered':
        usbPowered = value.toLowerCase() === 'true'
        break
        
      case 'wireless powered':
        wirelessPowered = value.toLowerCase() === 'true'
        break
    }
  }
  
  // Determine plugged type
  result.plugged = acPowered || usbPowered || wirelessPowered
  if (acPowered) {
    result.pluggedType = 'ac'
  } else if (usbPowered) {
    result.pluggedType = 'usb'
  } else if (wirelessPowered) {
    result.pluggedType = 'wireless'
  } else {
    result.pluggedType = 'none'
  }
  
  return result
}

/**
 * Get battery diagnostics for an Android device.
 */
export async function getAndroidBatteryDiagnostics(
  deviceId: string
): Promise<AndroidBatteryDiagnosticsResult> {
  const result = await runAdbDumpsys(deviceId, 'battery')
  
  if (result.exitCode !== 0 || !result.stdout) {
    return {
      level: null,
      isCharging: null,
      status: null,
      health: null,
      temperature: null,
      voltage: null,
      technology: null,
      pluggedType: null,
      plugged: null,
      dataSource: 'usb',
      unavailableFields: ['cycleCount', 'maximumCapacity', 'designCapacity', 'currentFullChargeCapacity']
    }
  }
  
  return parseDumpsysBattery(result.stdout)
}

/**
 * Convert Android battery diagnostics to diagnostic results array.
 */
export function androidBatteryDiagnosticsToResults(
  battery: AndroidBatteryDiagnosticsResult,
  timestamp: number
): DiagnosticResult[] {
  const results: DiagnosticResult[] = []
  
  // Battery Level
  results.push({
    id: 'battery-level',
    name: 'Battery Level',
    value: battery.level !== null ? `${battery.level}%` : null,
    status: battery.level !== null ? 'PASS' : 'UNSUPPORTED',
    evidenceSource: 'USB_DIAGNOSTIC',
    timestamp,
    confidence: 'HIGH'
  })
  
  // Charging Status
  results.push({
    id: 'charging-status',
    name: 'Charging Status',
    value: battery.status,
    status: battery.status !== null ? 'PASS' : 'UNSUPPORTED',
    evidenceSource: 'USB_DIAGNOSTIC',
    timestamp,
    confidence: 'HIGH'
  })
  
  // Power Source
  if (battery.pluggedType) {
    const powerSource = battery.plugged 
      ? (battery.pluggedType === 'ac' ? 'AC Power' : 
         battery.pluggedType === 'usb' ? 'USB' : 
         battery.pluggedType === 'wireless' ? 'Wireless' : 'Not Connected')
      : 'Not Connected'
    
    results.push({
      id: 'power-source',
      name: 'Power Source',
      value: powerSource,
      status: 'PASS',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'HIGH'
    })
  }
  
  // Battery Health
  results.push({
    id: 'battery-health',
    name: 'Battery Health',
    value: battery.health,
    status: battery.health !== null 
      ? (battery.health === 'Good' ? 'PASS' : 
         battery.health === 'Unknown' ? 'UNKNOWN' : 'WARNING')
      : 'UNKNOWN',
    evidenceSource: 'USB_DIAGNOSTIC',
    timestamp,
    confidence: 'MEDIUM',
    rawOutput: battery.health === null 
      ? 'Battery health status not available via ADB.'
      : undefined
  })
  
  // Battery Temperature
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
  
  // Battery Voltage
  if (battery.voltage !== null) {
    results.push({
      id: 'battery-voltage',
      name: 'Battery Voltage',
      value: `${battery.voltage} mV`,
      status: 'PASS',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'HIGH'
    })
  }
  
  // Battery Technology
  if (battery.technology) {
    results.push({
      id: 'battery-technology',
      name: 'Battery Technology',
      value: battery.technology,
      status: 'PASS',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'HIGH'
    })
  }
  
  // Cycle Count - Not available via standard ADB (requires manual check)
  results.push({
    id: 'battery-cycle-count',
    name: 'Cycle Count',
    value: null,
    status: 'MANUAL_CHECK_REQUIRED',
    evidenceSource: 'USB_DIAGNOSTIC',
    timestamp,
    confidence: 'LOW',
    rawOutput: 'Cycle count not available via ADB on Android. Check Settings → Battery on the device (availability varies by manufacturer).'
  })
  
  // Maximum Capacity - Not available via standard ADB (requires manual check)
  results.push({
    id: 'battery-max-capacity',
    name: 'Maximum Capacity',
    value: null,
    status: 'MANUAL_CHECK_REQUIRED',
    evidenceSource: 'USB_DIAGNOSTIC',
    timestamp,
    confidence: 'LOW',
    rawOutput: 'Maximum capacity percentage not available via ADB on Android. Some manufacturers show this in Settings → Battery → Battery Health. For Samsung: Settings → Battery → Battery Status.'
  })
  
  return results
}
