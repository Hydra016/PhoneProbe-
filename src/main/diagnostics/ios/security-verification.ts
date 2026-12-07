/**
 * Security verification module for checking device ownership and lock status.
 * Queries libimobiledevice tools to determine security-related device status.
 */

import { runIdeviceInfo } from './command-runner'
import { parseIdeviceInfo } from './ideviceinfo-parser'
import { parseFindMyNvram } from './hardware-checks'
import {
  type SecurityVerification,
  type ActivationLockStatus,
  type FindMyStatus,
  type CarrierLockStatus,
  createDefaultSecurityVerification
} from '../../../shared/types/security'

/**
 * Parse activation state from ideviceinfo output.
 */
function parseActivationState(value: string | undefined): { status: ActivationLockStatus; activated: boolean } {
  if (!value) {
    return { status: 'unknown', activated: false }
  }
  
  const normalizedValue = value.toLowerCase()
  
  // Check for activated states
  if (normalizedValue === 'activated' || normalizedValue === 'factoryactivated') {
    return { status: 'unlocked', activated: true }
  }
  
  // Check for unactivated/locked states
  if (normalizedValue === 'unactivated' || normalizedValue === 'activationlocked') {
    return { status: 'locked', activated: false }
  }
  
  // Check for WildcardTicket states (indicates some activation)
  if (normalizedValue.includes('wildcard')) {
    return { status: 'unknown', activated: true }
  }
  
  return { status: 'unknown', activated: false }
}

/**
 * Parse Find My iPhone status from fmip domain query.
 * Note: This may not be accessible on all devices without jailbreak.
 */
function parseFindMyStatus(output: string): FindMyStatus {
  if (!output || output.includes('Could not connect')) {
    return 'unknown'
  }
  
  // Look for FindMyiPhoneEnabled key
  const enabledMatch = output.match(/FindMyiPhoneEnabled[:\s]+(\w+)/i)
  if (enabledMatch) {
    const value = enabledMatch[1].toLowerCase()
    if (value === 'true' || value === 'yes' || value === '1') {
      return 'enabled'
    }
    if (value === 'false' || value === 'no' || value === '0') {
      return 'disabled'
    }
  }
  
  // Alternative: Look for IsActivationLocked (related indicator)
  const activationLockedMatch = output.match(/IsActivationLocked[:\s]+(\w+)/i)
  if (activationLockedMatch) {
    const value = activationLockedMatch[1].toLowerCase()
    if (value === 'true' || value === 'yes' || value === '1') {
      // If activation locked, Find My is likely enabled
      return 'enabled'
    }
  }
  
  return 'unknown'
}

/**
 * Parse carrier lock status from device info.
 */
function parseCarrierLock(output: string): CarrierLockStatus {
  if (!output) {
    return 'unknown'
  }
  
  // Check for SIM status indicators
  const simStatusMatch = output.match(/SIMStatus[:\s]+(\S+)/i)
  if (simStatusMatch) {
    const status = simStatusMatch[1].toLowerCase()
    // Various SIM status values
    if (status.includes('ready') || status.includes('valid')) {
      // SIM is working, but doesn't tell us about lock
    }
    if (status.includes('locked') || status.includes('pin')) {
      // SIM is PIN locked, not carrier locked
    }
  }
  
  // Check for carrier bundle indicators (presence suggests carrier-specific)
  const carrierBundleMatch = output.match(/CarrierBundleVersion[:\s]+(\S+)/i)
  
  // Check for SIM lock specific fields
  const simLockMatch = output.match(/kCTPostponementInfoPRLVersion|kCTSimLock|MobileSubscriberNetworkCode/i)
  
  // Look for explicit unlock indicators
  const unlockMatch = output.match(/ActivationStatus[:\s]+(\S+)/i)
  if (unlockMatch) {
    const value = unlockMatch[1].toLowerCase()
    if (value === 'unlocked' || value === 'factoryunlocked') {
      return 'unlocked'
    }
  }
  
  // If we see a SIM status but can't determine lock, it's unknown
  if (simStatusMatch || carrierBundleMatch || simLockMatch) {
    return 'unknown'
  }
  
  return 'unknown'
}

/**
 * Check for MDM enrollment indicators.
 */
function parseMDMStatus(output: string): boolean | null {
  if (!output) {
    return null
  }
  
  // Look for MDM-related keys
  const mdmIndicators = [
    /IsSupervised[:\s]+(\w+)/i,
    /IsManaged[:\s]+(\w+)/i,
    /MDMEnrolled[:\s]+(\w+)/i,
    /ConfigurationProfiles/i
  ]
  
  for (const pattern of mdmIndicators) {
    const match = output.match(pattern)
    if (match) {
      if (match[1]) {
        const value = match[1].toLowerCase()
        if (value === 'true' || value === 'yes' || value === '1') {
          return true
        }
        if (value === 'false' || value === 'no' || value === '0') {
          return false
        }
      } else {
        // Pattern matched without capture (like ConfigurationProfiles)
        return true
      }
    }
  }
  
  return null
}

/**
 * Get security verification status for a device.
 * Queries multiple data sources to determine ownership and lock status.
 * 
 * @param deviceId - The UDID of the device to check
 * @returns SecurityVerification with available status info
 */
export async function getSecurityStatus(deviceId: string): Promise<SecurityVerification> {
  const result = createDefaultSecurityVerification()
  
  try {
    // Query general device info for activation state
    const generalInfo = await runIdeviceInfo(deviceId)
    
    if (generalInfo.exitCode === 0 && generalInfo.stdout) {
      // "fm-activation-locked" in NVRAM is the phone's own Find My / Activation Lock flag
      const findMyLocked = parseFindMyNvram(parseIdeviceInfo(generalInfo.stdout))
      if (findMyLocked !== null) {
        result.activationLockStatus = findMyLocked ? 'locked' : 'unlocked'
        result.findMyStatus = findMyLocked ? 'enabled' : 'disabled'
        result.verificationSources.activationLock = 'usb'
        result.verificationSources.findMy = 'usb'
      } else {
        const activationMatch = generalInfo.stdout.match(/ActivationState[:\s]+(\S+)/i)
        if (activationMatch) {
          const { status } = parseActivationState(activationMatch[1])
          // "Activated" only means it was set up; it says nothing about whether an Apple ID still locks it
          result.activationLockStatus = status === 'unlocked' ? 'unknown' : status
          if (result.activationLockStatus !== 'unknown') result.verificationSources.activationLock = 'usb'
        }
      }
      
      // Parse carrier lock
      result.carrierLockStatus = parseCarrierLock(generalInfo.stdout)
      if (result.carrierLockStatus !== 'unknown') {
        result.verificationSources.carrierLock = 'usb'
      }
      
      // Parse MDM status
      const mdmStatus = parseMDMStatus(generalInfo.stdout)
      if (mdmStatus !== null) {
        result.mdmEnrolled = mdmStatus
        result.verificationSources.mdm = 'usb'
      }
    }
    
    // Fall back to the Find My domain (usually empty on current iOS)
    if (result.findMyStatus === 'unknown') try {
      const fmipInfo = await runIdeviceInfo(deviceId, 'com.apple.fmip')
      
      if (fmipInfo.exitCode === 0 && fmipInfo.stdout) {
        result.findMyStatus = parseFindMyStatus(fmipInfo.stdout)
        if (result.findMyStatus !== 'unknown') {
          result.verificationSources.findMy = 'usb'
        }
      }
    } catch {
      // fmip domain query failed, leave as unknown
      console.log('[Security] Find My domain query not available')
    }
    
    // Note: IMEI blacklist status cannot be determined via USB
    // It requires external service verification (numuri.lv, etc.)
    result.imeiBlacklistStatus = 'unknown'
    result.verificationSources.imeiBlacklist = null
    
  } catch (error) {
    console.error('[Security] Error getting security status:', error)
    // Return default (all unknown) on error
  }
  
  return result
}

/**
 * Get security status for demo mode.
 * Returns a sample security verification for testing.
 */
export function getDemoSecurityStatus(): SecurityVerification {
  return {
    activationLockStatus: 'unlocked',
    findMyStatus: 'disabled',
    mdmEnrolled: false,
    carrierLockStatus: 'unlocked',
    imeiBlacklistStatus: 'unknown', // Can't verify via USB
    verificationSources: {
      activationLock: 'usb',
      findMy: 'usb',
      mdm: 'usb',
      carrierLock: 'usb',
      imeiBlacklist: null
    },
    manualCheckLinks: {
      appleCoverage: 'https://checkcoverage.apple.com',
      imeiCheck: 'https://www.numuri.lv',
      lmtCheck: 'https://www.lmt.lv',
      tele2Check: 'https://www.tele2.lv',
      biteCheck: 'https://www.bite.lv'
    }
  }
}
