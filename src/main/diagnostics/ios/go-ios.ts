/**
 * Thin wrapper around the bundled go-ios (`ios`) CLI.
 * Prefer this over Homebrew libimobiledevice so packaged builds work without extra installs.
 */

import { execFile } from 'child_process'
import { promisify } from 'util'
import { resolveTool } from '../tool-paths'
import type { CommandResult } from '../command-result'

const execFileAsync = promisify(execFile)

const SYSTEM_BIN_DIRS = [
  '/opt/homebrew/bin',
  '/usr/local/bin',
  '/usr/bin'
]

let iosPathCache: string | null | undefined

/** Path to the `ios` binary, or null when go-ios is not available. */
export function findGoIosPath(): string | null {
  if (iosPathCache !== undefined) return iosPathCache
  iosPathCache = resolveTool('ios', SYSTEM_BIN_DIRS)
  return iosPathCache
}

export function isGoIosAvailable(): boolean {
  return findGoIosPath() !== null
}

/** Clear the cached path (tests / after rebundling). */
export function resetGoIosPathCache(): void {
  iosPathCache = undefined
}

/**
 * go-ios prints slog lines and the payload as separate JSON objects on stdout.
 * Pick the last object that looks like a command result (not a log line).
 */
export function parseGoIosJson(output: string): Record<string, unknown> | null {
  if (!output?.trim()) return null
  const candidates = output
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.startsWith('{') && line.endsWith('}'))

  for (let i = candidates.length - 1; i >= 0; i--) {
    try {
      const obj = JSON.parse(candidates[i]) as Record<string, unknown>
      if (typeof obj.level === 'string' && typeof obj.msg === 'string') continue
      return obj
    } catch {
      // try previous line
    }
  }

  try {
    return JSON.parse(output.trim()) as Record<string, unknown>
  } catch {
    return null
  }
}

/** Flatten go-ios JSON into the `Key: value` lines parseIdeviceInfo already understands. */
export function jsonToIdeviceInfoText(data: Record<string, unknown>, prefix = ''): string {
  const lines: string[] = []
  for (const [key, value] of Object.entries(data)) {
    if (key.startsWith('instruments:')) continue
    const fullKey = prefix ? `${prefix}${key}` : key
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      lines.push(jsonToIdeviceInfoText(value as Record<string, unknown>, `${fullKey}.`))
    } else if (value !== undefined && value !== null) {
      lines.push(`${fullKey}: ${value}`)
    }
  }
  return lines.filter(Boolean).join('\n')
}

export async function runGoIos(
  args: string[],
  timeoutMs = 15000
): Promise<CommandResult> {
  const iosPath = findGoIosPath()
  if (!iosPath) {
    return { stdout: '', stderr: 'go-ios (ios) binary not found', exitCode: 127 }
  }

  try {
    const { stdout, stderr } = await execFileAsync(iosPath, args, {
      timeout: timeoutMs,
      maxBuffer: 16 * 1024 * 1024,
      env: {
        ...process.env,
        // Prefer userspace tunnel when the kernel agent isn't running (iOS 17+)
        ENABLE_GO_IOS_AGENT: process.env.ENABLE_GO_IOS_AGENT ?? 'user'
      }
    })
    return { stdout: stdout ?? '', stderr: stderr ?? '', exitCode: 0 }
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

/** Normalize go-ios `deviceList` entries (string UDIDs or `{Udid|udid}` objects). */
export function extractUdidsFromDeviceList(deviceList: unknown): string[] {
  if (!Array.isArray(deviceList)) return []
  return deviceList
    .map(entry => {
      if (typeof entry === 'string') return entry.trim()
      if (entry && typeof entry === 'object') {
        const obj = entry as { Udid?: string; udid?: string }
        return (obj.Udid || obj.udid || '').trim()
      }
      return ''
    })
    .filter(Boolean)
}

export async function goIosListDevices(): Promise<CommandResult> {
  const result = await runGoIos(['list'])
  const parsed = parseGoIosJson(result.stdout)
  const udids = extractUdidsFromDeviceList(parsed?.deviceList)
  return {
    stdout: udids.join('\n'),
    stderr: result.stderr,
    // Prefer success when devices were parsed even if slog warnings polluted the exit path
    exitCode: udids.length > 0 ? 0 : result.exitCode
  }
}

export async function goIosInfo(udid?: string, domain?: string): Promise<CommandResult> {
  if (domain) {
    const args = ['lockdown', 'get', `--domain=${domain}`]
    if (udid) args.push(`--udid=${udid}`)
    const result = await runGoIos(args)
    const parsed = parseGoIosJson(result.stdout)
    if (!parsed || result.exitCode !== 0) return result
    // lockdown get returns either {key: value} or {domain: {...}} depending on version
    const payload = (parsed[domain] as Record<string, unknown> | undefined) ?? parsed
    return { ...result, stdout: jsonToIdeviceInfoText(payload) }
  }

  const args = ['info', 'lockdown']
  if (udid) args.push(`--udid=${udid}`)
  const result = await runGoIos(args)
  const parsed = parseGoIosJson(result.stdout)
  if (!parsed || result.exitCode !== 0) return result
  return { ...result, stdout: jsonToIdeviceInfoText(parsed) }
}

/**
 * Validate that the host is paired with the device.
 * go-ios has no `pair validate`; reading the pair record (or basic lockdown info) is the check.
 */
export async function goIosPairValidate(udid?: string): Promise<CommandResult> {
  const args = ['readpair']
  if (udid) args.push(`--udid=${udid}`)
  const result = await runGoIos(args)
  if (result.exitCode === 0 && result.stdout.trim()) {
    return { stdout: 'SUCCESS: Validated pairing with device', stderr: result.stderr, exitCode: 0 }
  }
  // Fallback: lockdown info only works when paired/trusted
  const info = await goIosInfo(udid)
  if (info.exitCode === 0 && info.stdout.includes('UniqueDeviceID')) {
    return { stdout: 'SUCCESS: Validated pairing with device', stderr: info.stderr, exitCode: 0 }
  }
  return {
    stdout: '',
    stderr: result.stderr || info.stderr || 'Device is not paired with this computer',
    exitCode: 1
  }
}

export async function goIosPair(udid?: string): Promise<CommandResult> {
  const args = ['pair']
  if (udid) args.push(`--udid=${udid}`)
  return runGoIos(args, 60000)
}

/** Copy crash reports without deleting them from the phone (unlike idevicecrashreport without -k). */
export async function goIosCrashCopy(udid: string, outputDir: string): Promise<CommandResult> {
  return runGoIos(['crash', 'cp', '*', outputDir, `--udid=${udid}`], 120000)
}

export async function goIosBatteryRegistry(udid?: string): Promise<CommandResult> {
  const args = ['batteryregistry']
  if (udid) args.push(`--udid=${udid}`)
  return runGoIos(args)
}

export async function goIosBatteryCheck(udid?: string): Promise<CommandResult> {
  const args = ['batterycheck']
  if (udid) args.push(`--udid=${udid}`)
  return runGoIos(args)
}

export async function goIosDiskSpace(udid?: string): Promise<CommandResult> {
  const args = ['diskspace']
  if (udid) args.push(`--udid=${udid}`)
  return runGoIos(args)
}
