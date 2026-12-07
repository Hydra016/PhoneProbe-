import type {
  Device,
  DiagnosticResult,
  BatteryDiagnosticsResult,
  SecurityVerification,
  CrashLogAnalysis,
  FullInspectionReport,
  InspectionFinding,
  InspectionStep,
  FindingSeverity,
  InspectionData,
  PriceEstimate
} from '../../shared/types'
import { estimatePrice } from '../pricing/price-estimator'
import { extractDeviceFacts } from '../../shared/device-facts'
import { createDefaultInspectionData, createDefaultSecurityVerification } from '../../shared/types'
import { IosDiagnosticProvider } from '../diagnostics/ios/ios-diagnostic-provider'
import { DemoDiagnosticProvider } from '../diagnostics/demo/demo-diagnostic-provider'
import { getBatteryDiagnostics } from '../diagnostics/ios/battery-diagnostics'
import { getSecurityStatus, getDemoSecurityStatus } from '../diagnostics/ios/security-verification'
import {
  getCrashLogAnalysis,
  crashLogAnalysisToResults,
  emptyCrashLogAnalysis,
  dominantPanicComponent
} from '../diagnostics/ios/crash-log-analysis'
import { DecisionEngine } from '../decision/rules-engine'
import { AndroidDiagnosticProvider } from '../diagnostics/android/android-diagnostic-provider'
import { getAndroidBatteryDiagnostics } from '../diagnostics/android/battery-diagnostics'
import {
  getAndroidSecurityStatus,
  getDemoAndroidSecurityStatus,
  androidSecurityToResults,
  type AndroidSecurityVerification
} from '../diagnostics/android/security-verification'
import { getDemoAndroidDiagnostics } from '../diagnostics/demo/demo-device-data'

const iosProvider = new IosDiagnosticProvider()
const androidProvider = new AndroidDiagnosticProvider()
const demoProvider = new DemoDiagnosticProvider()
const decisionEngine = new DecisionEngine()

/** Things USB diagnostics cannot verify; the buyer has to test these on the phone. */
export const MANUAL_CHECKS: string[] = [
  'Settings → General → About → "Parts and Service History": look for "Unknown Part" on the display, battery, or camera',
  'Settings → Battery → Battery Health: compare with the battery health reported here',
  'Settings → [your name]: the seller must sign out of iCloud and turn off Find My in front of you',
  'Face ID / Touch ID: set it up and unlock a few times',
  'Display: check for dead pixels, burn-in, tint, and touch dead zones (drag an app icon across the whole screen)',
  'Cameras: open every lens (wide, ultra-wide, telephoto, selfie), check focus and listen for rattling',
  'Speakers and microphones: record a voice memo, play it back, and make a speakerphone call',
  'Buttons and switch: power, volume up/down, and the mute switch/Action button',
  'Charging port: plug in a cable and confirm it charges without wiggling',
  'Cellular, Wi-Fi, and Bluetooth: insert your SIM, make a call, and connect to Wi-Fi',
  'Water damage: inspect the SIM tray slot for a red liquid contact indicator',
  'IMEI blacklist: check the IMEI (Settings → General → About) with your carrier or a blacklist service'
]

export const ANDROID_MANUAL_CHECKS: string[] = [
  'Settings → Accounts: the seller must remove their Google account (and Samsung account on Samsung phones) in front of you, otherwise Factory Reset Protection locks the phone after a reset',
  'Battery: check Settings → Battery (Samsung: Battery and device care → Battery → Battery information) for health or capacity; many Android phones don\'t report it over USB',
  'Fingerprint / face unlock: enroll and unlock a few times',
  'Display: check for dead pixels, burn-in (look at a grey screen), tint, and touch dead zones',
  'Cameras: open every lens, check focus and listen for rattling',
  'Speakers and microphones: record audio, play it back, and make a speakerphone call',
  'Buttons: power and volume keys',
  'Charging port: plug in a cable and confirm it charges without wiggling',
  'Cellular, Wi-Fi, and Bluetooth: insert your SIM, make a call, and connect to Wi-Fi',
  'Water damage: inspect the SIM tray slot for a liquid contact indicator',
  'IMEI: dial *#06#, compare with the box/label, and check it with your carrier or a blacklist service',
  'Developer options: turn off USB debugging once you have finished the check'
]

const SEVERITY_ORDER: Record<FindingSeverity, number> = { critical: 0, major: 1, minor: 2, info: 3 }

function findResult(diagnostics: DiagnosticResult[], id: string): DiagnosticResult | undefined {
  return diagnostics.find(d => d.id === id)
}

interface FindingsInput {
  device: Device
  battery: BatteryDiagnosticsResult | null
  batteryHealth: number | null
  cycleCount: number | null
  security: SecurityVerification
  androidSecurity?: AndroidSecurityVerification | null
  crashLogs: CrashLogAnalysis
  diagnostics: DiagnosticResult[]
  isDemo: boolean
}

/**
 * Turn raw inspection data into human-readable issues, most severe first.
 */
export function buildFindings(input: FindingsInput): InspectionFinding[] {
  const { device, battery, batteryHealth, cycleCount, security, androidSecurity, crashLogs, diagnostics } = input
  const isAndroid = device.type === 'android'
  const findings: InspectionFinding[] = []
  const add = (finding: InspectionFinding) => findings.push(finding)

  if (device.connectionStatus === 'connected-untrusted') {
    add({
      severity: 'critical',
      category: 'connection',
      title: 'Phone has not trusted this computer',
      detail: 'Diagnostics cannot be read until the phone trusts this computer, so this inspection is incomplete.',
      recommendation: isAndroid
        ? 'Unlock the phone, accept the "Allow USB debugging?" prompt, then run the check again.'
        : 'Unlock the iPhone, tap "Trust" on the prompt, enter the passcode, then run the check again.'
    })
  }

  if (isAndroid && androidSecurity) {
    if (androidSecurity.bootloaderStatus === 'red') {
      add({
        severity: 'critical',
        category: 'software',
        title: 'Verified boot failed',
        detail: 'The phone failed its boot integrity check, so it may be running modified or compromised firmware.',
        recommendation: 'Do not buy unless the seller can restore stock firmware in front of you.'
      })
    } else if (androidSecurity.bootloaderStatus === 'orange') {
      add({
        severity: 'major',
        category: 'software',
        title: 'Bootloader is unlocked',
        detail: 'The phone has been opened for custom firmware or rooting. Banking apps and warranty may not work, and on Samsung Knox may be permanently tripped.',
        recommendation: 'Ask why it was unlocked; prefer a phone with a locked bootloader or negotiate the price down.'
      })
    }
    if (device.connectionStatus === 'connected') {
      add({
        severity: 'major',
        category: 'verification',
        title: 'Google account lock (Factory Reset Protection) must be checked by hand',
        detail: 'Android does not expose this over USB. If the seller\'s Google account is still on the phone, it will be locked after a factory reset.',
        recommendation: androidSecurity.manualVerificationSteps.googleFrp.join(' → ')
      })
      if (androidSecurity.isSamsung && androidSecurity.manualVerificationSteps.samsungAccount) {
        add({
          severity: 'major',
          category: 'verification',
          title: 'Samsung account must be removed',
          detail: 'A Samsung account with Find My Mobile can lock the phone remotely.',
          recommendation: androidSecurity.manualVerificationSteps.samsungAccount.join(' → ')
        })
      }
    }
  }

  // Ownership and security
  if (security.activationLockStatus === 'locked' && security.findMyStatus === 'enabled') {
    add({
      severity: 'critical',
      category: 'ownership',
      title: 'Find My / Activation Lock is on',
      detail: 'The phone is still linked to an Apple ID. After a reset it will ask for that Apple ID and password and cannot be used without them.',
      recommendation: 'Have the seller go to Settings → [their name] → Sign Out and enter their Apple ID password in front of you, then run the check again; it should show as off before you pay.'
    })
  } else if (security.activationLockStatus === 'locked') {
    add({
      severity: 'critical',
      category: 'ownership',
      title: 'Activation Lock is on',
      detail: 'The phone is locked to someone\'s Apple ID and cannot be used without their credentials.',
      recommendation: 'Do not buy unless the seller removes it in front of you.'
    })
  }
  if (security.mdmEnrolled === true) {
    add({
      severity: 'critical',
      category: 'ownership',
      title: 'Phone is enrolled in device management (MDM)',
      detail: 'It is likely a company-owned device that can be remotely locked or wiped by its organization.',
      recommendation: 'Do not buy unless the organization confirms it has been released.'
    })
  }
  if (security.findMyStatus === 'enabled' && security.activationLockStatus !== 'locked') {
    add({
      severity: 'critical',
      category: 'ownership',
      title: 'Find My is turned on',
      detail: 'The previous owner can still lock or erase the phone remotely, and it will be Activation Locked after a reset.',
      recommendation: 'Have the seller sign out of iCloud and turn off Find My in front of you before paying.'
    })
  } else if (security.findMyStatus === 'unknown' && device.connectionStatus === 'connected' && !isAndroid) {
    add({
      severity: 'major',
      category: 'verification',
      title: 'Find My status could not be read',
      detail: 'iOS does not always expose Find My over USB.',
      recommendation: 'Check Settings → [name] → Find My on the phone; it must be off before you pay.'
    })
  }
  if (security.carrierLockStatus === 'locked') {
    add({
      severity: 'major',
      category: 'ownership',
      title: 'Phone is carrier locked',
      detail: 'It may only work with one mobile carrier.',
      recommendation: 'Test with your own SIM card before buying.'
    })
  }
  const activation = findResult(diagnostics, 'activation-status')
  if (activation?.value && activation.value !== 'Activated' && activation.value !== 'FactoryActivated') {
    add({
      severity: 'major',
      category: 'ownership',
      title: `Activation state is "${activation.value}"`,
      detail: 'The phone is not normally activated, which can indicate a lock or carrier problem.',
      recommendation: 'Ask the seller to set the phone up fully in front of you.'
    })
  }
  if (security.imeiBlacklistStatus === 'unknown') {
    add({
      severity: 'info',
      category: 'verification',
      title: 'IMEI blacklist status not checked',
      detail: 'Whether the phone is reported lost or stolen cannot be checked over USB.',
      recommendation: `${isAndroid ? 'Dial *#06# to show the IMEI, then check' : 'Check'} the IMEI with your carrier or ${security.manualCheckLinks.imeiCheck}.`
    })
  }

  // Battery
  if (batteryHealth !== null) {
    if (batteryHealth < 80) {
      add({
        severity: 'major',
        category: 'battery',
        title: `Battery health is low (${batteryHealth}%)`,
        detail: 'Below 80% the battery is considered worn out; expect noticeably shorter battery life and possible slowdowns.',
        recommendation: 'Budget for a battery replacement and negotiate the price down accordingly.'
      })
    } else if (batteryHealth < 85) {
      add({
        severity: 'minor',
        category: 'battery',
        title: `Battery health is fair (${batteryHealth}%)`,
        detail: 'The battery is approaching the 80% level where replacement is usually recommended.'
      })
    }
  } else if (device.connectionStatus === 'connected') {
    add({
      severity: 'minor',
      category: 'verification',
      title: 'Battery health could not be measured',
      detail: isAndroid
        ? 'Most Android phones do not report battery capacity over USB.'
        : 'The battery gauge did not report capacity data.',
      recommendation: isAndroid
        ? 'Check Settings → Battery on the phone (Samsung: Battery and device care → Battery → Battery information), or ask for a battery report from a repair shop.'
        : 'Check Settings → Battery → Battery Health on the phone.'
    })
  }
  if (cycleCount !== null) {
    if (cycleCount > 1000) {
      add({
        severity: 'major',
        category: 'battery',
        title: `Very high battery cycle count (${cycleCount})`,
        detail: 'The battery has been through far more charge cycles than the ~500 to 1000 it is designed for.',
        recommendation: 'Expect to replace the battery soon.'
      })
    } else if (cycleCount > 500) {
      add({
        severity: 'minor',
        category: 'battery',
        title: `High battery cycle count (${cycleCount})`,
        detail: 'The battery has seen heavy use.'
      })
    }
  }
  if (battery?.lifetimeMaxTemperature != null && battery.lifetimeMaxTemperature > 60) {
    add({
      severity: 'minor',
      category: 'battery',
      title: `Battery has overheated (peak ${battery.lifetimeMaxTemperature.toFixed(1)} °C)`,
      detail: 'Exposure to high heat accelerates battery wear.'
    })
  }

  // Crash and panic logs
  if (crashLogs.available) {
    const panics = crashLogs.kernelPanics
    const dominant = dominantPanicComponent(panics)
    if (panics.length > 0 && dominant) {
      const recurring = dominant.count >= 2 && dominant.component !== 'Unidentified'
      add({
        severity: panics.length >= 3 || recurring ? 'critical' : 'minor',
        category: 'hardware',
        title: `${panics.length} kernel panic${panics.length === 1 ? '' : 's'} (unexpected restarts) found`,
        detail: `Most likely cause: ${dominant.component} (${dominant.count} of ${panics.length}). ` +
          `Latest: "${panics[0].summary}"`,
        recommendation: recurring || panics.length >= 3
          ? 'Repeated panics usually mean a hardware fault. Avoid this phone or have it inspected by a repair shop.'
          : 'A single panic can be a one-off software issue. Ask the seller whether the phone restarts on its own.'
      })
    }
    if (crashLogs.unexpectedResets >= 3) {
      add({
        severity: 'minor',
        category: 'hardware',
        title: `${crashLogs.unexpectedResets} unexpected system resets`,
        detail: 'The system reset itself several times, which can point to instability.'
      })
    }
    if (crashLogs.lowBatteryShutdowns >= 5 && batteryHealth !== null && batteryHealth < 85) {
      add({
        severity: 'minor',
        category: 'battery',
        title: `${crashLogs.lowBatteryShutdowns} low-battery shutdowns`,
        detail: 'Combined with the worn battery, the phone may shut down before reaching 0%.'
      })
    }
  } else if (!input.isDemo && device.connectionStatus === 'connected') {
    add({
      severity: 'info',
      category: 'verification',
      title: 'Crash logs could not be read',
      detail: crashLogs.error ?? 'Crash log analysis was not available.'
    })
  }

  // Any other failed diagnostics not already explained above
  const explainedIds = new Set([
    'battery-health', 'battery-cycle-count', 'kernel-panics', 'unexpected-resets',
    'activation-status', 'battery-lifetime-max-temperature', 'bootloader-status', 'battery-max-capacity',
    // Always on while connected over ADB; turning it off is listed in the manual checks
    'usb-debugging'
  ])
  for (const result of diagnostics) {
    if (explainedIds.has(result.id)) continue
    if (result.status === 'FAIL' || result.status === 'WARNING') {
      add({
        severity: result.status === 'FAIL' ? 'major' : 'minor',
        category: 'hardware',
        title: `${result.name}: ${result.value ?? 'problem detected'}`,
        detail: result.rawOutput ?? `Diagnostic "${result.name}" reported ${result.status}.`
      })
    }
  }

  return findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity])
}

function toInspectionData(
  diagnostics: DiagnosticResult[],
  security: SecurityVerification,
  batteryHealth: number | null,
  cycleCount: number | null,
  model: string | null,
  storage: string | null
): InspectionData {
  const activation = findResult(diagnostics, 'activation-status')?.value
  return {
    ...createDefaultInspectionData(),
    model,
    storage,
    osVersion: (findResult(diagnostics, 'os-version')?.value as string | null) ?? null,
    batteryHealth,
    batteryCycleCount: cycleCount,
    isActivated: activation ? activation === 'Activated' || activation === 'FactoryActivated' : null,
    activationLockStatus: security.activationLockStatus,
    findMyStatus: security.findMyStatus,
    mdmEnrolled: security.mdmEnrolled,
    carrierLockStatus: security.carrierLockStatus,
    imeiBlacklistStatus: security.imeiBlacklistStatus,
    passCount: diagnostics.filter(d => d.status === 'PASS').length,
    warningCount: diagnostics.filter(d => d.status === 'WARNING').length,
    failCount: diagnostics.filter(d => d.status === 'FAIL').length,
    unknownCount: diagnostics.filter(d =>
      d.status === 'UNKNOWN' || d.status === 'MANUAL_CHECK_REQUIRED' || d.status === 'UNSUPPORTED'
    ).length
  }
}

export interface RunInspectionOptions {
  demoMode: boolean
  onProgress?: (step: InspectionStep) => void
}

/**
 * Run every available check on the device and produce a report with findings and a verdict.
 */
export async function runFullInspection(
  device: Device,
  { demoMode, onProgress }: RunInspectionOptions
): Promise<FullInspectionReport> {
  const timestamp = Date.now()
  let battery: BatteryDiagnosticsResult | null = null
  let security: SecurityVerification = createDefaultSecurityVerification()
  let androidSecurity: AndroidSecurityVerification | null = null
  let crashLogs: CrashLogAnalysis = emptyCrashLogAnalysis()
  let diagnostics: DiagnosticResult[] = []
  const isAndroid = device.type === 'android'
  const androidCrashLogs = { ...emptyCrashLogAnalysis(), error: 'Crash log analysis is only available for iPhones' }

  if (demoMode && isAndroid) {
    onProgress?.('device-info')
    diagnostics = getDemoAndroidDiagnostics()
    androidSecurity = getDemoAndroidSecurityStatus()
    crashLogs = androidCrashLogs
  } else if (demoMode) {
    onProgress?.('device-info')
    diagnostics = demoProvider.getDiagnostics()
    security = getDemoSecurityStatus()
    crashLogs = { ...emptyCrashLogAnalysis(), error: 'Crash logs are not simulated in demo mode' }
  } else if (device.connectionStatus === 'connected' && isAndroid) {
    onProgress?.('battery')
    const androidBattery = await getAndroidBatteryDiagnostics(device.id)
    onProgress?.('device-info')
    diagnostics = await androidProvider.getDiagnostics(device.id, androidBattery)
    onProgress?.('security')
    androidSecurity = await getAndroidSecurityStatus(device.id)
    diagnostics.push(...androidSecurityToResults(androidSecurity, timestamp) as DiagnosticResult[])
    crashLogs = androidCrashLogs
  } else if (device.connectionStatus === 'connected') {
    onProgress?.('battery')
    battery = await getBatteryDiagnostics(device.id)
    onProgress?.('device-info')
    diagnostics = await iosProvider.getDiagnostics(device.id, battery)
    onProgress?.('security')
    security = await getSecurityStatus(device.id)
    onProgress?.('crash-logs')
    crashLogs = await getCrashLogAnalysis(device.id)
    diagnostics.push(...crashLogAnalysisToResults(crashLogs, timestamp))
  }

  onProgress?.('evaluating')
  const facts = extractDeviceFacts(diagnostics)
  const batteryHealth = battery?.maximumCapacity ?? facts.batteryHealth
  const cycleCount = battery?.cycleCount ?? facts.cycleCount
  const model = device.marketingName || device.model || null
  // Advertised size ("128 GB"), not the usable capacity the phone reports ("119.2 GB")
  const storage = facts.storageGb
    ? `${facts.storageGb} GB`
    : (findResult(diagnostics, 'storage-capacity')?.value as string | null) ?? null

  const findings = buildFindings({
    device, battery, batteryHealth, cycleCount, security, androidSecurity, crashLogs, diagnostics, isDemo: demoMode
  })
  const decision = decisionEngine.evaluate(
    toInspectionData(diagnostics, security, batteryHealth, cycleCount, model, storage)
  )

  let priceEstimate: PriceEstimate | null = null
  if (model && device.connectionStatus === 'connected') {
    onProgress?.('pricing')
    try {
      priceEstimate = await estimatePrice({ model, storage, batteryHealth, findings })
    } catch (error) {
      console.warn('[Inspection] Price estimate failed:', error)
    }
  }

  return {
    generatedAt: timestamp,
    isDemo: demoMode,
    device,
    storage,
    battery,
    security,
    crashLogs,
    diagnostics,
    findings,
    decision,
    manualChecks: isAndroid ? ANDROID_MANUAL_CHECKS : MANUAL_CHECKS,
    priceEstimate
  }
}
