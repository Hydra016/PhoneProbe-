import { execFile } from 'child_process'
import { promisify } from 'util'
import type { DependencyCheckResult, DependencyStatus } from '../../shared/ipc-channels'

const execFileAsync = promisify(execFile)

const REQUIRED_TOOLS = ['idevice_id', 'ideviceinfo', 'idevicepair']

async function checkToolInstalled(tool: string): Promise<DependencyStatus> {
  try {
    const { stdout } = await execFileAsync('which', [tool])
    const path = stdout.trim()
    return {
      tool,
      installed: path.length > 0,
      path: path || undefined
    }
  } catch {
    return {
      tool,
      installed: false
    }
  }
}

async function checkHomebrewInstalled(): Promise<boolean> {
  try {
    const { stdout } = await execFileAsync('which', ['brew'])
    return stdout.trim().length > 0
  } catch {
    return false
  }
}

export async function checkDependencies(): Promise<DependencyCheckResult> {
  const toolStatuses = await Promise.all(
    REQUIRED_TOOLS.map(tool => checkToolInstalled(tool))
  )

  const homebrewInstalled = await checkHomebrewInstalled()
  const allInstalled = toolStatuses.every(s => s.installed)

  return {
    allInstalled,
    tools: toolStatuses,
    homebrewInstalled
  }
}
