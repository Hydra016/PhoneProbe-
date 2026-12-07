import { describe, it, expect } from 'vitest'
import {
  androidHardwareResults,
  parseSensorTypes,
  parseCameraCount,
  parseWifiState,
  parseBluetoothState,
  parseTelephony,
  parseDisplaySize,
  type AndroidHardwareRaw
} from '../hardware-checks'
import { parseBatterySysfs } from '../battery-diagnostics'

// Excerpts in the format of real dumpsys output (Android 13/14), identifiers removed
const SENSORS = `Sensor Device:
Total 3 h/w sensors, 3 running 0 disabled clients:
Sensor List:
0x0000000b) LSM6DSO Accelerometer   | STMicro         | ver: 1 | type: android.sensor.accelerometer(1) | perm: n/a | flags: 0x00000000
0x00000015) LSM6DSO Gyroscope       | STMicro         | ver: 1 | type: android.sensor.gyroscope(4) | perm: n/a | flags: 0x00000000
0x0000001f) TCS3701 Proximity       | AMS             | ver: 1 | type: android.sensor.proximity(8) | perm: n/a | flags: 0x00000003
0x00000029) TCS3701 Light           | AMS             | ver: 1 | type: android.sensor.light(5) | perm: n/a | flags: 0x00000002
0x00000033) AK09918 Magnetometer    | AKM             | ver: 1 | type: android.sensor.magnetic_field(2) | perm: n/a | flags: 0x00000000`

const CAMERA = `== Service global info: ==

Number of camera devices: 4
Number of normal camera devices: 4`

const WIFI = `Wi-Fi is enabled
Verbose logging is off
mWifiInfo SSID: <redacted>, BSSID: 02:00:00:00:00:00, MAC: 02:00:00:00:00:00, Security type: 2, Supplicant state: COMPLETED, Wi-Fi standard: 11ax, RSSI: -58, Link speed: 866Mbps, Frequency: 5180MHz`

const BLUETOOTH = `Bluetooth Status
  enabled: true
  state: ON
  address: XX:XX:XX:XX:XX:XX`

const TELEPHONY = `  mServiceState=0 {mVoiceRegState=0(IN_SERVICE), mDataRegState=0(IN_SERVICE), mOperatorAlphaLong=Carrier}
  mSignalStrength=SignalStrength:{mCdma=Invalid,mGsm=Invalid,mWcdma=Invalid,mTdscdma=Invalid,mLte=CellSignalStrengthLte: rssi=-61 rsrp=-89 rsrq=-9 rssnr=12 cqi=2147483647 ta=2147483647 level=3,mNr=Invalid,primary=CellSignalStrengthLte}`

const raw = (overrides: Partial<AndroidHardwareRaw> = {}): AndroidHardwareRaw => ({
  sensors: SENSORS,
  camera: CAMERA,
  wifi: WIFI,
  bluetooth: BLUETOOTH,
  telephony: TELEPHONY,
  display: 'Physical size: 1440x3120',
  props: { 'gsm.sim.state': 'READY,ABSENT', 'ro.boot.warranty_bit': '0' },
  ...overrides
})

const byId = (input: AndroidHardwareRaw) =>
  Object.fromEntries(androidHardwareResults(input, 0).map(r => [r.id, r]))

describe('Android parsers', () => {
  it('parse sensors, cameras, radios, and display', () => {
    expect(parseSensorTypes(SENSORS)).toEqual(['accelerometer', 'gyroscope', 'proximity', 'light', 'magnetic_field'])
    expect(parseCameraCount(CAMERA)).toBe(4)
    expect(parseWifiState(WIFI)).toEqual({ enabled: true, connected: true, rssi: -58 })
    expect(parseWifiState('Wi-Fi is disabled')).toEqual({ enabled: false, connected: false, rssi: null })
    expect(parseBluetoothState(BLUETOOTH)).toBe('on')
    expect(parseTelephony(TELEPHONY)).toEqual({ service: 'IN_SERVICE', signalLevel: 3 })
    expect(parseDisplaySize('Physical size: 1080x2400\nOverride size: 720x1600')).toEqual({ physical: '1080 × 2400', overridden: true })
  })

  it('returns empty values for unrelated output', () => {
    expect(parseSensorTypes('')).toEqual([])
    expect(parseCameraCount('')).toBeNull()
    expect(parseBluetoothState('')).toBeNull()
    expect(parseTelephony('')).toEqual({ service: null, signalLevel: null })
  })
})

describe('androidHardwareResults', () => {
  it('reports a healthy phone', () => {
    const results = byId(raw())
    expect(results.sensors.status).toBe('PASS')
    expect(results.cameras.value).toBe('4 cameras detected')
    expect(results['wifi-status'].value).toBe('Connected (signal -58 dBm)')
    expect(results['bluetooth-chip'].value).toBe('On')
    expect(results['sim-status'].value).toBe('Ready (READY, ABSENT)')
    expect(results['signal-strength'].value).toBe('In service, signal 3/4')
    expect(results.display.value).toBe('1440 × 3120')
    expect(results['knox-warranty']).toMatchObject({ value: 'Intact (0x0)', status: 'PASS' })
  })

  it('flags missing parts and a tripped Knox fuse', () => {
    const results = byId(raw({
      sensors: SENSORS.split('\n').filter(l => !/Accelerometer|Proximity/.test(l)).join('\n'),
      camera: 'Number of camera devices: 0',
      props: { 'gsm.sim.state': 'READY', 'ro.boot.warranty_bit': '1' },
      telephony: '  mServiceState=1 {mVoiceRegState=1(OUT_OF_SERVICE)}'
    }))
    expect(results.sensors.status).toBe('FAIL')
    expect(results.cameras.status).toBe('FAIL')
    expect(results['knox-warranty'].status).toBe('WARNING')
    expect(results['signal-strength'].status).toBe('WARNING')
  })

  it('leaves out checks whose commands failed', () => {
    const results = byId({ sensors: '', camera: '', wifi: '', bluetooth: '', telephony: '', display: '', props: {} })
    expect(Object.keys(results)).toEqual([])
  })
})

describe('parseBatterySysfs', () => {
  it('computes capacity from full-charge and design values', () => {
    expect(parseBatterySysfs({ cycleCount: '412', chargeFull: '4290000', chargeFullDesign: '5000000' }))
      .toEqual({ cycleCount: 412, maximumCapacity: 86 })
  })

  it('ignores missing or implausible values', () => {
    expect(parseBatterySysfs({})).toEqual({ cycleCount: null, maximumCapacity: null })
    expect(parseBatterySysfs({ chargeFull: '100', chargeFullDesign: '5000000' }).maximumCapacity).toBeNull()
    expect(parseBatterySysfs({ cycleCount: 'Permission denied' }).cycleCount).toBeNull()
  })
})
