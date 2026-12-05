import OpenAI from 'openai'

export type LLMProvider = 'openai' | 'ollama' | 'none'

interface LLMClientConfig {
  provider: LLMProvider
  apiKey?: string
  ollamaEndpoint?: string
}

/**
 * LLMClient provides a unified interface for interacting with OpenAI-compatible APIs
 * and local Ollama instances for AI-powered analysis.
 */
export class LLMClient {
  private provider: LLMProvider
  private openaiClient: OpenAI | null = null
  private ollamaEndpoint: string

  constructor(config: LLMClientConfig) {
    this.provider = config.provider
    this.ollamaEndpoint = config.ollamaEndpoint || 'http://localhost:11434'

    if (config.provider === 'openai' && config.apiKey) {
      this.openaiClient = new OpenAI({ apiKey: config.apiKey })
    }
  }

  /**
   * Check if the client is properly configured and ready to use.
   */
  isConfigured(): boolean {
    if (this.provider === 'none') return false
    if (this.provider === 'openai') return this.openaiClient !== null
    if (this.provider === 'ollama') return !!this.ollamaEndpoint
    return false
  }

  /**
   * Analyze text using the configured LLM provider.
   * @param systemPrompt - Instructions for how the AI should behave
   * @param userPrompt - The actual query or content to analyze
   * @returns The AI's response text
   */
  async analyzeText(systemPrompt: string, userPrompt: string): Promise<string> {
    if (this.provider === 'none') {
      throw new Error('No LLM provider configured')
    }

    if (this.provider === 'openai') {
      return this.analyzeWithOpenAI(systemPrompt, userPrompt)
    }

    if (this.provider === 'ollama') {
      return this.analyzeWithOllama(systemPrompt, userPrompt)
    }

    throw new Error(`Unknown provider: ${this.provider}`)
  }

  /**
   * Analyze an image using vision-capable models.
   * @param systemPrompt - Instructions for how the AI should behave
   * @param imageBase64 - Base64-encoded image data (with or without data URI prefix)
   * @param userPrompt - The query about the image
   * @returns The AI's response text
   */
  async analyzeImage(
    systemPrompt: string,
    imageBase64: string,
    userPrompt: string
  ): Promise<string> {
    if (this.provider === 'none') {
      throw new Error('No LLM provider configured')
    }

    if (this.provider === 'openai') {
      return this.analyzeImageWithOpenAI(systemPrompt, imageBase64, userPrompt)
    }

    if (this.provider === 'ollama') {
      return this.analyzeImageWithOllama(systemPrompt, imageBase64, userPrompt)
    }

    throw new Error(`Unknown provider: ${this.provider}`)
  }

  private async analyzeWithOpenAI(systemPrompt: string, userPrompt: string): Promise<string> {
    if (!this.openaiClient) {
      throw new Error('OpenAI client not initialized')
    }

    const response = await this.withRetry(async () => {
      return this.openaiClient!.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.3,
        max_tokens: 2048
      })
    })

    return response.choices[0]?.message?.content || ''
  }

  private async analyzeImageWithOpenAI(
    systemPrompt: string,
    imageBase64: string,
    userPrompt: string
  ): Promise<string> {
    if (!this.openaiClient) {
      throw new Error('OpenAI client not initialized')
    }

    // Extract the base64 data and determine media type
    const { base64Data, mediaType } = this.parseImageData(imageBase64)

    const response = await this.withRetry(async () => {
      return this.openaiClient!.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              {
                type: 'image_url',
                image_url: {
                  url: `data:${mediaType};base64,${base64Data}`,
                  detail: 'high'
                }
              },
              { type: 'text', text: userPrompt }
            ]
          }
        ],
        temperature: 0.3,
        max_tokens: 2048
      })
    })

    return response.choices[0]?.message?.content || ''
  }

  private async analyzeWithOllama(systemPrompt: string, userPrompt: string): Promise<string> {
    const response = await this.withRetry(async () => {
      const res = await fetch(`${this.ollamaEndpoint}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llama3.2',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          stream: false,
          options: {
            temperature: 0.3
          }
        })
      })

      if (!res.ok) {
        throw new Error(`Ollama request failed: ${res.status} ${res.statusText}`)
      }

      return res.json() as Promise<{ message: { content: string } }>
    })

    return response.message?.content || ''
  }

  private async analyzeImageWithOllama(
    systemPrompt: string,
    imageBase64: string,
    userPrompt: string
  ): Promise<string> {
    const { base64Data } = this.parseImageData(imageBase64)

    const response = await this.withRetry(async () => {
      const res = await fetch(`${this.ollamaEndpoint}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llava',
          messages: [
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: userPrompt,
              images: [base64Data]
            }
          ],
          stream: false,
          options: {
            temperature: 0.3
          }
        })
      })

      if (!res.ok) {
        throw new Error(`Ollama request failed: ${res.status} ${res.statusText}`)
      }

      return res.json() as Promise<{ message: { content: string } }>
    })

    return response.message?.content || ''
  }

  /**
   * Parse image data from various formats (data URI or raw base64).
   */
  private parseImageData(imageBase64: string): { base64Data: string; mediaType: string } {
    // Check if it's a data URI
    const dataUriMatch = imageBase64.match(/^data:(image\/\w+);base64,(.+)$/)
    if (dataUriMatch) {
      return {
        mediaType: dataUriMatch[1],
        base64Data: dataUriMatch[2]
      }
    }

    // Assume PNG if no prefix
    return {
      mediaType: 'image/png',
      base64Data: imageBase64
    }
  }

  /**
   * Retry wrapper with exponential backoff for transient failures.
   */
  private async withRetry<T>(
    fn: () => Promise<T>,
    maxRetries: number = 3,
    baseDelayMs: number = 1000
  ): Promise<T> {
    let lastError: Error | null = null

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await fn()
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error))
        
        // Don't retry on certain errors
        if (this.isNonRetryableError(lastError)) {
          throw lastError
        }

        // Exponential backoff
        if (attempt < maxRetries - 1) {
          const delay = baseDelayMs * Math.pow(2, attempt)
          await this.sleep(delay)
        }
      }
    }

    throw lastError || new Error('Unknown error during retry')
  }

  private isNonRetryableError(error: Error): boolean {
    const message = error.message.toLowerCase()
    // Don't retry on auth errors or invalid requests
    return (
      message.includes('401') ||
      message.includes('403') ||
      message.includes('invalid_api_key') ||
      message.includes('invalid request')
    )
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
}
