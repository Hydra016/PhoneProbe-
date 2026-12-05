import Store from 'electron-store'

type LLMProvider = 'openai' | 'ollama' | 'none'

interface SecureStoreSchema {
  apiKeys: {
    openai?: string
    ollama?: string
  }
  llmSettings: {
    provider: LLMProvider
    ollamaEndpoint?: string
  }
}

/**
 * SecureSettingsStore wraps electron-store with encryption for sensitive data like API keys.
 * API keys are never logged or exposed to renderer memory directly.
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
          ollamaEndpoint: 'http://localhost:11434'
        }
      }
    })
  }

  /**
   * Get an API key for the given provider.
   * Returns the key if set, or undefined if not set.
   * Note: This should only be called from main process - never send raw key to renderer.
   */
  getApiKey(provider: 'openai' | 'ollama'): string | undefined {
    const apiKeys = this.store.get('apiKeys', {})
    return apiKeys[provider]
  }

  /**
   * Check if an API key is set for the given provider (without returning the actual key).
   * This is safe to expose to renderer.
   */
  hasApiKey(provider: 'openai' | 'ollama'): boolean {
    return !!this.getApiKey(provider)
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
   * Get all LLM settings (safe for renderer - excludes actual API keys).
   */
  getLLMSettings(): { provider: LLMProvider; ollamaEndpoint: string; hasOpenAIKey: boolean; hasOllamaKey: boolean } {
    return {
      provider: this.getLLMProvider(),
      ollamaEndpoint: this.getOllamaEndpoint(),
      hasOpenAIKey: this.hasApiKey('openai'),
      hasOllamaKey: this.hasApiKey('ollama')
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
