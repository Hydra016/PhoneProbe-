/**
 * Android security verification types (shared with renderer).
 */

export type AndroidEncryptionStatus = 'encrypted' | 'unencrypted' | 'unsupported' | 'unknown'
export type AndroidBootloaderStatus = 'green' | 'yellow' | 'orange' | 'red' | 'unknown'
export type FrpStatus = 'enabled' | 'disabled' | 'unknown'

export interface AndroidSecurityVerification {
  encryptionStatus: AndroidEncryptionStatus
  bootloaderStatus: AndroidBootloaderStatus
  usbDebuggingEnabled: boolean
  frpStatus: FrpStatus
  isSamsung: boolean
  verificationSources: {
    encryption: 'usb' | null
    bootloader: 'usb' | null
    usbDebugging: 'usb' | null
    frp: 'manual' | null
  }
  manualVerificationSteps: {
    googleFrp: string[]
    samsungAccount: string[] | null
    disableUsbDebugging: string[]
  }
}

export type SecurityStatusResult =
  | { platform: 'ios'; data: import('./security').SecurityVerification }
  | { platform: 'android'; data: AndroidSecurityVerification }
