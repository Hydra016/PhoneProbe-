#!/usr/bin/env node
/**
 * Download / copy phone tools into resources/phone-tools/<os>-<arch>
 * so packaged builds work without Homebrew or the Android SDK.
 *
 * Bundles:
 *  - go-ios (`ios`) — primary iPhone backend (Mac / Windows / Linux)
 *  - Google platform-tools `adb` — Android backend
 *  - On macOS only: libimobiledevice tools as a battery/diagnostics fallback
 *
 * Usage: node scripts/bundle-phone-tools.mjs [--skip-adb] [--skip-libimobiledevice]
 */

import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const GO_IOS_VERSION = 'v1.3.2'
const IOS_FALLBACK_TOOLS = [
  'idevice_id',
  'ideviceinfo',
  'idevicepair',
  'idevicediagnostics',
  'idevicecrashreport'
]

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OS_NAMES = { darwin: 'mac', win32: 'win', linux: 'linux' }
const target = `${OS_NAMES[process.platform] ?? process.platform}-${process.arch}`
const outDir = join(ROOT, 'resources', 'phone-tools', target)
const binDir = join(outDir, 'bin')
const libDir = join(outDir, 'lib')

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: 'utf8', ...opts })
}

function findTool(name) {
  for (const dir of ['/opt/homebrew/bin', '/usr/local/bin']) {
    const candidate = join(dir, name)
    if (existsSync(candidate)) return realpathSync(candidate)
  }
  return null
}

function linkedLibraries(file) {
  return run('otool', ['-L', file])
    .split('\n')
    .slice(1)
    .map(line => line.trim().split(' (')[0])
    .filter(path => path && !path.startsWith('/usr/lib/') && !path.startsWith('/System/') && !path.startsWith('@'))
}

async function download(url, dest) {
  console.log(`Downloading ${url}`)
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`)
  writeFileSync(dest, Buffer.from(await response.arrayBuffer()))
}

async function bundleGoIos() {
  const zipName = {
    darwin: 'go-ios-mac.zip',
    win32: 'go-ios-win.zip',
    linux: 'go-ios-linux.zip'
  }[process.platform]
  if (!zipName) throw new Error(`No go-ios release for platform ${process.platform}`)

  const url = `https://github.com/danielpaulus/go-ios/releases/download/${GO_IOS_VERSION}/${zipName}`
  const zip = join(tmpdir(), `go-ios-${Date.now()}.zip`)
  await download(url, zip)

  const extractDir = join(tmpdir(), `go-ios-${Date.now()}`)
  mkdirSync(extractDir, { recursive: true })
  run('unzip', ['-qo', zip, '-d', extractDir])

  const binaryName = process.platform === 'win32' ? 'ios.exe' : 'ios'
  const candidates = [
    join(extractDir, binaryName),
    join(extractDir, 'ios'),
    join(extractDir, 'ios.exe')
  ]
  const source = candidates.find(existsSync)
  if (!source) throw new Error(`go-ios zip did not contain ${binaryName}`)

  const dest = join(binDir, binaryName)
  copyFileSync(source, dest)
  chmodSync(dest, 0o755)
  if (process.platform === 'darwin') {
    try {
      run('codesign', ['--force', '--sign', '-', dest])
    } catch {
      console.warn('Could not ad-hoc sign go-ios; electron-builder will re-sign on package')
    }
  }

  rmSync(zip, { force: true })
  rmSync(extractDir, { recursive: true, force: true })
  console.log(`Bundled go-ios ${GO_IOS_VERSION} → ${dest}`)
}

function bundleLibimobiledeviceMac() {
  const libraries = new Map()
  const found = IOS_FALLBACK_TOOLS.map(name => {
    const path = findTool(name)
    if (!path) console.warn(`Skipping ${name}: not installed (brew install libimobiledevice)`)
    return path
  }).filter(Boolean)

  if (found.length === 0) {
    console.warn('No libimobiledevice tools found; go-ios alone will be used for iPhone checks')
    return
  }

  const queue = [...found]
  const binaries = [...found]
  while (queue.length) {
    for (const dep of linkedLibraries(queue.shift())) {
      const name = basename(dep)
      if (!libraries.has(name)) {
        libraries.set(name, realpathSync(dep))
        queue.push(realpathSync(dep))
      }
    }
  }

  for (const source of binaries) copyFileSync(source, join(binDir, basename(source)))
  for (const [name, source] of libraries) copyFileSync(source, join(libDir, name))

  const relink = (file, prefix) => {
    chmodSync(file, 0o755)
    for (const dep of linkedLibraries(file)) {
      run('install_name_tool', ['-change', dep, `${prefix}/${basename(dep)}`, file])
    }
  }
  for (const name of libraries.keys()) {
    const file = join(libDir, name)
    relink(file, '@loader_path')
    run('install_name_tool', ['-id', `@loader_path/${name}`, file])
  }
  for (const source of binaries) relink(join(binDir, basename(source)), '@executable_path/../lib')

  for (const file of [
    ...[...libraries.keys()].map(n => join(libDir, n)),
    ...binaries.map(b => join(binDir, basename(b)))
  ]) {
    run('codesign', ['--force', '--sign', '-', file])
  }

  console.log(`Bundled ${binaries.length} libimobiledevice tools and ${libraries.size} libraries (fallback)`)
}

async function bundleAdb() {
  const platform = { darwin: 'darwin', win32: 'windows', linux: 'linux' }[process.platform]
  const url = `https://dl.google.com/android/repository/platform-tools-latest-${platform}.zip`
  const zip = join(tmpdir(), `platform-tools-${Date.now()}.zip`)
  await download(url, zip)

  const files = process.platform === 'win32'
    ? ['adb.exe', 'AdbWinApi.dll', 'AdbWinUsbApi.dll']
    : ['adb']
  const extractDir = join(tmpdir(), `platform-tools-${Date.now()}`)
  run('unzip', ['-q', '-o', zip, ...files.map(f => `platform-tools/${f}`), '-d', extractDir])
  for (const file of files) {
    const dest = join(binDir, file)
    copyFileSync(join(extractDir, 'platform-tools', file), dest)
    if (!file.endsWith('.dll')) chmodSync(dest, 0o755)
  }
  rmSync(zip, { force: true })
  rmSync(extractDir, { recursive: true, force: true })
  console.log('Bundled adb (Google platform-tools)')
}

rmSync(outDir, { recursive: true, force: true })
mkdirSync(binDir, { recursive: true })
mkdirSync(libDir, { recursive: true })

await bundleGoIos()

if (process.platform === 'darwin' && !process.argv.includes('--skip-libimobiledevice')) {
  bundleLibimobiledeviceMac()
}

if (!process.argv.includes('--skip-adb')) await bundleAdb()

writeFileSync(join(outDir, 'manifest.json'), JSON.stringify({
  target,
  goIosVersion: GO_IOS_VERSION,
  bundledAt: new Date().toISOString(),
  tools: {
    ios: existsSync(join(binDir, process.platform === 'win32' ? 'ios.exe' : 'ios')),
    adb: existsSync(join(binDir, process.platform === 'win32' ? 'adb.exe' : 'adb')),
    libimobiledevice: IOS_FALLBACK_TOOLS.some(t => existsSync(join(binDir, t)))
  }
}, null, 2))

console.log(`Phone tools ready in ${outDir}`)
