import { app, BrowserWindow, shell } from 'electron'
import { join } from 'path'
import { registerIpcHandlers } from './ipc-handlers'
import { initDatabase } from './database/database'
import { getDeviceMonitor } from './diagnostics/ios/ios-device-monitor'
import { getAndroidDeviceMonitor } from './diagnostics/android/android-device-monitor'
import { getTunnelManager } from './diagnostics/ios/tunnel-manager'
import { IPC_CHANNELS } from '../shared/ipc-channels'
import type { ConnectionSetupStatus } from '../shared/ipc-channels'

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
    // Open DevTools in development
    if (process.env.ELECTRON_RENDERER_URL) {
      mainWindow?.webContents.openDevTools()
    }
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Load the app
  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function broadcastConnectionStatus(status: ConnectionSetupStatus): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(IPC_CHANNELS.CONNECTION_STATUS, status)
  }
}

app.whenReady().then(async () => {
  // Initialize database
  await initDatabase()

  // Register IPC handlers
  registerIpcHandlers()

  // Start go-ios userspace tunnel before polling (needed for many iOS 17+ phones)
  const tunnel = getTunnelManager()
  tunnel.on('status', broadcastConnectionStatus)
  // Don't block the window on a slow tunnel; monitors can start in parallel
  const tunnelReady = tunnel.ensureStarted()

  // Start device monitoring and wait for first poll
  const monitor = getDeviceMonitor()
  await Promise.all([tunnelReady, monitor.start()])

  // Start Android device monitoring in parallel
  const androidMonitor = getAndroidDeviceMonitor()
  await androidMonitor.start()

  // Create the main window after monitors are ready
  createWindow()
  broadcastConnectionStatus(tunnel.getStatus())

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  // Stop device monitoring
  const monitor = getDeviceMonitor()
  monitor.stop()

  getTunnelManager().stop()

  // Stop Android device monitoring
  const androidMonitor = getAndroidDeviceMonitor()
  androidMonitor.stop()

  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// Security: Prevent navigation to external URLs
app.on('web-contents-created', (_event, contents) => {
  contents.on('will-navigate', (event, _url) => {
    event.preventDefault()
  })
})

export function getMainWindow(): BrowserWindow | null {
  return mainWindow
}
