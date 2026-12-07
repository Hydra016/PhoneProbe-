import { execFile } from 'child_process'
import { promisify } from 'util'
import { bundledToolsDir, resolveTool } from './tool-paths'
import { isGoIosAvailable } from './ios/go-ios'
import type { DependencyCheckResult, DependencyStatus } from '../../shared/ipc-channels'

const execFileAsync = promisify(execFile)

const SYSTEM_PATHS = [
  '/opt/homebrew/bin',
  '/usr/local/bin',
  '/usr/bin',
  '/opt/local/bin'
]

const ADB_SEARCH_PATHS = [
  ...SYSTEM_PATHS,
  `${process.env.HOME}/Library/Android/sdk/platform-tools`,
  '/opt/android-sdk/platform-tools'
]

function toolStatus(tool: string, searchPaths: string[]): DependencyStatus {
  const path = resolveTool(tool, searchPaths) ?? undefined
  const bundledDir = bundledToolsDir()
  const source = path && bundledDir && path.startsWith(bundledDir)
    ? 'bundled'
    : path
      ? 'system'
      : undefined
  return { tool, installed: !!path, path, source }
}

async function whichFallback(tool: string, searchPaths: string[]): Promise<DependencyStatus> {
  const direct = toolStatus(tool, searchPaths)
  if (direct.installed) return direct
  try {
    const { stdout } = await execFileAsync('which', [tool], {
      env: { ...process.env, PATH: `${searchPaths.join(':')}:${process.env.PATH || ''}` }
    })
    const path = stdout.trim() || undefined
    return { tool, installed: !!path, path, source: path ? 'system' : undefined }
  } catch {
    return { tool, installed: false }
  }
}

/**
 * Phone tools ship inside the app. Homebrew is only needed for developers
 * who haven't run `npm run bundle:tools` yet.
 */
export async function checkDependencies(): Promise<DependencyCheckResult> {
  const goIos = toolStatus('ios', SYSTEM_PATHS)
  const ideviceId = await whichFallback('idevice_id', SYSTEM_PATHS)
  const ideviceInfo = await whichFallback('ideviceinfo', SYSTEM_PATHS)
  const idevicePair = await whichFallback('idevicepair', SYSTEM_PATHS)
  const adb = await whichFallback('adb', ADB_SEARCH_PATHS)

  const iosReady = goIos.installed || (ideviceId.installed && ideviceInfo.installed && idevicePair.installed)
  const tools: DependencyStatus[] = [
    { ...goIos, tool: 'ios (go-ios)' },
    ideviceId,
    ideviceInfo,
    idevicePair,
    adb
  ]

  return {
    allInstalled: iosReady,
    tools,
    homebrewInstalled: false, // kept for schema compatibility; no longer required
    toolsBundled: !!bundledToolsDir(),
    iosBackend: isGoIosAvailable() ? 'go-ios' : ideviceId.installed ? 'libimobiledevice' : 'none',
    androidBackend: adb.installed ? 'adb' : 'none'
  }
}
