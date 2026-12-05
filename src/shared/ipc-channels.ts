import type { Device, DiagnosticResult } from './types'

// Channel names
export const IPC_CHANNELS = {
  // Diagnostics
  DIAGNOSTICS_CHECK_DEPENDENCIES: 'diagnostics:check-dependencies',
  DIAGNOSTICS_GET_INSTALL_INSTRUCTIONS: 'diagnostics:get-install-instructions',
  DIAGNOSTICS_LIST_DEVICES: 'diagnostics:list-devices',
  DIAGNOSTICS_GET_DEVICE_INFO: 'diagnostics:get-device-info',

  // Settings
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',

  // App
  APP_GET_PLATFORM: 'app:get-platform',

  // Demo
  DEMO_GET_STATE: 'demo:get-state',
  DEMO_SET_ENABLED: 'demo:set-enabled',

  // Events (main -> renderer)
  DEVICE_CONNECTED: 'device:connected',
  DEVICE_DISCONNECTED: 'device:disconnected',
  DEVICE_TRUST_CHANGED: 'device:trust-changed'
} as const

// Payload types
export interface DependencyStatus {
  tool: string
  installed: boolean
  path?: string
}

export interface DependencyCheckResult {
  allInstalled: boolean
  tools: DependencyStatus[]
  homebrewInstalled: boolean
}

export interface InstallInstructions {
  platform: string
  steps: string[]
  command?: string
}

export interface SettingsData {
  theme: 'light' | 'dark' | 'system'
  demoMode: boolean
}

export interface DeviceInfoResult {
  device: Device
  diagnostics: DiagnosticResult[]
}

// API exposed to renderer
export interface ElectronAPI {
  // Diagnostics
  checkDependencies: () => Promise<DependencyCheckResult>
  getInstallInstructions: () => Promise<InstallInstructions>
  listDevices: () => Promise<Device[]>
  getDeviceInfo: (deviceId: string) => Promise<DeviceInfoResult | null>

  // Settings
  getSettings: () => Promise<SettingsData>
  setSettings: (settings: Partial<SettingsData>) => Promise<void>

  // App
  getPlatform: () => Promise<string>

  // Demo
  getDemoState: () => Promise<{ enabled: boolean }>
  setDemoEnabled: (enabled: boolean) => Promise<void>

  // Events
  onDeviceConnected: (callback: (device: Device) => void) => () => void
  onDeviceDisconnected: (callback: (deviceId: string) => void) => () => void
  onDeviceTrustChanged: (callback: (device: Device) => void) => () => void
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
