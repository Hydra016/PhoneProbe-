import { ipcMain, BrowserWindow } from 'electron'
import { IPC_CHANNELS, type SettingsData } from '../shared/ipc-channels'
import { checkDependencies } from './diagnostics/dependency-checker'
import { getInstallInstructions } from './diagnostics/install-instructions'
import { getDeviceMonitor } from './diagnostics/ios/ios-device-monitor'
import { IosDiagnosticProvider } from './diagnostics/ios/ios-diagnostic-provider'
import { DemoDiagnosticProvider } from './diagnostics/demo/demo-diagnostic-provider'
import type { Device } from '../shared/types'

// In-memory settings (would be persisted to SQLite in production)
let settings: SettingsData = {
  theme: 'system',
  demoMode: false
}

const iosDiagnosticProvider = new IosDiagnosticProvider()
const demoDiagnosticProvider = new DemoDiagnosticProvider()

export function registerIpcHandlers(): void {
  // Check dependencies
  ipcMain.handle(IPC_CHANNELS.DIAGNOSTICS_CHECK_DEPENDENCIES, async () => {
    return await checkDependencies()
  })

  // Get install instructions
  ipcMain.handle(IPC_CHANNELS.DIAGNOSTICS_GET_INSTALL_INSTRUCTIONS, async () => {
    return getInstallInstructions()
  })

  // List devices
  ipcMain.handle(IPC_CHANNELS.DIAGNOSTICS_LIST_DEVICES, async () => {
    if (settings.demoMode) {
      return demoDiagnosticProvider.listDevices()
    }
    const monitor = getDeviceMonitor()
    return monitor.getDevices()
  })

  // Get device info
  ipcMain.handle(IPC_CHANNELS.DIAGNOSTICS_GET_DEVICE_INFO, async (_event, deviceId: string) => {
    if (settings.demoMode) {
      const devices = demoDiagnosticProvider.listDevices()
      const device = devices.find(d => d.id === deviceId)
      if (!device) return null
      
      const diagnostics = demoDiagnosticProvider.getDiagnostics()
      return { device, diagnostics }
    }

    const monitor = getDeviceMonitor()
    const devices = monitor.getDevices()
    const device = devices.find(d => d.id === deviceId)
    if (!device) return null

    if (device.connectionStatus === 'connected-untrusted') {
      return { device, diagnostics: [] }
    }

    const diagnostics = await iosDiagnosticProvider.getDiagnostics(deviceId)
    return { device, diagnostics }
  })

  // Get settings
  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, async () => {
    return settings
  })

  // Set settings
  ipcMain.handle(IPC_CHANNELS.SETTINGS_SET, async (_event, newSettings: Partial<SettingsData>) => {
    settings = { ...settings, ...newSettings }
  })

  // Get platform
  ipcMain.handle(IPC_CHANNELS.APP_GET_PLATFORM, async () => {
    return process.platform
  })

  // Get demo state
  ipcMain.handle(IPC_CHANNELS.DEMO_GET_STATE, async () => {
    return { enabled: settings.demoMode }
  })

  // Set demo enabled
  ipcMain.handle(IPC_CHANNELS.DEMO_SET_ENABLED, async (_event, enabled: boolean) => {
    settings.demoMode = enabled
    
    // Send device events when demo mode changes
    const windows = BrowserWindow.getAllWindows()
    if (enabled) {
      const demoDevices = demoDiagnosticProvider.listDevices()
      if (demoDevices.length > 0) {
        windows.forEach(w => {
          w.webContents.send(IPC_CHANNELS.DEVICE_CONNECTED, demoDevices[0])
        })
      }
    } else {
      windows.forEach(w => {
        w.webContents.send(IPC_CHANNELS.DEVICE_DISCONNECTED, 'demo-device-001')
      })
    }
  })

  // Set up device monitor events
  const monitor = getDeviceMonitor()
  
  monitor.on('device-connected', (device: Device) => {
    if (settings.demoMode) return // Don't emit real events in demo mode
    const windows = BrowserWindow.getAllWindows()
    windows.forEach(w => {
      w.webContents.send(IPC_CHANNELS.DEVICE_CONNECTED, device)
    })
  })

  monitor.on('device-disconnected', (deviceId: string) => {
    if (settings.demoMode) return
    const windows = BrowserWindow.getAllWindows()
    windows.forEach(w => {
      w.webContents.send(IPC_CHANNELS.DEVICE_DISCONNECTED, deviceId)
    })
  })

  monitor.on('device-trust-changed', (device: Device) => {
    if (settings.demoMode) return
    const windows = BrowserWindow.getAllWindows()
    windows.forEach(w => {
      w.webContents.send(IPC_CHANNELS.DEVICE_TRUST_CHANGED, device)
    })
  })
}
