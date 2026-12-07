import type { Device, DiagnosticResult } from './types'
import type { InspectionReport, ReportGenerationInput } from './types/report'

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

  // Secure API Key Settings (Phase 2)
  SETTINGS_GET_API_KEY: 'settings:get-api-key',
  SETTINGS_SET_API_KEY: 'settings:set-api-key',
  SETTINGS_CLEAR_API_KEY: 'settings:clear-api-key',
  SETTINGS_GET_LLM_SETTINGS: 'settings:get-llm-settings',
  SETTINGS_SET_LLM_PROVIDER: 'settings:set-llm-provider',
  SETTINGS_GET_OLLAMA_ENDPOINT: 'settings:get-ollama-endpoint',
  SETTINGS_SET_OLLAMA_ENDPOINT: 'settings:set-ollama-endpoint',

  // AI Analysis (Phase 2)
  AI_ANALYZE_IMAGE: 'ai:analyze-image',
  AI_ANALYZE_INSPECTION: 'ai:analyze-inspection',
  AI_GET_STATUS: 'ai:get-status',

  // Security Verification (Phase 2 - FEAT-004)
  SECURITY_GET_STATUS: 'security:get-status',

  // Marketplace Analysis (Phase 2 - FEAT-004)
  MARKETPLACE_ANALYZE_LISTING: 'marketplace:analyze-listing',

  // Decision Engine (Phase 2 - FEAT-004)
  DECISION_EVALUATE: 'decision:evaluate',

  // Report Generation (Phase 2)
  REPORT_GENERATE: 'report:generate',
  REPORT_EXPORT: 'report:export',
  REPORT_EXPORT_PDF: 'report:export-pdf',

  // Valuation (Phase 4)
  VALUATION_CALCULATE: 'valuation:calculate',
  VALUATION_COMPARE: 'valuation:compare',

  // IMEI Verification
  IMEI_VALIDATE: 'imei:validate',
  IMEI_GET_BLACKLIST_SERVICES: 'imei:get-blacklist-services',

  // Agent Chat
  AGENT_SEND_MESSAGE: 'agent:send-message',
  AGENT_GET_HISTORY: 'agent:get-history',
  AGENT_CLEAR_HISTORY: 'agent:clear-history',
  AGENT_UPDATE_CONTEXT: 'agent:update-context',
  AGENT_PROGRESS: 'agent:progress',

  // Location
  LOCATION_GET: 'location:get',

  // Connection / iOS tunnel
  CONNECTION_GET_STATUS: 'connection:get-status',

  // Screenshot Analysis (Phase 2)
  UPLOAD_SCREENSHOT: 'screenshot:upload',
  ANALYZE_BATTERY_SCREENSHOT: 'screenshot:analyze-battery',
  ANALYZE_PARTS_SCREENSHOT: 'screenshot:analyze-parts',

  // App
  APP_GET_PLATFORM: 'app:get-platform',

  // Demo
  DEMO_GET_STATE: 'demo:get-state',
  DEMO_SET_ENABLED: 'demo:set-enabled',

  // Events (main -> renderer)
  DEVICE_CONNECTED: 'device:connected',
  DEVICE_DISCONNECTED: 'device:disconnected',
  DEVICE_TRUST_CHANGED: 'device:trust-changed',
  CONNECTION_STATUS: 'connection:status'
} as const

export type TunnelPhase = 'idle' | 'starting' | 'ready' | 'unavailable' | 'error'

export interface ConnectionSetupStatus {
  phase: TunnelPhase
  message: string
  required: boolean
}

// Payload types
export interface DependencyStatus {
  tool: string
  installed: boolean
  path?: string
  /** Where the tool was found */
  source?: 'bundled' | 'system'
}

export interface DependencyCheckResult {
  allInstalled: boolean
  tools: DependencyStatus[]
  /** @deprecated Phone tools ship with the app; kept for older UI clients */
  homebrewInstalled: boolean
  /** True when resources/phone-tools is present */
  toolsBundled: boolean
  iosBackend: 'go-ios' | 'libimobiledevice' | 'none'
  androidBackend: 'adb' | 'none'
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

// Phase 2: Screenshot Upload Response
export interface ScreenshotUploadResult {
  success: boolean
  imageId?: string
  error?: string
}

// Phase 2: Screenshot Analysis Response
export interface ScreenshotAnalysisResult {
  success: boolean
  pending: boolean
  message: string
}

// Phase 2: AI Image Analysis Response (FEAT-003)
export interface AIImageAnalysisResult {
  success: boolean
  data?: unknown
  error?: string
}

// Phase 2: AI Inspection Analysis Response (FEAT-003)
export interface AIInspectionAnalysisResult {
  success: boolean
  data?: unknown
  error?: string
}

// Phase 2: AI Status Response (FEAT-003)
export interface AIStatusResult {
  configured: boolean
  provider: 'openai' | 'ollama' | 'none'
  connectionStatus: 'connected' | 'disconnected' | 'error' | 'unconfigured'
}

// Phase 2: LLM Settings Response (safe for renderer - no raw API keys)
export interface LLMSettingsResponse {
  provider: 'openai' | 'ollama' | 'none'
  ollamaEndpoint: string
  hasOpenAIKey: boolean
  hasOllamaKey: boolean
}

// Phase 2: Security Verification Types (FEAT-004)
export type { SecurityVerification } from './types/security'
export type { MarketplaceListing, ListingAnalysisResult, PriceAnalysis } from './types/marketplace'
export type { PurchaseDecision, InspectionData } from './types/decision'
export type { InspectionReport, ReportGenerationInput } from './types/report'
export type { MarketValuation, ValuationInput, ValuationComparison } from './types/valuation'

// Agent Chat Types
export interface AgentChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
}

export interface AgentDeviceContext {
  device: Device | null
  diagnostics: DiagnosticResult[]
  batteryHealth?: {
    maximumCapacity?: number
    cycleCount?: number
    chargingStatus?: string
  }
  sellerClaims?: {
    askingPrice?: number
    advertisedBatteryHealth?: number
    advertisedCondition?: string
    location?: string
  }
}

export interface AgentSendMessageResult {
  success: boolean
  message?: AgentChatMessage
  error?: string
}

// IMEI Verification Types
export interface IMEIValidationResult {
  imei: string
  isValid: boolean
  isFormatValid: boolean
  checksumValid: boolean
  tac: string | null
  manufacturer: string | null
  modelHint: string | null
  reportingBodyId: string | null
  reportingBody: string | null
}

export interface BlacklistCheckService {
  name: string
  url: string
  description: string
  region: string
}

export interface ElectronAPI {
  // Diagnostics
  checkDependencies: () => Promise<DependencyCheckResult>
  getInstallInstructions: () => Promise<InstallInstructions>
  listDevices: () => Promise<Device[]>
  getDeviceInfo: (deviceId: string) => Promise<DeviceInfoResult | null>

  // Settings
  getSettings: () => Promise<SettingsData>
  setSettings: (settings: Partial<SettingsData>) => Promise<void>

  // Secure API Key Settings (Phase 2)
  getApiKey: (provider: 'openai' | 'ollama') => Promise<boolean>  // Returns hasKey, not actual key
  setApiKey: (provider: 'openai' | 'ollama', key: string) => Promise<void>
  clearApiKey: (provider: 'openai' | 'ollama') => Promise<void>
  getLLMSettings: () => Promise<LLMSettingsResponse>
  setLLMProvider: (provider: 'openai' | 'ollama' | 'none') => Promise<void>
  getOllamaEndpoint: () => Promise<string>
  setOllamaEndpoint: (url: string) => Promise<void>

  // Screenshot Analysis (Phase 2)
  uploadScreenshot: (imageBase64: string, type: 'battery' | 'parts') => Promise<ScreenshotUploadResult>
  analyzeBatteryScreenshot: (imageBase64: string) => Promise<ScreenshotAnalysisResult>
  analyzePartsScreenshot: (imageBase64: string) => Promise<ScreenshotAnalysisResult>

  // AI Analysis (Phase 2 - FEAT-003)
  analyzeImage: (type: 'battery' | 'parts' | 'physical', imageBase64: string) => Promise<AIImageAnalysisResult>
  analyzeInspection: (data: { diagnostics: unknown[]; batteryData?: unknown; partsHistory?: unknown; physicalCondition?: unknown }) => Promise<AIInspectionAnalysisResult>
  getAIStatus: () => Promise<AIStatusResult>

  // Security Verification (Phase 2 - FEAT-004)
  getSecurityStatus: (deviceId: string) => Promise<import('./types/android-security').SecurityStatusResult>

  // Connection / iOS tunnel setup
  getConnectionStatus: () => Promise<ConnectionSetupStatus>

  // Marketplace Analysis (Phase 2 - FEAT-004)
  analyzeMarketplaceListing: (listing: import('./types/marketplace').MarketplaceListing, inspection: import('./types/decision').InspectionData) => Promise<import('./types/marketplace').ListingAnalysisResult>

  // Decision Engine (Phase 2 - FEAT-004)
  evaluatePurchaseDecision: (inspectionData: import('./types/decision').InspectionData) => Promise<import('./types/decision').PurchaseDecision>

  // Report Generation (Phase 2 - FEAT-005)
  generateReport: (input: import('./types/report').ReportGenerationInput) => Promise<import('./types/report').InspectionReport>
  exportReport: (report: import('./types/report').InspectionReport) => Promise<string>
  exportReportPDF: (report: import('./types/report').InspectionReport, valuation?: import('./types/valuation').MarketValuation | null) => Promise<Uint8Array>

  // Valuation (Phase 4)
  calculateValuation: (input: import('./types/valuation').ValuationInput) => Promise<import('./types/valuation').MarketValuation>
  compareAskingPrice: (askingPrice: number, valuation: import('./types/valuation').MarketValuation) => Promise<import('./types/valuation').ValuationComparison>

  // IMEI Verification
  validateIMEI: (imei: string) => Promise<IMEIValidationResult>
  getIMEIBlacklistServices: (region?: string) => Promise<BlacklistCheckService[]>

  // Agent Chat
  agentSendMessage: (message: string) => Promise<AgentSendMessageResult>
  agentGetHistory: () => Promise<AgentChatMessage[]>
  agentClearHistory: () => Promise<void>
  agentUpdateContext: (context: AgentDeviceContext) => Promise<void>

  // Location
  getLocation: () => Promise<import('./types/pricing').UserLocation>

  // App
  getPlatform: () => Promise<string>

  // Demo
  getDemoState: () => Promise<{ enabled: boolean }>
  setDemoEnabled: (enabled: boolean) => Promise<void>

  // Events
  onDeviceConnected: (callback: (device: Device) => void) => () => void
  onDeviceDisconnected: (callback: (deviceId: string) => void) => () => void
  onDeviceTrustChanged: (callback: (device: Device) => void) => () => void
  /** Status updates (e.g. "Scanning crash logs…") while the agent runs checks */
  onAgentProgress: (callback: (label: string) => void) => () => void
  /** iOS tunnel / connection setup progress */
  onConnectionStatus: (callback: (status: ConnectionSetupStatus) => void) => () => void
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
