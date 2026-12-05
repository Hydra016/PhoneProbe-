import type { DiagnosticResult } from './diagnostic'

export interface Inspection {
  id: string
  deviceSerial: string
  deviceModel: string
  deviceName: string
  createdAt: number
  updatedAt: number
  isDemo: boolean
  results: DiagnosticResult[]
}

export interface InspectionSummary {
  id: string
  deviceModel: string
  deviceName: string
  createdAt: number
  passCount: number
  warnCount: number
  failCount: number
  unknownCount: number
}
