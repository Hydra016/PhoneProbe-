import type { DiagnosticProvider } from '../diagnostic-provider'
import type { Device, DiagnosticResult } from '../../../shared/types'
import { runAdbGetProps, runAdbDf, runAdbShell } from './command-runner'
import { getAndroidMarketingName } from './device-models'
import { getAndroidBatteryDiagnostics, androidBatteryDiagnosticsToResults } from './battery-diagnostics'
import type { AndroidBatteryDiagnosticsResult } from './battery-diagnostics'
import { getAndroidHardwareResults } from './hardware-checks'

export class AndroidDiagnosticProvider implements DiagnosticProvider {
  readonly name = 'android'
  readonly type = 'android' as const

  listDevices(): Device[] {
    // Device listing is handled by the monitor
    return []
  }

  supports(device: Device): boolean {
    return device.type === 'android'
  }

  async getDiagnostics(
    deviceId: string,
    battery?: AndroidBatteryDiagnosticsResult
  ): Promise<DiagnosticResult[]> {
    const results: DiagnosticResult[] = []
    const timestamp = Date.now()

    // Get device properties via getprop
    const props = await runAdbGetProps(deviceId, [
      'ro.product.manufacturer',
      'ro.product.model',
      'ro.product.marketname',
      'ro.product.name',
      'ro.build.version.release',
      'ro.build.version.sdk',
      'ro.serialno',
      'ro.build.version.security_patch',
      'ro.build.fingerprint'
    ])

    const manufacturer = props['ro.product.manufacturer'] || ''
    const model = props['ro.product.model'] || ''
    const marketName = props['ro.product.marketname'] || props['ro.product.name']
    const marketingName = getAndroidMarketingName(manufacturer, model, marketName)

    // Model
    results.push({
      id: 'device-model',
      name: 'Model',
      value: marketingName,
      status: marketingName ? 'PASS' : 'UNKNOWN',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'HIGH',
      rawOutput: model
    })

    // Hardware Model
    results.push({
      id: 'hardware-model',
      name: 'Hardware Model',
      value: model || null,
      status: model ? 'PASS' : 'UNKNOWN',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'HIGH'
    })

    // Manufacturer
    results.push({
      id: 'manufacturer',
      name: 'Manufacturer',
      value: manufacturer || null,
      status: manufacturer ? 'PASS' : 'UNKNOWN',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'HIGH'
    })

    // Serial Number
    const serialNumber = props['ro.serialno']
    results.push({
      id: 'serial-number',
      name: 'Serial Number',
      value: serialNumber || null,
      status: serialNumber ? 'PASS' : 'UNKNOWN',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'HIGH'
    })

    // Android Version
    const androidVersion = props['ro.build.version.release']
    results.push({
      id: 'os-version',
      name: 'Android Version',
      value: androidVersion ? `Android ${androidVersion}` : null,
      status: androidVersion ? 'PASS' : 'UNKNOWN',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'HIGH'
    })

    // SDK Version
    const sdkVersion = props['ro.build.version.sdk']
    if (sdkVersion) {
      results.push({
        id: 'sdk-version',
        name: 'API Level',
        value: sdkVersion,
        status: 'PASS',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp,
        confidence: 'HIGH'
      })
    }

    // Security Patch Level
    const securityPatch = props['ro.build.version.security_patch']
    if (securityPatch) {
      // Check if security patch is recent (within 6 months is PASS, within 1 year is WARNING)
      const patchDate = new Date(securityPatch)
      const monthsOld = (Date.now() - patchDate.getTime()) / (1000 * 60 * 60 * 24 * 30)
      
      results.push({
        id: 'security-patch',
        name: 'Security Patch Level',
        value: securityPatch,
        status: monthsOld <= 6 ? 'PASS' : monthsOld <= 12 ? 'WARNING' : 'FAIL',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp,
        confidence: 'HIGH',
        rawOutput: monthsOld > 12 
          ? 'Security patch is more than 1 year old. Device may not receive security updates.'
          : undefined
      })
    }

    // IMEI - Try to get via service call (may require permissions)
    const imei = await this.tryGetImei(deviceId)
    results.push({
      id: 'imei',
      name: 'IMEI',
      value: imei,
      status: imei ? 'PASS' : 'MANUAL_CHECK_REQUIRED',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: imei ? 'HIGH' : 'LOW',
      rawOutput: imei ? undefined : 'IMEI not accessible via ADB. Check Settings → About phone → IMEI on the device.'
    })

    // Storage info via df
    const storageResults = await this.getStorageInfo(deviceId, timestamp)
    results.push(...storageResults)

    results.push(...await getAndroidHardwareResults(deviceId, timestamp))

    // Battery diagnostics
    const batteryDiagnostics = battery ?? await getAndroidBatteryDiagnostics(deviceId)
    const batteryResults = androidBatteryDiagnosticsToResults(batteryDiagnostics, timestamp)
    results.push(...batteryResults)

    return results
  }

  /**
   * Try to get IMEI via service call.
   * This often fails on modern Android due to permission restrictions.
   * Returns null if unable to retrieve.
   */
  private async tryGetImei(deviceId: string): Promise<string | null> {
    try {
      // Try the service call method (works on some devices)
      // service call iphonesubinfo 1 returns a hex-encoded string
      const result = await runAdbShell(deviceId, 'service', ['call', 'iphonesubinfo', '1'])
      
      if (result.exitCode === 0 && result.stdout) {
        const imei = this.parseServiceCallImei(result.stdout)
        if (imei && /^\d{15}$/.test(imei)) {
          return imei
        }
      }
      
      // Try alternative method via dumpsys
      const dumpsysResult = await runAdbShell(deviceId, 'dumpsys', ['iphonesubinfo'])
      if (dumpsysResult.exitCode === 0 && dumpsysResult.stdout) {
        const match = dumpsysResult.stdout.match(/Device ID\s*=\s*(\d{15})/i)
        if (match) {
          return match[1]
        }
      }
      
      return null
    } catch {
      return null
    }
  }

  /**
   * Parse IMEI from service call output.
   * The output looks like:
   * Result: Parcel(
   *   0x00000000: 00000000 0000000f 00360038 00320033 '........8.6.3.2.'
   *   0x00000010: 00310032 00380037 00300034 00320034 '2.1.7.8.4.0.4.2.'
   *   0x00000020: 00390035 00000032                   '5.9.2...        ')
   */
  private parseServiceCallImei(output: string): string | null {
    try {
      // Extract all quoted character sequences
      const matches = output.match(/'[^']+'/g)
      if (!matches) return null
      
      // Collect all readable characters
      let chars = ''
      for (const match of matches) {
        // Remove quotes and filter out dots and non-digits
        const cleaned = match.slice(1, -1).replace(/\./g, '').replace(/[^\d]/g, '')
        chars += cleaned
      }
      
      // Extract 15-digit IMEI
      const imeiMatch = chars.match(/(\d{15})/)
      return imeiMatch ? imeiMatch[1] : null
    } catch {
      return null
    }
  }

  /**
   * Get storage information using df command.
   */
  private async getStorageInfo(deviceId: string, timestamp: number): Promise<DiagnosticResult[]> {
    const results: DiagnosticResult[] = []
    
    try {
      // Get /data storage (internal storage)
      const dataResult = await runAdbDf(deviceId, '/data')
      if (dataResult.exitCode === 0 && dataResult.stdout) {
        const parsed = this.parseDfOutput(dataResult.stdout)
        if (parsed) {
          results.push({
            id: 'storage-capacity',
            name: 'Storage Capacity',
            value: parsed.total,
            status: 'PASS',
            evidenceSource: 'USB_DIAGNOSTIC',
            timestamp,
            confidence: 'HIGH'
          })
          
          results.push({
            id: 'storage-available',
            name: 'Available Storage',
            value: parsed.available,
            status: 'PASS',
            evidenceSource: 'USB_DIAGNOSTIC',
            timestamp,
            confidence: 'HIGH'
          })
          
          results.push({
            id: 'storage-used',
            name: 'Used Storage',
            value: `${parsed.usedPercent}%`,
            status: parseInt(parsed.usedPercent) < 90 ? 'PASS' : 
                    parseInt(parsed.usedPercent) < 95 ? 'WARNING' : 'FAIL',
            evidenceSource: 'USB_DIAGNOSTIC',
            timestamp,
            confidence: 'HIGH'
          })
        }
      }
    } catch (error) {
      console.log('[AndroidDiagnostics] Could not get storage info:', error)
    }
    
    return results
  }

  /**
   * Parse df -h output.
   * Example:
   * Filesystem      Size  Used Avail Use% Mounted on
   * /dev/block/...  118G   23G   95G  20% /data
   */
  private parseDfOutput(output: string): { total: string; available: string; usedPercent: string } | null {
    const lines = output.split('\n')
    
    // Skip header line
    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].trim().split(/\s+/)
      if (parts.length >= 5) {
        return {
          total: parts[1],
          available: parts[3],
          usedPercent: parts[4].replace('%', '')
        }
      }
    }
    
    return null
  }
}
