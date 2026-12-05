import { describe, it, expect } from 'vitest'
import { redactSensitiveData, detectSensitiveData } from '../redaction'

describe('redaction', () => {
  describe('redactSensitiveData', () => {
    it('should redact 15-digit IMEI numbers', () => {
      const input = 'Device IMEI: 353456789012345'
      const result = redactSensitiveData(input)
      expect(result).toBe('Device IMEI: [REDACTED_IMEI]')
    })

    it('should redact multiple IMEI numbers', () => {
      const input = 'IMEI1: 353456789012345, IMEI2: 353456789012346'
      const result = redactSensitiveData(input)
      expect(result).toBe('IMEI1: [REDACTED_IMEI], IMEI2: [REDACTED_IMEI]')
    })

    it('should redact IMEI with separators', () => {
      const input = 'IMEI: 35-345678-901234-5'
      const result = redactSensitiveData(input)
      expect(result).toBe('IMEI: [REDACTED_IMEI]')
    })

    it('should redact labeled serial numbers', () => {
      const input = 'Serial Number: DNWJC1234567'
      const result = redactSensitiveData(input)
      expect(result).toBe('Serial Number: [REDACTED_SERIAL]')
    })

    it('should redact serial with S/N label', () => {
      const input = 'S/N: ABCD1234567'
      const result = redactSensitiveData(input)
      expect(result).toBe('S/N: [REDACTED_SERIAL]')
    })

    it('should redact Apple-style serial numbers', () => {
      const input = 'The serial is DNWJC1234567 for this device'
      const result = redactSensitiveData(input)
      expect(result).toBe('The serial is [REDACTED_SERIAL] for this device')
    })

    it('should redact US phone numbers', () => {
      const input = 'Call me at 555-123-4567'
      const result = redactSensitiveData(input)
      expect(result).toBe('Call me at [REDACTED_PHONE]')
    })

    it('should redact US phone numbers with area code parentheses', () => {
      const input = 'Phone: (555) 123-4567'
      const result = redactSensitiveData(input)
      expect(result).toBe('Phone: [REDACTED_PHONE]')
    })

    it('should redact international phone numbers', () => {
      const input = 'Contact: +1-555-123-4567'
      const result = redactSensitiveData(input)
      expect(result).toBe('Contact: [REDACTED_PHONE]')
    })

    it('should redact UUIDs', () => {
      const input = 'Device ID: 12345678-1234-1234-1234-123456789abc'
      const result = redactSensitiveData(input)
      expect(result).toBe('Device ID: [REDACTED_UUID]')
    })

    it('should redact MAC addresses', () => {
      const input = 'WiFi: AA:BB:CC:DD:EE:FF'
      const result = redactSensitiveData(input)
      expect(result).toBe('WiFi: [REDACTED_MAC]')
    })

    it('should redact MAC addresses with dashes', () => {
      const input = 'Bluetooth: AA-BB-CC-DD-EE-FF'
      const result = redactSensitiveData(input)
      expect(result).toBe('Bluetooth: [REDACTED_MAC]')
    })

    it('should handle text with multiple sensitive data types', () => {
      const input = `
        Device Info:
        IMEI: 353456789012345
        Serial: DNWJC1234567
        Phone: (555) 123-4567
        UUID: 12345678-1234-1234-1234-123456789abc
        MAC: AA:BB:CC:DD:EE:FF
      `
      const result = redactSensitiveData(input)
      
      expect(result).toContain('[REDACTED_IMEI]')
      expect(result).toContain('[REDACTED_SERIAL]')
      expect(result).toContain('[REDACTED_PHONE]')
      expect(result).toContain('[REDACTED_UUID]')
      expect(result).toContain('[REDACTED_MAC]')
      expect(result).not.toContain('353456789012345')
      expect(result).not.toContain('DNWJC1234567')
    })

    it('should handle empty string', () => {
      expect(redactSensitiveData('')).toBe('')
    })

    it('should handle null/undefined gracefully', () => {
      expect(redactSensitiveData(null as unknown as string)).toBe(null)
      expect(redactSensitiveData(undefined as unknown as string)).toBe(undefined)
    })

    it('should not modify text without sensitive data', () => {
      const input = 'Battery level is 85%. Device is in good condition.'
      const result = redactSensitiveData(input)
      expect(result).toBe(input)
    })

    it('should not redact short numeric strings', () => {
      const input = 'Battery: 85%, Cycle count: 500, Storage: 128GB'
      const result = redactSensitiveData(input)
      expect(result).toBe(input)
    })
  })

  describe('detectSensitiveData', () => {
    it('should detect IMEI numbers', () => {
      const result = detectSensitiveData('IMEI: 353456789012345')
      expect(result.hasIMEI).toBe(true)
      expect(result.hasSensitiveData).toBe(true)
    })

    it('should detect serial numbers', () => {
      const result = detectSensitiveData('Serial: DNWJC1234567')
      expect(result.hasSerial).toBe(true)
      expect(result.hasSensitiveData).toBe(true)
    })

    it('should detect phone numbers', () => {
      const result = detectSensitiveData('Phone: 555-123-4567')
      expect(result.hasPhone).toBe(true)
      expect(result.hasSensitiveData).toBe(true)
    })

    it('should detect UUIDs', () => {
      const result = detectSensitiveData('ID: 12345678-1234-1234-1234-123456789abc')
      expect(result.hasUUID).toBe(true)
      expect(result.hasSensitiveData).toBe(true)
    })

    it('should detect MAC addresses', () => {
      const result = detectSensitiveData('MAC: AA:BB:CC:DD:EE:FF')
      expect(result.hasMAC).toBe(true)
      expect(result.hasSensitiveData).toBe(true)
    })

    it('should return false for text without sensitive data', () => {
      const result = detectSensitiveData('Battery is at 85%')
      expect(result.hasIMEI).toBe(false)
      expect(result.hasSerial).toBe(false)
      expect(result.hasPhone).toBe(false)
      expect(result.hasUUID).toBe(false)
      expect(result.hasMAC).toBe(false)
      expect(result.hasSensitiveData).toBe(false)
    })
  })
})
