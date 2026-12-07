import { describe, it, expect } from 'vitest'
import { extractDeviceFacts, nominalStorageGb } from '../device-facts'
import type { DiagnosticResult } from '../types/diagnostic'

function result(id: string, value: DiagnosticResult['value']): DiagnosticResult {
  return { id, name: id, status: 'PASS', value, confidence: 'HIGH', evidenceSource: 'USB_DIAGNOSTIC', timestamp: 0 }
}

describe('nominalStorageGb', () => {
  it.each([
    ['119.2 GB', 128],
    ['238.4 GB', 256],
    ['228G', 256],
    ['256 GB', 256],
    ['1 TB', 1024],
    ['953.9 GB', 1024],
    [64, 64]
  ])('maps %s to %i GB', (input, expected) => {
    expect(nominalStorageGb(input)).toBe(expected)
  })

  it('returns null for unparseable values', () => {
    expect(nominalStorageGb('unknown')).toBeNull()
    expect(nominalStorageGb(null)).toBeNull()
  })
})

describe('extractDeviceFacts', () => {
  it('reads iOS diagnostics', () => {
    const facts = extractDeviceFacts([
      result('storage-capacity', '119.2 GB'),
      result('battery-health', '74%'),
      result('battery-cycle-count', 3214)
    ])
    expect(facts).toEqual({ storageGb: 128, batteryHealth: 74, cycleCount: 3214, carrierLocked: null })
  })

  it('falls back to Android max capacity when health is a text state', () => {
    const facts = extractDeviceFacts([
      result('storage-capacity', '228G'),
      result('battery-health', 'Good'),
      result('battery-max-capacity', '88%'),
      result('battery-cycle-count', null)
    ])
    expect(facts.storageGb).toBe(256)
    expect(facts.batteryHealth).toBe(88)
    expect(facts.cycleCount).toBeNull()
  })

  it('reads carrier lock state', () => {
    expect(extractDeviceFacts([result('carrier-lock', 'Unlocked')]).carrierLocked).toBe(false)
    expect(extractDeviceFacts([result('carrier-lock', 'Locked to Vodafone')]).carrierLocked).toBe(true)
  })

  it('returns nulls when nothing is available', () => {
    expect(extractDeviceFacts([])).toEqual({ storageGb: null, batteryHealth: null, cycleCount: null, carrierLocked: null })
  })
})
