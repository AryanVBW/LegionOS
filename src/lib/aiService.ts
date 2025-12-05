// AI Service for handling multiple AI providers

export type AIProvider = 'openai' | 'google' | 'anthropic'

export interface AIProviderConfig {
  name: string
  apiKey: string
  models: string[]
  selectedModel: string
  selectedChatModel: string
  selectedScreenshotModel: string
  isLoading: boolean
}

export interface AISettings {
  selectedProvider: AIProvider
  providers: Record<AIProvider, AIProviderConfig>
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

export interface AIResponse {
  success: boolean
  data?: any
  error?: string
}

// OpenAI API functions
class OpenAIService {
  private apiKey: string

  constructor(apiKey: string) {
    this.apiKey = apiKey
  }

  async fetchModels(): Promise<string[]> {
    try {
      const response = await fetch('https://api.openai.com/v1/models', {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status}`)
      }

      const data = await response.json()
      return data.data
        .filter((model: any) => model.id.includes('gpt'))
        .map((model: any) => model.id)
        .sort()
    } catch (error) {
      console.error('OpenAI fetchModels error:', error)
      throw error
    }
  }

  async sendChatMessage(messages: ChatMessage[], model: string): Promise<any> {
    try {
      // Validate and sanitize messages
      const sanitizedMessages = messages.map(msg => ({
        role: msg.role,
        content: msg.content || '' // Ensure content is never null/undefined
      })).filter(msg => msg.content.trim().length > 0 || msg.role === 'system')

      // Ensure we have at least one message
      if (sanitizedMessages.length === 0) {
        throw new Error('No valid messages to send')
      }

      // Validate model name
      const validModel = model && model.trim() ? model.trim() : 'gpt-4o-mini'

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: validModel,
          messages: sanitizedMessages,
          max_tokens: 4096
        })
      })

      if (!response.ok) {
        let errorMessage = `OpenAI API error: ${response.status}`
        try {
          const errorData = await response.json()
          if (errorData.error) {
            errorMessage = `OpenAI API error: ${errorData.error.message || errorData.error.code || response.status}`
            console.error('OpenAI API error details:', errorData)
          }
        } catch (e) {
          // Ignore JSON parse errors
        }
        
        if (response.status === 429) {
          throw new Error('API Key out of credits. Please refill your OpenAI API credits and try again.')
        } else if (response.status === 400) {
          throw new Error(`Bad Request: ${errorMessage}`)
        } else if (response.status === 401) {
          throw new Error('Invalid API Key. Please check your OpenAI API key in settings.')
        }
        
        throw new Error(errorMessage)
      }

      const data = await response.json()
      return data.choices[0].message.content
    } catch (error) {
      console.error('OpenAI sendChatMessage error:', error)
      throw error
    }
  }

  async sendCompletionRequest(payload: any): Promise<any> {
    try {
      // Validate and sanitize payload
      const validatedPayload = this.validateAndSanitizePayload(payload)
      
      console.log('Sending OpenAI request with payload:', {
        model: validatedPayload.model,
        messages: validatedPayload.messages?.length || 0,
        tools: validatedPayload.tools?.length || 0,
        tool_choice: validatedPayload.tool_choice
      })
      
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(validatedPayload)
      })

      if (!response.ok) {
        let errorMessage = `OpenAI API error: ${response.status}`
        
        try {
          const errorData = await response.json()
          if (errorData.error) {
            errorMessage = `OpenAI API error: ${errorData.error.message || errorData.error.code || response.status}`
            console.error('OpenAI API error details:', errorData)
          }
        } catch (e) {
          console.error('Failed to parse error response:', e)
        }
        
        if (response.status === 429) {
          throw new Error('API Key out of credits. Please refill your OpenAI API credits and try again.')
        } else if (response.status === 400) {
          throw new Error(`Bad Request: ${errorMessage}. Please check your request format and try again.`)
        } else if (response.status === 401) {
          throw new Error('Invalid API Key. Please check your OpenAI API key in settings.')
        }
        
        throw new Error(errorMessage)
      }

      return await response.json()
    } catch (error) {
      console.error('OpenAI sendCompletionRequest error:', error)
      throw error
    }
  }

  // Validate and sanitize payload for OpenAI API
  private validateAndSanitizePayload(payload: any): any {
    const sanitized = { ...payload }
    
    // Ensure required fields
    if (!sanitized.model) {
      sanitized.model = 'gpt-4o-mini'
    }
    
    if (!sanitized.messages || !Array.isArray(sanitized.messages)) {
      throw new Error('Invalid messages format')
    }
    
    // Validate messages structure
    sanitized.messages = sanitized.messages.map((msg: any) => {
      if (!msg.role || !msg.content) {
        throw new Error('Invalid message structure: missing role or content')
      }
      
      // Handle image content validation
      if (Array.isArray(msg.content)) {
        msg.content = msg.content.map((content: any) => {
          if (content.type === 'image_url' && content.image_url) {
            // Validate image URL format
            if (!content.image_url.url || !content.image_url.url.startsWith('data:image/')) {
              throw new Error('Invalid image URL format')
            }
            
            // Check image size (approximate)
            const base64Data = content.image_url.url.split(',')[1]
            if (base64Data && base64Data.length > 20 * 1024 * 1024) { // ~20MB limit
              throw new Error('Image too large. Please use a smaller image.')
            }
          }
          return content
        })
      }
      
      return msg
    })
    
    // Validate tools format
    if (sanitized.tools) {
      if (!Array.isArray(sanitized.tools)) {
        throw new Error('Tools must be an array')
      }
      
      sanitized.tools = sanitized.tools.map((tool: any) => {
        if (!tool.type || tool.type !== 'function') {
          throw new Error('Invalid tool type')
        }
        if (!tool.function || !tool.function.name) {
          throw new Error('Invalid tool function structure')
        }
        return tool
      })
    }
    
    // Validate tool_choice format
    if (sanitized.tool_choice) {
      if (typeof sanitized.tool_choice === 'object' && sanitized.tool_choice.type === 'function') {
        if (!sanitized.tool_choice.function || !sanitized.tool_choice.function.name) {
          throw new Error('Invalid tool_choice function structure')
        }
      }
    }
    
    // Set reasonable limits
    if (sanitized.max_tokens && sanitized.max_tokens > 4096) {
      sanitized.max_tokens = 4096
    }
    
    return sanitized
  }

  async transcribeAudio(formData: FormData): Promise<{ text: string }> {
    try {
      console.log('Making OpenAI transcription request...')
      
      // Get headers from FormData if it's a Node.js FormData object
      const headers: Record<string, string> = {
        'Authorization': `Bearer ${this.apiKey}`,
      };
      
      // If this is Node.js FormData, add the content-type header
      if ((formData as any).getHeaders) {
        Object.assign(headers, (formData as any).getHeaders());
        console.log('Added FormData headers:', (formData as any).getHeaders());
      }
      
      const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers,
        body: formData
      })
      
      console.log(`OpenAI response status: ${response.status}`)

      if (!response.ok) {
        let errorDetails = `Status: ${response.status}`
        try {
          const errorText = await response.text()
          console.log('OpenAI error response body:', errorText)
          errorDetails += ` - ${errorText}`
        } catch (e) {
          console.log('Could not read error response body')
        }
        throw new Error(`OpenAI transcription error: ${errorDetails}`)
      }

      const result = await response.json()
      console.log('OpenAI transcription successful:', result)
      return result
    } catch (error) {
      console.error('OpenAI transcription error:', error)
      throw error
    }
  }

  async getTranscriptionModels(): Promise<string[]> {
    return ['whisper-1']
  }
}

// Google (Gemini) API functions
class GoogleService {
  private apiKey: string

  constructor(apiKey: string) {
    this.apiKey = apiKey
  }

  async fetchModels(): Promise<string[]> {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${this.apiKey}`)
      
      if (!response.ok) {
        throw new Error(`Google API error: ${response.status}`)
      }

      const data = await response.json()
      return data.models
        .filter((model: any) => model.name.includes('gemini'))
        .map((model: any) => model.name.split('/').pop())
        .sort()
    } catch (error) {
      console.error('Google fetchModels error:', error)
      throw error
    }
  }

  async sendChatMessage(messages: ChatMessage[], model: string): Promise<any> {
    try {
      // Extract system message for system instruction (Gemini's way of handling system prompts)
      const systemMessage = messages.find(msg => msg.role === 'system')
      const nonSystemMessages = messages.filter(msg => msg.role !== 'system')

      // Validate and sanitize messages
      const sanitizedMessages = nonSystemMessages
        .map(msg => ({
          role: msg.role,
          content: msg.content || ''
        }))
        .filter(msg => msg.content.trim().length > 0)

      // Ensure we have at least one message
      if (sanitizedMessages.length === 0) {
        throw new Error('No valid messages to send')
      }

      // Convert messages to Google's format
      const contents = sanitizedMessages.map(msg => ({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }]
      }))

      // Validate model name
      const validModel = model && model.trim() ? model.trim() : 'gemini-1.5-flash'

      // Build request body
      const requestBody: any = {
        contents,
        generationConfig: {
          maxOutputTokens: 4096
        }
      }

      // Add system instruction if we have a system message
      if (systemMessage && systemMessage.content) {
        requestBody.systemInstruction = {
          parts: [{ text: systemMessage.content }]
        }
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${validModel}:generateContent?key=${this.apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(requestBody)
        }
      )

      if (!response.ok) {
        let errorMessage = `Google API error: ${response.status}`
        try {
          const errorData = await response.json()
          if (errorData.error) {
            errorMessage = `Google API error: ${errorData.error.message || errorData.error.code || response.status}`
            console.error('Google API error details:', errorData)
          }
        } catch (e) {
          // Ignore JSON parse errors
        }
        
        if (response.status === 429) {
          throw new Error('API quota exceeded. Please wait a moment and try again, or check your Google API quota.')
        } else if (response.status === 400) {
          throw new Error(`Bad Request: ${errorMessage}`)
        } else if (response.status === 401 || response.status === 403) {
          throw new Error('Invalid API Key. Please check your Google API key in settings.')
        }
        
        throw new Error(errorMessage)
      }

      const data = await response.json()
      
      // Handle potential missing response
      if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
        throw new Error('No response generated. The model may have blocked the content.')
      }
      
      return data.candidates[0].content.parts[0].text
    } catch (error) {
      console.error('Google sendChatMessage error:', error)
      throw error
    }
  }

  async transcribeAudio(audioBuffer: Buffer): Promise<{ text: string }> {
    try {
      // Google Speech-to-Text API implementation
      const response = await fetch(`https://speech.googleapis.com/v1/speech:recognize?key=${this.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          config: {
            encoding: 'LINEAR16',
            sampleRateHertz: 16000,
            languageCode: 'en-US',
            model: 'latest_long'
          },
          audio: {
            content: audioBuffer.toString('base64')
          }
        })
      })

      if (!response.ok) {
        throw new Error(`Google transcription error: ${response.status}`)
      }

      const data = await response.json()
      return {
        text: data.results?.[0]?.alternatives?.[0]?.transcript || ''
      }
    } catch (error) {
      console.error('Google transcription error:', error)
      throw error
    }
  }

  async getTranscriptionModels(): Promise<string[]> {
    return [
      'latest_long',
      'latest_short', 
      'command_and_search',
      'phone_call',
      'video',
      'default'
    ]
  }
}

// Anthropic (Claude) API functions
class AnthropicService {
  private apiKey: string

  constructor(apiKey: string) {
    this.apiKey = apiKey
  }

  async fetchModels(): Promise<string[]> {
    // Try to fetch models from Anthropic API first
    try {
      const response = await fetch('https://api.anthropic.com/v1/models', {
        method: 'GET',
        headers: {
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        const data = await response.json()
        if (data.data && Array.isArray(data.data)) {
          // Sort by created date descending to get newest first
          const models = data.data
            .filter((model: any) => model.id.includes('claude'))
            .sort((a: any, b: any) => {
              // Prefer newer models
              const dateA = new Date(a.created_at || 0).getTime()
              const dateB = new Date(b.created_at || 0).getTime()
              return dateB - dateA
            })
            .map((model: any) => model.id)
          
          if (models.length > 0) {
            console.log('Fetched Claude models from API:', models)
            return models
          }
        }
      }
    } catch (error) {
      console.log('Could not fetch models from Anthropic API, using known models list')
    }

    // Fallback to known models list (updated with latest models as of 2024)
    return [
      // Latest Claude 4 models (when available)
      'claude-sonnet-4-20250514',
      // Claude 3.5 models (latest versions)
      'claude-3-5-sonnet-20241022',
      'claude-3-5-sonnet-latest',
      'claude-3-5-haiku-20241022',
      'claude-3-5-haiku-latest',
      // Claude 3 models
      'claude-3-opus-20240229',
      'claude-3-opus-latest',
      'claude-3-sonnet-20240229',
      'claude-3-haiku-20240307',
      // Instant models for faster responses
      'claude-instant-1.2'
    ]
  }

  async sendChatMessage(messages: ChatMessage[], model: string): Promise<any> {
    try {
      // Validate and sanitize messages
      const nonSystemMessages = messages
        .filter(msg => msg.role !== 'system')
        .map(msg => ({
          role: msg.role,
          content: msg.content || ''
        }))
        .filter(msg => msg.content.trim().length > 0)

      const systemMessage = messages.find(msg => msg.role === 'system')?.content

      // Ensure we have at least one message
      if (nonSystemMessages.length === 0) {
        throw new Error('No valid messages to send')
      }

      // Validate model name - use latest if invalid
      const validModel = model && model.trim() ? model.trim() : 'claude-3-5-sonnet-latest'

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': this.apiKey,
          'Content-Type': 'application/json',
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: validModel,
          max_tokens: 8192, // Increased for longer responses
          messages: nonSystemMessages,
          system: systemMessage
        })
      })

      if (!response.ok) {
        let errorMessage = `Anthropic API error: ${response.status}`
        try {
          const errorData = await response.json()
          if (errorData.error) {
            errorMessage = `Anthropic API error: ${errorData.error.message || errorData.error.type || response.status}`
            console.error('Anthropic API error details:', errorData)
          }
        } catch (e) {
          // Ignore JSON parse errors
        }
        
        if (response.status === 429) {
          throw new Error('API rate limit exceeded. Please wait a moment and try again.')
        } else if (response.status === 400) {
          throw new Error(`Bad Request: ${errorMessage}`)
        } else if (response.status === 401) {
          throw new Error('Invalid API Key. Please check your Anthropic API key in settings.')
        }
        
        throw new Error(errorMessage)
      }

      const data = await response.json()
      
      // Handle potential missing response
      if (!data.content || !data.content[0]) {
        throw new Error('No response generated from Claude.')
      }
      
      return data.content[0].text
    } catch (error) {
      console.error('Anthropic sendChatMessage error:', error)
      throw error
    }
  }

  async transcribeAudio(_audioBuffer: Buffer): Promise<{ text: string }> {
    // Anthropic doesn't currently have a transcription API
    // This is a placeholder for future implementation
    throw new Error('Anthropic transcription not yet available')
  }

  async getTranscriptionModels(): Promise<string[]> {
    return [] // No transcription models available yet
  }
}

// Main AI Service class
export class AIService {
  private settings: AISettings | null = null

  constructor() {
    // Only load settings if we're in the renderer process
    if (typeof window !== 'undefined' && window.electronAPI) {
      this.loadSettings()
    }
  }

  private async loadSettings(): Promise<void> {
    try {
      if (typeof window !== 'undefined' && window.electronAPI) {
        this.settings = await window.electronAPI.getAISettings()
      }
    } catch (error) {
      console.error('Failed to load AI settings:', error)
    }
  }

  private getProviderService(provider: AIProvider, apiKey: string) {
    switch (provider) {
      case 'openai':
        return new OpenAIService(apiKey)
      case 'google':
        return new GoogleService(apiKey)
      case 'anthropic':
        return new AnthropicService(apiKey)
      default:
        throw new Error(`Unsupported provider: ${provider}`)
    }
  }

  async fetchModels(provider: AIProvider, apiKey: string): Promise<string[]> {
    const service = this.getProviderService(provider, apiKey)
    return await service.fetchModels()
  }

  async sendChatMessage(messages: ChatMessage[], provider?: AIProvider, apiKey?: string, model?: string): Promise<AIResponse> {
    try {
      // If parameters are provided, use them directly (for main process)
      if (provider && apiKey && model) {
        const service = this.getProviderService(provider, apiKey)
        const response = await service.sendChatMessage(messages, model)
        return {
          success: true,
          data: response
        }
      }

      // Otherwise, use settings (for renderer process)
      if (!this.settings) {
        await this.loadSettings()
      }

      if (!this.settings) {
        return {
          success: false,
          error: 'AI settings not configured'
        }
      }

      const currentProvider = this.settings.providers[this.settings.selectedProvider]
      
      if (!currentProvider.apiKey || !currentProvider.selectedChatModel) {
        return {
          success: false,
          error: 'API key or chat model not configured for selected provider'
        }
      }

      const service = this.getProviderService(this.settings.selectedProvider, currentProvider.apiKey)
      const response = await service.sendChatMessage(messages, currentProvider.selectedChatModel)

      return {
        success: true,
        data: response
      }
    } catch (error) {
      console.error('AI Service sendChatMessage error:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      }
    }
  }

  async sendCompletionRequest(payload: any, provider?: AIProvider, apiKey?: string): Promise<any> {
    try {
      // If parameters are provided, use them directly (for main process)
      if (provider && apiKey) {
        // For now, only OpenAI supports the completion request format used in problemHandler
        if (provider !== 'openai') {
          throw new Error('Only OpenAI provider is currently supported for this operation')
        }
        const service = this.getProviderService(provider, apiKey) as OpenAIService
        return await service.sendCompletionRequest(payload)
      }

      // Otherwise, use settings (for renderer process)
      if (!this.settings) {
        await this.loadSettings()
      }

      if (!this.settings) {
        throw new Error('AI settings not configured. Please configure your AI settings in the Settings page.')
      }

      const currentProvider = this.settings.providers[this.settings.selectedProvider]
      
      if (!currentProvider.apiKey) {
        throw new Error(`API key not configured for ${this.settings.selectedProvider} provider. Please add your API key in Settings.`)
      }

      // For now, only OpenAI supports the completion request format used in problemHandler
      // We'll need to adapt other providers later
      if (this.settings.selectedProvider !== 'openai') {
        throw new Error('Only OpenAI provider is currently supported for this operation')
      }

      const service = this.getProviderService(this.settings.selectedProvider, currentProvider.apiKey) as OpenAIService
      return await service.sendCompletionRequest(payload)
    } catch (error) {
      console.error('AI Service sendCompletionRequest error:', error)
      throw error
    }
  }

  getCurrentProvider(): AIProvider | null {
    return this.settings?.selectedProvider || null
  }

  getCurrentModel(): string | null {
    if (!this.settings) return null
    return this.settings.providers[this.settings.selectedProvider]?.selectedModel || null
  }

  getCurrentChatModel(): string | null {
    if (!this.settings) return null
    return this.settings.providers[this.settings.selectedProvider]?.selectedChatModel || null
  }

  getCurrentScreenshotModel(): string | null {
    if (!this.settings) return null
    return this.settings.providers[this.settings.selectedProvider]?.selectedScreenshotModel || null
  }

  async transcribeAudio(audioData: any, provider?: AIProvider, apiKey?: string): Promise<{ text: string }> {
    try {
      // If parameters are provided, use them directly (for main process)
      if (provider && apiKey) {
        const service = this.getProviderService(provider, apiKey)
        if (provider === 'openai') {
          return await (service as OpenAIService).transcribeAudio(audioData)
        } else if (provider === 'google') {
          return await (service as GoogleService).transcribeAudio(audioData)
        } else {
          throw new Error(`Transcription not supported for provider: ${provider}`)
        }
      }

      // Otherwise, use settings (for renderer process)
      if (!this.settings) {
        await this.loadSettings()
      }

      if (!this.settings) {
        throw new Error('AI settings not configured for transcription')
      }

      const currentProvider = this.settings.providers[this.settings.selectedProvider]
      
      if (!currentProvider.apiKey) {
        throw new Error(`API key not configured for ${this.settings.selectedProvider} provider`)
      }

      const service = this.getProviderService(this.settings.selectedProvider, currentProvider.apiKey)
      
      if (this.settings.selectedProvider === 'openai') {
        return await (service as OpenAIService).transcribeAudio(audioData)
      } else if (this.settings.selectedProvider === 'google') {
        return await (service as GoogleService).transcribeAudio(audioData)
      } else {
        throw new Error(`Transcription not supported for provider: ${this.settings.selectedProvider}`)
      }
    } catch (error) {
      console.error('AI Service transcription error:', error)
      throw error
    }
  }

  async getTranscriptionModels(provider: AIProvider, apiKey: string): Promise<string[]> {
    const service = this.getProviderService(provider, apiKey)
    
    if (provider === 'openai') {
      return await (service as OpenAIService).getTranscriptionModels()
    } else if (provider === 'google') {
      return await (service as GoogleService).getTranscriptionModels()
    } else if (provider === 'anthropic') {
      return await (service as AnthropicService).getTranscriptionModels()
    }
    
    return []
  }
}

// Export singleton instance
export const aiService = new AIService()
export default aiService