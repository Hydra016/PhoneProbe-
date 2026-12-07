import type { AgentTool, ToolExecutor } from './llm-client'
import type { Device, FullInspectionReport, InspectionStep, PriceEstimate } from '../../shared/types'
import { runFullInspection } from '../inspection/full-inspection'
import { estimatePrice } from '../pricing/price-estimator'
import { getUserLocation, setManualLocation } from '../location/location-service'
import { getBatteryDiagnostics } from '../diagnostics/ios/battery-diagnostics'
import { getSecurityStatus } from '../diagnostics/ios/security-verification'
import { getCrashLogAnalysis } from '../diagnostics/ios/crash-log-analysis'
import { getAndroidBatteryDiagnostics } from '../diagnostics/android/battery-diagnostics'
import { getAndroidSecurityStatus } from '../diagnostics/android/security-verification'

const NO_ARGS = { type: 'object', properties: {}, additionalProperties: false }

export const AGENT_TOOLS: AgentTool[] = [
  {
    name: 'get_connected_device',
    description: 'Check whether a phone is connected over USB and whether it trusts this computer. Use before other checks if unsure.',
    parameters: NO_ARGS
  },
  {
    name: 'run_full_inspection',
    description: 'Run every available check on the connected phone (device info, battery, activation/ownership, crash and kernel panic logs) and return issues ranked by severity plus a purchase verdict. Use this whenever the user asks you to check, inspect, test, or diagnose the phone. Takes 10 to 60 seconds.',
    parameters: NO_ARGS
  },
  {
    name: 'check_battery',
    description: 'Read detailed battery data: health %, cycle count, capacity, temperature, lifetime peak temperature.',
    parameters: NO_ARGS
  },
  {
    name: 'check_security',
    description: 'Check activation lock, Find My, MDM enrollment, and carrier lock status.',
    parameters: NO_ARGS
  },
  {
    name: 'check_crash_logs',
    description: 'Scan the phone\'s crash logs for kernel panics and unexpected resets, which indicate hardware faults.',
    parameters: NO_ARGS
  },
  {
    name: 'estimate_price',
    description: 'Estimate the fair local price of the phone from current listings on local marketplaces, adjusted for battery health and issues found. Pass askingPrice to judge whether the seller\'s price is fair. Uses the latest inspection if one was run.',
    parameters: {
      type: 'object',
      properties: {
        askingPrice: { type: 'number', description: 'The seller\'s asking price in local currency, if known' },
        model: { type: 'string', description: 'Model to price instead of the connected phone, e.g. "iPhone 13 Pro"' },
        storageGb: { type: 'number', description: 'Storage in GB when pricing a model that is not connected' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'get_location',
    description: 'Get the user\'s detected location (city, country, currency), which decides which marketplaces are used for pricing.',
    parameters: NO_ARGS
  },
  {
    name: 'set_location',
    description: 'Override the detected location when the user says they are buying somewhere else.',
    parameters: {
      type: 'object',
      properties: {
        city: { type: 'string' },
        country: { type: 'string' },
        countryCode: { type: 'string', description: 'ISO 3166-1 alpha-2 code, e.g. "LV"' }
      },
      required: ['countryCode'],
      additionalProperties: false
    }
  }
]

/**
 * Compact view of a price estimate for the model.
 */
export function summarizePriceForAgent(estimate: PriceEstimate): Record<string, unknown> {
  return {
    model: estimate.model,
    storageGb: estimate.storageGb,
    currency: estimate.currency,
    location: [estimate.location.city, estimate.location.country].filter(Boolean).join(', ') || 'unknown',
    method: estimate.method,
    estimatedValue: estimate.estimatedValue,
    estimatedRange: estimate.estimatedRange,
    marketMedianGoodCondition: estimate.marketMedian,
    marketRangeGoodCondition: estimate.marketRange,
    adjustments: estimate.adjustments.map(a => `${a.reason} (${Math.round((a.factor - 1) * 100)}%)`),
    listingsCompared: estimate.sampleSize,
    mixedStorage: estimate.mixedStorage,
    confidence: estimate.confidence,
    sources: estimate.sources,
    exampleListings: estimate.comparables.slice(0, 3).map(c => ({ price: c.price, storageGb: c.storageGb, url: c.url })),
    checkManually: estimate.manualSearchLinks,
    notes: estimate.notes,
    askingPriceAssessment: estimate.askingPriceAssessment
  }
}

const STEP_LABELS: Record<InspectionStep, string> = {
  'device-info': 'Reading device information…',
  battery: 'Reading the battery gauge…',
  security: 'Checking activation lock and ownership…',
  'crash-logs': 'Scanning crash and panic logs…',
  pricing: 'Checking local marketplace prices…',
  evaluating: 'Evaluating results…'
}

const SENSITIVE_DIAGNOSTIC_IDS = new Set(['serial-number', 'imei', 'imei-2'])

/**
 * Compact, redacted view of a report for the model: findings and key facts, not raw output.
 */
export function summarizeReportForAgent(report: FullInspectionReport): Record<string, unknown> {
  const { device, battery, security, crashLogs, decision } = report
  return {
    isDemo: report.isDemo,
    device: {
      model: device.marketingName || device.model,
      hardwareModel: device.model,
      platform: device.type,
      osVersion: device.osVersion ?? null,
      storage: report.storage,
      connectionStatus: device.connectionStatus
    },
    verdict: {
      recommendation: decision.recommendation,
      reasoning: decision.reasoning,
      deviceConditionScore: decision.deviceConditionScore,
      batteryConditionScore: decision.batteryConditionScore,
      ownershipRiskLevel: decision.ownershipRiskLevel,
      inspectionCompleteness: decision.inspectionCompleteness,
      confidence: decision.confidenceLevel
    },
    findings: report.findings,
    battery: battery && {
      healthPercent: battery.maximumCapacity,
      cycleCount: battery.cycleCount,
      fullChargeCapacityMah: battery.currentFullChargeCapacity,
      designCapacityMah: battery.designCapacity,
      temperatureC: battery.temperature,
      lifetimeMaxTemperatureC: battery.lifetimeMaxTemperature,
      operatingTimeHours: battery.operatingTimeHours
    },
    security: {
      activationLock: security.activationLockStatus,
      findMy: security.findMyStatus,
      mdmEnrolled: security.mdmEnrolled,
      carrierLock: security.carrierLockStatus,
      imeiBlacklist: security.imeiBlacklistStatus
    },
    // Zero counts from an unread log set would look like a clean result, so omit them
    crashLogs: !crashLogs.available
      ? { available: false, notChecked: true, reason: crashLogs.error ?? 'Crash logs were not read' }
      : {
        available: true,
        logsScanned: crashLogs.totalLogs,
        period: crashLogs.oldestLog && { from: crashLogs.oldestLog, to: crashLogs.newestLog },
        kernelPanics: crashLogs.kernelPanics.length,
        recentPanics: crashLogs.kernelPanics.slice(0, 5).map(p => ({
          when: p.timestamp, suspectedComponent: p.suspectedComponent, summary: p.summary
        })),
        unexpectedResets: crashLogs.unexpectedResets,
        lowBatteryShutdowns: crashLogs.lowBatteryShutdowns,
        appCrashes: crashLogs.appCrashes
      },
    diagnostics: report.diagnostics
      .filter(d => !SENSITIVE_DIAGNOSTIC_IDS.has(d.id))
      .map(d => ({ name: d.name, value: d.value, status: d.status })),
    manualChecksStillNeeded: report.manualChecks,
    priceEstimate: report.priceEstimate ? summarizePriceForAgent(report.priceEstimate) : null
  }
}

export interface AgentToolDeps {
  getDevice: () => Promise<Device | null>
  isDemoMode: () => boolean
  onProgress: (label: string) => void
  onInspectionComplete: (report: FullInspectionReport) => void
  getLatestInspection: () => FullInspectionReport | null
}

export function createAgentToolExecutor(deps: AgentToolDeps): ToolExecutor {
  const requireTrustedDevice = async (): Promise<Device | { error: string }> => {
    const device = await deps.getDevice()
    if (!device) {
      return { error: 'No phone is connected. Ask the user to connect the phone with a USB cable and unlock it.' }
    }
    if (device.connectionStatus === 'connected-untrusted' && !deps.isDemoMode()) {
      return { error: 'The phone is connected but has not trusted this computer. Ask the user to unlock it and tap Trust (iPhone) or Allow USB debugging (Android). On iOS 17+, wait a few seconds if the app is still setting up the connection tunnel.' }
    }
    return device
  }

  return async (name, args) => {
    switch (name) {
      case 'estimate_price': {
        const askingPrice = typeof args.askingPrice === 'number' ? args.askingPrice : null
        if (typeof args.model === 'string' && args.model.trim()) {
          deps.onProgress(STEP_LABELS.pricing)
          return summarizePriceForAgent(await estimatePrice({
            model: args.model.trim(),
            storage: typeof args.storageGb === 'number' ? args.storageGb : null,
            batteryHealth: null,
            askingPrice
          }))
        }

        const latest = deps.getLatestInspection()
        const device = latest?.device ?? await deps.getDevice()
        if (!device) return { error: 'No phone is connected and no model was given. Ask which model to price, or have the user connect the phone.' }
        const model = device.marketingName || device.model
        deps.onProgress(STEP_LABELS.pricing)
        return summarizePriceForAgent(await estimatePrice({
          model,
          storage: latest?.storage ?? null,
          batteryHealth: latest?.battery?.maximumCapacity ?? null,
          findings: latest?.findings ?? [],
          askingPrice
        }))
      }

      case 'get_location':
        return getUserLocation()

      case 'set_location': {
        if (typeof args.countryCode !== 'string' || !/^[A-Za-z]{2}$/.test(args.countryCode)) {
          return { error: 'countryCode must be a 2-letter ISO country code' }
        }
        return setManualLocation({
          countryCode: args.countryCode,
          city: typeof args.city === 'string' ? args.city : null,
          country: typeof args.country === 'string' ? args.country : null
        })
      }

      case 'get_connected_device': {
        const device = await deps.getDevice()
        return device
          ? {
            connected: true,
            trusted: device.connectionStatus === 'connected',
            model: device.marketingName || device.model,
            platform: device.type,
            osVersion: device.osVersion ?? null,
            isDemo: deps.isDemoMode()
          }
          : { connected: false }
      }

      case 'run_full_inspection': {
        const device = await deps.getDevice()
        if (!device) return { error: 'No phone is connected. Ask the user to connect the phone with a USB cable and unlock it.' }
        const report = await runFullInspection(device, {
          demoMode: deps.isDemoMode(),
          onProgress: step => deps.onProgress(STEP_LABELS[step])
        })
        deps.onInspectionComplete(report)
        return summarizeReportForAgent(report)
      }

      case 'check_battery':
      case 'check_security':
      case 'check_crash_logs': {
        const device = await requireTrustedDevice()
        if ('error' in device) return device

        if (deps.isDemoMode()) {
          const summary = summarizeReportForAgent(await runFullInspection(device, { demoMode: true }))
          const key = name === 'check_battery' ? 'battery' : name === 'check_security' ? 'security' : 'crashLogs'
          return { [key]: summary[key], diagnostics: summary.diagnostics, isDemo: true }
        }

        const isAndroid = device.type === 'android'
        if (name === 'check_battery') {
          deps.onProgress(STEP_LABELS.battery)
          return isAndroid ? getAndroidBatteryDiagnostics(device.id) : getBatteryDiagnostics(device.id)
        }
        if (name === 'check_security') {
          deps.onProgress(STEP_LABELS.security)
          if (isAndroid) return getAndroidSecurityStatus(device.id)
          const { manualCheckLinks, ...security } = await getSecurityStatus(device.id)
          return { ...security, imeiCheckLink: manualCheckLinks.imeiCheck }
        }
        if (isAndroid) {
          return { available: false, notChecked: true, reason: 'Crash log analysis is only available for iPhones' }
        }
        deps.onProgress(STEP_LABELS['crash-logs'])
        const crashLogs = await getCrashLogAnalysis(device.id)
        return { ...crashLogs, kernelPanics: crashLogs.kernelPanics.slice(0, 10) }
      }

      default:
        return { error: `Unknown tool: ${name}` }
    }
  }
}
