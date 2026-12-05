import type { DiagnosticProvider } from '../diagnostic-provider'
import type { Device, DiagnosticResult } from '../../../shared/types'
import { runIdeviceInfo } from './command-runner'
import { parseIdeviceInfo, formatStorageSize } from './ideviceinfo-parser'
import { getMarketingName } from './device-models'

export class IosDiagnosticProvider implements DiagnosticProvider {
  readonly name = 'ios'
  readonly type = 'ios' as const

  listDevices(): Device[] {
    // Device listing is handled by the monitor
    return []
  }

  supports(device: Device): boolean {
    return device.type === 'ios'
  }

  async getDiagnostics(deviceId: string): Promise<DiagnosticResult[]> {
    const results: DiagnosticResult[] = []
    const timestamp = Date.now()

    // Get basic device info
    const basicInfo = await runIdeviceInfo(deviceId)
    if (basicInfo.exitCode === 0) {
      const data = parseIdeviceInfo(basicInfo.stdout)

      // Model
      results.push({
        id: 'device-model',
        name: 'Model',
        value: data.ProductType ? getMarketingName(data.ProductType) : null,
        status: data.ProductType ? 'PASS' : 'UNKNOWN',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp,
        confidence: 'HIGH',
        rawOutput: data.ProductType
      })

      // Hardware Model
      results.push({
        id: 'hardware-model',
        name: 'Hardware Model',
        value: data.ProductType || null,
        status: data.ProductType ? 'PASS' : 'UNKNOWN',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp,
        confidence: 'HIGH'
      })

      // Serial Number
      results.push({
        id: 'serial-number',
        name: 'Serial Number',
        value: data.SerialNumber || null,
        status: data.SerialNumber ? 'PASS' : 'UNKNOWN',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp,
        confidence: 'HIGH'
      })

      // IMEI
      results.push({
        id: 'imei',
        name: 'IMEI',
        value: data.InternationalMobileEquipmentIdentity || null,
        status: data.InternationalMobileEquipmentIdentity ? 'PASS' : 'UNKNOWN',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp,
        confidence: 'HIGH'
      })

      // IMEI 2 (if dual SIM)
      if (data.InternationalMobileEquipmentIdentity2) {
        results.push({
          id: 'imei-2',
          name: 'IMEI 2',
          value: data.InternationalMobileEquipmentIdentity2,
          status: 'PASS',
          evidenceSource: 'USB_DIAGNOSTIC',
          timestamp,
          confidence: 'HIGH'
        })
      }

      // iOS Version
      results.push({
        id: 'os-version',
        name: 'iOS Version',
        value: data.ProductVersion || null,
        status: data.ProductVersion ? 'PASS' : 'UNKNOWN',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp,
        confidence: 'HIGH'
      })

      // Activation Status
      results.push({
        id: 'activation-status',
        name: 'Activation Status',
        value: data.ActivationState || null,
        status: data.ActivationState === 'Activated' ? 'PASS' : 
               data.ActivationState ? 'WARNING' : 'UNKNOWN',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp,
        confidence: 'HIGH'
      })

      // SIM Status
      results.push({
        id: 'sim-status',
        name: 'SIM Status',
        value: data.SIMStatus || null,
        status: data.SIMStatus ? 'PASS' : 'UNKNOWN',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp,
        confidence: 'HIGH'
      })
    } else {
      // Could not get basic info
      results.push({
        id: 'device-info-error',
        name: 'Device Information',
        value: null,
        status: 'UNKNOWN',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp,
        confidence: 'LOW',
        rawOutput: basicInfo.stderr
      })
    }

    // Get storage info
    const storageInfo = await runIdeviceInfo(deviceId, 'com.apple.disk_usage')
    if (storageInfo.exitCode === 0) {
      const data = parseIdeviceInfo(storageInfo.stdout)

      const totalCapacity = data.TotalDiskCapacity || data.TotalDataCapacity
      const availableSpace = data.TotalDataAvailable

      results.push({
        id: 'storage-capacity',
        name: 'Storage Capacity',
        value: totalCapacity ? formatStorageSize(totalCapacity as number) : null,
        status: totalCapacity ? 'PASS' : 'UNKNOWN',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp,
        confidence: 'HIGH',
        rawOutput: totalCapacity?.toString()
      })

      results.push({
        id: 'storage-available',
        name: 'Available Storage',
        value: availableSpace ? formatStorageSize(availableSpace as number) : null,
        status: availableSpace ? 'PASS' : 'UNKNOWN',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp,
        confidence: 'HIGH'
      })
    }

    // Get battery info
    const batteryInfo = await runIdeviceInfo(deviceId, 'com.apple.mobile.battery')
    if (batteryInfo.exitCode === 0) {
      const data = parseIdeviceInfo(batteryInfo.stdout)

      results.push({
        id: 'battery-level',
        name: 'Battery Level',
        value: data.BatteryCurrentCapacity !== undefined 
          ? `${data.BatteryCurrentCapacity}%` 
          : null,
        status: data.BatteryCurrentCapacity !== undefined ? 'PASS' : 'UNSUPPORTED',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp,
        confidence: 'HIGH'
      })

      results.push({
        id: 'charging-status',
        name: 'Charging Status',
        value: data.BatteryIsCharging !== undefined
          ? (data.BatteryIsCharging ? 'Charging' : 'Not Charging')
          : null,
        status: data.BatteryIsCharging !== undefined ? 'PASS' : 'UNSUPPORTED',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp,
        confidence: 'HIGH'
      })
    } else {
      // Battery info often requires elevated permissions
      results.push({
        id: 'battery-level',
        name: 'Battery Level',
        value: null,
        status: 'UNSUPPORTED',
        evidenceSource: 'USB_DIAGNOSTIC',
        timestamp,
        confidence: 'LOW',
        rawOutput: 'Battery information not accessible via USB diagnostics'
      })
    }

    return results
  }
}
