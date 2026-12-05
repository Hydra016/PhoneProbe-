import type { DiagnosticProvider } from '../diagnostic-provider'
import type { Device, DiagnosticResult } from '../../../shared/types'
import { DEMO_DEVICE, getDemoDiagnostics } from './demo-device-data'

export class DemoDiagnosticProvider implements DiagnosticProvider {
  readonly name = 'demo'
  readonly type = 'demo' as const

  listDevices(): Device[] {
    return [DEMO_DEVICE]
  }

  supports(_device: Device): boolean {
    return true // Demo supports any device
  }

  getDiagnostics(): DiagnosticResult[] {
    return getDemoDiagnostics()
  }
}
