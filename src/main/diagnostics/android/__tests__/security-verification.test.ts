import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { 
  getAndroidSecurityStatus, 
  getDemoAndroidSecurityStatus, 
  androidSecurityToResults 
} from '../security-verification'

// Mock the command-runner module
vi.mock('../command-runner', () => ({
  runAdbGetProps: vi.fn(),
  runAdbShell: vi.fn()
}))

import { runAdbGetProps, runAdbShell } from '../command-runner'

const mockedRunAdbGetProps = vi.mocked(runAdbGetProps)
const mockedRunAdbShell = vi.mocked(runAdbShell)

describe('security-verification (Android)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  describe('getAndroidSecurityStatus', () => {
    it('should return encrypted and green bootloader for secure device', async () => {
      mockedRunAdbGetProps.mockResolvedValue({
        'ro.crypto.state': 'encrypted',
        'ro.boot.verifiedbootstate': 'green',
        'ro.product.manufacturer': 'Google'
      })
      
      mockedRunAdbShell.mockResolvedValue({
        stdout: '1',
        stderr: '',
        exitCode: 0
      })

      const result = await getAndroidSecurityStatus('test-device')

      expect(result.encryptionStatus).toBe('encrypted')
      expect(result.bootloaderStatus).toBe('green')
      expect(result.usbDebuggingEnabled).toBe(true)
      expect(result.isSamsung).toBe(false)
      expect(result.verificationSources.encryption).toBe('usb')
      expect(result.verificationSources.bootloader).toBe('usb')
    })

    it('should detect Samsung device and include Samsung account steps', async () => {
      mockedRunAdbGetProps.mockResolvedValue({
        'ro.crypto.state': 'encrypted',
        'ro.boot.verifiedbootstate': 'green',
        'ro.product.manufacturer': 'Samsung'
      })
      
      mockedRunAdbShell.mockResolvedValue({
        stdout: '1',
        stderr: '',
        exitCode: 0
      })

      const result = await getAndroidSecurityStatus('test-device')

      expect(result.isSamsung).toBe(true)
      expect(result.manualVerificationSteps.samsungAccount).not.toBeNull()
      expect(result.manualVerificationSteps.samsungAccount).toContain(
        'Go to Settings → Accounts and backup → Manage accounts'
      )
    })

    it('should detect unlocked bootloader (orange)', async () => {
      mockedRunAdbGetProps.mockResolvedValue({
        'ro.crypto.state': 'encrypted',
        'ro.boot.verifiedbootstate': 'orange',
        'ro.product.manufacturer': 'Google'
      })
      
      mockedRunAdbShell.mockResolvedValue({
        stdout: '1',
        stderr: '',
        exitCode: 0
      })

      const result = await getAndroidSecurityStatus('test-device')

      expect(result.bootloaderStatus).toBe('orange')
    })

    it('should detect unencrypted device', async () => {
      mockedRunAdbGetProps.mockResolvedValue({
        'ro.crypto.state': 'unencrypted',
        'ro.boot.verifiedbootstate': 'green',
        'ro.product.manufacturer': 'Generic'
      })
      
      mockedRunAdbShell.mockResolvedValue({
        stdout: '1',
        stderr: '',
        exitCode: 0
      })

      const result = await getAndroidSecurityStatus('test-device')

      expect(result.encryptionStatus).toBe('unencrypted')
    })

    it('should handle missing properties gracefully', async () => {
      mockedRunAdbGetProps.mockResolvedValue({})
      
      mockedRunAdbShell.mockResolvedValue({
        stdout: '1',
        stderr: '',
        exitCode: 0
      })

      const result = await getAndroidSecurityStatus('test-device')

      expect(result.encryptionStatus).toBe('unknown')
      expect(result.bootloaderStatus).toBe('unknown')
      expect(result.verificationSources.encryption).toBeNull()
    })

    it('should mark FRP as unknown (requires manual verification)', async () => {
      mockedRunAdbGetProps.mockResolvedValue({
        'ro.crypto.state': 'encrypted',
        'ro.boot.verifiedbootstate': 'green',
        'ro.product.manufacturer': 'Google'
      })
      
      mockedRunAdbShell.mockResolvedValue({
        stdout: '1',
        stderr: '',
        exitCode: 0
      })

      const result = await getAndroidSecurityStatus('test-device')

      expect(result.frpStatus).toBe('unknown')
      expect(result.verificationSources.frp).toBeNull()
    })
  })

  describe('getDemoAndroidSecurityStatus', () => {
    it('should return valid demo security status', () => {
      const result = getDemoAndroidSecurityStatus()

      expect(result.encryptionStatus).toBe('encrypted')
      expect(result.bootloaderStatus).toBe('green')
      expect(result.usbDebuggingEnabled).toBe(true)
      expect(result.isSamsung).toBe(true)
      expect(result.manualVerificationSteps.samsungAccount).not.toBeNull()
    })
  })

  describe('androidSecurityToResults', () => {
    it('should convert security verification to diagnostic results', () => {
      const security = getDemoAndroidSecurityStatus()
      const results = androidSecurityToResults(security, Date.now())

      // Check encryption result
      const encryptionResult = results.find(r => r.id === 'encryption-status')
      expect(encryptionResult?.value).toBe('Encrypted')
      expect(encryptionResult?.status).toBe('PASS')

      // Check bootloader result
      const bootloaderResult = results.find(r => r.id === 'bootloader-status')
      expect(bootloaderResult?.value).toBe('Locked (Verified)')
      expect(bootloaderResult?.status).toBe('PASS')

      // Check USB debugging result
      const usbResult = results.find(r => r.id === 'usb-debugging')
      expect(usbResult?.value).toBe('Enabled')
      expect(usbResult?.status).toBe('WARNING')

      // Check FRP result
      const frpResult = results.find(r => r.id === 'frp-status')
      expect(frpResult?.status).toBe('MANUAL_CHECK_REQUIRED')

      // Check Samsung account result (since demo is Samsung)
      const samsungResult = results.find(r => r.id === 'samsung-account')
      expect(samsungResult?.status).toBe('MANUAL_CHECK_REQUIRED')
    })

    it('should not include Samsung account for non-Samsung devices', () => {
      const security = getDemoAndroidSecurityStatus()
      security.isSamsung = false
      security.manualVerificationSteps.samsungAccount = null

      const results = androidSecurityToResults(security, Date.now())

      const samsungResult = results.find(r => r.id === 'samsung-account')
      expect(samsungResult).toBeUndefined()
    })

    it('should set WARNING for unlocked bootloader', () => {
      const security = getDemoAndroidSecurityStatus()
      security.bootloaderStatus = 'orange'

      const results = androidSecurityToResults(security, Date.now())

      const bootloaderResult = results.find(r => r.id === 'bootloader-status')
      expect(bootloaderResult?.value).toBe('Unlocked')
      expect(bootloaderResult?.status).toBe('WARNING')
      expect(bootloaderResult?.rawOutput).toContain('unlocked')
    })

    it('should set WARNING for unencrypted device', () => {
      const security = getDemoAndroidSecurityStatus()
      security.encryptionStatus = 'unencrypted'

      const results = androidSecurityToResults(security, Date.now())

      const encryptionResult = results.find(r => r.id === 'encryption-status')
      expect(encryptionResult?.value).toBe('Not Encrypted')
      expect(encryptionResult?.status).toBe('WARNING')
    })

    it('should set FAIL for red bootloader status', () => {
      const security = getDemoAndroidSecurityStatus()
      security.bootloaderStatus = 'red'

      const results = androidSecurityToResults(security, Date.now())

      const bootloaderResult = results.find(r => r.id === 'bootloader-status')
      expect(bootloaderResult?.value).toBe('Verification Failed')
      expect(bootloaderResult?.status).toBe('FAIL')
    })
  })
})
