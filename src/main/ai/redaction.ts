/**
 * Redaction utilities for removing sensitive data before sending to LLM.
 * Protects user privacy by masking device identifiers.
 */

/** IMEI pattern: exactly 15 digits, possibly with separators */
const IMEI_PATTERN = /\b\d{15}\b/g
const IMEI_WITH_SEPARATORS = /\b\d{2}[-\s]?\d{6}[-\s]?\d{6}[-\s]?\d\b/g

/** Serial number pattern: alphanumeric 8-14 characters, typically found after labels */
const SERIAL_PATTERN_LABELED = /(?:serial(?:\s*number)?|s\/n)[\s:]*([a-zA-Z0-9]{8,14})\b/gi
const SERIAL_PATTERN_STANDALONE = /\b([A-Z0-9]{10,12})\b/g // Common Apple serial format

/** Phone number patterns */
const PHONE_PATTERN_US = /(?:\+?1[-.\s]?)?\(?[2-9]\d{2}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g
const PHONE_PATTERN_INTL = /\+\d{1,3}[-.\s]?\d{1,4}[-.\s]?\d{1,4}[-.\s]?\d{1,9}\b/g

/** UUID pattern (device IDs) */
const UUID_PATTERN = /\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b/g

/** MAC address pattern */
const MAC_PATTERN = /\b([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}\b/g

/**
 * Redacts sensitive device identifiers from text before sending to an LLM.
 * Replaces IMEI, serial numbers, phone numbers, UUIDs, and MAC addresses with placeholders.
 * 
 * @param text - The text containing potentially sensitive information
 * @returns Text with sensitive data replaced by redaction placeholders
 */
export function redactSensitiveData(text: string): string {
  if (!text) return text

  let redacted = text

  // Redact UUIDs first (before phone numbers, as UUIDs can look like phone parts)
  redacted = redacted.replace(UUID_PATTERN, '[REDACTED_UUID]')

  // Redact IMEIs (15-digit identifiers)
  redacted = redacted.replace(IMEI_PATTERN, '[REDACTED_IMEI]')
  redacted = redacted.replace(IMEI_WITH_SEPARATORS, '[REDACTED_IMEI]')

  // Redact MAC addresses (before phone, as colons might interfere)
  redacted = redacted.replace(MAC_PATTERN, '[REDACTED_MAC]')

  // Redact labeled serial numbers first (more specific)
  redacted = redacted.replace(SERIAL_PATTERN_LABELED, (match, serial) => {
    return match.replace(serial, '[REDACTED_SERIAL]')
  })

  // Redact Apple-style serial numbers (10-12 uppercase alphanumeric)
  // Be more conservative here to avoid false positives
  redacted = redacted.replace(SERIAL_PATTERN_STANDALONE, (match, potential) => {
    // Only redact if it looks like an Apple serial (starts with letter, has specific patterns)
    if (/^[A-Z][A-Z0-9]{9,11}$/.test(potential)) {
      return '[REDACTED_SERIAL]'
    }
    return match
  })

  // Redact phone numbers last
  redacted = redacted.replace(PHONE_PATTERN_US, '[REDACTED_PHONE]')
  redacted = redacted.replace(PHONE_PATTERN_INTL, '[REDACTED_PHONE]')

  return redacted
}

/**
 * Check if text contains any potentially sensitive identifiers.
 * Useful for warning users before submission.
 * 
 * @param text - The text to check
 * @returns Object indicating which types of sensitive data were found
 */
export function detectSensitiveData(text: string): {
  hasIMEI: boolean
  hasSerial: boolean
  hasPhone: boolean
  hasUUID: boolean
  hasMAC: boolean
  hasSensitiveData: boolean
} {
  const hasIMEI = IMEI_PATTERN.test(text) || IMEI_WITH_SEPARATORS.test(text)
  const hasSerial = SERIAL_PATTERN_LABELED.test(text) || SERIAL_PATTERN_STANDALONE.test(text)
  const hasPhone = PHONE_PATTERN_US.test(text) || PHONE_PATTERN_INTL.test(text)
  const hasUUID = UUID_PATTERN.test(text)
  const hasMAC = MAC_PATTERN.test(text)

  // Reset regex lastIndex (they're global)
  IMEI_PATTERN.lastIndex = 0
  IMEI_WITH_SEPARATORS.lastIndex = 0
  SERIAL_PATTERN_LABELED.lastIndex = 0
  SERIAL_PATTERN_STANDALONE.lastIndex = 0
  PHONE_PATTERN_US.lastIndex = 0
  PHONE_PATTERN_INTL.lastIndex = 0
  UUID_PATTERN.lastIndex = 0
  MAC_PATTERN.lastIndex = 0

  return {
    hasIMEI,
    hasSerial,
    hasPhone,
    hasUUID,
    hasMAC,
    hasSensitiveData: hasIMEI || hasSerial || hasPhone || hasUUID || hasMAC
  }
}
