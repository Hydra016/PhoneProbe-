/**
 * Inspection report types for comprehensive report generation.
 */

import type { Device } from './device'
import type { DiagnosticResult } from './diagnostic'
import type { BatteryDiagnosticsResult } from './battery'
import type { SecurityVerification } from './security'
import type { MarketplaceListing, ListingDiscrepancy } from './marketplace'
import type { PurchaseDecision, InspectionData } from './decision'
import type {
  PartsServiceHistoryZ,
  PhysicalConditionAnalysisZ,
  AIInspectionAnalysisZ
} from '../schemas'

/** Evidence source tracking for data points */
export interface EvidenceSources {
  /** Source for each device info field */
  deviceInfo: 'USB_DIAGNOSTIC' | 'DEMO_SIMULATED'
  
  /** Source for each diagnostic result */
  diagnostics: 'USB_DIAGNOSTIC' | 'DEMO_SIMULATED'
  
  /** Source for battery data */
  batteryDiagnostics: 'USB_DIAGNOSTIC' | 'SCREENSHOT_AI' | 'USER_INPUT' | 'DEMO_SIMULATED' | null
  
  /** Source for parts history */
  partsServiceHistory: 'SCREENSHOT_AI' | 'USER_INPUT' | 'DEMO_SIMULATED' | null
  
  /** Source for security verification */
  securityVerification: 'USB_DIAGNOSTIC' | 'MANUAL_CHECK' | 'DEMO_SIMULATED' | null
  
  /** Source for physical condition */
  physicalConditionAnalysis: 'PHOTO_AI' | 'USER_INPUT' | 'DEMO_SIMULATED' | null
  
  /** Source for marketplace listing */
  marketplaceListing: 'USER_INPUT' | null
  
  /** Source for AI analysis */
  aiAnalysis: 'AI_INTERPRETATION' | null
}

/** Complete inspection report */
export interface InspectionReport {
  /** Unique report ID */
  id: string
  
  /** Report creation timestamp (ms since epoch) */
  createdAt: number
  
  /** Device information */
  deviceInfo: Device
  
  /** All diagnostic results from USB */
  diagnosticResults: DiagnosticResult[]
  
  /** Battery diagnostics (if available) */
  batteryDiagnostics: BatteryDiagnosticsResult | null
  
  /** Parts & service history (if available) */
  partsServiceHistory: PartsServiceHistoryZ | null
  
  /** Security verification status */
  securityVerification: SecurityVerification | null
  
  /** Physical condition analysis (if available) */
  physicalConditionAnalysis: PhysicalConditionAnalysisZ | null
  
  /** Marketplace listing data (if entered) */
  marketplaceListing: MarketplaceListing | null
  
  /** Discrepancies between listing and inspection */
  listingDiscrepancies: ListingDiscrepancy[]
  
  /** AI-generated analysis (if available) */
  aiAnalysis: AIInspectionAnalysisZ | null
  
  /** Final purchase decision from rules engine */
  purchaseDecision: PurchaseDecision
  
  /** List of checks that couldn't be verified */
  unverifiedChecks: string[]
  
  /** Sources for each data point - distinguishes measured facts from interpretations */
  evidenceSources: EvidenceSources
}

/** Data needed to generate a report */
export interface ReportGenerationInput {
  /** Device info */
  device: Device
  
  /** Diagnostic results */
  diagnostics: DiagnosticResult[]
  
  /** Battery diagnostics (optional) */
  batteryDiagnostics?: BatteryDiagnosticsResult | null
  
  /** Parts history (optional) */
  partsServiceHistory?: PartsServiceHistoryZ | null
  
  /** Security verification (optional) */
  securityVerification?: SecurityVerification | null
  
  /** Physical condition (optional) */
  physicalConditionAnalysis?: PhysicalConditionAnalysisZ | null
  
  /** Marketplace listing (optional) */
  marketplaceListing?: MarketplaceListing | null
  
  /** Listing discrepancies (optional) */
  listingDiscrepancies?: ListingDiscrepancy[]
  
  /** AI analysis (optional) */
  aiAnalysis?: AIInspectionAnalysisZ | null
  
  /** Whether this is demo data */
  isDemo: boolean
}

/** Create a unique report ID */
export function generateReportId(): string {
  const timestamp = Date.now().toString(36)
  const random = Math.random().toString(36).substring(2, 8)
  return `report-${timestamp}-${random}`
}
