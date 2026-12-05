import { LLMClient, type LLMProvider } from './llm-client'
import { redactSensitiveData } from './redaction'
import { TECHNICIAN_SYSTEM_PROMPT } from './prompts/technician-system-prompt'
import { BATTERY_SCREENSHOT_PROMPT } from './prompts/battery-screenshot-prompt'
import { PARTS_SCREENSHOT_PROMPT } from './prompts/parts-screenshot-prompt'
import { PHYSICAL_CONDITION_PROMPT } from './prompts/physical-condition-prompt'
import { FULL_INSPECTION_PROMPT } from './prompts/full-inspection-prompt'
import {
  safeValidate,
  BatteryScreenshotAnalysisSchema,
  PartsScreenshotAnalysisSchema,
  PhysicalConditionAnalysisSchema,
  AIInspectionAnalysisSchema,
  type BatteryScreenshotAnalysisZ,
  type PartsScreenshotAnalysisZ,
  type PhysicalConditionAnalysisZ,
  type AIInspectionAnalysisZ,
  type DiagnosticResultZ,
  type BatteryHealthDataZ,
  type PartsServiceHistoryZ
} from '../../shared/schemas'

export interface AnalysisEngineConfig {
  provider: LLMProvider
  apiKey?: string
  ollamaEndpoint?: string
  openaiBaseUrl?: string
}

/**
 * AIAnalysisEngine provides high-level methods for analyzing device data
 * using the configured LLM provider. All text is redacted before sending.
 */
export class AIAnalysisEngine {
  private client: LLMClient

  constructor(config: AnalysisEngineConfig) {
    this.client = new LLMClient(config)
  }

  /**
   * Check if the analysis engine is properly configured.
   */
  isConfigured(): boolean {
    return this.client.isConfigured()
  }

  /**
   * Analyze a battery health screenshot and extract structured data.
   */
  async analyzeBatteryScreenshot(imageBase64: string): Promise<BatteryScreenshotAnalysisZ> {
    const systemPrompt = `${TECHNICIAN_SYSTEM_PROMPT}\n\n${BATTERY_SCREENSHOT_PROMPT}`
    const userPrompt = 'Please analyze this Battery Health screenshot and extract the data in the requested JSON format.'

    const response = await this.client.analyzeImage(systemPrompt, imageBase64, userPrompt)
    const parsed = this.parseJSONResponse(response)
    
    const validated = safeValidate(BatteryScreenshotAnalysisSchema, parsed, 'BatteryScreenshotAnalysis')
    if (!validated) {
      // Return a default structure if parsing fails
      return this.getDefaultBatteryAnalysis(response)
    }

    return validated
  }

  /**
   * Analyze a Parts & Service History screenshot and extract component data.
   */
  async analyzePartsScreenshot(imageBase64: string): Promise<PartsScreenshotAnalysisZ> {
    const systemPrompt = `${TECHNICIAN_SYSTEM_PROMPT}\n\n${PARTS_SCREENSHOT_PROMPT}`
    const userPrompt = 'Please analyze this Parts and Service History screenshot and extract the component data in the requested JSON format.'

    const response = await this.client.analyzeImage(systemPrompt, imageBase64, userPrompt)
    const parsed = this.parseJSONResponse(response)
    
    const validated = safeValidate(PartsScreenshotAnalysisSchema, parsed, 'PartsScreenshotAnalysis')
    if (!validated) {
      return this.getDefaultPartsAnalysis(response)
    }

    return validated
  }

  /**
   * Analyze physical device photos and identify condition issues.
   */
  async analyzePhysicalCondition(images: string[]): Promise<PhysicalConditionAnalysisZ> {
    if (images.length === 0) {
      return this.getDefaultPhysicalAnalysis()
    }

    const systemPrompt = `${TECHNICIAN_SYSTEM_PROMPT}\n\n${PHYSICAL_CONDITION_PROMPT}`
    
    // For multiple images, analyze each and combine results
    // For now, analyze the first image (most LLMs handle one image at a time better)
    const userPrompt = images.length > 1
      ? 'Please analyze this device photo. This is one of multiple photos being analyzed.'
      : 'Please analyze this device photo and identify any physical condition issues in the requested JSON format.'

    const response = await this.client.analyzeImage(systemPrompt, images[0], userPrompt)
    const parsed = this.parseJSONResponse(response)
    
    const validated = safeValidate(PhysicalConditionAnalysisSchema, parsed, 'PhysicalConditionAnalysis')
    if (!validated) {
      return this.getDefaultPhysicalAnalysis(response)
    }

    return validated
  }

  /**
   * Generate a comprehensive inspection analysis from all available data.
   */
  async analyzeFullInspection(
    diagnostics: DiagnosticResultZ[],
    batteryData?: BatteryHealthDataZ,
    partsHistory?: PartsServiceHistoryZ,
    physicalCondition?: PhysicalConditionAnalysisZ
  ): Promise<AIInspectionAnalysisZ> {
    // Prepare the data summary for the LLM
    const dataSummary = this.prepareInspectionData(
      diagnostics,
      batteryData,
      partsHistory,
      physicalCondition
    )

    // Redact sensitive data before sending
    const redactedSummary = redactSensitiveData(dataSummary)

    const systemPrompt = `${TECHNICIAN_SYSTEM_PROMPT}\n\n${FULL_INSPECTION_PROMPT}`
    const userPrompt = `Please analyze the following inspection data and provide a comprehensive assessment:\n\n${redactedSummary}`

    const response = await this.client.analyzeText(systemPrompt, userPrompt)
    const parsed = this.parseJSONResponse(response)
    
    const validated = safeValidate(AIInspectionAnalysisSchema, parsed, 'AIInspectionAnalysis')
    if (!validated) {
      return this.getDefaultInspectionAnalysis(response)
    }

    return validated
  }

  /**
   * Prepare inspection data as a structured text summary for the LLM.
   */
  private prepareInspectionData(
    diagnostics: DiagnosticResultZ[],
    batteryData?: BatteryHealthDataZ,
    partsHistory?: PartsServiceHistoryZ,
    physicalCondition?: PhysicalConditionAnalysisZ
  ): string {
    const sections: string[] = []

    // USB Diagnostics section
    if (diagnostics.length > 0) {
      sections.push('## USB DIAGNOSTIC DATA (Verified Facts)')
      diagnostics.forEach(d => {
        sections.push(`- ${d.name}: ${d.value} [Status: ${d.status}, Confidence: ${d.confidence}]`)
      })
    }

    // Battery data section
    if (batteryData) {
      sections.push('\n## BATTERY DATA')
      if (batteryData.maximumCapacity !== undefined) {
        sections.push(`- Maximum Capacity: ${batteryData.maximumCapacity}%`)
      }
      if (batteryData.cycleCount !== undefined) {
        sections.push(`- Cycle Count: ${batteryData.cycleCount}`)
      }
      if (batteryData.batteryLevel !== undefined) {
        sections.push(`- Current Battery Level: ${batteryData.batteryLevel}%`)
      }
      if (batteryData.isCharging !== undefined) {
        sections.push(`- Charging: ${batteryData.isCharging ? 'Yes' : 'No'}`)
      }
    }

    // Parts history section
    if (partsHistory) {
      sections.push('\n## PARTS & SERVICE HISTORY')
      Object.entries(partsHistory).forEach(([key, value]) => {
        if (value) {
          sections.push(`- ${key}: ${value}`)
        }
      })
    }

    // Physical condition section
    if (physicalCondition) {
      sections.push('\n## PHYSICAL CONDITION (AI Analysis)')
      sections.push(`- Overall Condition: ${physicalCondition.overall_condition}`)
      sections.push(`- Summary: ${physicalCondition.condition_summary}`)
      if (physicalCondition.identified_issues.length > 0) {
        sections.push('- Issues Found:')
        physicalCondition.identified_issues.forEach(issue => {
          sections.push(`  - [${issue.severity}] ${issue.issue} at ${issue.location}`)
        })
      }
      if (physicalCondition.signs_of_refurbishment.detected) {
        sections.push(`- Refurbishment Signs: ${physicalCondition.signs_of_refurbishment.indicators.join(', ')}`)
      }
    }

    return sections.join('\n')
  }

  /**
   * Parse JSON from an LLM response, handling markdown code blocks.
   */
  private parseJSONResponse(response: string): unknown {
    // Try to extract JSON from markdown code block
    const jsonMatch = response.match(/```(?:json)?\s*([\s\S]*?)```/)
    const jsonString = jsonMatch ? jsonMatch[1] : response

    try {
      return JSON.parse(jsonString.trim())
    } catch {
      // Try to find JSON object in the response
      const objectMatch = response.match(/\{[\s\S]*\}/)
      if (objectMatch) {
        try {
          return JSON.parse(objectMatch[0])
        } catch {
          return null
        }
      }
      return null
    }
  }

  /**
   * Default battery analysis when parsing fails.
   */
  private getDefaultBatteryAnalysis(rawResponse?: string): BatteryScreenshotAnalysisZ {
    return {
      extracted_data: {
        maximum_capacity_percent: null,
        cycle_count: null,
        peak_performance_status: null,
        health_message: null,
        optimized_charging_enabled: null
      },
      confidence: 'LOW',
      confidence_notes: rawResponse 
        ? 'Could not parse AI response into expected format'
        : 'No response received from AI',
      warnings: ['Analysis could not be completed - please verify manually'],
      raw_text_observed: rawResponse
    }
  }

  /**
   * Default parts analysis when parsing fails.
   */
  private getDefaultPartsAnalysis(rawResponse?: string): PartsScreenshotAnalysisZ {
    return {
      components: [],
      device_info: {
        ios_version_visible: null,
        device_model_visible: null
      },
      overall_assessment: {
        all_genuine: false,
        has_replaced_parts: false,
        has_unknown_parts: false,
        has_warnings: false
      },
      confidence: 'LOW',
      confidence_notes: rawResponse
        ? 'Could not parse AI response into expected format'
        : 'No response received from AI',
      concerns: ['Analysis could not be completed - please verify manually'],
      raw_text_observed: rawResponse
    }
  }

  /**
   * Default physical condition analysis when parsing fails.
   */
  private getDefaultPhysicalAnalysis(rawResponse?: string): PhysicalConditionAnalysisZ {
    return {
      identified_issues: [],
      overall_condition: 'FAIR',
      condition_summary: rawResponse 
        ? 'AI analysis could not be parsed. Manual inspection recommended.'
        : 'No photos provided for analysis.',
      photo_quality: {
        adequate_for_assessment: false,
        issues: rawResponse ? ['Could not parse AI response'] : ['No photos provided']
      },
      signs_of_refurbishment: {
        detected: false,
        indicators: []
      },
      confidence: 'LOW',
      confidence_notes: 'Analysis incomplete',
      recommendations: ['Perform manual visual inspection']
    }
  }

  /**
   * Default inspection analysis when parsing fails.
   */
  private getDefaultInspectionAnalysis(rawResponse?: string): AIInspectionAnalysisZ {
    return {
      findings: [{
        id: 'parse-error',
        category: 'IDENTITY',
        title: 'AI Analysis Incomplete',
        description: rawResponse
          ? 'The AI response could not be parsed into the expected format.'
          : 'No response received from AI.',
        severity: 'WARNING',
        evidence_source: 'AI Analysis',
        is_verified_fact: false
      }],
      risk_factors: [],
      data_consistency: {
        has_inconsistencies: false,
        inconsistencies: []
      },
      follow_up_questions: [{
        question: 'Can you provide more details about the device history?',
        reason: 'AI analysis was incomplete',
        expected_good_answer: 'Full maintenance and repair history'
      }],
      estimated_repair_costs: {
        total_minimum: null,
        total_maximum: null,
        currency: 'USD',
        breakdown: []
      },
      overall_assessment: {
        condition_rating: 'FAIR',
        purchase_recommendation: 'FURTHER_VERIFICATION_REQUIRED',
        confidence: 'LOW',
        summary: 'AI analysis could not be completed. Manual verification is recommended before making a purchase decision.',
        key_positives: [],
        key_concerns: ['AI analysis incomplete']
      }
    }
  }
}
