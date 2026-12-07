import { describe, it, expect } from 'vitest'
import { extractUdidsFromDeviceList, jsonToIdeviceInfoText, parseGoIosJson } from '../go-ios'
import { parseIdeviceInfo } from '../ideviceinfo-parser'

describe('parseGoIosJson', () => {
  it('skips slog warn lines and returns the payload', () => {
    const output = [
      '{"time":"2026-01-01T00:00:00Z","level":"WARN","msg":"go-ios agent is not running"}',
      '{"deviceList":[{"Udid":"ABC123","ProductVersion":"17.0"}]}'
    ].join('\n')

    expect(parseGoIosJson(output)).toEqual({
      deviceList: [{ Udid: 'ABC123', ProductVersion: '17.0' }]
    })
  })

  it('returns null for empty output', () => {
    expect(parseGoIosJson('')).toBeNull()
  })
})

describe('extractUdidsFromDeviceList', () => {
  it('accepts plain UDID strings from go-ios 1.3.x', () => {
    expect(extractUdidsFromDeviceList(['00008101-000809382011401E'])).toEqual([
      '00008101-000809382011401E'
    ])
  })

  it('accepts object entries with Udid/udid', () => {
    expect(extractUdidsFromDeviceList([{ Udid: 'AAA' }, { udid: 'BBB' }])).toEqual(['AAA', 'BBB'])
  })

  it('ignores empty and invalid entries', () => {
    expect(extractUdidsFromDeviceList([null, '', { other: 1 }, '  ok  '])).toEqual(['ok'])
  })
})

describe('jsonToIdeviceInfoText', () => {
  it('produces text parseIdeviceInfo understands', () => {
    const text = jsonToIdeviceInfoText({
      DeviceName: 'Demo Phone',
      ProductType: 'iPhone13,2',
      ProductVersion: '17.5',
      UniqueDeviceID: 'UDID123',
      InternationalMobileEquipmentIdentity: '356938035643809'
    })
    const parsed = parseIdeviceInfo(text)
    expect(parsed.DeviceName).toBe('Demo Phone')
    expect(parsed.ProductType).toBe('iPhone13,2')
    expect(parsed.UniqueDeviceID).toBe('UDID123')
    expect(parsed.InternationalMobileEquipmentIdentity).toBe('356938035643809')
  })

  it('flattens nested lockdown domains', () => {
    const text = jsonToIdeviceInfoText({
      BatteryCurrentCapacity: 80,
      BatteryIsCharging: true
    })
    const parsed = parseIdeviceInfo(text)
    expect(parsed.BatteryCurrentCapacity).toBe(80)
    expect(parsed.BatteryIsCharging).toBe(true)
  })
})
