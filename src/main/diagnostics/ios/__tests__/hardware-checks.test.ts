import { describe, it, expect } from 'vitest'
import { iosHardwareResults, parseFindMyNvram, friendlySimStatus } from '../hardware-checks'
import { parseIdeviceInfo } from '../ideviceinfo-parser'

// Shape of real `ideviceinfo` output from an iPhone 12 (identifiers replaced)
const INFO = `ActivationState: Activated
BasebandStatus: BBInfoAvailable
BasebandVersion: 5.70.03
BluetoothAddress: fc:00:00:00:00:01
ModelNumber: MGJA3
NonVolatileRAM:
 fm-activation-locked: WUVT
 fm-spstatus: WUVT
RegionInfo: ET/A
SIMStatus: kCTSIMSupportSIMStatusReady
SIMTrayStatus: kCTSIMSupportSIMTrayInsertedWithSIM
TelephonyCapability: true
WiFiAddress: fc:00:00:00:00:02`

const byId = (output: string) =>
  Object.fromEntries(iosHardwareResults(parseIdeviceInfo(output), 0).map(r => [r.id, r]))

describe('iosHardwareResults', () => {
  it('reads provenance, radios, and modem from a healthy phone', () => {
    const results = byId(INFO)
    expect(results['model-number-type'].value).toBe('Retail unit (sold new) (MGJA3)')
    expect(results['sales-region'].value).toBe('ET/A')
    expect(results['wifi-chip']).toMatchObject({ value: 'Detected', status: 'PASS' })
    expect(results['bluetooth-chip'].status).toBe('PASS')
    expect(results['cellular-modem']).toMatchObject({ value: 'Responding (firmware 5.70.03)', status: 'PASS' })
    expect(results['sim-tray'].value).toBe('SIM card inserted')
  })

  it('flags a missing Wi-Fi address and a silent modem', () => {
    const results = byId(INFO.replace(/WiFiAddress:.*/, '').replace(/BasebandVersion:.*/, ''))
    expect(results['wifi-chip']).toMatchObject({ value: 'Not detected', status: 'FAIL' })
    expect(results['cellular-modem'].status).toBe('FAIL')
  })

  it('recognizes refurbished and replacement units', () => {
    expect(byId(INFO.replace('MGJA3', 'FGJA3'))['model-number-type'].value).toContain('Refurbished')
    expect(byId(INFO.replace('MGJA3', 'NGJA3'))['model-number-type'].value).toContain('replacement')
  })
})

describe('parseFindMyNvram', () => {
  it('decodes the base64 Find My flag', () => {
    expect(parseFindMyNvram(parseIdeviceInfo(INFO))).toBe(true)
    expect(parseFindMyNvram(parseIdeviceInfo(INFO.replace(' fm-activation-locked: WUVT', ' fm-activation-locked: Tk8=')))).toBe(false)
    expect(parseFindMyNvram(parseIdeviceInfo('ActivationState: Activated'))).toBeNull()
  })
})

describe('friendlySimStatus', () => {
  it('turns CoreTelephony constants into labels', () => {
    expect(friendlySimStatus('kCTSIMSupportSIMStatusReady')).toBe('Ready')
    expect(friendlySimStatus('kCTSIMSupportSIMStatusSomethingNew')).toBe('SomethingNew')
  })
})
