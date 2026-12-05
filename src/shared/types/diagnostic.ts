export type DiagnosticStatus =
  | 'PASS'
  | 'FAIL'
  | 'WARNING'
  | 'UNKNOWN'
  | 'UNSUPPORTED'
  | 'MANUAL_CHECK_REQUIRED'

export type EvidenceSource =
  | 'USB_DIAGNOSTIC'
  | 'SYSTEM_QUERY'
  | 'USER_INPUT'
  | 'DEMO_SIMULATED'

export type Confidence = 'HIGH' | 'MEDIUM' | 'LOW'

export interface DiagnosticResult {
  id: string
  name: string
  value: string | number | boolean | null
  status: DiagnosticStatus
  evidenceSource: EvidenceSource
  timestamp: number
  confidence: Confidence
  rawOutput?: string
}

export interface DiagnosticCategory {
  id: string
  name: string
  results: DiagnosticResult[]
}

export interface DiagnosticReport {
  deviceId: string
  categories: DiagnosticCategory[]
  createdAt: number
  updatedAt: number
}
