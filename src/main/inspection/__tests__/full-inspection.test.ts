import { describe, it, expect, vi } from 'vitest'
import { buildFindings, runFullInspection, ANDROID_MANUAL_CHECKS } from '../full-inspection'
import { emptyCrashLogAnalysis } from '../../diagnostics/ios/crash-log-analysis'
import { getDemoAndroidSecurityStatus } from '../../diagnostics/android/security-verification'
import { DEMO_ANDROID_DEVICE } from '../../diagnostics/demo/demo-device-data'
import { createDefaultSecurityVerification } from '../../../shared/types'
import type { Device, SecurityVerification, CrashLogAnalysis } from '../../../shared/types'

vi.mock('../../pricing/price-estimator', () => ({ estimatePrice: vi.fn(async () => null) }))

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
    expect(findings[0]).toMatchObject({ severity: 'critical', title: 'Find My / Activation Lock is on' })
    expect(findings.filter(f => f.category === 'ownership')).toHaveLength(1)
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

describe('Android inspection', () => {
  const androidInput = {
    ...baseInput,
    device: DEMO_ANDROID_DEVICE,
    batteryHealth: null,
    cycleCount: null,
    security: createDefaultSecurityVerification(),
    crashLogs: { ...emptyCrashLogAnalysis(), error: 'Crash log analysis is only available for iPhones' }
  }

  it('asks for a manual Google/Samsung account check instead of iPhone Find My', () => {
    const findings = buildFindings({ ...androidInput, androidSecurity: getDemoAndroidSecurityStatus() })
    const titles = findings.map(f => f.title)
    expect(titles).toContain('Google account lock (Factory Reset Protection) must be checked by hand')
    expect(titles).toContain('Samsung account must be removed')
    expect(titles).not.toContain('Find My status could not be read')
    expect(findings.find(f => f.title === 'Battery health could not be measured')?.recommendation).toContain('Settings → Battery')
  })

  it('flags an unlocked bootloader', () => {
    const findings = buildFindings({
      ...androidInput,
      androidSecurity: { ...getDemoAndroidSecurityStatus(), bootloaderStatus: 'orange' }
    })
    expect(findings.find(f => f.title === 'Bootloader is unlocked')?.severity).toBe('major')
  })

  it('runs the Android checks for an Android device in demo mode', async () => {
    const report = await runFullInspection(DEMO_ANDROID_DEVICE, { demoMode: true })
    expect(report.manualChecks).toBe(ANDROID_MANUAL_CHECKS)
    expect(report.storage).toBe('256 GB')
    expect(report.diagnostics.some(d => d.id === 'bootloader-status')).toBe(true)
    expect(report.findings.some(f => f.title.includes('Factory Reset Protection'))).toBe(true)
    expect(report.findings.some(f => f.title.startsWith('USB Debugging'))).toBe(false)
  })
})
