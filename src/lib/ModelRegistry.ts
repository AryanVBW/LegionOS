/**
 * Unified Model Registry
 * 
 * A plug-and-play model loading layer that dynamically fetches and normalizes
 * models from multiple AI providers (OpenAI, Google Gemini, Anthropic Claude).
 * 
 * Features:
 * - Automatic model discovery from provider APIs
 * - Normalized model structure across providers
 * - Graceful error handling and fallbacks
 * - Caching with configurable TTL
 * - Rate limit handling
 */

export type ProviderType = 'openai' | 'google' | 'anthropic'

export interface NormalizedModel {
  id: string
  provider: ProviderType
  displayName: string
  description?: string
  contextWindow?: number
  maxOutputTokens?: number
  capabilities: ModelCapabilities
  pricing?: ModelPricing
  deprecated?: boolean
  createdAt?: Date
  lastFetched: Date
}

export interface ModelCapabilities {
  chat: boolean
  completion: boolean
  vision: boolean
  functionCalling: boolean
  streaming: boolean
  transcription: boolean
  embedding: boolean
}

export interface ModelPricing {
  inputPer1kTokens?: number
  outputPer1kTokens?: number
  currency: string
}

export interface ProviderStatus {
  provider: ProviderType
  available: boolean
  lastChecked: Date
  error?: string
  modelCount: number
  rateLimited?: boolean
  rateLimitResetAt?: Date
}

export interface ModelRegistryConfig {
  cacheTTLMs: number
  retryAttempts: number
  retryDelayMs: number
  timeout: number
}

const DEFAULT_CONFIG: ModelRegistryConfig = {
  cacheTTLMs: 5 * 60 * 1000, // 5 minutes
  retryAttempts: 3,
  retryDelayMs: 1000,
  timeout: 30000
}

// Known model capabilities (fallback when API doesn't provide)
const KNOWN_MODEL_CAPABILITIES: Record<string, Partial<ModelCapabilities>> = {
  // OpenAI
  'gpt-4o': { chat: true, vision: true, functionCalling: true, streaming: true },
  'gpt-4o-mini': { chat: true, vision: true, functionCalling: true, streaming: true },
  'gpt-4-turbo': { chat: true, vision: true, functionCalling: true, streaming: true },
  'gpt-4': { chat: true, functionCalling: true, streaming: true },
  'gpt-3.5-turbo': { chat: true, functionCalling: true, streaming: true },
  'whisper-1': { transcription: true },
  'text-embedding-3-small': { embedding: true },
  'text-embedding-3-large': { embedding: true },
  
  // Gemini
  'gemini-2.0-flash': { chat: true, vision: true, functionCalling: true, streaming: true },
  'gemini-1.5-pro': { chat: true, vision: true, functionCalling: true, streaming: true },
  'gemini-1.5-flash': { chat: true, vision: true, functionCalling: true, streaming: true },
  'gemini-pro': { chat: true, functionCalling: true, streaming: true },
  'gemini-pro-vision': { chat: true, vision: true, streaming: true },
  
  // Claude
  'claude-sonnet-4': { chat: true, vision: true, functionCalling: true, streaming: true },
  'claude-3-5-sonnet': { chat: true, vision: true, functionCalling: true, streaming: true },
  'claude-3-5-haiku': { chat: true, vision: true, functionCalling: true, streaming: true },
  'claude-3-opus': { chat: true, vision: true, functionCalling: true, streaming: true },
  'claude-3-sonnet': { chat: true, vision: true, functionCalling: true, streaming: true },
  'claude-3-haiku': { chat: true, vision: true, functionCalling: true, streaming: true },
}

// Known context windows
const KNOWN_CONTEXT_WINDOWS: Record<string, number> = {
  'gpt-4o': 128000,
  'gpt-4o-mini': 128000,
  'gpt-4-turbo': 128000,
  'gpt-4': 8192,
  'gpt-3.5-turbo': 16385,
  'gemini-2.0-flash': 1000000,
  'gemini-1.5-pro': 2000000,
  'gemini-1.5-flash': 1000000,
  'claude-sonnet-4': 200000,
  'claude-3-5-sonnet': 200000,
  'claude-3-5-haiku': 200000,
  'claude-3-opus': 200000,
  'claude-3-sonnet': 200000,
  'claude-3-haiku': 200000,
}

// Fallback models when API fetch fails
const FALLBACK_MODELS: Record<ProviderType, string[]> = {
  openai: [
    'gpt-4o',
    'gpt-4o-mini',
    'gpt-4-turbo',
    'gpt-4',
    'gpt-3.5-turbo',
    'gpt-3.5-turbo-16k',
  ],
  google: [
    'gemini-2.0-flash-exp',
    'gemini-1.5-pro',
    'gemini-1.5-flash',
    'gemini-1.5-flash-8b',
    'gemini-pro',
  ],
  anthropic: [
    'claude-sonnet-4-20250514',
    'claude-3-5-sonnet-20241022',
    'claude-3-5-sonnet-latest',
    'claude-3-5-haiku-20241022',
    'claude-3-5-haiku-latest',
    'claude-3-opus-20240229',
    'claude-3-opus-latest',
    'claude-3-sonnet-20240229',
    'claude-3-haiku-20240307',
  ]
}

class ModelRegistry {
  private cache: Map<ProviderType, NormalizedModel[]> = new Map()
  private cacheTimestamps: Map<ProviderType, number> = new Map()
  private providerStatus: Map<ProviderType, ProviderStatus> = new Map()
  private config: ModelRegistryConfig
  private fetchPromises: Map<ProviderType, Promise<NormalizedModel[]>> = new Map()

  constructor(config: Partial<ModelRegistryConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  /**
   * Get all available models from all configured providers
   */
  async getAllModels(apiKeys: Partial<Record<ProviderType, string>>): Promise<NormalizedModel[]> {
    const providers = Object.keys(apiKeys).filter(
      (p) => apiKeys[p as ProviderType]
    ) as ProviderType[]

    const results = await Promise.allSettled(
      providers.map((provider) => this.getModelsForProvider(provider, apiKeys[provider]!))
    )

    const allModels: NormalizedModel[] = []
    
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        allModels.push(...result.value)
      } else {
        console.warn(`Failed to fetch models for ${providers[index]}:`, result.reason)
      }
    })

    return allModels.sort((a, b) => {
      // Sort by provider, then by name
      if (a.provider !== b.provider) {
        return a.provider.localeCompare(b.provider)
      }
      return a.displayName.localeCompare(b.displayName)
    })
  }

  /**
   * Get models for a specific provider with caching
   */
  async getModelsForProvider(provider: ProviderType, apiKey: string): Promise<NormalizedModel[]> {
    // Check cache first
    const cached = this.getCachedModels(provider)
    if (cached) {
      return cached
    }

    // Check if there's already a fetch in progress
    const existingPromise = this.fetchPromises.get(provider)
    if (existingPromise) {
      return existingPromise
    }

    // Start new fetch
    const fetchPromise = this.fetchModelsWithRetry(provider, apiKey)
    this.fetchPromises.set(provider, fetchPromise)

    try {
      const models = await fetchPromise
      this.cache.set(provider, models)
      this.cacheTimestamps.set(provider, Date.now())
      this.updateProviderStatus(provider, true, models.length)
      return models
    } catch (error) {
      this.updateProviderStatus(provider, false, 0, error)
      // Return fallback models on error
      return this.getFallbackModels(provider)
    } finally {
      this.fetchPromises.delete(provider)
    }
  }

  /**
   * Fetch models with retry logic
   */
  private async fetchModelsWithRetry(
    provider: ProviderType,
    apiKey: string
  ): Promise<NormalizedModel[]> {
    let lastError: Error | null = null

    for (let attempt = 0; attempt < this.config.retryAttempts; attempt++) {
      try {
        return await this.fetchModelsFromProvider(provider, apiKey)
      } catch (error) {
        lastError = error as Error
        
        // Check for rate limiting
        if (this.isRateLimitError(error)) {
          const status = this.providerStatus.get(provider)
          if (status) {
            status.rateLimited = true
            status.rateLimitResetAt = new Date(Date.now() + 60000) // Assume 1 minute
          }
          break // Don't retry on rate limit
        }

        if (attempt < this.config.retryAttempts - 1) {
          await this.delay(this.config.retryDelayMs * (attempt + 1))
        }
      }
    }

    throw lastError || new Error(`Failed to fetch models for ${provider}`)
  }

  /**
   * Fetch models from a specific provider's API
   */
  private async fetchModelsFromProvider(
    provider: ProviderType,
    apiKey: string
  ): Promise<NormalizedModel[]> {
    switch (provider) {
      case 'openai':
        return this.fetchOpenAIModels(apiKey)
      case 'google':
        return this.fetchGoogleModels(apiKey)
      case 'anthropic':
        return this.fetchAnthropicModels(apiKey)
      default:
        throw new Error(`Unsupported provider: ${provider}`)
    }
  }

  /**
   * Fetch and normalize OpenAI models
   */
  private async fetchOpenAIModels(apiKey: string): Promise<NormalizedModel[]> {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout)

    try {
      const response = await fetch('https://api.openai.com/v1/models', {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        signal: controller.signal
      })

      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status}`)
      }

      const data = await response.json()
      const now = new Date()

      return data.data
        .filter((model: any) => {
          // Filter for chat-capable models
          const id = model.id.toLowerCase()
          return (
            id.includes('gpt') ||
            id.includes('o1') ||
            id.includes('chatgpt') ||
            id.includes('whisper') ||
            id.includes('embedding')
          )
        })
        .map((model: any): NormalizedModel => ({
          id: model.id,
          provider: 'openai',
          displayName: this.formatModelName(model.id, 'openai'),
          description: this.getModelDescription(model.id),
          contextWindow: this.getContextWindow(model.id),
          capabilities: this.getModelCapabilities(model.id, 'openai'),
          createdAt: model.created ? new Date(model.created * 1000) : undefined,
          lastFetched: now
        }))
        .sort((a: NormalizedModel, b: NormalizedModel) => a.displayName.localeCompare(b.displayName))
    } finally {
      clearTimeout(timeoutId)
    }
  }

  /**
   * Fetch and normalize Google Gemini models
   */
  private async fetchGoogleModels(apiKey: string): Promise<NormalizedModel[]> {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout)

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`,
        { signal: controller.signal }
      )

      if (!response.ok) {
        throw new Error(`Google API error: ${response.status}`)
      }

      const data = await response.json()
      const now = new Date()

      return data.models
        .filter((model: any) => {
          const name = model.name.toLowerCase()
          return name.includes('gemini')
        })
        .map((model: any): NormalizedModel => {
          const modelId = model.name.split('/').pop()
          return {
            id: modelId,
            provider: 'google',
            displayName: this.formatModelName(modelId, 'google'),
            description: model.description || this.getModelDescription(modelId),
            contextWindow: model.inputTokenLimit || this.getContextWindow(modelId),
            maxOutputTokens: model.outputTokenLimit,
            capabilities: this.getModelCapabilities(modelId, 'google', model),
            lastFetched: now
          }
        })
        .sort((a: NormalizedModel, b: NormalizedModel) => a.displayName.localeCompare(b.displayName))
    } finally {
      clearTimeout(timeoutId)
    }
  }

  /**
   * Fetch and normalize Anthropic Claude models
   */
  private async fetchAnthropicModels(apiKey: string): Promise<NormalizedModel[]> {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout)

    try {
      const response = await fetch('https://api.anthropic.com/v1/models', {
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json'
        },
        signal: controller.signal
      })

      const now = new Date()

      if (response.ok) {
        const data = await response.json()
        
        if (data.data && Array.isArray(data.data)) {
          return data.data
            .filter((model: any) => model.id.includes('claude'))
            .map((model: any): NormalizedModel => ({
              id: model.id,
              provider: 'anthropic',
              displayName: this.formatModelName(model.id, 'anthropic'),
              description: this.getModelDescription(model.id),
              contextWindow: this.getContextWindow(model.id),
              capabilities: this.getModelCapabilities(model.id, 'anthropic'),
              createdAt: model.created_at ? new Date(model.created_at) : undefined,
              lastFetched: now
            }))
            .sort((a: NormalizedModel, b: NormalizedModel) => {
              // Sort by creation date descending (newest first)
              if (a.createdAt && b.createdAt) {
                return b.createdAt.getTime() - a.createdAt.getTime()
              }
              return a.displayName.localeCompare(b.displayName)
            })
        }
      }

      // Fallback to known models if API doesn't return model list
      return this.getFallbackModels('anthropic')
    } catch (error) {
      // Return fallback models on error
      console.log('Anthropic API error, using fallback models:', error)
      return this.getFallbackModels('anthropic')
    } finally {
      clearTimeout(timeoutId)
    }
  }

  /**
   * Get fallback models for a provider
   */
  private getFallbackModels(provider: ProviderType): NormalizedModel[] {
    const now = new Date()
    const fallbackIds = FALLBACK_MODELS[provider] || []

    return fallbackIds.map((id): NormalizedModel => ({
      id,
      provider,
      displayName: this.formatModelName(id, provider),
      description: this.getModelDescription(id),
      contextWindow: this.getContextWindow(id),
      capabilities: this.getModelCapabilities(id, provider),
      lastFetched: now
    }))
  }

  /**
   * Format model ID into a human-readable name
   */
  private formatModelName(modelId: string, provider: ProviderType): string {
    // Provider-specific formatting
    switch (provider) {
      case 'openai':
        return modelId
          .replace('gpt-', 'GPT-')
          .replace('-turbo', ' Turbo')
          .replace('-preview', ' Preview')
          .replace('-mini', ' Mini')
      case 'google':
        return modelId
          .replace('gemini-', 'Gemini ')
          .replace('-pro', ' Pro')
          .replace('-flash', ' Flash')
          .replace('-exp', ' (Experimental)')
      case 'anthropic':
        return modelId
          .replace('claude-', 'Claude ')
          .replace('-sonnet', ' Sonnet')
          .replace('-opus', ' Opus')
          .replace('-haiku', ' Haiku')
          .replace('-latest', ' (Latest)')
          .replace(/-\d{8}$/, '') // Remove date suffix
      default:
        return modelId
    }
  }

  /**
   * Get model description based on ID
   */
  private getModelDescription(modelId: string): string {
    const id = modelId.toLowerCase()
    
    if (id.includes('gpt-4o')) return 'Most capable GPT-4 model with vision'
    if (id.includes('gpt-4-turbo')) return 'GPT-4 Turbo with improved performance'
    if (id.includes('gpt-4')) return 'Most capable GPT-4 model'
    if (id.includes('gpt-3.5')) return 'Fast and cost-effective model'
    if (id.includes('o1')) return 'Advanced reasoning model'
    
    if (id.includes('gemini-2')) return 'Latest Gemini 2.0 model'
    if (id.includes('gemini-1.5-pro')) return 'Most capable Gemini model'
    if (id.includes('gemini-1.5-flash')) return 'Fast and efficient Gemini model'
    if (id.includes('gemini-pro')) return 'Balanced Gemini model'
    
    if (id.includes('claude-sonnet-4') || id.includes('claude-4')) return 'Latest Claude 4 model'
    if (id.includes('claude-3-5-sonnet')) return 'Most capable Claude 3.5 model'
    if (id.includes('claude-3-5-haiku')) return 'Fast Claude 3.5 model'
    if (id.includes('claude-3-opus')) return 'Most powerful Claude 3 model'
    if (id.includes('claude-3-sonnet')) return 'Balanced Claude 3 model'
    if (id.includes('claude-3-haiku')) return 'Fast Claude 3 model'
    
    if (id.includes('whisper')) return 'Speech-to-text model'
    if (id.includes('embedding')) return 'Text embedding model'
    
    return ''
  }

  /**
   * Get context window size for a model
   */
  private getContextWindow(modelId: string): number | undefined {
    // Check exact match first
    if (KNOWN_CONTEXT_WINDOWS[modelId]) {
      return KNOWN_CONTEXT_WINDOWS[modelId]
    }

    // Check partial matches
    for (const [key, value] of Object.entries(KNOWN_CONTEXT_WINDOWS)) {
      if (modelId.includes(key) || key.includes(modelId.split('-')[0])) {
        return value
      }
    }

    return undefined
  }

  /**
   * Get model capabilities
   */
  private getModelCapabilities(
    modelId: string,
    _provider: ProviderType,
    apiData?: any
  ): ModelCapabilities {
    const defaultCapabilities: ModelCapabilities = {
      chat: true,
      completion: true,
      vision: false,
      functionCalling: false,
      streaming: true,
      transcription: false,
      embedding: false
    }

    // Check known capabilities
    for (const [key, caps] of Object.entries(KNOWN_MODEL_CAPABILITIES)) {
      if (modelId.includes(key)) {
        return { ...defaultCapabilities, ...caps }
      }
    }

    // Infer from API data if available
    if (apiData) {
      if (apiData.supportedGenerationMethods) {
        defaultCapabilities.chat = apiData.supportedGenerationMethods.includes('generateContent')
        defaultCapabilities.streaming = apiData.supportedGenerationMethods.includes('streamGenerateContent')
      }
    }

    // Infer from model ID
    const id = modelId.toLowerCase()
    if (id.includes('vision') || id.includes('4o') || id.includes('gemini-1.5') || id.includes('claude-3')) {
      defaultCapabilities.vision = true
    }
    if (id.includes('whisper')) {
      defaultCapabilities.transcription = true
      defaultCapabilities.chat = false
      defaultCapabilities.completion = false
    }
    if (id.includes('embedding')) {
      defaultCapabilities.embedding = true
      defaultCapabilities.chat = false
      defaultCapabilities.completion = false
    }

    return defaultCapabilities
  }

  /**
   * Check if cached models are still valid
   */
  private getCachedModels(provider: ProviderType): NormalizedModel[] | null {
    const timestamp = this.cacheTimestamps.get(provider)
    if (!timestamp) return null

    if (Date.now() - timestamp > this.config.cacheTTLMs) {
      return null
    }

    return this.cache.get(provider) || null
  }

  /**
   * Update provider status
   */
  private updateProviderStatus(
    provider: ProviderType,
    available: boolean,
    modelCount: number,
    error?: unknown
  ): void {
    this.providerStatus.set(provider, {
      provider,
      available,
      lastChecked: new Date(),
      error: error instanceof Error ? error.message : undefined,
      modelCount,
      rateLimited: false
    })
  }

  /**
   * Check if error is a rate limit error
   */
  private isRateLimitError(error: unknown): boolean {
    if (error instanceof Error) {
      return error.message.includes('429') || error.message.toLowerCase().includes('rate limit')
    }
    return false
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  /**
   * Get provider status
   */
  getProviderStatus(provider: ProviderType): ProviderStatus | undefined {
    return this.providerStatus.get(provider)
  }

  /**
   * Get all provider statuses
   */
  getAllProviderStatuses(): ProviderStatus[] {
    return Array.from(this.providerStatus.values())
  }

  /**
   * Clear cache for a specific provider or all providers
   */
  clearCache(provider?: ProviderType): void {
    if (provider) {
      this.cache.delete(provider)
      this.cacheTimestamps.delete(provider)
    } else {
      this.cache.clear()
      this.cacheTimestamps.clear()
    }
  }

  /**
   * Filter models by capabilities
   */
  filterByCapability(
    models: NormalizedModel[],
    capability: keyof ModelCapabilities
  ): NormalizedModel[] {
    return models.filter((model) => model.capabilities[capability])
  }

  /**
   * Get chat-capable models only
   */
  getChatModels(models: NormalizedModel[]): NormalizedModel[] {
    return this.filterByCapability(models, 'chat')
  }

  /**
   * Get vision-capable models only
   */
  getVisionModels(models: NormalizedModel[]): NormalizedModel[] {
    return this.filterByCapability(models, 'vision')
  }

  /**
   * Get models that support function calling
   */
  getFunctionCallingModels(models: NormalizedModel[]): NormalizedModel[] {
    return this.filterByCapability(models, 'functionCalling')
  }
}

// Export singleton instance
export const modelRegistry = new ModelRegistry()

// Export class for custom instances
export { ModelRegistry }

// Convenience function to get all models
export async function fetchAllModels(
  apiKeys: Partial<Record<ProviderType, string>>
): Promise<NormalizedModel[]> {
  return modelRegistry.getAllModels(apiKeys)
}

// Convenience function to get models for a single provider
export async function fetchProviderModels(
  provider: ProviderType,
  apiKey: string
): Promise<NormalizedModel[]> {
  return modelRegistry.getModelsForProvider(provider, apiKey)
}
