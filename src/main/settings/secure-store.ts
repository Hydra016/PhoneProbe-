import Store from 'electron-store'
import * as dotenv from 'dotenv'
import * as path from 'path'
import { app } from 'electron'

// Load .env file from project root
const envPath = app.isPackaged 
  ? path.join(process.resourcesPath, '.env')
  : path.join(process.cwd(), '.env')
dotenv.config({ path: envPath })

type LLMProvider = 'openai' | 'ollama' | 'none'

interface SecureStoreSchema {
  apiKeys: {
    openai?: string
    ollama?: string
  }
  llmSettings: {
    provider: LLMProvider
    ollamaEndpoint?: string
    openaiBaseUrl?: string
  }
}

/**
 * SecureSettingsStore wraps electron-store with encryption for sensitive data like API keys.
 * API keys are never logged or exposed to renderer memory directly.
 * 
 * Priority for API keys:
 * 1. Stored encrypted key (set via UI)
 * 2. Environment variable from .env file
 */
export class SecureSettingsStore {
  private store: Store<SecureStoreSchema>

  constructor() {
    this.store = new Store<SecureStoreSchema>({
      name: 'phonecheck-secure-settings',
      encryptionKey: 'phonecheck-ai-secure-storage-key',
      defaults: {
        apiKeys: {},
        llmSettings: {
          provider: 'none',
          ollamaEndpoint: 'http://localhost:11434',
          openaiBaseUrl: 'https://api.openai.com/v1'
        }
      }
    })

    // Auto-configure provider if env key is set but no provider selected
    this.autoConfigureFromEnv()
  }

  /**
   * Auto-configure LLM provider if .env has API key but app hasn't been configured yet.
   */
  private autoConfigureFromEnv(): void {
    const currentProvider = this.store.get('llmSettings.provider')
    
    // If no provider is set, check if we have env keys
    if (currentProvider === 'none') {
      if (process.env.OPENAI_API_KEY) {
        this.store.set('llmSettings.provider', 'openai')
        console.log('[SecureStore] Auto-configured OpenAI provider from .env')
      } else if (process.env.OLLAMA_BASE_URL) {
        this.store.set('llmSettings.provider', 'ollama')
        console.log('[SecureStore] Auto-configured Ollama provider from .env')
      }
    }

    // Set base URLs from env if provided
    if (process.env.OPENAI_API_BASE_URL) {
      this.store.set('llmSettings.openaiBaseUrl', process.env.OPENAI_API_BASE_URL)
    }
    if (process.env.OLLAMA_BASE_URL) {
      this.store.set('llmSettings.ollamaEndpoint', process.env.OLLAMA_BASE_URL)
    }
  }

  /**
   * Get an API key for the given provider.
   * Checks stored key first, then falls back to environment variable.
   * Returns the key if set, or undefined if not set.
   * Note: This should only be called from main process - never send raw key to renderer.
   */
  getApiKey(provider: 'openai' | 'ollama'): string | undefined {
    // First check stored key
    const apiKeys = this.store.get('apiKeys', {})
    const storedKey = apiKeys[provider]
    if (storedKey) {
      return storedKey
    }

    // Fall back to environment variable
    if (provider === 'openai') {
      return process.env.OPENAI_API_KEY
    } else if (provider === 'ollama') {
      return process.env.OLLAMA_API_KEY
    }

    return undefined
  }

  /**
   * Check if an API key is set for the given provider (without returning the actual key).
   * Checks both stored key and environment variable.
   * This is safe to expose to renderer.
   */
  hasApiKey(provider: 'openai' | 'ollama'): boolean {
    return !!this.getApiKey(provider)
  }

  /**
   * Check if the API key comes from environment variable.
   */
  isKeyFromEnv(provider: 'openai' | 'ollama'): boolean {
    const apiKeys = this.store.get('apiKeys', {})
    const storedKey = apiKeys[provider]
    if (storedKey) {
      return false
    }
    
    if (provider === 'openai') {
      return !!process.env.OPENAI_API_KEY
    } else if (provider === 'ollama') {
      return !!process.env.OLLAMA_API_KEY
    }
    return false
  }

  /**
   * Set an API key for the given provider.
   * The key will be stored encrypted.
   */
  setApiKey(provider: 'openai' | 'ollama', key: string): void {
    const apiKeys = this.store.get('apiKeys', {})
    apiKeys[provider] = key
    this.store.set('apiKeys', apiKeys)
  }

  /**
   * Clear the API key for the given provider.
   */
  clearApiKey(provider: 'openai' | 'ollama'): void {
    const apiKeys = this.store.get('apiKeys', {})
    delete apiKeys[provider]
    this.store.set('apiKeys', apiKeys)
  }

  /**
   * Get the Ollama endpoint URL.
   */
  getOllamaEndpoint(): string {
    return this.store.get('llmSettings.ollamaEndpoint') || 'http://localhost:11434'
  }

  /**
   * Set the Ollama endpoint URL.
   */
  setOllamaEndpoint(url: string): void {
    this.store.set('llmSettings.ollamaEndpoint', url)
  }

  /**
   * Get the current LLM provider.
   */
  getLLMProvider(): LLMProvider {
    return this.store.get('llmSettings.provider') || 'none'
  }

  /**
   * Set the LLM provider.
   */
  setLLMProvider(provider: LLMProvider): void {
    this.store.set('llmSettings.provider', provider)
  }

  /**
   * Get the OpenAI base URL.
   */
  getOpenAIBaseUrl(): string {
    return this.store.get('llmSettings.openaiBaseUrl') || process.env.OPENAI_API_BASE_URL || 'https://api.openai.com/v1'
  }

  /**
   * Set the OpenAI base URL.
   */
  setOpenAIBaseUrl(url: string): void {
    this.store.set('llmSettings.openaiBaseUrl', url)
  }

  /**
   * Get all LLM settings (safe for renderer - excludes actual API keys).
   */
  getLLMSettings(): { 
    provider: LLMProvider
    ollamaEndpoint: string
    openaiBaseUrl: string
    hasOpenAIKey: boolean
    hasOllamaKey: boolean
    openaiKeyFromEnv: boolean
    ollamaKeyFromEnv: boolean
  } {
    return {
      provider: this.getLLMProvider(),
      ollamaEndpoint: this.getOllamaEndpoint(),
      openaiBaseUrl: this.getOpenAIBaseUrl(),
      hasOpenAIKey: this.hasApiKey('openai'),
      hasOllamaKey: this.hasApiKey('ollama'),
      openaiKeyFromEnv: this.isKeyFromEnv('openai'),
      ollamaKeyFromEnv: this.isKeyFromEnv('ollama')
    }
  }
}

// Singleton instance
let secureStoreInstance: SecureSettingsStore | null = null

export function getSecureStore(): SecureSettingsStore {
  if (!secureStoreInstance) {
    secureStoreInstance = new SecureSettingsStore()
  }
  return secureStoreInstance
}
