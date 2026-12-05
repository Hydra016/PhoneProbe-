import { ipcMain, BrowserWindow } from 'electron'
import { z } from 'zod'
import { IPC_CHANNELS, type SettingsData } from '../shared/ipc-channels'
import {
  PartialSettingsDataSchema,
  DeviceSchema,
  DiagnosticResultSchema,
  safeValidate
} from '../shared/schemas'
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

// Schema for validating deviceId argument
const DeviceIdSchema = z.string().min(1)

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
  ipcMain.handle(IPC_CHANNELS.DIAGNOSTICS_GET_DEVICE_INFO, async (_event, deviceId: unknown) => {
    // Validate deviceId parameter
    const validatedDeviceId = safeValidate(DeviceIdSchema, deviceId, 'deviceId')
    if (validatedDeviceId === null) {
      console.warn('Invalid deviceId received in getDeviceInfo')
      return null
    }

    if (settings.demoMode) {
      const devices = demoDiagnosticProvider.listDevices()
      const device = devices.find(d => d.id === validatedDeviceId)
      if (!device) return null
      
      const diagnostics = demoDiagnosticProvider.getDiagnostics()
      // Validate diagnostics before returning
      const validatedDiagnostics = diagnostics.filter(d => 
        safeValidate(DiagnosticResultSchema, d, 'diagnostic') !== null
      )
      return { device, diagnostics: validatedDiagnostics }
    }

    const monitor = getDeviceMonitor()
    const devices = monitor.getDevices()
    const device = devices.find(d => d.id === validatedDeviceId)
    if (!device) return null

    if (device.connectionStatus === 'connected-untrusted') {
      return { device, diagnostics: [] }
    }

    const diagnostics = await iosDiagnosticProvider.getDiagnostics(validatedDeviceId)
    // Validate diagnostics before returning
    const validatedDiagnostics = diagnostics.filter(d =>
      safeValidate(DiagnosticResultSchema, d, 'diagnostic') !== null
    )
    return { device, diagnostics: validatedDiagnostics }
  })

  // Get settings
  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, async () => {
    return settings
  })

  // Set settings
  ipcMain.handle(IPC_CHANNELS.SETTINGS_SET, async (_event, newSettings: unknown) => {
    // Validate incoming settings
    const validatedSettings = safeValidate(PartialSettingsDataSchema, newSettings, 'settings')
    if (validatedSettings === null) {
      console.warn('Invalid settings data received')
      return
    }
    settings = { ...settings, ...validatedSettings }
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
  ipcMain.handle(IPC_CHANNELS.DEMO_SET_ENABLED, async (_event, enabled: unknown) => {
    // Validate enabled parameter
    const validatedEnabled = safeValidate(z.boolean(), enabled, 'demoEnabled')
    if (validatedEnabled === null) {
      console.warn('Invalid demoEnabled value received')
      return
    }
    
    settings.demoMode = validatedEnabled
    
    // Send device events when demo mode changes
    const windows = BrowserWindow.getAllWindows()
    if (validatedEnabled) {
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
