import { execFile } from 'child_process'
import { promisify } from 'util'
import * as path from 'path'
import * as fs from 'fs'

const execFileAsync = promisify(execFile)

export interface CommandResult {
  stdout: string
  stderr: string
  exitCode: number
}

// Common paths where ADB is installed
const ADB_SEARCH_PATHS = [
  '/opt/homebrew/bin',                          // macOS ARM (Apple Silicon) via Homebrew
  '/usr/local/bin',                             // macOS Intel / Linux via Homebrew
  `${process.env.HOME}/Library/Android/sdk/platform-tools`, // Android Studio default macOS
  '/usr/bin',                                   // Linux system
  '/opt/android-sdk/platform-tools',            // Common Linux SDK location
]

// Cache for resolved ADB path
let adbPathCache: string | null = null

/**
 * Find the full path to ADB by searching common installation directories.
 * Falls back to 'adb' if not found (lets the system PATH handle it).
 */
export function findAdbPath(): string {
  if (adbPathCache) {
    return adbPathCache
  }

  for (const searchPath of ADB_SEARCH_PATHS) {
    const fullPath = path.join(searchPath, 'adb')
    try {
      fs.accessSync(fullPath, fs.constants.X_OK)
      adbPathCache = fullPath
      return fullPath
    } catch {
      // Not found in this path, continue
    }
  }

  // Fall back to 'adb', let execFile try PATH
  return 'adb'
}

/**
 * Check if ADB is installed and accessible.
 */
export async function checkAdbInstalled(): Promise<{ installed: boolean; path?: string }> {
  const adbPath = findAdbPath()
  
  try {
    const { stdout } = await execFileAsync(adbPath, ['version'], {
      timeout: 5000,
      env: {
        ...process.env,
        PATH: `${ADB_SEARCH_PATHS.join(':')}:${process.env.PATH || ''}`
      }
    })
    
    if (stdout.includes('Android Debug Bridge')) {
      return { installed: true, path: adbPath }
    }
    return { installed: false }
  } catch {
    return { installed: false }
  }
}

/**
 * Securely execute an ADB command with explicit arguments.
 * Uses execFile instead of exec to prevent shell injection.
 */
async function runAdbCommand(
  args: string[] = [],
  timeoutMs: number = 10000
): Promise<CommandResult> {
  const adbPath = findAdbPath()
  
  try {
    const { stdout, stderr } = await execFileAsync(adbPath, args, {
      timeout: timeoutMs,
      maxBuffer: 1024 * 1024, // 1MB
      env: {
        ...process.env,
        PATH: `${ADB_SEARCH_PATHS.join(':')}:${process.env.PATH || ''}`
      }
    })
    return {
      stdout,
      stderr,
      exitCode: 0
    }
  } catch (error: unknown) {
    if (error && typeof error === 'object' && 'code' in error) {
      const execError = error as { stdout?: string; stderr?: string; code?: number | string }
      return {
        stdout: execError.stdout || '',
        stderr: execError.stderr || '',
        exitCode: typeof execError.code === 'number' ? execError.code : 1
      }
    }
    return {
      stdout: '',
      stderr: String(error),
      exitCode: 1
    }
  }
}

/**
 * Run `adb devices` to list connected Android devices.
 * Returns list of devices with their states.
 */
export async function runAdbDevices(): Promise<CommandResult> {
  console.log('[ADB] Running adb devices')
  return runAdbCommand(['devices', '-l'])
}

/**
 * Run a shell command on a specific Android device.
 * @param deviceId - The device serial number
 * @param command - The shell command to run
 * @param args - Additional arguments for the shell command
 */
export async function runAdbShell(
  deviceId: string,
  command: string,
  args: string[] = [],
  timeoutMs: number = 10000
): Promise<CommandResult> {
  // Build the full command array: -s <deviceId> shell <command> <args...>
  const fullArgs = ['-s', deviceId, 'shell', command, ...args]
  return runAdbCommand(fullArgs, timeoutMs)
}

/**
 * Get a device property using getprop.
 * @param deviceId - The device serial number
 * @param prop - The property name (e.g., 'ro.product.model')
 */
export async function runAdbGetProp(
  deviceId: string,
  prop: string
): Promise<CommandResult> {
  return runAdbShell(deviceId, 'getprop', [prop])
}

/**
 * Get multiple device properties at once.
 * @param deviceId - The device serial number
 * @param props - Array of property names
 */
export async function runAdbGetProps(
  deviceId: string,
  props: string[]
): Promise<Record<string, string>> {
  const results: Record<string, string> = {}
  
  // Run getprop with no arguments to get all properties, then filter
  const result = await runAdbShell(deviceId, 'getprop')
  
  if (result.exitCode === 0 && result.stdout) {
    // Parse getprop output: [prop.name]: [value]
    const lines = result.stdout.split('\n')
    for (const line of lines) {
      const match = line.match(/^\[([^\]]+)\]:\s*\[([^\]]*)\]$/)
      if (match) {
        const [, propName, value] = match
        if (props.includes(propName)) {
          results[propName] = value
        }
      }
    }
  }
  
  return results
}

/**
 * Run dumpsys for a specific service.
 * @param deviceId - The device serial number
 * @param service - The service name (e.g., 'battery', 'iphonesubinfo')
 */
export async function runAdbDumpsys(
  deviceId: string,
  service: string,
  timeoutMs: number = 15000
): Promise<CommandResult> {
  return runAdbShell(deviceId, 'dumpsys', [service], timeoutMs)
}

/**
 * Get storage information using df command.
 * @param deviceId - The device serial number
 * @param path - The path to check (e.g., '/data', '/storage/emulated')
 */
export async function runAdbDf(
  deviceId: string,
  mountPath: string
): Promise<CommandResult> {
  return runAdbShell(deviceId, 'df', ['-h', mountPath])
}
