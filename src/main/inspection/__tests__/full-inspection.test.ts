import { describe, it, expect } from 'vitest'
import { buildFindings } from '../full-inspection'
import { emptyCrashLogAnalysis } from '../../diagnostics/ios/crash-log-analysis'
import { createDefaultSecurityVerification } from '../../../shared/types'
import type { Device, SecurityVerification, CrashLogAnalysis } from '../../../shared/types'

const device: Device = {
  id: 'udid',
  type: 'ios',
  name: 'iPhone',
  model: 'iPhone13,2',
  marketingName: 'iPhone 12',
  connectionStatus: 'connected'
}

const cleanSecurity = (): SecurityVerification => ({
  ...createDefaultSecurityVerification(),
  activationLockStatus: 'unlocked',
  findMyStatus: 'disabled',
  mdmEnrolled: false
})

const cleanCrashLogs = (): CrashLogAnalysis => ({ ...emptyCrashLogAnalysis(), available: true, totalLogs: 50 })

const baseInput = {
  device,
  battery: null,
  batteryHealth: 92,
  cycleCount: 210,
  security: cleanSecurity(),
  crashLogs: cleanCrashLogs(),
  diagnostics: [],
  isDemo: false
}

describe('buildFindings', () => {
  it('only notes the unverifiable IMEI check for a healthy phone', () => {
    const findings = buildFindings(baseInput)
    expect(findings).toHaveLength(1)
    expect(findings[0]).toMatchObject({ severity: 'info', category: 'verification' })
  })

  it('flags worn battery and very high cycle count as major issues', () => {
    const findings = buildFindings({ ...baseInput, batteryHealth: 74, cycleCount: 3214 })
    const battery = findings.filter(f => f.category === 'battery')
    expect(battery.map(f => f.severity)).toEqual(['major', 'major'])
    expect(battery[0].title).toContain('74%')
  })

  it('treats ownership locks as critical and sorts them first', () => {
    const findings = buildFindings({
      ...baseInput,
      batteryHealth: 74,
      security: { ...cleanSecurity(), activationLockStatus: 'locked', findMyStatus: 'enabled' }
    })
    expect(findings[0].severity).toBe('critical')
    expect(findings.slice(0, 2).map(f => f.title)).toEqual(
      expect.arrayContaining(['Activation Lock is on', 'Find My is turned on'])
    )
  })

  it('reports recurring kernel panics as a critical hardware issue', () => {
    const panic = { file: 'panic.ips', timestamp: '2026-09-01', summary: 'missing sensor(s): mic1', suspectedComponent: 'Charging port flex / microphone (sensor not detected)' }
    const findings = buildFindings({
      ...baseInput,
      crashLogs: { ...cleanCrashLogs(), kernelPanics: [panic, { ...panic, timestamp: '2026-09-05' }] }
    })
    const hardware = findings.find(f => f.category === 'hardware')
    expect(hardware?.severity).toBe('critical')
    expect(hardware?.detail).toContain('Charging port flex')
  })

  it('reports an untrusted phone as an incomplete inspection', () => {
    const findings = buildFindings({
      ...baseInput,
      device: { ...device, connectionStatus: 'connected-untrusted' },
      batteryHealth: null,
      cycleCount: null,
      security: createDefaultSecurityVerification(),
      crashLogs: emptyCrashLogAnalysis()
    })
    expect(findings[0]).toMatchObject({ severity: 'critical', category: 'connection' })
  })
})
