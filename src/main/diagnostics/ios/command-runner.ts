import { execFile } from 'child_process'
import { promisify } from 'util'
import { delimiter } from 'path'
import { resolveTool } from '../tool-paths'
import type { CommandResult } from '../command-result'
import {
  goIosCrashCopy,
  goIosInfo,
  goIosListDevices,
  goIosPair,
  goIosPairValidate,
  isGoIosAvailable,
  runGoIos
} from './go-ios'

export type { CommandResult }

const execFileAsync = promisify(execFile)

const TOOL_SEARCH_PATHS = [
  '/opt/homebrew/bin',
  '/usr/local/bin',
  '/usr/bin',
  '/opt/local/bin'
]

const toolPathCache: Map<string, string | null> = new Map()

function findToolPath(tool: string): string {
  if (toolPathCache.has(tool)) {
    return toolPathCache.get(tool) || tool
  }
  const resolved = resolveTool(tool, TOOL_SEARCH_PATHS)
  toolPathCache.set(tool, resolved)
  return resolved ?? tool
}

/** Prefer the bundled/system go-ios binary; fall back to Homebrew libimobiledevice. */
export function prefersGoIos(): boolean {
  return isGoIosAvailable()
}

export async function runCommand(
  command: string,
  args: string[] = [],
  timeoutMs: number = 10000
): Promise<CommandResult> {
  const resolvedCommand = findToolPath(command)

  try {
    const { stdout, stderr } = await execFileAsync(resolvedCommand, args, {
      timeout: timeoutMs,
      maxBuffer: 1024 * 1024,
      env: {
        ...process.env,
        PATH: [...TOOL_SEARCH_PATHS, process.env.PATH || ''].join(delimiter)
      }
    })
    return { stdout, stderr, exitCode: 0 }
  } catch (error: unknown) {
    if (error && typeof error === 'object' && 'code' in error) {
      const execError = error as { stdout?: string; stderr?: string; code?: number | string }
      return {
        stdout: execError.stdout || '',
        stderr: execError.stderr || '',
        exitCode: typeof execError.code === 'number' ? execError.code : 1
      }
    }
    return { stdout: '', stderr: String(error), exitCode: 1 }
  }
}

export async function runIdeviceId(): Promise<CommandResult> {
  if (prefersGoIos()) {
    console.log('[CommandRunner] Listing iPhones via go-ios')
    return goIosListDevices()
  }
  const toolPath = findToolPath('idevice_id')
  console.log('[CommandRunner] Running idevice_id from:', toolPath)
  return runCommand('idevice_id', ['-l'])
}

export async function runIdeviceInfo(
  udid?: string,
  domain?: string
): Promise<CommandResult> {
  if (prefersGoIos()) {
    return goIosInfo(udid, domain)
  }
  const args: string[] = []
  if (udid) args.push('-u', udid)
  if (domain) args.push('-q', domain)
  return runCommand('ideviceinfo', args)
}

export async function runIdevicePair(
  action: 'validate' | 'pair' | 'unpair' | 'list',
  udid?: string
): Promise<CommandResult> {
  if (prefersGoIos()) {
    if (action === 'validate') return goIosPairValidate(udid)
    if (action === 'pair') return goIosPair(udid)
    if (action === 'list') return runGoIos(udid ? ['list', `--udid=${udid}`] : ['list'])
    // go-ios has no unpair equivalent used by the app
    return { stdout: '', stderr: `go-ios does not support pair ${action}`, exitCode: 1 }
  }
  const args: string[] = [action]
  if (udid) args.push('-u', udid)
  return runCommand('idevicepair', args)
}

/**
 * Copy crash/panic reports from the device into outputDir.
 * Never deletes reports from the seller's phone.
 */
export async function runIdeviceCrashReport(
  udid: string,
  outputDir: string
): Promise<CommandResult> {
  if (prefersGoIos()) {
    return goIosCrashCopy(udid, outputDir)
  }
  // `-k` is mandatory with idevicecrashreport: without it the tool deletes the reports
  return runCommand('idevicecrashreport', ['-u', udid, '-k', outputDir], 120000)
}

/**
 * Advanced diagnostics. When only go-ios is present, GasGauge / IORegistry
 * fall through as unavailable and battery code uses batteryregistry instead.
 */
export async function runIdeviceDiagnostics(
  action: 'diagnostics' | 'mobilegestalt' | 'ioreg' | 'ioregentry',
  args: string[] = [],
  udid?: string
): Promise<CommandResult> {
  if (prefersGoIos()) {
    // go-ios exposes battery registry separately; map the AppleSmartBattery query
    if (action === 'ioregentry' && args[0] === 'AppleSmartBattery') {
      const { goIosBatteryRegistry } = await import('./go-ios')
      return goIosBatteryRegistry(udid)
    }
    if (action === 'diagnostics' && args[0] === 'GasGauge') {
      const { goIosBatteryCheck } = await import('./go-ios')
      return goIosBatteryCheck(udid)
    }
    return {
      stdout: '',
      stderr: `go-ios does not support idevicediagnostics ${action}`,
      exitCode: 1
    }
  }

  const fullArgs: string[] = []
  if (udid) fullArgs.push('-u', udid)
  fullArgs.push(action, ...args)
  return runCommand('idevicediagnostics', fullArgs, 15000)
}
