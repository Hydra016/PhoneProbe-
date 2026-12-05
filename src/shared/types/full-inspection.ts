import type { Device } from './device'
import type { DiagnosticResult } from './diagnostic'
import type { BatteryDiagnosticsResult } from './battery'
import type { SecurityVerification } from './security'
import type { PurchaseDecision } from './decision'
import type { PriceEstimate } from './pricing'

export interface PanicEvent {
  file: string
  timestamp: string | null
  /** First line of the panic string */
  summary: string
  /** Hardware area the panic signature points to */
  suspectedComponent: string
}

export interface CrashLogAnalysis {
  available: boolean
  /** Why analysis was not available, if it wasn't */
  error?: string
  totalLogs: number
  kernelPanics: PanicEvent[]
  /** Hardware/watchdog-triggered resets (ResetCounter, SystemMemoryReset) */
  unexpectedResets: number
  /** Shutdowns logged because the battery ran empty */
  lowBatteryShutdowns: number
  /** The system closing apps under memory pressure; normal in small numbers */
  jetsamEvents: number
  appCrashes: number
  oldestLog: string | null
  newestLog: string | null
}

export type FindingSeverity = 'critical' | 'major' | 'minor' | 'info'

export type FindingCategory =
  | 'ownership'
  | 'battery'
  | 'hardware'
  | 'software'
  | 'connection'
  | 'verification'

export interface InspectionFinding {
  severity: FindingSeverity
  category: FindingCategory
  title: string
  detail: string
  recommendation?: string
}

export interface FullInspectionReport {
  generatedAt: number
  isDemo: boolean
  device: Device
  storage: string | null
  battery: BatteryDiagnosticsResult | null
  security: SecurityVerification
  crashLogs: CrashLogAnalysis
  diagnostics: DiagnosticResult[]
  /** Issues sorted by severity, most severe first */
  findings: InspectionFinding[]
  decision: PurchaseDecision
  /** Checks that cannot be done over USB and must be tested by hand */
  manualChecks: string[]
  /** Local market value estimate; null if pricing failed */
  priceEstimate: PriceEstimate | null
}

export type InspectionStep =
  | 'device-info'
  | 'battery'
  | 'security'
  | 'crash-logs'
  | 'pricing'
  | 'evaluating'
