/**
 * Android security verification module.
 * Checks device encryption, bootloader status, and provides guidance
 * for FRP (Factory Reset Protection) verification.
 */

import { runAdbGetProp, runAdbShell, runAdbGetProps } from './command-runner'
import { isSamsungDevice } from './device-models'

export type AndroidEncryptionStatus = 'encrypted' | 'unencrypted' | 'unsupported' | 'unknown'
export type AndroidBootloaderStatus = 'green' | 'yellow' | 'orange' | 'red' | 'unknown'
export type FrpStatus = 'enabled' | 'disabled' | 'unknown'

export interface AndroidSecurityVerification {
  /** Device encryption status (ro.crypto.state) */
  encryptionStatus: AndroidEncryptionStatus
  
  /** Verified boot state (ro.boot.verifiedbootstate) */
  bootloaderStatus: AndroidBootloaderStatus
  
  /** Whether USB debugging is enabled (a security risk for buyers) */
  usbDebuggingEnabled: boolean
  
  /** FRP (Factory Reset Protection) status - requires manual verification */
  frpStatus: FrpStatus
  
  /** Whether this is a Samsung device (needs Samsung account check) */
  isSamsung: boolean
  
  /** Sources for each verification field */
  verificationSources: {
    encryption: 'usb' | null
    bootloader: 'usb' | null
    usbDebugging: 'usb' | null
    frp: 'manual' | null
  }
  
  /** Guided verification steps for the user */
  manualVerificationSteps: AndroidManualVerificationSteps
}

export interface AndroidManualVerificationSteps {
  /** Steps to verify Google FRP status */
  googleFrp: string[]
  
  /** Steps to verify Samsung account (only for Samsung devices) */
  samsungAccount: string[] | null
  
  /** Steps to disable USB debugging before sale */
  disableUsbDebugging: string[]
}

/** Default verification steps for Google FRP */
const GOOGLE_FRP_VERIFICATION_STEPS = [
  'Go to Settings → Google → Find My Device',
  'Check if "Find My Device" is enabled',
  'If enabled, the previous owner must sign out of their Google account',
  'Alternatively: Settings → Accounts → Google → Remove account'
]

/** Verification steps for Samsung account */
const SAMSUNG_ACCOUNT_VERIFICATION_STEPS = [
  'Go to Settings → Accounts and backup → Manage accounts',
  'Check if a Samsung account is listed',
  'If present, ask the seller to sign out of Samsung account',
  'Also check: Settings → Biometrics and security → Find My Mobile'
]

/** Steps to disable USB debugging */
const DISABLE_USB_DEBUGGING_STEPS = [
  'Go to Settings → Developer options',
  'Turn off "USB debugging"',
  'Optionally: Turn off "Developer options" entirely',
  'Note: Keeping USB debugging enabled is a security risk'
]

/**
 * Parse encryption status from ro.crypto.state property.
 * Values: encrypted, unencrypted, unsupported
 */
function parseEncryptionStatus(value: string | undefined): AndroidEncryptionStatus {
  if (!value) return 'unknown'
  
  const normalized = value.toLowerCase().trim()
  switch (normalized) {
    case 'encrypted':
      return 'encrypted'
    case 'unencrypted':
      return 'unencrypted'
    case 'unsupported':
      return 'unsupported'
    default:
      return 'unknown'
  }
}

/**
 * Parse verified boot state from ro.boot.verifiedbootstate.
 * Values:
 * - green: Device is locked and no custom key
 * - yellow: Device is locked with custom key
 * - orange: Device is unlocked
 * - red: Verification failed
 */
function parseBootloaderStatus(value: string | undefined): AndroidBootloaderStatus {
  if (!value) return 'unknown'
  
  const normalized = value.toLowerCase().trim()
  switch (normalized) {
    case 'green':
      return 'green'
    case 'yellow':
      return 'yellow'
    case 'orange':
      return 'orange'
    case 'red':
      return 'red'
    default:
      return 'unknown'
  }
}

/**
 * Check if USB debugging is enabled via settings.
 * This queries the ADB settings secure namespace.
 */
async function checkUsbDebuggingEnabled(deviceId: string): Promise<boolean> {
  try {
    const result = await runAdbShell(deviceId, 'settings', ['get', 'global', 'adb_enabled'])
    return result.stdout.trim() === '1'
  } catch {
    // If we can connect via ADB, debugging is definitely enabled
    return true
  }
}

/**
 * Get security verification status for an Android device.
 */
export async function getAndroidSecurityStatus(
  deviceId: string
): Promise<AndroidSecurityVerification> {
  const result: AndroidSecurityVerification = {
    encryptionStatus: 'unknown',
    bootloaderStatus: 'unknown',
    usbDebuggingEnabled: true, // If we're connected via ADB, it's enabled
    frpStatus: 'unknown',
    isSamsung: false,
    verificationSources: {
      encryption: null,
      bootloader: null,
      usbDebugging: 'usb',
      frp: null
    },
    manualVerificationSteps: {
      googleFrp: GOOGLE_FRP_VERIFICATION_STEPS,
      samsungAccount: null,
      disableUsbDebugging: DISABLE_USB_DEBUGGING_STEPS
    }
  }
  
  try {
    // Get security-related properties
    const props = await runAdbGetProps(deviceId, [
      'ro.crypto.state',
      'ro.boot.verifiedbootstate',
      'ro.product.manufacturer'
    ])
    
    // Parse encryption status
    result.encryptionStatus = parseEncryptionStatus(props['ro.crypto.state'])
    if (result.encryptionStatus !== 'unknown') {
      result.verificationSources.encryption = 'usb'
    }
    
    // Parse bootloader status
    result.bootloaderStatus = parseBootloaderStatus(props['ro.boot.verifiedbootstate'])
    if (result.bootloaderStatus !== 'unknown') {
      result.verificationSources.bootloader = 'usb'
    }
    
    // Check if Samsung device
    const manufacturer = props['ro.product.manufacturer'] || ''
    result.isSamsung = isSamsungDevice(manufacturer)
    if (result.isSamsung) {
      result.manualVerificationSteps.samsungAccount = SAMSUNG_ACCOUNT_VERIFICATION_STEPS
    }
    
    // Check USB debugging status
    result.usbDebuggingEnabled = await checkUsbDebuggingEnabled(deviceId)
    
    // FRP status cannot be determined via ADB - requires manual verification
    result.frpStatus = 'unknown'
    result.verificationSources.frp = null
    
  } catch (error) {
    console.error('[AndroidSecurity] Error getting security status:', error)
  }
  
  return result
}

/**
 * Get security status for demo mode.
 */
export function getDemoAndroidSecurityStatus(): AndroidSecurityVerification {
  return {
    encryptionStatus: 'encrypted',
    bootloaderStatus: 'green',
    usbDebuggingEnabled: true,
    frpStatus: 'unknown',
    isSamsung: true,
    verificationSources: {
      encryption: 'usb',
      bootloader: 'usb',
      usbDebugging: 'usb',
      frp: null
    },
    manualVerificationSteps: {
      googleFrp: GOOGLE_FRP_VERIFICATION_STEPS,
      samsungAccount: SAMSUNG_ACCOUNT_VERIFICATION_STEPS,
      disableUsbDebugging: DISABLE_USB_DEBUGGING_STEPS
    }
  }
}

/**
 * Convert Android security verification to diagnostic results.
 */
export function androidSecurityToResults(
  security: AndroidSecurityVerification,
  timestamp: number
): Array<{
  id: string
  name: string
  value: string | null
  status: 'PASS' | 'FAIL' | 'WARNING' | 'UNKNOWN' | 'MANUAL_CHECK_REQUIRED'
  evidenceSource: 'USB_DIAGNOSTIC' | 'USER_INPUT' | 'DEMO_SIMULATED'
  timestamp: number
  confidence: 'HIGH' | 'MEDIUM' | 'LOW'
  rawOutput?: string
}> {
  const results: Array<{
    id: string
    name: string
    value: string | null
    status: 'PASS' | 'FAIL' | 'WARNING' | 'UNKNOWN' | 'MANUAL_CHECK_REQUIRED'
    evidenceSource: 'USB_DIAGNOSTIC' | 'USER_INPUT' | 'DEMO_SIMULATED'
    timestamp: number
    confidence: 'HIGH' | 'MEDIUM' | 'LOW'
    rawOutput?: string
  }> = []
  
  // Encryption Status
  results.push({
    id: 'encryption-status',
    name: 'Device Encryption',
    value: security.encryptionStatus === 'encrypted' ? 'Encrypted' :
           security.encryptionStatus === 'unencrypted' ? 'Not Encrypted' :
           security.encryptionStatus === 'unsupported' ? 'Not Supported' : null,
    status: security.encryptionStatus === 'encrypted' ? 'PASS' :
            security.encryptionStatus === 'unencrypted' ? 'WARNING' : 'UNKNOWN',
    evidenceSource: 'USB_DIAGNOSTIC',
    timestamp,
    confidence: security.encryptionStatus !== 'unknown' ? 'HIGH' : 'LOW'
  })
  
  // Bootloader Status
  const bootloaderStatusMap: Record<AndroidBootloaderStatus, string> = {
    green: 'Locked (Verified)',
    yellow: 'Locked (Custom Key)',
    orange: 'Unlocked',
    red: 'Verification Failed',
    unknown: 'Unknown'
  }
  
  results.push({
    id: 'bootloader-status',
    name: 'Bootloader Status',
    value: bootloaderStatusMap[security.bootloaderStatus],
    status: security.bootloaderStatus === 'green' ? 'PASS' :
            security.bootloaderStatus === 'yellow' ? 'WARNING' :
            security.bootloaderStatus === 'orange' ? 'WARNING' :
            security.bootloaderStatus === 'red' ? 'FAIL' : 'UNKNOWN',
    evidenceSource: 'USB_DIAGNOSTIC',
    timestamp,
    confidence: security.bootloaderStatus !== 'unknown' ? 'HIGH' : 'LOW',
    rawOutput: security.bootloaderStatus === 'orange' 
      ? 'Bootloader is unlocked. This may void warranty and indicates potential modifications.'
      : security.bootloaderStatus === 'red'
      ? 'Bootloader verification failed. Device may be compromised or running unsigned firmware.'
      : undefined
  })
  
  // USB Debugging Warning
  results.push({
    id: 'usb-debugging',
    name: 'USB Debugging',
    value: security.usbDebuggingEnabled ? 'Enabled' : 'Disabled',
    status: security.usbDebuggingEnabled ? 'WARNING' : 'PASS',
    evidenceSource: 'USB_DIAGNOSTIC',
    timestamp,
    confidence: 'HIGH',
    rawOutput: security.usbDebuggingEnabled 
      ? 'USB debugging is enabled. For security, disable it in Settings → Developer options before using the device.'
      : undefined
  })
  
  // FRP Status (requires manual check)
  results.push({
    id: 'frp-status',
    name: 'Factory Reset Protection (FRP)',
    value: null,
    status: 'MANUAL_CHECK_REQUIRED',
    evidenceSource: 'USB_DIAGNOSTIC',
    timestamp,
    confidence: 'LOW',
    rawOutput: security.manualVerificationSteps.googleFrp.join(' → ')
  })
  
  // Samsung Account (if Samsung device)
  if (security.isSamsung && security.manualVerificationSteps.samsungAccount) {
    results.push({
      id: 'samsung-account',
      name: 'Samsung Account',
      value: null,
      status: 'MANUAL_CHECK_REQUIRED',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'LOW',
      rawOutput: security.manualVerificationSteps.samsungAccount.join(' → ')
    })
  }
  
  return results
}
