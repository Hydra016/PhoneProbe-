import { IdeviceInfoDataSchema } from '../../../shared/schemas'

export interface IdeviceInfoData {
  ActivationState?: string
  BasebandVersion?: string
  BluetoothAddress?: string
  BuildVersion?: string
  DeviceClass?: string
  DeviceColor?: string
  DeviceName?: string
  HardwareModel?: string
  InternationalMobileEquipmentIdentity?: string
  InternationalMobileEquipmentIdentity2?: string
  ModelNumber?: string
  PhoneNumber?: string
  ProductType?: string
  ProductVersion?: string
  SerialNumber?: string
  SIMStatus?: string
  TelephonyCapability?: boolean
  TimeZone?: string
  UniqueDeviceID?: string
  WiFiAddress?: string
  // Battery info (from com.apple.mobile.battery domain)
  BatteryCurrentCapacity?: number
  BatteryIsCharging?: boolean
  ExternalPowerConnected?: boolean
  // Storage info (from com.apple.disk_usage domain)
  TotalDataCapacity?: number
  TotalDataAvailable?: number
  TotalDiskCapacity?: number
  TotalSystemCapacity?: number
  TotalSystemAvailable?: number
  // Any other properties
  [key: string]: string | number | boolean | undefined
}

/**
 * Parse ideviceinfo output (plist-style key: value pairs)
 * Uses Zod to validate the parsed data structure.
 */
export function parseIdeviceInfo(output: string): IdeviceInfoData {
  const data: IdeviceInfoData = {}

  if (!output || !output.trim()) {
    return data
  }

  const lines = output.split('\n')

  for (const line of lines) {
    const colonIndex = line.indexOf(':')
    if (colonIndex === -1) continue

    const key = line.substring(0, colonIndex).trim()
    const value = line.substring(colonIndex + 1).trim()

    if (!key) continue

    // Parse boolean values
    if (value === 'true' || value === 'false') {
      data[key] = value === 'true'
      continue
    }

    // Parse numeric values, but keep long strings (like IMEI, serial numbers) as strings
    // to prevent precision loss. Numbers longer than 15 digits lose precision in JS.
    const numValue = Number(value)
    if (!isNaN(numValue) && value !== '' && value.length <= 12 && !value.includes('.')) {
      data[key] = numValue
      continue
    }
    
    // Keep decimal numbers as numbers
    if (!isNaN(numValue) && value !== '' && value.includes('.')) {
      data[key] = numValue
      continue
    }

    // Store as string
    data[key] = value
  }

  // Validate parsed data against schema (logs warnings for invalid fields)
  // We use safeParse here for validation and logging, but always return the original data
  // since the data structure already matches IdeviceInfoData and passthrough types are looser
  const result = IdeviceInfoDataSchema.safeParse(data)
  if (!result.success) {
    console.warn(
      'ideviceinfo validation warnings:',
      result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join(', ')
    )
  }

  return data
}

/**
 * Format storage bytes to human-readable string
 */
export function formatStorageSize(bytes: number): string {
  const gb = bytes / (1024 * 1024 * 1024)
  if (gb >= 1) {
    return `${gb.toFixed(1)} GB`
  }
  const mb = bytes / (1024 * 1024)
  return `${mb.toFixed(0)} MB`
}
