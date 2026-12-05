import { promises as fs } from 'fs'
import * as os from 'os'
import * as path from 'path'
import type { DiagnosticResult, CrashLogAnalysis, PanicEvent } from '../../../shared/types'
import { runIdeviceCrashReport } from './command-runner'

export type { CrashLogAnalysis, PanicEvent }

interface PanicSignature {
  pattern: RegExp
  component: string
}

// Ordered from most to least specific; first match wins
const PANIC_SIGNATURES: PanicSignature[] = [
  { pattern: /missing sensor\(s\):[^\n]*\b(TG0B|TG0V|TG0C|battery)\b/i, component: 'Battery or battery connector (temperature sensor not detected)' },
  { pattern: /missing sensor\(s\):[^\n]*\bmic/i, component: 'Charging port flex / microphone (sensor not detected)' },
  { pattern: /missing sensor\(s\):[^\n]*\bprs0\b/i, component: 'Charging port flex / barometer (sensor not detected)' },
  { pattern: /missing sensor\(s\)|thermalmonitord/i, component: 'Sensor flex cable or board (thermal sensor not detected)' },
  { pattern: /AppleANS|ANS2|\bNAND\b|nvme|apfs_/i, component: 'Storage (NAND flash)' },
  { pattern: /\bAGX|\bGPU\b/i, component: 'Graphics processor' },
  { pattern: /baseband|\bbbpc\b|AppleConvergedIPC/i, component: 'Baseband / cellular modem' },
  { pattern: /\bi2c\b/i, component: 'I2C bus (camera, display, or charging circuitry)' },
  { pattern: /\bSMC\b|\bSPMI\b|\bPMU\b|pmgr/i, component: 'Power management' },
  { pattern: /watchdog timeout|no checkins from watchdogd/i, component: 'System hang (watchdog timeout)' },
  { pattern: /Kernel data abort|Kernel instruction fetch abort/i, component: 'Kernel memory fault (software or logic board)' }
]

const APP_CRASH_BUG_TYPE = '309'
const KERNEL_PANIC_BUG_TYPE = '210'

export function classifyPanic(panicString: string): string {
  return PANIC_SIGNATURES.find(s => s.pattern.test(panicString))?.component ?? 'Unidentified'
}

function extractPanicString(body: string): string {
  try {
    const parsed = JSON.parse(body) as { panicString?: unknown }
    if (typeof parsed.panicString === 'string') return parsed.panicString
  } catch {
    // Older panic logs are plain text after the header
  }
  const match = body.match(/"panicString"\s*:\s*"((?:[^"\\]|\\.)*)"/)
  if (match) {
    try {
      return JSON.parse(`"${match[1]}"`) as string
    } catch {
      return match[1]
    }
  }
  return body.slice(0, 2000)
}

async function listFiles(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true })
  const files = await Promise.all(entries.map(async entry => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? listFiles(full) : [full]
  }))
  return files.flat()
}

/**
 * Analyze a directory of crash reports copied from a device.
 */
export async function analyzeCrashLogDirectory(dir: string): Promise<CrashLogAnalysis> {
  const analysis: CrashLogAnalysis = {
    available: true,
    totalLogs: 0,
    kernelPanics: [],
    unexpectedResets: 0,
    lowBatteryShutdowns: 0,
    jetsamEvents: 0,
    appCrashes: 0,
    oldestLog: null,
    newestLog: null
  }

  const files = (await listFiles(dir)).filter(f => f.endsWith('.ips') || f.endsWith('.panic'))
  analysis.totalLogs = files.length

  for (const file of files) {
    const name = path.basename(file)
    const content = await fs.readFile(file, 'utf8')
    const newlineIndex = content.indexOf('\n')
    const headerLine = newlineIndex === -1 ? content : content.slice(0, newlineIndex)
    const body = newlineIndex === -1 ? '' : content.slice(newlineIndex + 1)

    let header: { bug_type?: string; timestamp?: string } = {}
    try {
      header = JSON.parse(headerLine)
    } catch {
      // Not an .ips header; classify by filename only
    }

    const timestamp = header.timestamp ?? null
    if (timestamp) {
      if (!analysis.oldestLog || timestamp < analysis.oldestLog) analysis.oldestLog = timestamp
      if (!analysis.newestLog || timestamp > analysis.newestLog) analysis.newestLog = timestamp
    }

    if (header.bug_type === KERNEL_PANIC_BUG_TYPE || name.startsWith('panic-')) {
      const panicString = extractPanicString(body)
      analysis.kernelPanics.push({
        file: name,
        timestamp,
        summary: panicString.split('\n')[0].slice(0, 240),
        suspectedComponent: classifyPanic(panicString)
      })
    } else if (name.startsWith('ResetCounter') || name.startsWith('SystemMemoryReset')) {
      analysis.unexpectedResets++
    } else if (name.startsWith('LowBatteryLog')) {
      analysis.lowBatteryShutdowns++
    } else if (name.startsWith('JetsamEvent')) {
      analysis.jetsamEvents++
    } else if (header.bug_type === APP_CRASH_BUG_TYPE) {
      analysis.appCrashes++
    }
  }

  analysis.kernelPanics.sort((a, b) => (b.timestamp ?? '').localeCompare(a.timestamp ?? ''))
  return analysis
}

/**
 * Copy crash reports from the device (leaving them in place) and analyze them.
 */
export async function getCrashLogAnalysis(deviceId: string): Promise<CrashLogAnalysis> {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'phonecheck-crashlogs-'))
  try {
    const result = await runIdeviceCrashReport(deviceId, tempDir)
    if (result.exitCode !== 0) {
      return {
        ...emptyCrashLogAnalysis(),
        error: result.stderr.trim() || result.stdout.trim() || 'idevicecrashreport failed'
      }
    }
    return await analyzeCrashLogDirectory(tempDir)
  } catch (error) {
    return {
      ...emptyCrashLogAnalysis(),
      error: error instanceof Error ? error.message : String(error)
    }
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true })
  }
}

export function emptyCrashLogAnalysis(): CrashLogAnalysis {
  return {
    available: false,
    totalLogs: 0,
    kernelPanics: [],
    unexpectedResets: 0,
    lowBatteryShutdowns: 0,
    jetsamEvents: 0,
    appCrashes: 0,
    oldestLog: null,
    newestLog: null
  }
}

/**
 * Most frequent suspected component among panics, with its count.
 */
export function dominantPanicComponent(panics: PanicEvent[]): { component: string; count: number } | null {
  const counts = new Map<string, number>()
  for (const panic of panics) {
    counts.set(panic.suspectedComponent, (counts.get(panic.suspectedComponent) ?? 0) + 1)
  }
  let best: { component: string; count: number } | null = null
  for (const [component, count] of counts) {
    if (!best || count > best.count) best = { component, count }
  }
  return best
}

export function crashLogAnalysisToResults(
  analysis: CrashLogAnalysis,
  timestamp: number
): DiagnosticResult[] {
  if (!analysis.available) {
    return [{
      id: 'crash-logs',
      name: 'Crash & Panic Logs',
      value: null,
      status: 'UNKNOWN',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'LOW',
      rawOutput: analysis.error
    }]
  }

  const panicCount = analysis.kernelPanics.length
  const dominant = dominantPanicComponent(analysis.kernelPanics)
  const recurring = dominant !== null && dominant.count >= 2 && dominant.component !== 'Unidentified'

  return [
    {
      id: 'kernel-panics',
      name: 'Kernel Panics',
      value: panicCount,
      status: panicCount === 0 ? 'PASS' : panicCount >= 3 || recurring ? 'FAIL' : 'WARNING',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'HIGH',
      rawOutput: dominant
        ? `Most common suspected cause: ${dominant.component} (${dominant.count}x)`
        : undefined
    },
    {
      id: 'unexpected-resets',
      name: 'Unexpected Resets',
      value: analysis.unexpectedResets,
      status: analysis.unexpectedResets >= 3 ? 'WARNING' : 'PASS',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'MEDIUM'
    },
    {
      id: 'low-battery-shutdowns',
      name: 'Low Battery Shutdowns',
      value: analysis.lowBatteryShutdowns,
      status: 'PASS',
      evidenceSource: 'USB_DIAGNOSTIC',
      timestamp,
      confidence: 'MEDIUM'
    }
  ]
}
