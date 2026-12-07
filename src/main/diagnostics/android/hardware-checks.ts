/**
 * Android hardware checks over ADB: sensors, cameras, radios, display, and Samsung Knox.
 * Each parser takes raw command output so it can be tested without a phone.
 */

import type { DiagnosticResult } from '../../../shared/types'
import { runAdbDumpsys, runAdbGetProps, runAdbShell } from './command-runner'

export function parseSensorTypes(output: string): string[] {
  const types = new Set<string>()
  for (const match of output.matchAll(/type:\s*android\.sensor\.([a-z_]+)/gi)) {
    types.add(match[1].toLowerCase())
  }
  return [...types]
}

export function parseCameraCount(output: string): number | null {
  const match = output.match(/Number of camera devices:\s*(\d+)/i)
  return match ? Number(match[1]) : null
}

export interface WifiState {
  enabled: boolean | null
  connected: boolean
  rssi: number | null
}

export function parseWifiState(output: string): WifiState {
  const enabledMatch = output.match(/Wi-?Fi is (enabled|disabled)/i)
  // Current connection line, e.g. "mWifiInfo SSID: ..., Supplicant state: COMPLETED, ..., RSSI: -58, ..."
  const infoLine = output.split('\n').find(line => /Supplicant state:/i.test(line) && /RSSI:/i.test(line))
  const connected = infoLine ? /Supplicant state:\s*COMPLETED/i.test(infoLine) : false
  const rssiMatch = infoLine?.match(/RSSI:\s*(-?\d+)/)
  const rssi = rssiMatch ? Number(rssiMatch[1]) : null
  return {
    enabled: enabledMatch ? enabledMatch[1].toLowerCase() === 'enabled' : null,
    connected,
    rssi: connected && rssi !== null && rssi < 0 && rssi > -127 ? rssi : null
  }
}

export function parseBluetoothState(output: string): 'on' | 'off' | null {
  const state = output.match(/^\s*state:\s*(\w+)/im)?.[1]?.toUpperCase()
  if (state === 'ON') return 'on'
  if (state === 'OFF') return 'off'
  const enabled = output.match(/^\s*enabled:\s*(true|false)/im)?.[1]
  return enabled ? (enabled === 'true' ? 'on' : 'off') : null
}

export type ServiceState = 'IN_SERVICE' | 'OUT_OF_SERVICE' | 'EMERGENCY_ONLY' | 'POWER_OFF'

export function parseTelephony(output: string): { service: ServiceState | null; signalLevel: number | null } {
  const serviceLine = output.split('\n').find(line => /mServiceState=/.test(line))
  const service = serviceLine?.match(/(IN_SERVICE|OUT_OF_SERVICE|EMERGENCY_ONLY|POWER_OFF)/)?.[1] as ServiceState | undefined
  const signalLine = output.split('\n').find(line => /mSignalStrength=/.test(line))
  const levels = signalLine ? [...signalLine.matchAll(/level=(\d)/g)].map(m => Number(m[1])) : []
  return { service: service ?? null, signalLevel: levels.length ? Math.max(...levels) : null }
}

export function parseDisplaySize(output: string): { physical: string | null; overridden: boolean } {
  const physical = output.match(/Physical size:\s*(\d+)x(\d+)/)
  return {
    physical: physical ? `${physical[1]} × ${physical[2]}` : null,
    overridden: /Override size:/.test(output)
  }
}

function simLabel(state: string | undefined): { label: string; ready: boolean } | null {
  if (!state) return null
  // Dual-SIM phones report one value per slot, e.g. "READY,ABSENT"
  const slots = state.split(',').map(s => s.trim().toUpperCase()).filter(Boolean)
  if (slots.length === 0) return null
  const ready = slots.some(s => s === 'READY' || s === 'LOADED')
  if (ready) return { label: slots.length > 1 ? `Ready (${slots.join(', ')})` : 'Ready', ready }
  if (slots.every(s => s === 'ABSENT')) return { label: 'No SIM inserted', ready: false }
  if (slots.some(s => s === 'PIN_REQUIRED' || s === 'PUK_REQUIRED')) return { label: 'SIM PIN locked', ready: false }
  if (slots.some(s => s === 'NETWORK_LOCKED')) return { label: 'SIM rejected (network locked)', ready: false }
  return { label: slots.join(', '), ready: false }
}

export interface AndroidHardwareRaw {
  sensors: string
  camera: string
  wifi: string
  bluetooth: string
  telephony: string
  display: string
  props: Record<string, string>
}

export function androidHardwareResults(raw: AndroidHardwareRaw, timestamp: number): DiagnosticResult[] {
  const results: DiagnosticResult[] = []
  const base = { evidenceSource: 'USB_DIAGNOSTIC' as const, timestamp }

  const sensors = parseSensorTypes(raw.sensors)
  if (sensors.length > 0) {
    const missing = ['accelerometer', 'proximity'].filter(s => !sensors.includes(s))
    const key = ['accelerometer', 'gyroscope', 'magnetic_field', 'proximity', 'light']
      .filter(s => sensors.includes(s))
      .map(s => s.replace('magnetic_field', 'compass'))
    results.push({
      ...base,
      id: 'sensors',
      name: 'Sensors',
      value: `${sensors.length} sensor types (${key.join(', ')})`,
      status: missing.includes('accelerometer') ? 'FAIL' : missing.length ? 'WARNING' : 'PASS',
      confidence: 'MEDIUM',
      rawOutput: missing.length
        ? `Not reported: ${missing.join(', ')}. A missing sensor usually means a disconnected or failed part` +
          (missing.includes('proximity') ? '; some phones use a virtual proximity sensor, so check the screen turns off during a call.' : '.')
        : undefined
    })
  }

  const cameras = parseCameraCount(raw.camera)
  if (cameras !== null) {
    results.push({
      ...base,
      id: 'cameras',
      name: 'Cameras',
      value: `${cameras} camera${cameras === 1 ? '' : 's'} detected`,
      status: cameras === 0 ? 'FAIL' : 'PASS',
      confidence: 'MEDIUM',
      rawOutput: cameras === 0
        ? 'The camera service reports no cameras, which points to a failed or disconnected camera module.'
        : 'Phones may group several lenses into one logical camera, so this can be lower than the number of lenses. Open every lens by hand.'
    })
  }

  const wifi = parseWifiState(raw.wifi)
  if (wifi.enabled !== null) {
    results.push({
      ...base,
      id: 'wifi-status',
      name: 'Wi-Fi',
      value: !wifi.enabled
        ? 'Off'
        : wifi.connected
          ? `Connected${wifi.rssi !== null ? ` (signal ${wifi.rssi} dBm)` : ''}`
          : 'On, not connected',
      status: wifi.enabled ? 'PASS' : 'UNKNOWN',
      confidence: 'HIGH',
      rawOutput: wifi.enabled ? undefined : 'Wi-Fi is turned off, so the Wi-Fi hardware could not be confirmed. Turn it on and run the check again.'
    })
  }

  const bluetooth = parseBluetoothState(raw.bluetooth)
  if (bluetooth) {
    results.push({
      ...base,
      id: 'bluetooth-chip',
      name: 'Bluetooth',
      value: bluetooth === 'on' ? 'On' : 'Off',
      status: bluetooth === 'on' ? 'PASS' : 'UNKNOWN',
      confidence: 'HIGH',
      rawOutput: bluetooth === 'on' ? undefined : 'Bluetooth is off, so it could not be confirmed. Turn it on and run the check again.'
    })
  }

  const sim = simLabel(raw.props['gsm.sim.state'])
  if (sim) {
    results.push({ ...base, id: 'sim-status', name: 'SIM Status', value: sim.label, status: 'PASS', confidence: 'HIGH' })
  }

  const telephony = parseTelephony(raw.telephony)
  if (telephony.service) {
    const inService = telephony.service === 'IN_SERVICE'
    const levelText = telephony.signalLevel !== null ? `, signal ${telephony.signalLevel}/4` : ''
    results.push({
      ...base,
      id: 'signal-strength',
      name: 'Mobile Network',
      value: inService ? `In service${levelText}` : telephony.service.replace(/_/g, ' ').toLowerCase(),
      status: inService ? 'PASS' : sim?.ready ? 'WARNING' : 'UNKNOWN',
      confidence: 'MEDIUM',
      rawOutput: inService
        ? undefined
        : sim?.ready
          ? 'A SIM is inserted but the phone has no service. This can be coverage, a carrier lock, or a modem/antenna fault; try another SIM.'
          : 'Insert a working SIM card to test calls and mobile data.'
    })
  }

  const display = parseDisplaySize(raw.display)
  if (display.physical) {
    results.push({
      ...base,
      id: 'display',
      name: 'Display',
      value: display.physical,
      status: 'PASS',
      confidence: 'HIGH',
      rawOutput: display.overridden ? 'The display resolution has been changed in software from the panel\'s native size.' : undefined
    })
  }

  // Samsung Knox e-fuse: 1 means the phone was rooted or flashed with unofficial firmware at some point
  const knox = raw.props['ro.boot.warranty_bit'] ?? raw.props['ro.warranty_bit']
  if (knox === '0' || knox === '1') {
    results.push({
      ...base,
      id: 'knox-warranty',
      name: 'Samsung Knox Warranty Bit',
      value: knox === '0' ? 'Intact (0x0)' : 'Tripped (0x1)',
      status: knox === '0' ? 'PASS' : 'WARNING',
      confidence: 'HIGH',
      rawOutput: knox === '1'
        ? 'Knox was permanently tripped by rooting or unofficial firmware. Samsung Pay, Secure Folder, and Samsung warranty no longer work.'
        : undefined
    })
  }

  return results
}

/**
 * Collect the raw outputs over ADB and turn them into diagnostic results.
 * Any command that fails just leaves its check out.
 */
export async function getAndroidHardwareResults(deviceId: string, timestamp: number): Promise<DiagnosticResult[]> {
  const stdout = async (promise: ReturnType<typeof runAdbShell>) => {
    try {
      const result = await promise
      return result.exitCode === 0 ? result.stdout : ''
    } catch {
      return ''
    }
  }
  const [sensors, camera, wifi, bluetooth, telephony, display, props] = await Promise.all([
    stdout(runAdbDumpsys(deviceId, 'sensorservice')),
    stdout(runAdbDumpsys(deviceId, 'media.camera')),
    stdout(runAdbDumpsys(deviceId, 'wifi')),
    stdout(runAdbDumpsys(deviceId, 'bluetooth_manager')),
    stdout(runAdbDumpsys(deviceId, 'telephony.registry')),
    stdout(runAdbShell(deviceId, 'wm', ['size'])),
    runAdbGetProps(deviceId, ['gsm.sim.state', 'ro.boot.warranty_bit', 'ro.warranty_bit']).catch(() => ({}))
  ])
  return androidHardwareResults({ sensors, camera, wifi, bluetooth, telephony, display, props }, timestamp)
}
