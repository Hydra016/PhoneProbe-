import { z } from 'zod'

// ============================================================================
// Device Schemas
// ============================================================================

export const DeviceTypeSchema = z.enum(['ios', 'android', 'unknown'])

export const ConnectionStatusSchema = z.enum([
  'disconnected',
  'connected',
  'connected-untrusted'
])

export const DeviceSchema = z.object({
  id: z.string().min(1),
  type: DeviceTypeSchema,
  name: z.string(),
  model: z.string(),
  marketingName: z.string(),
  connectionStatus: ConnectionStatusSchema,
  serialNumber: z.string().optional(),
  osVersion: z.string().optional()
})

export const DeviceConnectionEventSchema = z.object({
  type: z.enum(['connected', 'disconnected', 'trust-changed']),
  device: DeviceSchema.optional(),
  deviceId: z.string().optional()
})

// ============================================================================
// Diagnostic Schemas
// ============================================================================

export const DiagnosticStatusSchema = z.enum([
  'PASS',
  'FAIL',
  'WARNING',
  'UNKNOWN',
  'UNSUPPORTED',
  'MANUAL_CHECK_REQUIRED'
])

export const EvidenceSourceSchema = z.enum([
  'USB_DIAGNOSTIC',
  'SYSTEM_QUERY',
  'USER_INPUT',
  'DEMO_SIMULATED'
])

export const ConfidenceSchema = z.enum(['HIGH', 'MEDIUM', 'LOW'])

export const DiagnosticResultSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
  status: DiagnosticStatusSchema,
  evidenceSource: EvidenceSourceSchema,
  timestamp: z.number().int().positive(),
  confidence: ConfidenceSchema,
  rawOutput: z.string().optional()
})

export const DiagnosticCategorySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  results: z.array(DiagnosticResultSchema)
})

export const DiagnosticReportSchema = z.object({
  deviceId: z.string().min(1),
  categories: z.array(DiagnosticCategorySchema),
  createdAt: z.number().int().positive(),
  updatedAt: z.number().int().positive()
})

// ============================================================================
// IPC Payload Schemas
// ============================================================================

export const DependencyStatusSchema = z.object({
  tool: z.string().min(1),
  installed: z.boolean(),
  path: z.string().optional()
})

export const DependencyCheckResultSchema = z.object({
  allInstalled: z.boolean(),
  tools: z.array(DependencyStatusSchema),
  homebrewInstalled: z.boolean()
})

export const InstallInstructionsSchema = z.object({
  platform: z.string().min(1),
  steps: z.array(z.string()),
  command: z.string().optional()
})

export const ThemeSchema = z.enum(['light', 'dark', 'system'])

export const SettingsDataSchema = z.object({
  theme: ThemeSchema,
  demoMode: z.boolean()
})

export const PartialSettingsDataSchema = SettingsDataSchema.partial()

export const DeviceInfoResultSchema = z.object({
  device: DeviceSchema,
  diagnostics: z.array(DiagnosticResultSchema)
})

export const DemoStateSchema = z.object({
  enabled: z.boolean()
})

// ============================================================================
// Parsed Data Schemas (for external data like ideviceinfo output)
// ============================================================================

// Helper for fields that can be parsed as string or number
const StringOrNumberSchema = z.union([z.string(), z.number()])

export const IdeviceInfoDataSchema = z.object({
  ActivationState: z.string().optional(),
  BasebandVersion: z.string().optional(),
  BluetoothAddress: z.string().optional(),
  BuildVersion: z.string().optional(),
  DeviceClass: z.string().optional(),
  DeviceColor: StringOrNumberSchema.optional(), // Can be parsed as number by parser
  DeviceName: z.string().optional(),
  HardwareModel: z.string().optional(),
  InternationalMobileEquipmentIdentity: z.string().optional(),
  InternationalMobileEquipmentIdentity2: z.string().optional(),
  ModelNumber: z.string().optional(),
  PhoneNumber: z.string().optional(),
  ProductType: z.string().optional(),
  ProductVersion: StringOrNumberSchema.optional(), // e.g., "17.0" may be parsed as 17
  SerialNumber: z.string().optional(),
  SIMStatus: z.string().optional(),
  TelephonyCapability: z.boolean().optional(),
  TimeZone: z.string().optional(),
  UniqueDeviceID: z.string().optional(),
  WiFiAddress: z.string().optional(),
  // Battery info
  BatteryCurrentCapacity: z.number().optional(),
  BatteryIsCharging: z.boolean().optional(),
  ExternalPowerConnected: z.boolean().optional(),
  // Storage info
  TotalDataCapacity: z.number().optional(),
  TotalDataAvailable: z.number().optional(),
  TotalDiskCapacity: z.number().optional(),
  TotalSystemCapacity: z.number().optional(),
  TotalSystemAvailable: z.number().optional()
}).passthrough() // Allow additional unknown properties

// ============================================================================
// Phase 2: LLM & AI Schemas
// ============================================================================

export const LLMProviderSchema = z.enum(['openai', 'ollama', 'none'])

export const LLMSettingsSchema = z.object({
  provider: LLMProviderSchema,
  ollamaEndpoint: z.string().url().optional()
})

export const LLMSettingsResponseSchema = z.object({
  provider: LLMProviderSchema,
  ollamaEndpoint: z.string(),
  hasOpenAIKey: z.boolean(),
  hasOllamaKey: z.boolean()
})

// ============================================================================
// Phase 2: Battery Health Data Schema
// ============================================================================

export const BatteryHealthDataSchema = z.object({
  maximumCapacity: z.number().min(0).max(100).optional(),
  cycleCount: z.number().int().min(0).optional(),
  batteryLevel: z.number().min(0).max(100).optional(),
  isCharging: z.boolean().optional(),
  designCapacity: z.number().int().min(0).optional(),
  currentCapacity: z.number().int().min(0).optional(),
  temperature: z.number().optional(),
  voltage: z.number().optional(),
  manufactureDate: z.string().optional(),
  firstUseDate: z.string().optional()
})

// ============================================================================
// Phase 2: Parts & Service History Schemas
// ============================================================================

export const ComponentStatusSchema = z.enum([
  'genuine',
  'genuine_replacement',
  'previously_used_genuine',
  'unknown',
  'repair_incomplete',
  'potential_inconsistency',
  'not_verified',
  'not_supported'
])

export const PartsServiceHistorySchema = z.object({
  battery: ComponentStatusSchema.optional(),
  display: ComponentStatusSchema.optional(),
  camera: ComponentStatusSchema.optional(),
  wirelessCharging: ComponentStatusSchema.optional(),
  faceId: ComponentStatusSchema.optional(),
  touchId: ComponentStatusSchema.optional(),
  speaker: ComponentStatusSchema.optional(),
  microphone: ComponentStatusSchema.optional(),
  rearCamera: ComponentStatusSchema.optional(),
  frontCamera: ComponentStatusSchema.optional(),
  haptics: ComponentStatusSchema.optional()
})

// ============================================================================
// Phase 2: Purchase Recommendation & Inspection Report Schemas
// ============================================================================

export const PurchaseRecommendationSchema = z.enum([
  'BUY',
  'BUY_IF_DISCOUNTED',
  'FURTHER_VERIFICATION_REQUIRED',
  'DO_NOT_BUY'
])

export const ScoreBreakdownSchema = z.object({
  category: z.string(),
  score: z.number().min(0).max(100),
  weight: z.number().min(0).max(1),
  findings: z.array(z.string())
})

export const InspectionReportSchema = z.object({
  deviceId: z.string().min(1),
  overallScore: z.number().min(0).max(100),
  recommendation: PurchaseRecommendationSchema,
  confidence: ConfidenceSchema,
  scoreBreakdown: z.array(ScoreBreakdownSchema),
  redFlags: z.array(z.string()),
  positiveNotes: z.array(z.string()),
  aiInterpretations: z.array(z.string()).optional(),
  measuredFacts: z.array(z.string()),
  createdAt: z.number().int().positive(),
  deviceSummary: z.object({
    model: z.string(),
    osVersion: z.string().optional(),
    storageCapacity: z.string().optional(),
    batteryHealth: z.string().optional()
  })
})

// ============================================================================
// Phase 2: API Key Provider Schema
// ============================================================================

export const ApiKeyProviderSchema = z.enum(['openai', 'ollama'])

// ============================================================================
// Type Exports (inferred from schemas)
// ============================================================================

export type DeviceTypeZ = z.infer<typeof DeviceTypeSchema>
export type ConnectionStatusZ = z.infer<typeof ConnectionStatusSchema>
export type DeviceZ = z.infer<typeof DeviceSchema>
export type DeviceConnectionEventZ = z.infer<typeof DeviceConnectionEventSchema>
export type DiagnosticStatusZ = z.infer<typeof DiagnosticStatusSchema>
export type EvidenceSourceZ = z.infer<typeof EvidenceSourceSchema>
export type ConfidenceZ = z.infer<typeof ConfidenceSchema>
export type DiagnosticResultZ = z.infer<typeof DiagnosticResultSchema>
export type DiagnosticCategoryZ = z.infer<typeof DiagnosticCategorySchema>
export type DiagnosticReportZ = z.infer<typeof DiagnosticReportSchema>
export type DependencyStatusZ = z.infer<typeof DependencyStatusSchema>
export type DependencyCheckResultZ = z.infer<typeof DependencyCheckResultSchema>
export type InstallInstructionsZ = z.infer<typeof InstallInstructionsSchema>
export type SettingsDataZ = z.infer<typeof SettingsDataSchema>
export type DeviceInfoResultZ = z.infer<typeof DeviceInfoResultSchema>
export type DemoStateZ = z.infer<typeof DemoStateSchema>
export type IdeviceInfoDataZ = z.infer<typeof IdeviceInfoDataSchema>

// Phase 2 type exports
export type LLMProviderZ = z.infer<typeof LLMProviderSchema>
export type LLMSettingsZ = z.infer<typeof LLMSettingsSchema>
export type LLMSettingsResponseZ = z.infer<typeof LLMSettingsResponseSchema>
export type BatteryHealthDataZ = z.infer<typeof BatteryHealthDataSchema>
export type ComponentStatusZ = z.infer<typeof ComponentStatusSchema>
export type PartsServiceHistoryZ = z.infer<typeof PartsServiceHistorySchema>
export type PurchaseRecommendationZ = z.infer<typeof PurchaseRecommendationSchema>
export type ScoreBreakdownZ = z.infer<typeof ScoreBreakdownSchema>
export type InspectionReportZ = z.infer<typeof InspectionReportSchema>
export type ApiKeyProviderZ = z.infer<typeof ApiKeyProviderSchema>

// ============================================================================
// Validation Utilities
// ============================================================================

/**
 * Validate and parse data with a Zod schema, returning the parsed data or null on failure.
 * Logs validation errors for debugging.
 */
export function safeValidate<T>(
  schema: z.ZodType<T>,
  data: unknown,
  context?: string
): T | null {
  const result = schema.safeParse(data)
  if (result.success) {
    return result.data
  }
  console.warn(
    `Validation failed${context ? ` (${context})` : ''}:`,
    result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join(', ')
  )
  return null
}

/**
 * Validate and parse data, throwing on failure (use for internal data that must be valid).
 */
export function strictValidate<T>(
  schema: z.ZodType<T>,
  data: unknown,
  context?: string
): T {
  try {
    return schema.parse(data)
  } catch (error) {
    if (error instanceof z.ZodError) {
      const messages = error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join(', ')
      throw new Error(`Validation error${context ? ` (${context})` : ''}: ${messages}`)
    }
    throw error
  }
}
