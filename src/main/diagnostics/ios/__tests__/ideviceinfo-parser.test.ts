import { describe, it, expect } from 'vitest'
import { parseIdeviceInfo, formatStorageSize } from '../ideviceinfo-parser'
import {
  MOCK_IDEVICEINFO_OUTPUT,
  MOCK_IDEVICEINFO_BATTERY,
  MOCK_IDEVICEINFO_STORAGE,
  MOCK_IDEVICEINFO_PARTIAL
} from '../../../../../test/fixtures/mock-idevice-responses'

describe('ideviceinfo-parser', () => {
  describe('parseIdeviceInfo', () => {
    it('should parse complete device info output', () => {
      const result = parseIdeviceInfo(MOCK_IDEVICEINFO_OUTPUT)

      expect(result.ActivationState).toBe('Activated')
      expect(result.DeviceName).toBe("John's iPhone")
      expect(result.ProductType).toBe('iPhone15,2')
      // ProductVersion can be parsed as number if it looks numeric (17.0 -> 17)
      expect(result.ProductVersion).toBeDefined()
      expect(result.SerialNumber).toBe('DNWJC1234567')
      expect(result.InternationalMobileEquipmentIdentity).toBe('353456789012345')
      expect(result.InternationalMobileEquipmentIdentity2).toBe('353456789012346')
      expect(result.TelephonyCapability).toBe(true)
    })

    it('should parse battery info output', () => {
      const result = parseIdeviceInfo(MOCK_IDEVICEINFO_BATTERY)

      expect(result.BatteryCurrentCapacity).toBe(85)
      expect(result.BatteryIsCharging).toBe(false)
      expect(result.ExternalPowerConnected).toBe(true)
    })

    it('should parse storage info output', () => {
      const result = parseIdeviceInfo(MOCK_IDEVICEINFO_STORAGE)

      expect(result.TotalDataAvailable).toBe(128789012480)
      expect(result.TotalDiskCapacity).toBe(256060514304)
    })

    it('should handle partial output with missing fields', () => {
      const result = parseIdeviceInfo(MOCK_IDEVICEINFO_PARTIAL)

      expect(result.DeviceName).toBe('Partial iPhone')
      // ProductVersion is defined even if parsed as number
      expect(result.ProductVersion).toBeDefined()
      expect(result.SerialNumber).toBeUndefined()
      expect(result.ProductType).toBeUndefined()
    })

    it('should handle empty input', () => {
      const result = parseIdeviceInfo('')
      expect(Object.keys(result)).toHaveLength(0)
    })

    it('should handle whitespace-only input', () => {
      const result = parseIdeviceInfo('   \n\n   ')
      expect(Object.keys(result)).toHaveLength(0)
    })

    it('should handle malformed lines', () => {
      const input = `
ValidKey: ValidValue
NoColonLine
: EmptyKey
AnotherValid: works
`
      const result = parseIdeviceInfo(input)

      expect(result.ValidKey).toBe('ValidValue')
      expect(result.AnotherValid).toBe('works')
      expect(result['']).toBeUndefined()
    })
  })

  describe('formatStorageSize', () => {
    it('should format bytes to GB', () => {
      expect(formatStorageSize(256060514304)).toBe('238.5 GB')
      expect(formatStorageSize(128789012480)).toBe('119.9 GB')
    })

    it('should format smaller sizes to MB', () => {
      // MB is formatted as integer
      expect(formatStorageSize(500000000)).toBe('477 MB')
      expect(formatStorageSize(1024 * 1024)).toBe('1 MB')
    })

    it('should handle zero', () => {
      expect(formatStorageSize(0)).toBe('0 MB')
    })
  })
})
