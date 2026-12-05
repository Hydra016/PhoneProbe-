import { randomUUID } from 'crypto'
import { LLMClient, type LLMProvider, type ChatTurn, type ToolExecutor } from './llm-client'
import { AGENT_SYSTEM_PROMPT } from './prompts/agent-system-prompt'
import { redactSensitiveData } from './redaction'
import { AGENT_TOOLS, summarizeReportForAgent } from './agent-tools'
import type { Device, DiagnosticResult, FullInspectionReport } from '../../shared/types'

const MAX_HISTORY_TURNS = 20

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
}

export interface AgentChatConfig {
  provider: LLMProvider
  apiKey?: string
  ollamaEndpoint?: string
  openaiBaseUrl?: string
}

export interface DeviceContext {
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

/**
 * AgentChat manages a conversational AI session with context about the connected device.
 */
export class AgentChat {
  private client: LLMClient
  private conversationHistory: ChatMessage[] = []
  private deviceContext: DeviceContext = { device: null, diagnostics: [] }
  private latestInspection: FullInspectionReport | null = null

  constructor(config: AgentChatConfig) {
    this.client = new LLMClient(config)
  }

  /**
   * Check if the agent is properly configured.
   */
  isConfigured(): boolean {
    return this.client.isConfigured()
  }

  /**
   * Update the device context for the conversation.
   */
  updateDeviceContext(context: DeviceContext): void {
    this.deviceContext = context
  }

  /**
   * Remember the most recent full inspection so follow-up questions can use it.
   */
  setLatestInspection(report: FullInspectionReport | null): void {
    this.latestInspection = report
  }

  getLatestInspection(): FullInspectionReport | null {
    return this.latestInspection
  }

  /**
   * Get the current conversation history.
   */
  getHistory(): ChatMessage[] {
    return [...this.conversationHistory]
  }

  /**
   * Replace the conversation history, e.g. with messages restored from persistent memory.
   */
  loadHistory(messages: ChatMessage[]): void {
    this.conversationHistory = [...messages]
  }

  /**
   * Clear the conversation history.
   */
  clearHistory(): void {
    this.conversationHistory = []
  }

  /**
   * Format device context as a string for the AI.
   */
  private formatDeviceContext(): string {
    const { device, diagnostics, batteryHealth, sellerClaims } = this.deviceContext

    if (!device) {
      return 'No device is currently connected.'
    }

    const lines: string[] = [
      '## Connected Device',
      `- Model: ${device.marketingName || device.model || 'Unknown'}`,
      `- Type: ${device.type === 'ios' ? 'iPhone' : device.type}`,
      `- Connection Status: ${device.connectionStatus}`,
    ]

    if (device.osVersion) {
      lines.push(`- OS Version: iOS ${device.osVersion}`)
    }

    if (device.serialNumber) {
      lines.push(`- Serial Number: ${redactSensitiveData(device.serialNumber)}`)
    }

    if (device.connectionStatus === 'connected-untrusted') {
      lines.push(
        '\nNote: The device IS physically connected but has not trusted this computer yet, so detailed diagnostics are unavailable. ' +
        'Tell the user to unlock the iPhone and tap "Trust" on the prompt, then ask again.'
      )
    } else if (diagnostics.length === 0) {
      lines.push(
        '\nNote: The device IS connected, but diagnostic results are not available yet (they may still be loading). ' +
        'Answer from the device details above and suggest refreshing for full diagnostics.'
      )
    }

    // Add diagnostic results
    if (diagnostics.length > 0) {
      lines.push('\n## Diagnostic Results')
      
      for (const result of diagnostics) {
        const statusIcon = this.getStatusIcon(result.status)
        let value = result.value ?? 'Not available'
        
        // Redact sensitive values
        if (result.id === 'imei' || result.id === 'imei-2') {
          value = redactSensitiveData(String(value))
        } else if (result.id === 'serial-number') {
          value = redactSensitiveData(String(value))
        }
        
        lines.push(`${statusIcon} ${result.name}: ${value} (${result.status})`)
      }
    }

    // Add battery health if available
    if (batteryHealth) {
      lines.push('\n## Battery Health')
      if (batteryHealth.maximumCapacity !== undefined) {
        lines.push(`- Maximum Capacity: ${batteryHealth.maximumCapacity}%`)
      }
      if (batteryHealth.cycleCount !== undefined) {
        lines.push(`- Cycle Count: ${batteryHealth.cycleCount}`)
      }
      if (batteryHealth.chargingStatus) {
        lines.push(`- Charging Status: ${batteryHealth.chargingStatus}`)
      }
    }

    // Add seller claims if available
    if (sellerClaims) {
      lines.push('\n## Seller Claims')
      if (sellerClaims.askingPrice !== undefined) {
        lines.push(`- Asking Price: €${sellerClaims.askingPrice}`)
      }
      if (sellerClaims.advertisedBatteryHealth !== undefined) {
        lines.push(`- Advertised Battery Health: ${sellerClaims.advertisedBatteryHealth}%`)
      }
      if (sellerClaims.advertisedCondition) {
        lines.push(`- Advertised Condition: ${sellerClaims.advertisedCondition}`)
      }
      if (sellerClaims.location) {
        lines.push(`- Location: ${sellerClaims.location}`)
      }
    }

    return lines.join('\n')
  }

  private getStatusIcon(status: string): string {
    switch (status) {
      case 'PASS': return '✓'
      case 'FAIL': return '✗'
      case 'WARNING': return '⚠'
      case 'UNKNOWN': return '?'
      case 'UNSUPPORTED': return '—'
      default: return '•'
    }
  }

  /**
   * Send a message to the AI agent and get a response.
   */
  async sendMessage(userMessage: string, executeTool: ToolExecutor): Promise<ChatMessage> {
    const userMsg: ChatMessage = {
      id: randomUUID(),
      role: 'user',
      content: userMessage,
      timestamp: Date.now()
    }
    this.conversationHistory.push(userMsg)

    let systemPrompt = `${AGENT_SYSTEM_PROMPT}\n\n## Current Device Data\n${this.formatDeviceContext()}`
    if (this.latestInspection) {
      systemPrompt += `\n\n## Latest Inspection Results\n` +
        `Run at ${new Date(this.latestInspection.generatedAt).toISOString()}. ` +
        `Use these for follow-up questions; call run_full_inspection again only if the user asks for a fresh check.\n` +
        redactSensitiveData(JSON.stringify(summarizeReportForAgent(this.latestInspection)))
    }

    const turns: ChatTurn[] = this.conversationHistory
      .filter((msg): msg is ChatMessage & { role: 'user' | 'assistant' } => msg.role !== 'system')
      .slice(-MAX_HISTORY_TURNS)
      .map(msg => ({ role: msg.role, content: msg.content }))

    let response: string
    try {
      response = await this.client.chatWithTools(systemPrompt, turns, AGENT_TOOLS, executeTool)
    } catch (error) {
      this.conversationHistory = this.conversationHistory.filter(m => m.id !== userMsg.id)
      throw error
    }

    // Add assistant response to history
    const assistantMsg: ChatMessage = {
      id: randomUUID(),
      role: 'assistant',
      content: response,
      timestamp: Date.now()
    }
    this.conversationHistory.push(assistantMsg)

    return assistantMsg
  }
}

// Store active chat sessions per window
const chatSessions: Map<string, AgentChat> = new Map()

export function getOrCreateChatSession(
  sessionId: string,
  config: AgentChatConfig
): AgentChat {
  let session = chatSessions.get(sessionId)
  
  if (!session) {
    session = new AgentChat(config)
    chatSessions.set(sessionId, session)
  }
  
  return session
}

export function getChatSession(sessionId: string): AgentChat | undefined {
  return chatSessions.get(sessionId)
}

export function clearChatSession(sessionId: string): void {
  chatSessions.delete(sessionId)
}
