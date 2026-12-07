import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS, type ElectronAPI, type SettingsData, type AgentDeviceContext, type ConnectionSetupStatus } from '../shared/ipc-channels'
import type { Device } from '../shared/types'

// Allowlisted API exposed to renderer
const electronAPI: ElectronAPI = {
  // Diagnostics
  checkDependencies: () => 
    ipcRenderer.invoke(IPC_CHANNELS.DIAGNOSTICS_CHECK_DEPENDENCIES),
  
  getInstallInstructions: () =>
    ipcRenderer.invoke(IPC_CHANNELS.DIAGNOSTICS_GET_INSTALL_INSTRUCTIONS),
  
  listDevices: () =>
    ipcRenderer.invoke(IPC_CHANNELS.DIAGNOSTICS_LIST_DEVICES),
  
  getDeviceInfo: (deviceId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.DIAGNOSTICS_GET_DEVICE_INFO, deviceId),

  // Settings
  getSettings: () =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
  
  setSettings: (settings: Partial<SettingsData>) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET, settings),

  // Secure API Key Settings (Phase 2)
  getApiKey: (provider: 'openai' | 'ollama') =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET_API_KEY, provider),
  
  setApiKey: (provider: 'openai' | 'ollama', key: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET_API_KEY, provider, key),
  
  clearApiKey: (provider: 'openai' | 'ollama') =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_CLEAR_API_KEY, provider),
  
  getLLMSettings: () =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET_LLM_SETTINGS),
  
  setLLMProvider: (provider: 'openai' | 'ollama' | 'none') =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET_LLM_PROVIDER, provider),
  
  getOllamaEndpoint: () =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET_OLLAMA_ENDPOINT),
  
  setOllamaEndpoint: (url: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET_OLLAMA_ENDPOINT, url),

  // Screenshot Analysis (Phase 2)
  uploadScreenshot: (imageBase64: string, type: 'battery' | 'parts') =>
    ipcRenderer.invoke(IPC_CHANNELS.UPLOAD_SCREENSHOT, imageBase64, type),
  
  analyzeBatteryScreenshot: (imageBase64: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.ANALYZE_BATTERY_SCREENSHOT, imageBase64),
  
  analyzePartsScreenshot: (imageBase64: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.ANALYZE_PARTS_SCREENSHOT, imageBase64),

  // AI Analysis (Phase 2 - FEAT-003)
  analyzeImage: (type: 'battery' | 'parts' | 'physical', imageBase64: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.AI_ANALYZE_IMAGE, type, imageBase64),
  
  analyzeInspection: (data: { diagnostics: unknown[]; batteryData?: unknown; partsHistory?: unknown; physicalCondition?: unknown }) =>
    ipcRenderer.invoke(IPC_CHANNELS.AI_ANALYZE_INSPECTION, data),
  
  getAIStatus: () =>
    ipcRenderer.invoke(IPC_CHANNELS.AI_GET_STATUS),

  // Security Verification (Phase 2 - FEAT-004)
  getSecurityStatus: (deviceId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.SECURITY_GET_STATUS, deviceId),

  getConnectionStatus: () =>
    ipcRenderer.invoke(IPC_CHANNELS.CONNECTION_GET_STATUS),

  // Marketplace Analysis (Phase 2 - FEAT-004)
  analyzeMarketplaceListing: (listing: unknown, inspection: unknown) =>
    ipcRenderer.invoke(IPC_CHANNELS.MARKETPLACE_ANALYZE_LISTING, listing, inspection),

  // Decision Engine (Phase 2 - FEAT-004)
  evaluatePurchaseDecision: (inspectionData: unknown) =>
    ipcRenderer.invoke(IPC_CHANNELS.DECISION_EVALUATE, inspectionData),

  // Report Generation (Phase 2 - FEAT-005)
  generateReport: (input: unknown) =>
    ipcRenderer.invoke(IPC_CHANNELS.REPORT_GENERATE, input),
  
  exportReport: (report: unknown) =>
    ipcRenderer.invoke(IPC_CHANNELS.REPORT_EXPORT, report),
  
  exportReportPDF: (report: unknown, valuation?: unknown) =>
    ipcRenderer.invoke(IPC_CHANNELS.REPORT_EXPORT_PDF, report, valuation),

  // Valuation (Phase 4)
  calculateValuation: (input: unknown) =>
    ipcRenderer.invoke(IPC_CHANNELS.VALUATION_CALCULATE, input),
  
  compareAskingPrice: (askingPrice: number, valuation: unknown) =>
    ipcRenderer.invoke(IPC_CHANNELS.VALUATION_COMPARE, askingPrice, valuation),

  // IMEI Verification
  validateIMEI: (imei: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.IMEI_VALIDATE, imei),
  
  getIMEIBlacklistServices: (region?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.IMEI_GET_BLACKLIST_SERVICES, region),

  // Agent Chat
  agentSendMessage: (message: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.AGENT_SEND_MESSAGE, message),
  
  agentGetHistory: () =>
    ipcRenderer.invoke(IPC_CHANNELS.AGENT_GET_HISTORY),
  
  agentClearHistory: () =>
    ipcRenderer.invoke(IPC_CHANNELS.AGENT_CLEAR_HISTORY),
  
  agentUpdateContext: (context: AgentDeviceContext) =>
    ipcRenderer.invoke(IPC_CHANNELS.AGENT_UPDATE_CONTEXT, context),

  // Location
  getLocation: () =>
    ipcRenderer.invoke(IPC_CHANNELS.LOCATION_GET),

  // App
  getPlatform: () =>
    ipcRenderer.invoke(IPC_CHANNELS.APP_GET_PLATFORM),

  // Demo
  getDemoState: () =>
    ipcRenderer.invoke(IPC_CHANNELS.DEMO_GET_STATE),
  
  setDemoEnabled: (enabled: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.DEMO_SET_ENABLED, enabled),

  // Events
  onDeviceConnected: (callback: (device: Device) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, device: Device) => {
      callback(device)
    }
    ipcRenderer.on(IPC_CHANNELS.DEVICE_CONNECTED, listener)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.DEVICE_CONNECTED, listener)
    }
  },

  onDeviceDisconnected: (callback: (deviceId: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, deviceId: string) => {
      callback(deviceId)
    }
    ipcRenderer.on(IPC_CHANNELS.DEVICE_DISCONNECTED, listener)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.DEVICE_DISCONNECTED, listener)
    }
  },

  onDeviceTrustChanged: (callback: (device: Device) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, device: Device) => {
      callback(device)
    }
    ipcRenderer.on(IPC_CHANNELS.DEVICE_TRUST_CHANGED, listener)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.DEVICE_TRUST_CHANGED, listener)
    }
  },

  onAgentProgress: (callback: (label: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, label: string) => {
      callback(label)
    }
    ipcRenderer.on(IPC_CHANNELS.AGENT_PROGRESS, listener)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.AGENT_PROGRESS, listener)
    }
  },

  onConnectionStatus: (callback: (status: ConnectionSetupStatus) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, status: ConnectionSetupStatus) => {
      callback(status)
    }
    ipcRenderer.on(IPC_CHANNELS.CONNECTION_STATUS, listener)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.CONNECTION_STATUS, listener)
    }
  }
}

// Expose via contextBridge for security
contextBridge.exposeInMainWorld('electronAPI', electronAPI)
