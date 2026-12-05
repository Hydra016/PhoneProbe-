import { execFile } from 'child_process'
import { promisify } from 'util'
import * as fs from 'fs'
import * as path from 'path'
import type { DependencyCheckResult, DependencyStatus } from '../../shared/ipc-channels'

const execFileAsync = promisify(execFile)

const REQUIRED_TOOLS_IOS = ['idevice_id', 'ideviceinfo', 'idevicepair']
const OPTIONAL_TOOLS_ANDROID = ['adb']

// Common paths where libimobiledevice tools are installed
const TOOL_SEARCH_PATHS = [
  '/opt/homebrew/bin',      // macOS ARM (Apple Silicon)
  '/usr/local/bin',         // macOS Intel / Linux
  '/usr/bin',               // Linux system
  '/opt/local/bin',         // MacPorts
]

// Additional paths for ADB
const ADB_SEARCH_PATHS = [
  ...TOOL_SEARCH_PATHS,
  `${process.env.HOME}/Library/Android/sdk/platform-tools`, // Android Studio default macOS
  '/opt/android-sdk/platform-tools',            // Common Linux SDK location
]

/**
 * Find a tool by checking common installation paths directly,
 * since 'which' may not work correctly in Electron's environment.
 */
function findToolInPaths(tool: string, searchPaths: string[] = TOOL_SEARCH_PATHS): string | undefined {
  for (const searchPath of searchPaths) {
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

async function checkToolInstalled(tool: string, searchPaths: string[] = TOOL_SEARCH_PATHS): Promise<DependencyStatus> {
  // First try direct path checking (more reliable in Electron)
  const foundPath = findToolInPaths(tool, searchPaths)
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
        PATH: `${searchPaths.join(':')}:${process.env.PATH || ''}`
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
  // Check iOS tools (required)
  const iosToolStatuses = await Promise.all(
    REQUIRED_TOOLS_IOS.map(tool => checkToolInstalled(tool, TOOL_SEARCH_PATHS))
  )

  // Check Android tools (optional, using ADB-specific paths)
  const androidToolStatuses = await Promise.all(
    OPTIONAL_TOOLS_ANDROID.map(tool => checkToolInstalled(tool, ADB_SEARCH_PATHS))
  )

  const homebrewInstalled = await checkHomebrewInstalled()
  
  // All iOS tools must be installed; Android tools are optional
  const allIosInstalled = iosToolStatuses.every(s => s.installed)

  return {
    allInstalled: allIosInstalled,
    tools: [...iosToolStatuses, ...androidToolStatuses],
    homebrewInstalled
  }
}
