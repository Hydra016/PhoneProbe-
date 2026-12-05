import { execFile } from 'child_process'
import { promisify } from 'util'
import * as path from 'path'

const execFileAsync = promisify(execFile)

export interface CommandResult {
  stdout: string
  stderr: string
  exitCode: number
}

// Common paths where libimobiledevice tools are installed
const TOOL_SEARCH_PATHS = [
  '/opt/homebrew/bin',      // macOS ARM (Apple Silicon)
  '/usr/local/bin',         // macOS Intel / Linux
  '/usr/bin',               // Linux system
  '/opt/local/bin',         // MacPorts
]

// Cache for resolved tool paths
const toolPathCache: Map<string, string | null> = new Map()

/**
 * Find the full path to a tool by searching common installation directories.
 * Falls back to just the tool name if not found (lets the system PATH handle it).
 */
function findToolPath(tool: string): string {
  if (toolPathCache.has(tool)) {
    return toolPathCache.get(tool) || tool
  }

  // Try each search path
  for (const searchPath of TOOL_SEARCH_PATHS) {
    const fullPath = path.join(searchPath, tool)
    try {
      // Check if file exists and is executable
      require('fs').accessSync(fullPath, require('fs').constants.X_OK)
      toolPathCache.set(tool, fullPath)
      return fullPath
    } catch {
      // Not found in this path, continue
    }
  }

  // Fall back to tool name, let execFile try PATH
  toolPathCache.set(tool, null)
  return tool
}

/**
 * Securely execute a command with explicit arguments.
 * Uses execFile instead of exec to prevent shell injection.
 * Resolves tool paths to handle Electron PATH limitations.
 */
export async function runCommand(
  command: string,
  args: string[] = [],
  timeoutMs: number = 10000
): Promise<CommandResult> {
  // Resolve full path for known tools
  const resolvedCommand = findToolPath(command)
  
  try {
    const { stdout, stderr } = await execFileAsync(resolvedCommand, args, {
      timeout: timeoutMs,
      maxBuffer: 1024 * 1024, // 1MB
      env: {
        ...process.env,
        // Ensure common tool paths are in PATH as fallback
        PATH: `${TOOL_SEARCH_PATHS.join(':')}:${process.env.PATH || ''}`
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
 * Run idevice_id to list connected devices
 */
export async function runIdeviceId(): Promise<CommandResult> {
  const toolPath = findToolPath('idevice_id')
  console.log('[CommandRunner] Running idevice_id from:', toolPath)
  return runCommand('idevice_id', ['-l'])
}

/**
 * Run ideviceinfo to get device information
 */
export async function runIdeviceInfo(
  udid?: string,
  domain?: string
): Promise<CommandResult> {
  const args: string[] = []
  if (udid) {
    args.push('-u', udid)
  }
  if (domain) {
    args.push('-q', domain)
  }
  return runCommand('ideviceinfo', args)
}

/**
 * Run idevicepair to validate device trust
 */
export async function runIdevicePair(
  action: 'validate' | 'pair' | 'unpair' | 'list',
  udid?: string
): Promise<CommandResult> {
  const args: string[] = [action]
  if (udid) {
    args.push('-u', udid)
  }
  return runCommand('idevicepair', args)
}

/**
 * Copy crash/panic reports from the device into outputDir.
 * `-k` is mandatory: without it idevicecrashreport deletes the reports from the seller's device.
 */
export async function runIdeviceCrashReport(
  udid: string,
  outputDir: string
): Promise<CommandResult> {
  return runCommand('idevicecrashreport', ['-u', udid, '-k', outputDir], 120000)
}

/**
 * Run idevicediagnostics for advanced diagnostics
 * Supports actions: diagnostics, mobilegestalt, ioreg, ioregentry
 */
export async function runIdeviceDiagnostics(
  action: 'diagnostics' | 'mobilegestalt' | 'ioreg' | 'ioregentry',
  args: string[] = [],
  udid?: string
): Promise<CommandResult> {
  const fullArgs: string[] = []
  if (udid) {
    fullArgs.push('-u', udid)
  }
  fullArgs.push(action)
  fullArgs.push(...args)
  return runCommand('idevicediagnostics', fullArgs, 15000) // Longer timeout for diagnostics
}
