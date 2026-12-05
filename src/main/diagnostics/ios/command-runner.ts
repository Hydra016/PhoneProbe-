import { execFile } from 'child_process'
import { promisify } from 'util'

const execFileAsync = promisify(execFile)

export interface CommandResult {
  stdout: string
  stderr: string
  exitCode: number
}

/**
 * Securely execute a command with explicit arguments.
 * Uses execFile instead of exec to prevent shell injection.
 */
export async function runCommand(
  command: string,
  args: string[] = [],
  timeoutMs: number = 10000
): Promise<CommandResult> {
  try {
    const { stdout, stderr } = await execFileAsync(command, args, {
      timeout: timeoutMs,
      maxBuffer: 1024 * 1024 // 1MB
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
