import { ipcMain, BrowserWindow } from 'electron'
import { z } from 'zod'
import { IPC_CHANNELS, type SettingsData, type AgentDeviceContext } from '../shared/ipc-channels'
import {
  PartialSettingsDataSchema,
  DeviceSchema,
  DiagnosticResultSchema,
  ApiKeyProviderSchema,
  LLMProviderSchema,
  BatteryHealthDataSchema,
  PartsServiceHistorySchema,
  PhysicalConditionAnalysisSchema,
  safeValidate
} from '../shared/schemas'
import { checkDependencies } from './diagnostics/dependency-checker'
import { getInstallInstructions } from './diagnostics/install-instructions'
import { getDeviceMonitor } from './diagnostics/ios/ios-device-monitor'
import { getAndroidDeviceMonitor } from './diagnostics/android/android-device-monitor'
import { IosDiagnosticProvider } from './diagnostics/ios/ios-diagnostic-provider'
import { AndroidDiagnosticProvider } from './diagnostics/android/android-diagnostic-provider'
import { DemoDiagnosticProvider } from './diagnostics/demo/demo-diagnostic-provider'
import { getSecureStore } from './settings/secure-store'
import { AIAnalysisEngine } from './ai/analysis-engine'
import { getOrCreateChatSession, getChatSession, clearChatSession } from './ai/agent-chat'
import { loadMessages, saveMessages, clearMessages } from './ai/chat-memory'
import { createAgentToolExecutor } from './ai/agent-tools'
import { getUserLocation } from './location/location-service'
import type { Device, DiagnosticResult } from '../shared/types'

// In-memory settings (would be persisted to SQLite in production)
let settings: SettingsData = {
  theme: 'system',
  demoMode: false
}

// Schema for validating deviceId argument
const DeviceIdSchema = z.string().min(1)

const iosDiagnosticProvider = new IosDiagnosticProvider()
const androidDiagnosticProvider = new AndroidDiagnosticProvider()
const demoDiagnosticProvider = new DemoDiagnosticProvider()

// Kept outside the chat session so context sent before the first message (or after a clear) isn't lost
let latestAgentContext: AgentDeviceContext = { device: null, diagnostics: [] }

function listCurrentDevices(): Device[] {
  if (settings.demoMode) {
    return demoDiagnosticProvider.listDevices()
  }
  
  // Combine iOS and Android devices
  const iosDevices = getDeviceMonitor().getDevices()
  const androidDevices = getAndroidDeviceMonitor().getDevices()
  return [...iosDevices, ...androidDevices]
}

async function loadDeviceInfo(
  deviceId: string
): Promise<{ device: Device; diagnostics: DiagnosticResult[] } | null> {
  const device = listCurrentDevices().find(d => d.id === deviceId)
  if (!device) return null

  if (!settings.demoMode && device.connectionStatus === 'connected-untrusted') {
    return { device, diagnostics: [] }
  }

  let diagnostics: DiagnosticResult[]
  
  if (settings.demoMode) {
    diagnostics = demoDiagnosticProvider.getDiagnostics()
  } else if (device.type === 'android') {
    diagnostics = await androidDiagnosticProvider.getDiagnostics(deviceId)
  } else {
    diagnostics = await iosDiagnosticProvider.getDiagnostics(deviceId)
  }

  return {
    device,
    diagnostics: diagnostics.filter(d =>
      safeValidate(DiagnosticResultSchema, d, 'diagnostic') !== null
    )
  }
}

async function resolveAgentContext(): Promise<AgentDeviceContext> {
  if (latestAgentContext.device) return latestAgentContext

  const [device] = listCurrentDevices()
  if (!device) return latestAgentContext

  const info = await loadDeviceInfo(device.id)
  if (info) {
    latestAgentContext = { ...latestAgentContext, ...info }
  }
  return latestAgentContext
}

/**
 * Get a configured AI analysis engine based on current settings.
 * Returns null if AI is not configured.
 */
function getAIAnalysisEngine(): AIAnalysisEngine | null {
  const secureStore = getSecureStore()
  const llmSettings = secureStore.getLLMSettings()

  if (llmSettings.provider === 'none') {
    return null
  }

  if (llmSettings.provider === 'openai') {
    const apiKey = secureStore.getApiKey('openai')
    if (!apiKey) {
      return null
    }
    return new AIAnalysisEngine({
      provider: 'openai',
      apiKey,
      openaiBaseUrl: llmSettings.openaiBaseUrl
    })
  }

  if (llmSettings.provider === 'ollama') {
    return new AIAnalysisEngine({
      provider: 'ollama',
      ollamaEndpoint: llmSettings.ollamaEndpoint
    })
  }

  return null
}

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
    console.log('[IPC] listDevices called, demoMode:', settings.demoMode)
    if (settings.demoMode) {
      const devices = demoDiagnosticProvider.listDevices()
      console.log('[IPC] Returning demo devices:', devices.length)
      return devices
    }
    // Combine iOS and Android devices
    const iosMonitor = getDeviceMonitor()
    const androidMonitor = getAndroidDeviceMonitor()
    const iosDevices = iosMonitor.getDevices()
    const androidDevices = androidMonitor.getDevices()
    const devices = [...iosDevices, ...androidDevices]
    console.log('[IPC] Returning real devices:', devices.length, '(iOS:', iosDevices.length, ', Android:', androidDevices.length, ')')
    return devices
  })

  // Get device info
  ipcMain.handle(IPC_CHANNELS.DIAGNOSTICS_GET_DEVICE_INFO, async (_event, deviceId: unknown) => {
    // Validate deviceId parameter
    const validatedDeviceId = safeValidate(DeviceIdSchema, deviceId, 'deviceId')
    if (validatedDeviceId === null) {
      console.warn('Invalid deviceId received in getDeviceInfo')
      return null
    }

    return loadDeviceInfo(validatedDeviceId)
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

  // ========================================================================
  // Phase 2: Secure API Key Settings Handlers
  // ========================================================================

  const secureStore = getSecureStore()

  // Get API key status (returns boolean, not actual key - for security)
  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET_API_KEY, async (_event, provider: unknown) => {
    const validatedProvider = safeValidate(ApiKeyProviderSchema, provider, 'apiKeyProvider')
    if (validatedProvider === null) {
      console.warn('Invalid API key provider received')
      return false
    }
    return secureStore.hasApiKey(validatedProvider)
  })

  // Set API key
  ipcMain.handle(IPC_CHANNELS.SETTINGS_SET_API_KEY, async (_event, provider: unknown, key: unknown) => {
    const validatedProvider = safeValidate(ApiKeyProviderSchema, provider, 'apiKeyProvider')
    const validatedKey = safeValidate(z.string().min(1), key, 'apiKey')
    
    if (validatedProvider === null || validatedKey === null) {
      console.warn('Invalid API key data received')
      return
    }
    
    // Never log the actual key
    console.log(`[Settings] API key set for provider: ${validatedProvider}`)
    secureStore.setApiKey(validatedProvider, validatedKey)
  })

  // Clear API key
  ipcMain.handle(IPC_CHANNELS.SETTINGS_CLEAR_API_KEY, async (_event, provider: unknown) => {
    const validatedProvider = safeValidate(ApiKeyProviderSchema, provider, 'apiKeyProvider')
    if (validatedProvider === null) {
      console.warn('Invalid API key provider received')
      return
    }
    console.log(`[Settings] API key cleared for provider: ${validatedProvider}`)
    secureStore.clearApiKey(validatedProvider)
  })

  // Get LLM settings (safe for renderer - no raw API keys)
  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET_LLM_SETTINGS, async () => {
    return secureStore.getLLMSettings()
  })

  // Set LLM provider
  ipcMain.handle(IPC_CHANNELS.SETTINGS_SET_LLM_PROVIDER, async (_event, provider: unknown) => {
    const validatedProvider = safeValidate(LLMProviderSchema, provider, 'llmProvider')
    if (validatedProvider === null) {
      console.warn('Invalid LLM provider received')
      return
    }
    console.log(`[Settings] LLM provider set to: ${validatedProvider}`)
    secureStore.setLLMProvider(validatedProvider)
  })

  // Get Ollama endpoint
  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET_OLLAMA_ENDPOINT, async () => {
    return secureStore.getOllamaEndpoint()
  })

  // Set Ollama endpoint
  ipcMain.handle(IPC_CHANNELS.SETTINGS_SET_OLLAMA_ENDPOINT, async (_event, url: unknown) => {
    const validatedUrl = safeValidate(z.string().url(), url, 'ollamaEndpoint')
    if (validatedUrl === null) {
      console.warn('Invalid Ollama endpoint URL received')
      return
    }
    console.log(`[Settings] Ollama endpoint set to: ${validatedUrl}`)
    secureStore.setOllamaEndpoint(validatedUrl)
  })

  // ========================================================================
  // Phase 2: Screenshot Analysis Handlers (placeholder - AI in FEAT-003)
  // ========================================================================

  // Upload screenshot (stores base64 image temporarily)
  ipcMain.handle(IPC_CHANNELS.UPLOAD_SCREENSHOT, async (_event, imageBase64: unknown, type: unknown) => {
    const validatedImage = safeValidate(z.string().min(1), imageBase64, 'imageBase64')
    const validatedType = safeValidate(z.enum(['battery', 'parts']), type, 'screenshotType')
    
    if (validatedImage === null || validatedType === null) {
      return { success: false, error: 'Invalid image data or type' }
    }
    
    // Validate base64 format (should start with data:image/)
    if (!validatedImage.startsWith('data:image/')) {
      return { success: false, error: 'Invalid image format. Expected base64 data URI.' }
    }
    
    // Generate unique ID for this upload
    const imageId = `${validatedType}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
    
    console.log(`[Screenshot] Uploaded ${validatedType} screenshot, id: ${imageId}`)
    
    return { success: true, imageId }
  })

  // Analyze battery screenshot (placeholder - actual AI in FEAT-003)
  ipcMain.handle(IPC_CHANNELS.ANALYZE_BATTERY_SCREENSHOT, async (_event, imageBase64: unknown) => {
    const validatedImage = safeValidate(z.string().min(1), imageBase64, 'imageBase64')
    
    if (validatedImage === null) {
      return { success: false, pending: false, message: 'Invalid image data' }
    }
    
    // Check if AI is configured
    const llmSettings = secureStore.getLLMSettings()
    if (llmSettings.provider === 'none') {
      return {
        success: true,
        pending: true,
        message: 'Screenshot received. Configure AI settings to enable analysis.'
      }
    }

    try {
      const engine = getAIAnalysisEngine()
      if (!engine) {
        return {
          success: true,
          pending: true,
          message: 'Screenshot received. AI analysis engine not available - check API key settings.'
        }
      }

      const analysis = await engine.analyzeBatteryScreenshot(validatedImage)
      return {
        success: true,
        pending: false,
        message: 'Analysis complete',
        data: analysis
      }
    } catch (error) {
      console.error('[Screenshot] Battery analysis error:', error)
      return {
        success: false,
        pending: false,
        message: error instanceof Error ? error.message : 'Analysis failed'
      }
    }
  })

  // Analyze parts/service screenshot (placeholder - actual AI in FEAT-003)
  ipcMain.handle(IPC_CHANNELS.ANALYZE_PARTS_SCREENSHOT, async (_event, imageBase64: unknown) => {
    const validatedImage = safeValidate(z.string().min(1), imageBase64, 'imageBase64')
    
    if (validatedImage === null) {
      return { success: false, pending: false, message: 'Invalid image data' }
    }
    
    // Check if AI is configured
    const llmSettings = secureStore.getLLMSettings()
    if (llmSettings.provider === 'none') {
      return {
        success: true,
        pending: true,
        message: 'Screenshot received. Configure AI settings to enable analysis.'
      }
    }

    try {
      const engine = getAIAnalysisEngine()
      if (!engine) {
        return {
          success: true,
          pending: true,
          message: 'Screenshot received. AI analysis engine not available - check API key settings.'
        }
      }

      const analysis = await engine.analyzePartsScreenshot(validatedImage)
      return {
        success: true,
        pending: false,
        message: 'Analysis complete',
        data: analysis
      }
    } catch (error) {
      console.error('[Screenshot] Parts analysis error:', error)
      return {
        success: false,
        pending: false,
        message: error instanceof Error ? error.message : 'Analysis failed'
      }
    }
  })

  // ========================================================================
  // Phase 2: AI Analysis Handlers (FEAT-003)
  // ========================================================================

  // AI analyze image
  ipcMain.handle(IPC_CHANNELS.AI_ANALYZE_IMAGE, async (_event, type: unknown, imageBase64: unknown) => {
    const validatedType = safeValidate(z.enum(['battery', 'parts', 'physical']), type, 'imageType')
    const validatedImage = safeValidate(z.string().min(1), imageBase64, 'imageBase64')

    if (validatedType === null || validatedImage === null) {
      return { success: false, error: 'Invalid parameters' }
    }

    try {
      const engine = getAIAnalysisEngine()
      if (!engine) {
        return { success: false, error: 'AI not configured. Please set up API key in Settings.' }
      }

      let data: unknown
      switch (validatedType) {
        case 'battery':
          data = await engine.analyzeBatteryScreenshot(validatedImage)
          break
        case 'parts':
          data = await engine.analyzePartsScreenshot(validatedImage)
          break
        case 'physical':
          data = await engine.analyzePhysicalCondition([validatedImage])
          break
      }

      return { success: true, data }
    } catch (error) {
      console.error('[AI] Image analysis error:', error)
      return { success: false, error: error instanceof Error ? error.message : 'Analysis failed' }
    }
  })

  // AI analyze full inspection
  ipcMain.handle(IPC_CHANNELS.AI_ANALYZE_INSPECTION, async (_event, data: unknown) => {
    const validatedData = safeValidate(
      z.object({
        diagnostics: z.array(DiagnosticResultSchema),
        batteryData: BatteryHealthDataSchema.optional(),
        partsHistory: PartsServiceHistorySchema.optional(),
        physicalCondition: PhysicalConditionAnalysisSchema.optional()
      }),
      data,
      'inspectionData'
    )

    if (validatedData === null) {
      return { success: false, error: 'Invalid inspection data' }
    }

    try {
      const engine = getAIAnalysisEngine()
      if (!engine) {
        return { success: false, error: 'AI not configured. Please set up API key in Settings.' }
      }

      const analysis = await engine.analyzeFullInspection(
        validatedData.diagnostics,
        validatedData.batteryData,
        validatedData.partsHistory,
        validatedData.physicalCondition
      )

      return { success: true, data: analysis }
    } catch (error) {
      console.error('[AI] Inspection analysis error:', error)
      return { success: false, error: error instanceof Error ? error.message : 'Analysis failed' }
    }
  })

  // AI get status
  ipcMain.handle(IPC_CHANNELS.AI_GET_STATUS, async () => {
    const llmSettings = secureStore.getLLMSettings()
    
    let connectionStatus: 'connected' | 'disconnected' | 'error' | 'unconfigured' = 'unconfigured'
    
    if (llmSettings.provider === 'none') {
      connectionStatus = 'unconfigured'
    } else if (llmSettings.provider === 'openai' && llmSettings.hasOpenAIKey) {
      connectionStatus = 'connected'
    } else if (llmSettings.provider === 'ollama') {
      // Could test Ollama connection here, but for now just check if endpoint is set
      connectionStatus = 'connected'
    } else {
      connectionStatus = 'disconnected'
    }

    return {
      configured: llmSettings.provider !== 'none' && (llmSettings.hasOpenAIKey || llmSettings.provider === 'ollama'),
      provider: llmSettings.provider,
      connectionStatus
    }
  })

  // ========================================================================
  // Phase 2: Security Verification, Marketplace Analysis, Decision Engine (FEAT-004)
  // ========================================================================

  // Security get status (iPhone or Android)
  ipcMain.handle(IPC_CHANNELS.SECURITY_GET_STATUS, async (_event, deviceId: unknown) => {
    const validatedDeviceId = safeValidate(z.string().min(1), deviceId, 'deviceId')
    if (validatedDeviceId === null) {
      console.warn('Invalid deviceId received in getSecurityStatus')
      const { createDefaultSecurityVerification } = await import('../shared/types/security')
      return { platform: 'ios' as const, data: createDefaultSecurityVerification() }
    }

    const device = listCurrentDevices().find(d => d.id === validatedDeviceId)
    const isAndroid = device?.type === 'android'

    if (settings.demoMode) {
      if (isAndroid) {
        const { getDemoAndroidSecurityStatus } = await import('./diagnostics/android/security-verification')
        return { platform: 'android' as const, data: getDemoAndroidSecurityStatus() }
      }
      const { getDemoSecurityStatus } = await import('./diagnostics/ios/security-verification')
      return { platform: 'ios' as const, data: getDemoSecurityStatus() }
    }

    if (isAndroid) {
      const { getAndroidSecurityStatus } = await import('./diagnostics/android/security-verification')
      return { platform: 'android' as const, data: await getAndroidSecurityStatus(validatedDeviceId) }
    }

    const { getSecurityStatus } = await import('./diagnostics/ios/security-verification')
    return { platform: 'ios' as const, data: await getSecurityStatus(validatedDeviceId) }
  })

  ipcMain.handle(IPC_CHANNELS.CONNECTION_GET_STATUS, async () => {
    const { getTunnelManager } = await import('./diagnostics/ios/tunnel-manager')
    return getTunnelManager().getStatus()
  })

  // Marketplace analyze listing
  ipcMain.handle(IPC_CHANNELS.MARKETPLACE_ANALYZE_LISTING, async (_event, listing: unknown, inspection: unknown) => {
    const { MarketplaceListingSchema, InspectionDataSchema } = await import('../shared/schemas')
    
    const validatedListing = safeValidate(MarketplaceListingSchema, listing, 'listing')
    const validatedInspection = safeValidate(InspectionDataSchema, inspection, 'inspection')

    if (validatedListing === null || validatedInspection === null) {
      console.warn('Invalid data received in analyzeMarketplaceListing')
      return {
        discrepancies: [],
        hasCriticalDiscrepancies: false,
        hasWarningDiscrepancies: false,
        matchedFields: [],
        unverifiableFields: ['Unable to analyze - invalid data']
      }
    }

    const { analyzeListingDiscrepancies } = await import('./marketplace/listing-analyzer')
    return analyzeListingDiscrepancies(validatedListing, validatedInspection)
  })

  // Decision evaluate
  ipcMain.handle(IPC_CHANNELS.DECISION_EVALUATE, async (_event, inspectionData: unknown) => {
    const { InspectionDataSchema } = await import('../shared/schemas')
    
    const validatedData = safeValidate(InspectionDataSchema, inspectionData, 'inspectionData')

    if (validatedData === null) {
      console.warn('Invalid data received in evaluatePurchaseDecision')
      const { DecisionEngine } = await import('./decision/rules-engine')
      const { createDefaultInspectionData } = await import('../shared/types/decision')
      const engine = new DecisionEngine()
      return engine.evaluate(createDefaultInspectionData())
    }

    const { DecisionEngine } = await import('./decision/rules-engine')
    const engine = new DecisionEngine()
    return engine.evaluate(validatedData)
  })

  // ========================================================================
  // Phase 2: Report Generation Handlers (FEAT-005)
  // ========================================================================

  // Generate report
  ipcMain.handle(IPC_CHANNELS.REPORT_GENERATE, async (_event, input: unknown) => {
    const { ReportGenerator } = await import('./report/report-generator')
    
    // Basic validation - in production would use a proper schema
    if (!input || typeof input !== 'object') {
      console.warn('Invalid input received in generateReport')
      throw new Error('Invalid report generation input')
    }

    const generator = new ReportGenerator()
    return generator.generateReport(input as Parameters<typeof generator.generateReport>[0])
  })

  // Export report to JSON
  ipcMain.handle(IPC_CHANNELS.REPORT_EXPORT, async (_event, report: unknown) => {
    const { ReportGenerator } = await import('./report/report-generator')
    
    // Basic validation
    if (!report || typeof report !== 'object') {
      console.warn('Invalid report received in exportReport')
      throw new Error('Invalid report for export')
    }

    const generator = new ReportGenerator()
    return generator.exportToJson(report as Parameters<typeof generator.exportToJson>[0])
  })

  // Export report to PDF
  ipcMain.handle(IPC_CHANNELS.REPORT_EXPORT_PDF, async (_event, report: unknown, valuation: unknown) => {
    const { generatePDFBuffer } = await import('./report/pdf-generator')
    
    if (!report || typeof report !== 'object') {
      console.warn('Invalid report received in exportReportPDF')
      throw new Error('Invalid report for PDF export')
    }

    const buffer = await generatePDFBuffer(
      report as Parameters<typeof generatePDFBuffer>[0],
      { 
        includeValuation: !!valuation,
        valuation: valuation as NonNullable<Parameters<typeof generatePDFBuffer>[1]>['valuation']
      }
    )
    return new Uint8Array(buffer)
  })

  // ========================================================================
  // Phase 4: Valuation Handlers
  // ========================================================================

  // Calculate valuation
  ipcMain.handle(IPC_CHANNELS.VALUATION_CALCULATE, async (_event, input: unknown) => {
    const { calculateValuation } = await import('./valuation/valuation-engine')
    const schema = z.object({
      model: z.string().trim().min(1).max(80),
      storageGb: z.number().int().positive().max(4096).nullable(),
      batteryHealth: z.number().min(0).max(100).nullable(),
      cycleCount: z.number().int().min(0).max(10000).nullable(),
      physicalCondition: z.enum(['excellent', 'good', 'fair', 'poor']),
      hasOriginalParts: z.boolean(),
      hasRepairHistory: z.boolean(),
      includedAccessories: z.object({
        originalBox: z.boolean(),
        charger: z.boolean(),
        cable: z.boolean(),
        earphones: z.boolean()
      }),
      warrantyStatus: z.enum(['active', 'expired', 'unknown']),
      carrierLocked: z.boolean(),
      isLocked: z.boolean()
    })

    const validated = safeValidate(schema, input, 'valuationInput')
    if (validated === null) {
      console.warn('Invalid input received in calculateValuation')
      throw new Error('Invalid valuation input')
    }

    return calculateValuation(validated)
  })

  // Compare asking price
  ipcMain.handle(IPC_CHANNELS.VALUATION_COMPARE, async (_event, askingPrice: unknown, valuation: unknown) => {
    const { compareAskingPrice } = await import('./valuation/valuation-engine')
    
    if (typeof askingPrice !== 'number' || !valuation || typeof valuation !== 'object') {
      console.warn('Invalid data received in compareAskingPrice')
      throw new Error('Invalid comparison data')
    }

    return compareAskingPrice(askingPrice, valuation as Parameters<typeof compareAskingPrice>[1])
  })

  // IMEI Validation handlers
  ipcMain.handle(IPC_CHANNELS.IMEI_VALIDATE, async (_event, imei: unknown) => {
    const { validateIMEI } = await import('./imei/imei-validator')
    
    if (typeof imei !== 'string') {
      throw new Error('Invalid IMEI')
    }
    
    return validateIMEI(imei)
  })

  ipcMain.handle(IPC_CHANNELS.IMEI_GET_BLACKLIST_SERVICES, async (_event, region?: unknown) => {
    const { getBlacklistServices, getBlacklistServicesByRegion } = await import('./imei/imei-validator')
    
    if (typeof region === 'string' && region.length > 0) {
      return getBlacklistServicesByRegion(region)
    }
    
    return getBlacklistServices()
  })

  // Agent Chat handlers
  const AGENT_SESSION_ID = 'main-agent-session'

  ipcMain.handle(IPC_CHANNELS.AGENT_SEND_MESSAGE, async (event, message: unknown) => {
    const validatedMessage = safeValidate(z.string().min(1), message, 'agentMessage')
    if (!validatedMessage) {
      return { success: false, error: 'Invalid message' }
    }

    const secureStore = getSecureStore()
    const llmSettings = secureStore.getLLMSettings()

    if (llmSettings.provider === 'none') {
      return { success: false, error: 'AI is not configured. Please set up an API key in Settings.' }
    }

    try {
      const apiKey = secureStore.getApiKey(llmSettings.provider as 'openai' | 'ollama')
      const isNewSession = !getChatSession(AGENT_SESSION_ID)
      const session = getOrCreateChatSession(AGENT_SESSION_ID, {
        provider: llmSettings.provider,
        apiKey,
        ollamaEndpoint: llmSettings.ollamaEndpoint,
        openaiBaseUrl: llmSettings.openaiBaseUrl
      })

      if (isNewSession) {
        session.loadHistory(await loadMessages(AGENT_SESSION_ID))
      }

      const context = await resolveAgentContext()
      session.updateDeviceContext(context)

      const executeTool = createAgentToolExecutor({
        getDevice: async () => listCurrentDevices()[0] ?? null,
        isDemoMode: () => settings.demoMode,
        onProgress: label => {
          if (!event.sender.isDestroyed()) {
            event.sender.send(IPC_CHANNELS.AGENT_PROGRESS, label)
          }
        },
        onInspectionComplete: report => session.setLatestInspection(report),
        getLatestInspection: () => session.getLatestInspection()
      })
      const response = await session.sendMessage(validatedMessage, executeTool)

      // Persist the user message and the reply (the last two history entries)
      await saveMessages(AGENT_SESSION_ID, session.getHistory().slice(-2), context.device?.id)

      return { success: true, message: response }
    } catch (error) {
      console.error('[Agent] Error sending message:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to get AI response' 
      }
    }
  })

  ipcMain.handle(IPC_CHANNELS.LOCATION_GET, async () => getUserLocation())

  ipcMain.handle(IPC_CHANNELS.AGENT_GET_HISTORY, async () => {
    const session = getChatSession(AGENT_SESSION_ID)
    return session ? session.getHistory() : await loadMessages(AGENT_SESSION_ID)
  })

  ipcMain.handle(IPC_CHANNELS.AGENT_CLEAR_HISTORY, async () => {
    clearChatSession(AGENT_SESSION_ID)
    await clearMessages(AGENT_SESSION_ID)
  })

  ipcMain.handle(IPC_CHANNELS.AGENT_UPDATE_CONTEXT, async (_event, context: unknown) => {
    if (!context || typeof context !== 'object') return
    latestAgentContext = context as AgentDeviceContext
    getChatSession(AGENT_SESSION_ID)?.updateDeviceContext(latestAgentContext)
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

  // Set up Android device monitor events
  const androidMonitor = getAndroidDeviceMonitor()

  androidMonitor.on('device-connected', (device: Device) => {
    if (settings.demoMode) return
    const windows = BrowserWindow.getAllWindows()
    windows.forEach(w => {
      w.webContents.send(IPC_CHANNELS.DEVICE_CONNECTED, device)
    })
  })

  androidMonitor.on('device-disconnected', (deviceId: string) => {
    if (settings.demoMode) return
    const windows = BrowserWindow.getAllWindows()
    windows.forEach(w => {
      w.webContents.send(IPC_CHANNELS.DEVICE_DISCONNECTED, deviceId)
    })
  })

  androidMonitor.on('device-trust-changed', (device: Device) => {
    if (settings.demoMode) return
    const windows = BrowserWindow.getAllWindows()
    windows.forEach(w => {
      w.webContents.send(IPC_CHANNELS.DEVICE_TRUST_CHANGED, device)
    })
  })
}
