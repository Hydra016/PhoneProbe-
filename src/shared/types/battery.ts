/**
 * Battery diagnostics result containing all available battery data
 * Fields marked as null are unavailable via USB and require manual verification
 */
export interface BatteryDiagnosticsResult {
  /** Battery level percentage (0-100), available via USB */
  level: number | null
  /** Whether the battery is currently charging, available via USB */
  isCharging: boolean | null
  /** Whether external power is connected, available via USB */
  externalPowerConnected: boolean | null
  /** Maximum capacity percentage (often unavailable via USB without jailbreak) */
  maximumCapacity: number | null
  /** Number of charge cycles (often unavailable via USB without jailbreak) */
  cycleCount: number | null
  /** Design capacity in mAh (often unavailable via USB) */
  designCapacity: number | null
  /** Current full charge capacity in mAh (often unavailable via USB) */
  currentFullChargeCapacity: number | null
  /** Battery temperature in Celsius (often unavailable via USB) */
  temperature: number | null
  /** Battery voltage in mV (often unavailable via USB) */
  voltage: number | null
  /** Battery manufacturer (often unavailable via USB) */
  manufacturer: string | null
  /** Battery manufacturing date (often unavailable via USB) */
  manufacturingDate: string | null
  /** Date of first battery use (often unavailable via USB) */
  firstUseDate: string | null
  /** Whether the battery has been replaced (often unavailable via USB) */
  isReplacement: boolean | null
  /** Battery pack serial number (from AppleSmartBattery IORegistry entry) */
  serialNumber?: string | null
  /** Highest temperature the battery has ever recorded, in Celsius */
  lifetimeMaxTemperature?: number | null
  /** Total time the battery gauge has been operating, in hours */
  operatingTimeHours?: number | null
  /** Source of the data */
  dataSource: 'usb' | 'screenshot' | 'manual'
  /** List of fields that couldn't be retrieved via USB */
  unavailableFields: string[]
}

/** Fields that require manual verification via screenshot */
export const MANUAL_CHECK_REQUIRED_FIELDS = [
  'maximumCapacity',
  'cycleCount',
  'designCapacity',
  'currentFullChargeCapacity',
  'temperature',
  'voltage',
  'manufacturer',
  'manufacturingDate',
  'firstUseDate',
  'isReplacement'
] as const

/** Fields available via USB without jailbreak */
export const USB_AVAILABLE_FIELDS = [
  'level',
  'isCharging',
  'externalPowerConnected'
] as const
