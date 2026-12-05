import { execFile } from 'child_process'
import { promisify } from 'util'
import * as fs from 'fs'
import * as path from 'path'
import type { DependencyCheckResult, DependencyStatus } from '../../shared/ipc-channels'

const execFileAsync = promisify(execFile)

const REQUIRED_TOOLS = ['idevice_id', 'ideviceinfo', 'idevicepair']

// Common paths where libimobiledevice tools are installed
const TOOL_SEARCH_PATHS = [
  '/opt/homebrew/bin',      // macOS ARM (Apple Silicon)
  '/usr/local/bin',         // macOS Intel / Linux
  '/usr/bin',               // Linux system
  '/opt/local/bin',         // MacPorts
]

/**
 * Find a tool by checking common installation paths directly,
 * since 'which' may not work correctly in Electron's environment.
 */
function findToolInPaths(tool: string): string | undefined {
  for (const searchPath of TOOL_SEARCH_PATHS) {
    const fullPath = path.join(searchPath, tool)
    try {
      fs.accessSync(fullPath, fs.constants.X_OK)
      return fullPath
    } catch {
      // Not found in this path
    }
  }
  return undefined
}

async function checkToolInstalled(tool: string): Promise<DependencyStatus> {
  // First try direct path checking (more reliable in Electron)
  const foundPath = findToolInPaths(tool)
  if (foundPath) {
    return {
      tool,
      installed: true,
      path: foundPath
    }
  }

  // Fall back to 'which' with extended PATH
  try {
    const { stdout } = await execFileAsync('which', [tool], {
      env: {
        ...process.env,
        PATH: `${TOOL_SEARCH_PATHS.join(':')}:${process.env.PATH || ''}`
      }
    })
    const toolPath = stdout.trim()
    return {
      tool,
      installed: toolPath.length > 0,
      path: toolPath || undefined
    }
  } catch {
    return {
      tool,
      installed: false
    }
  }
}

async function checkHomebrewInstalled(): Promise<boolean> {
  // Check common Homebrew paths directly
  const brewPaths = ['/opt/homebrew/bin/brew', '/usr/local/bin/brew']
  for (const brewPath of brewPaths) {
    try {
      fs.accessSync(brewPath, fs.constants.X_OK)
      return true
    } catch {
      // Not found
    }
  }
  
  // Fall back to which
  try {
    const { stdout } = await execFileAsync('which', ['brew'], {
      env: {
        ...process.env,
        PATH: `${TOOL_SEARCH_PATHS.join(':')}:${process.env.PATH || ''}`
      }
    })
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
