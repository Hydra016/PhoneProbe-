/**
 * Hardware and provenance checks derived from the general ideviceinfo (lockdown) values.
 */

import type { DiagnosticResult } from '../../../shared/types'
import type { IdeviceInfoData } from './ideviceinfo-parser'

/** First letter of the part number (e.g. "MGJA3") says how the unit was originally sold */
const MODEL_NUMBER_TYPES: Record<string, { label: string; note: string }> = {
  M: { label: 'Retail unit (sold new)', note: 'Originally sold new at retail.' },
  F: { label: 'Apple Certified Refurbished', note: 'Refurbished by Apple, with a new battery and outer shell at the time.' },
  N: { label: 'Apple replacement unit', note: 'Issued by Apple as a warranty or service replacement; genuine Apple hardware.' },
  P: { label: 'Personalized (engraved) unit', note: 'Ordered new with a personalized engraving.' }
}

/** Common sales region suffixes; others are shown as-is */
const REGION_NAMES: Record<string, string> = {
  'LL/A': 'United States',
  'C/A': 'Canada',
  'B/A': 'United Kingdom / Ireland',
  'ZD/A': 'Europe',
  'J/A': 'Japan (camera shutter sound cannot be turned off)',
  'CH/A': 'Mainland China',
  'ZA/A': 'Singapore',
  'ZP/A': 'Hong Kong / Macau',
  'X/A': 'Australia / New Zealand'
}

const SIM_STATUS_LABELS: Record<string, string> = {
  kCTSIMSupportSIMStatusReady: 'Ready',
  kCTSIMSupportSIMStatusNotInserted: 'No SIM inserted',
  kCTSIMSupportSIMStatusPINLocked: 'SIM PIN locked',
  kCTSIMSupportSIMStatusPUKLocked: 'SIM PUK locked',
  kCTSIMSupportSIMStatusNotReady: 'SIM not ready'
}

const SIM_TRAY_LABELS: Record<string, string> = {
  kCTSIMSupportSIMTrayInsertedWithSIM: 'SIM card inserted',
  kCTSIMSupportSIMTrayInsertedNoSIM: 'Tray inserted, no SIM card',
  kCTSIMSupportSIMTrayNotInserted: 'No SIM tray'
}

function text(value: IdeviceInfoData[string]): string | null {
  // The parser turns numeric-looking values (e.g. a firmware "2.00") into numbers
  if (typeof value === 'number') return String(value)
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

export function friendlySimStatus(value: string | null | undefined): string | null {
  if (!value) return null
  return SIM_STATUS_LABELS[value] ?? value.replace(/^kCTSIMSupportSIMStatus/, '')
}

/**
 * Find My / Activation Lock state from the "fm-activation-locked" NVRAM variable ("YES"/"NO", base64 encoded).
 * Returns null when the phone doesn't expose it.
 */
export function parseFindMyNvram(data: IdeviceInfoData): boolean | null {
  const raw = text(data['fm-activation-locked'])
  if (!raw) return null
  const decoded = /^(YES|NO)$/i.test(raw) ? raw : Buffer.from(raw, 'base64').toString('utf8')
  if (/^yes$/i.test(decoded.trim())) return true
  if (/^no$/i.test(decoded.trim())) return false
  return null
}

export function iosHardwareResults(data: IdeviceInfoData, timestamp: number): DiagnosticResult[] {
  const results: DiagnosticResult[] = []
  const base = { evidenceSource: 'USB_DIAGNOSTIC' as const, timestamp }

  const modelNumber = text(data.ModelNumber)
  if (modelNumber) {
    const type = MODEL_NUMBER_TYPES[modelNumber[0].toUpperCase()]
    results.push({
      ...base,
      id: 'model-number-type',
      name: 'Original Sale Type',
      value: type ? `${type.label} (${modelNumber})` : modelNumber,
      status: type ? 'PASS' : 'UNKNOWN',
      confidence: type ? 'HIGH' : 'LOW',
      rawOutput: type?.note
    })
  }

  const region = text(data.RegionInfo)
  if (region) {
    results.push({
      ...base,
      id: 'sales-region',
      name: 'Sales Region',
      value: REGION_NAMES[region] ? `${REGION_NAMES[region]} (${region})` : region,
      status: 'PASS',
      confidence: 'HIGH',
      rawOutput: 'Region the phone was originally sold for. A region far from where it is being sold can mean it was imported.'
    })
  }

  // A missing MAC address means the chip did not come up, the classic "greyed-out Wi-Fi" fault
  const chips: Array<[string, string, IdeviceInfoData[string]]> = [
    ['wifi-chip', 'Wi-Fi', data.WiFiAddress],
    ['bluetooth-chip', 'Bluetooth', data.BluetoothAddress]
  ]
  for (const [id, name, address] of chips) {
    const detected = text(address) !== null
    results.push({
      ...base,
      id,
      name: `${name} Hardware`,
      value: detected ? 'Detected' : 'Not detected',
      status: detected ? 'PASS' : 'FAIL',
      confidence: 'MEDIUM',
      rawOutput: detected
        ? `The ${name} chip reports an address. This confirms the chip is present, not that it connects; test it by hand.`
        : `The ${name} chip did not report an address. This usually means a ${name} hardware fault (${name} greyed out in Settings).`
    })
  }

  if (data.TelephonyCapability === true) {
    const firmware = text(data.BasebandVersion)
    const status = text(data.BasebandStatus)
    const responding = firmware !== null && (status === null || status === 'BBInfoAvailable')
    results.push({
      ...base,
      id: 'cellular-modem',
      name: 'Cellular Modem',
      value: responding ? `Responding (firmware ${firmware})` : 'Not responding',
      status: responding ? 'PASS' : 'FAIL',
      confidence: 'MEDIUM',
      rawOutput: responding
        ? undefined
        : 'The modem reported no firmware version. Phones with a failed modem show "No Service" and cannot make calls; test with a SIM card.'
    })

    const tray = text(data.SIMTrayStatus)
    if (tray) {
      results.push({
        ...base,
        id: 'sim-tray',
        name: 'SIM Tray',
        value: SIM_TRAY_LABELS[tray] ?? tray.replace(/^kCTSIMSupportSIMTray/, ''),
        status: 'PASS',
        confidence: 'HIGH'
      })
    }
  }

  return results
}
