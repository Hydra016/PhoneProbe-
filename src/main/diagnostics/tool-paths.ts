/**
 * Locate the phone tools (libimobiledevice, adb) shipped with the app,
 * falling back to system installs for development.
 */

import { accessSync, constants, existsSync } from 'fs'
import { join } from 'path'

const OS_NAMES: Record<string, string> = { darwin: 'mac', win32: 'win', linux: 'linux' }

let bundledDirCache: string | null | undefined

/** bin/ directory of the bundled tools, or null when the app ships without them */
export function bundledToolsDir(): string | null {
  if (bundledDirCache !== undefined) return bundledDirCache
  const target = `${OS_NAMES[process.platform] ?? process.platform}-${process.arch}`
  const candidates = [
    process.env.PHONECHECK_TOOLS_DIR,
    // Packaged app: electron-builder copies resources/phone-tools/<target> to <resources>/phone-tools
    process.resourcesPath ? join(process.resourcesPath, 'phone-tools', 'bin') : undefined,
    // Development: output of scripts/bundle-phone-tools.mjs
    join(process.cwd(), 'resources', 'phone-tools', target, 'bin')
  ]
  bundledDirCache = candidates.find((dir): dir is string => !!dir && existsSync(dir)) ?? null
  return bundledDirCache
}

function isExecutable(file: string): boolean {
  try {
    accessSync(file, process.platform === 'win32' ? constants.F_OK : constants.X_OK)
    return true
  } catch {
    return false
  }
}

/**
 * Full path to a tool: bundled copy first, then the given system directories.
 * Returns null when it can't be found anywhere.
 */
export function resolveTool(tool: string, systemDirs: string[]): string | null {
  const fileName = process.platform === 'win32' ? `${tool}.exe` : tool
  const dirs = [bundledToolsDir(), ...systemDirs].filter((dir): dir is string => !!dir)
  for (const dir of dirs) {
    const candidate = join(dir, fileName)
    if (isExecutable(candidate)) return candidate
  }
  return null
}
