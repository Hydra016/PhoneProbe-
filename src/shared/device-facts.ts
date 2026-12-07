import type { DiagnosticResult } from './types/diagnostic'

export const STORAGE_TIERS_GB = [16, 32, 64, 128, 256, 512, 1024, 2048]

/**
 * Map a measured or advertised capacity to the advertised tier.
 * Handles iOS usable capacity ("119.2 GB" → 128), Android df output ("228G" → 256), "1 TB", or plain numbers.
 */
export function nominalStorageGb(storage: string | number | null | undefined): number | null {
  if (storage === null || storage === undefined) return null
  let gb: number
  if (typeof storage === 'number') {
    gb = storage
  } else {
    const match = storage.match(/([\d.]+)\s*(TB|T|GB|G|MB|M)?\b/i)
    if (!match) return null
    const unit = (match[2] ?? 'GB').toUpperCase()
    gb = Number(match[1]) * (unit.startsWith('T') ? 1024 : unit.startsWith('M') ? 1 / 1024 : 1)
  }
  if (!Number.isFinite(gb) || gb <= 0) return null
  return STORAGE_TIERS_GB.find(tier => gb <= tier * 1.02) ?? Math.round(gb)
}

function findValue(diagnostics: DiagnosticResult[], id: string): DiagnosticResult['value'] | undefined {
  return diagnostics.find(d => d.id === id)?.value
}

/** Parse "74%" or 74 as a percentage; text like "Good" (Android health state) is not a percentage. */
function percent(value: DiagnosticResult['value'] | undefined): number | null {
  if (typeof value === 'number') return value >= 0 && value <= 100 ? value : null
  if (typeof value !== 'string') return null
  const match = value.match(/^\s*(\d+(?:\.\d+)?)\s*%?\s*$/)
  return match ? Math.round(Number(match[1])) : null
}

function integer(value: DiagnosticResult['value'] | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value) : null
  if (typeof value !== 'string') return null
  const match = value.match(/^\s*(\d+)\b/)
  return match ? Number(match[1]) : null
}

export interface DeviceFacts {
  storageGb: number | null
  batteryHealth: number | null
  cycleCount: number | null
  /** true = carrier locked, false = unlocked, null = unknown */
  carrierLocked: boolean | null
}

/**
 * Pull the commonly needed facts out of a diagnostics list, across iOS, Android, and demo providers.
 */
export function extractDeviceFacts(diagnostics: DiagnosticResult[]): DeviceFacts {
  const carrier = findValue(diagnostics, 'carrier-lock')
  return {
    storageGb: nominalStorageGb(findValue(diagnostics, 'storage-capacity') as string | number | null | undefined),
    batteryHealth: percent(findValue(diagnostics, 'battery-health')) ?? percent(findValue(diagnostics, 'battery-max-capacity')),
    cycleCount: integer(findValue(diagnostics, 'battery-cycle-count')),
    carrierLocked: typeof carrier === 'string'
      ? /unlocked/i.test(carrier) ? false : /locked/i.test(carrier) ? true : null
      : null
  }
}
