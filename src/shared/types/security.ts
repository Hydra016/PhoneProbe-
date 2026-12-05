/**
 * Security verification types for checking device ownership status.
 * These help determine if a device is safe to purchase (no locks, stolen status, etc.)
 */

export type ActivationLockStatus = 'locked' | 'unlocked' | 'unknown'
export type FindMyStatus = 'enabled' | 'disabled' | 'unknown'
export type CarrierLockStatus = 'unlocked' | 'locked' | 'unknown'
export type IMEIBlacklistStatus = 'clean' | 'blacklisted' | 'unknown'

export type VerificationSource = 'usb' | 'manual' | 'external_service'

export interface SecurityVerification {
  /** Activation Lock status - critical for device usability */
  activationLockStatus: ActivationLockStatus
  
  /** Find My iPhone status - indicates potential recovery mode issues */
  findMyStatus: FindMyStatus
  
  /** MDM (Mobile Device Management) enrollment - indicates corporate device */
  mdmEnrolled: boolean | null
  
  /** Carrier/SIM lock status - affects usability with different carriers */
  carrierLockStatus: CarrierLockStatus
  
  /** IMEI blacklist status - indicates stolen/lost/fraud device */
  imeiBlacklistStatus: IMEIBlacklistStatus
  
  /** Sources for each verification field */
  verificationSources: {
    activationLock: VerificationSource | null
    findMy: VerificationSource | null
    mdm: VerificationSource | null
    carrierLock: VerificationSource | null
    imeiBlacklist: VerificationSource | null
  }
  
  /** Links to Latvia-specific verification services */
  manualCheckLinks: ManualCheckLinks
}

export interface ManualCheckLinks {
  /** Apple's official coverage checker */
  appleCoverage: string
  /** Numuri.lv for IMEI verification in Latvia */
  imeiCheck: string
  /** LMT carrier check */
  lmtCheck: string
  /** Tele2 carrier check */
  tele2Check: string
  /** Bite carrier check */
  biteCheck: string
}

/** Default manual check links for Latvia */
export const LATVIA_MANUAL_CHECK_LINKS: ManualCheckLinks = {
  appleCoverage: 'https://checkcoverage.apple.com',
  imeiCheck: 'https://www.numuri.lv',
  lmtCheck: 'https://www.lmt.lv',
  tele2Check: 'https://www.tele2.lv',
  biteCheck: 'https://www.bite.lv'
}

/** Create a default security verification with all fields unknown */
export function createDefaultSecurityVerification(): SecurityVerification {
  return {
    activationLockStatus: 'unknown',
    findMyStatus: 'unknown',
    mdmEnrolled: null,
    carrierLockStatus: 'unknown',
    imeiBlacklistStatus: 'unknown',
    verificationSources: {
      activationLock: null,
      findMy: null,
      mdm: null,
      carrierLock: null,
      imeiBlacklist: null
    },
    manualCheckLinks: LATVIA_MANUAL_CHECK_LINKS
  }
}
