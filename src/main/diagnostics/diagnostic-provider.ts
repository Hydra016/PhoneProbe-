import type { DiagnosticResult, Device } from '../../shared/types'

export interface DiagnosticProvider {
  readonly name: string
  readonly type: 'ios' | 'android' | 'demo'

  /**
   * List all devices supported by this provider
   */
  listDevices(): Device[]

  /**
   * Get all diagnostics for a device
   */
  getDiagnostics(deviceId: string): Promise<DiagnosticResult[]> | DiagnosticResult[]

  /**
   * Check if this provider supports the given device
   */
  supports(device: Device): boolean
}
