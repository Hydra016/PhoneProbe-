/**
 * Report generator for creating comprehensive inspection reports.
 */

import type { 
  InspectionReport, 
  ReportGenerationInput, 
  EvidenceSources 
} from '../../shared/types/report'
import { generateReportId } from '../../shared/types/report'
import type { InspectionData, PurchaseDecision } from '../../shared/types/decision'
import { createDefaultInspectionData } from '../../shared/types/decision'
import { DecisionEngine } from '../decision/rules-engine'

export class ReportGenerator {
  private decisionEngine: DecisionEngine

  constructor() {
    this.decisionEngine = new DecisionEngine()
  }

  /**
   * Generate a comprehensive inspection report from all available data.
   */
  generateReport(input: ReportGenerationInput): InspectionReport {
    const {
      device,
      diagnostics,
      batteryDiagnostics = null,
      partsServiceHistory = null,
      securityVerification = null,
      physicalConditionAnalysis = null,
      marketplaceListing = null,
      listingDiscrepancies = [],
      aiAnalysis = null,
      isDemo
    } = input

    // Build inspection data for decision engine
    const inspectionData = this.buildInspectionData(input)
    
    // Get purchase decision from rules engine
    const purchaseDecision = this.decisionEngine.evaluate(inspectionData)
    
    // Collect unverified checks
    const unverifiedChecks = this.collectUnverifiedChecks(input)
    
    // Build evidence sources
    const evidenceSources = this.buildEvidenceSources(input, isDemo)

    return {
      id: generateReportId(),
      createdAt: Date.now(),
      deviceInfo: device,
      diagnosticResults: diagnostics,
      batteryDiagnostics,
      partsServiceHistory,
      securityVerification,
      physicalConditionAnalysis,
      marketplaceListing,
      listingDiscrepancies,
      aiAnalysis,
      purchaseDecision,
      unverifiedChecks,
      evidenceSources
    }
  }

  /**
   * Export a report to formatted JSON.
   */
  exportToJson(report: InspectionReport): string {
    // Create a sanitized version for export
    const exportData = {
      _metadata: {
        reportId: report.id,
        generatedAt: new Date(report.createdAt).toISOString(),
        version: '0.2.0',
        disclaimer: 'This report contains both measured facts and AI interpretations. Fields marked with evidenceSource indicate the data origin. AI interpretations should be verified through hands-on inspection.'
      },
      device: {
        name: report.deviceInfo.name,
        model: report.deviceInfo.model,
        marketingName: report.deviceInfo.marketingName,
        osVersion: report.deviceInfo.osVersion ?? 'Unknown',
        connectionStatus: report.deviceInfo.connectionStatus
        // Note: Serial number intentionally excluded for privacy
      },
      diagnostics: {
        summary: {
          total: report.diagnosticResults.length,
          passed: report.diagnosticResults.filter(d => d.status === 'PASS').length,
          failed: report.diagnosticResults.filter(d => d.status === 'FAIL').length,
          warnings: report.diagnosticResults.filter(d => d.status === 'WARNING').length,
          unknown: report.diagnosticResults.filter(d => d.status === 'UNKNOWN' || d.status === 'MANUAL_CHECK_REQUIRED').length
        },
        results: report.diagnosticResults.map(d => ({
          id: d.id,
          name: d.name,
          value: d.value,
          status: d.status,
          evidenceSource: d.evidenceSource,
          confidence: d.confidence
        }))
      },
      batteryDiagnostics: report.batteryDiagnostics ? {
        level: report.batteryDiagnostics.level,
        maximumCapacity: report.batteryDiagnostics.maximumCapacity,
        cycleCount: report.batteryDiagnostics.cycleCount,
        isCharging: report.batteryDiagnostics.isCharging,
        dataSource: report.batteryDiagnostics.dataSource,
        unavailableFields: report.batteryDiagnostics.unavailableFields
      } : null,
      partsServiceHistory: report.partsServiceHistory,
      securityVerification: report.securityVerification ? {
        activationLockStatus: report.securityVerification.activationLockStatus,
        findMyStatus: report.securityVerification.findMyStatus,
        mdmEnrolled: report.securityVerification.mdmEnrolled,
        carrierLockStatus: report.securityVerification.carrierLockStatus,
        imeiBlacklistStatus: report.securityVerification.imeiBlacklistStatus,
        verificationSources: report.securityVerification.verificationSources
      } : null,
      physicalConditionAnalysis: report.physicalConditionAnalysis ? {
        overallCondition: report.physicalConditionAnalysis.overall_condition,
        summary: report.physicalConditionAnalysis.condition_summary,
        issueCount: report.physicalConditionAnalysis.identified_issues.length,
        confidence: report.physicalConditionAnalysis.confidence
      } : null,
      marketplaceListing: report.marketplaceListing ? {
        askingPrice: report.marketplaceListing.askingPrice,
        currency: report.marketplaceListing.currency,
        advertisedModel: report.marketplaceListing.advertisedModel,
        advertisedStorage: report.marketplaceListing.advertisedStorage,
        advertisedBatteryHealth: report.marketplaceListing.advertisedBatteryHealth,
        advertisedCondition: report.marketplaceListing.advertisedCondition,
        sellerLocation: report.marketplaceListing.sellerLocation
      } : null,
      listingDiscrepancies: report.listingDiscrepancies.map(d => ({
        field: d.field,
        advertised: d.advertised,
        actual: d.actual,
        severity: d.severity,
        description: d.description
      })),
      aiAnalysis: report.aiAnalysis ? {
        _note: 'This section contains AI-generated interpretations, not measured facts',
        overallAssessment: report.aiAnalysis.overall_assessment,
        findingCount: report.aiAnalysis.findings.length,
        riskFactorCount: report.aiAnalysis.risk_factors.length
      } : null,
      purchaseDecision: {
        recommendation: report.purchaseDecision.recommendation,
        deviceConditionScore: report.purchaseDecision.deviceConditionScore,
        batteryConditionScore: report.purchaseDecision.batteryConditionScore,
        hardwareConditionScore: report.purchaseDecision.hardwareConditionScore,
        ownershipRiskLevel: report.purchaseDecision.ownershipRiskLevel,
        priceAttractiveness: report.purchaseDecision.priceAttractiveness,
        inspectionCompleteness: report.purchaseDecision.inspectionCompleteness,
        confidenceLevel: report.purchaseDecision.confidenceLevel,
        criticalIssues: report.purchaseDecision.criticalIssues,
        warnings: report.purchaseDecision.warnings,
        passedChecks: report.purchaseDecision.passedChecks,
        suggestedPrice: report.purchaseDecision.suggestedPrice,
        reasoning: report.purchaseDecision.reasoning
      },
      unverifiedChecks: report.unverifiedChecks,
      evidenceSources: report.evidenceSources
    }

    return JSON.stringify(exportData, null, 2)
  }

  /**
   * Build InspectionData from report input for the decision engine.
   */
  private buildInspectionData(input: ReportGenerationInput): InspectionData {
    const data = createDefaultInspectionData()
    const { device, diagnostics, batteryDiagnostics, partsServiceHistory, securityVerification, physicalConditionAnalysis, marketplaceListing } = input

    // Device info
    data.model = device.marketingName || device.model
    data.osVersion = device.osVersion ?? null

    // Extract storage from diagnostics
    const storageResult = diagnostics.find(d => d.id === 'storage' || d.id === 'storage_capacity')
    if (storageResult?.value) {
      data.storage = String(storageResult.value)
    }

    // Battery data
    if (batteryDiagnostics) {
      data.batteryHealth = batteryDiagnostics.maximumCapacity ?? null
      data.batteryCycleCount = batteryDiagnostics.cycleCount ?? null
    }

    // Security verification
    if (securityVerification) {
      const activationResult = diagnostics.find(d => d.id === 'activation_state')
      data.isActivated = activationResult?.value === 'Activated' || activationResult?.value === true
      data.activationLockStatus = securityVerification.activationLockStatus
      data.findMyStatus = securityVerification.findMyStatus
      data.mdmEnrolled = securityVerification.mdmEnrolled
      data.carrierLockStatus = securityVerification.carrierLockStatus
      data.imeiBlacklistStatus = securityVerification.imeiBlacklistStatus
    }

    // Physical condition
    if (physicalConditionAnalysis) {
      const condition = physicalConditionAnalysis.overall_condition
      data.physicalCondition = condition === 'EXCELLENT' ? 'excellent' :
        condition === 'GOOD' ? 'good' :
        condition === 'FAIR' ? 'fair' :
        condition === 'POOR' ? 'poor' : null
    }

    // Parts status
    if (partsServiceHistory) {
      const parts = Object.values(partsServiceHistory).filter(Boolean)
      data.allPartsGenuine = parts.every(p => p === 'genuine' || p === 'not_verified' || p === 'not_supported')
      data.hasReplacedParts = parts.some(p => p === 'genuine_replacement' || p === 'previously_used_genuine')
      data.hasUnknownParts = parts.some(p => p === 'unknown')
    }

    // Diagnostic counts
    data.passCount = diagnostics.filter(d => d.status === 'PASS').length
    data.failCount = diagnostics.filter(d => d.status === 'FAIL').length
    data.warningCount = diagnostics.filter(d => d.status === 'WARNING').length
    data.unknownCount = diagnostics.filter(d => d.status === 'UNKNOWN' || d.status === 'MANUAL_CHECK_REQUIRED').length

    // Marketplace listing
    if (marketplaceListing) {
      data.askingPrice = marketplaceListing.askingPrice
      data.currency = marketplaceListing.currency
      data.location = marketplaceListing.sellerLocation
    }

    return data
  }

  /**
   * Collect list of checks that couldn't be verified.
   */
  private collectUnverifiedChecks(input: ReportGenerationInput): string[] {
    const unverified: string[] = []

    // Battery health often unavailable via USB
    if (!input.batteryDiagnostics?.maximumCapacity) {
      unverified.push('Battery maximum capacity (requires screenshot of Settings > Battery > Battery Health)')
    }
    if (!input.batteryDiagnostics?.cycleCount) {
      unverified.push('Battery cycle count (requires screenshot of Settings > Battery > Battery Health)')
    }

    // Parts verification
    if (!input.partsServiceHistory) {
      unverified.push('Parts & service history (requires screenshot of Settings > General > About > Parts & Service History)')
    }

    // Security checks
    if (input.securityVerification) {
      const sv = input.securityVerification
      if (sv.activationLockStatus === 'unknown') {
        unverified.push('Activation Lock status (requires manual verification at checkcoverage.apple.com)')
      }
      if (sv.imeiBlacklistStatus === 'unknown') {
        unverified.push('IMEI blacklist status (requires manual check with carrier or numuri.lv)')
      }
      if (sv.carrierLockStatus === 'unknown') {
        unverified.push('Carrier lock status (requires SIM card test or carrier verification)')
      }
    } else {
      unverified.push('Security verification (Activation Lock, Find My, MDM status)')
    }

    // Physical condition
    if (!input.physicalConditionAnalysis) {
      unverified.push('Physical condition (requires photos for AI analysis)')
    }

    // Marketplace comparison
    if (!input.marketplaceListing) {
      unverified.push('Price comparison (no marketplace listing entered)')
    }

    return unverified
  }

  /**
   * Build evidence sources for each data section.
   */
  private buildEvidenceSources(input: ReportGenerationInput, isDemo: boolean): EvidenceSources {
    const demoSource = isDemo ? 'DEMO_SIMULATED' : null
    
    return {
      deviceInfo: isDemo ? 'DEMO_SIMULATED' : 'USB_DIAGNOSTIC',
      diagnostics: isDemo ? 'DEMO_SIMULATED' : 'USB_DIAGNOSTIC',
      batteryDiagnostics: input.batteryDiagnostics 
        ? (isDemo ? 'DEMO_SIMULATED' : (input.batteryDiagnostics.dataSource === 'screenshot' ? 'SCREENSHOT_AI' : input.batteryDiagnostics.dataSource === 'usb' ? 'USB_DIAGNOSTIC' : 'USER_INPUT'))
        : null,
      partsServiceHistory: input.partsServiceHistory 
        ? (isDemo ? 'DEMO_SIMULATED' : 'SCREENSHOT_AI')
        : null,
      securityVerification: input.securityVerification
        ? (isDemo ? 'DEMO_SIMULATED' : 'USB_DIAGNOSTIC')
        : null,
      physicalConditionAnalysis: input.physicalConditionAnalysis
        ? (isDemo ? 'DEMO_SIMULATED' : 'PHOTO_AI')
        : null,
      marketplaceListing: input.marketplaceListing ? 'USER_INPUT' : null,
      aiAnalysis: input.aiAnalysis ? 'AI_INTERPRETATION' : null
    }
  }
}
