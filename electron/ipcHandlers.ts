// ipcHandlers.ts

import { ipcMain } from "electron"
import { AppState } from "./main"
import { store, ChatSettings } from "./store"
import { AuthManager } from "./AuthManager"
import { supabaseAuth } from "./SupabaseAuthManager"
import axios from "axios"
import { AISettings, AIProvider } from "../src/lib/aiService"
import { consoleWindowManager } from "./ConsoleWindowManager"

export function initializeIpcHandlers(appState: AppState): void {
  const auth = new AuthManager()
  ipcMain.handle(
    "update-content-dimensions",
    async (event, { width, height }: { width: number; height: number }) => {
      if (width && height) {
        appState.setWindowDimensions(width, height)
      }
    }
  )

  // Get current window bounds
  ipcMain.handle("get-window-bounds", async () => {
    const mainWindow = appState.getMainWindow()
    if (mainWindow && !mainWindow.isDestroyed()) {
      const bounds = mainWindow.getBounds()
      return { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }
    }
    return null
  })

  ipcMain.handle("delete-screenshot", async (event, id: string) => {
    return appState.deleteScreenshot(id)
  })

  ipcMain.handle("take-screenshot", async () => {
    try {
      const screenshot = await appState.takeScreenshot()
      const preview = await appState.getImagePreview(screenshot.buffer)
      return { ...screenshot, preview, buffer: undefined } // Return screenshot data without the buffer
    } catch (error) {
      console.error("Error taking screenshot:", error)
      throw error
    }
  })

  // New optimized handlers
  ipcMain.handle("capture-current-screen", async () => {
    try {
      const screenshot = await appState.captureCurrentScreen()
      const preview = await appState.getImagePreview(screenshot.buffer)
      return { ...screenshot, preview, buffer: undefined }
    } catch (error) {
      console.error("Error capturing current screen:", error)
      throw error
    }
  })

  ipcMain.handle("capture-and-process-instantly", async () => {
    try {
      await appState.captureAndProcessInstantly()
      return { success: true, message: "Instant capture and processing initiated" }
    } catch (error: any) {
      console.error("Error in instant capture and processing:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("get-screenshots", async () => {
    try {
      let previews = []
      if (appState.getView() === "queue") {
        previews = await Promise.all(
          appState.getScreenshotQueue().map(async (screenshot) => ({
            id: screenshot.id,
            preview: await appState.getImagePreview(screenshot.buffer)
          }))
        )
      } else {
        previews = await Promise.all(
          appState.getExtraScreenshotQueue().map(async (screenshot) => ({
            id: screenshot.id,
            preview: await appState.getImagePreview(screenshot.buffer)
          }))
        )
      }

      return previews
    } catch (error) {
      console.error("Error getting screenshots:", error)
      throw error
    }
  })

  ipcMain.handle("toggle-window", async () => {
    appState.toggleMainWindow()
  })

  ipcMain.handle("reset-queues", async () => {
    try {
      appState.clearQueues()

      return { success: true }
    } catch (error: any) {
      console.error("Error resetting queues:", error)
      return { success: false, error: error.message }
    }
  })

  // Screenshot processing handler - now optimized for instant capture and processing
  ipcMain.handle("process-screenshots", async () => {
    try {
      // Check auth; require valid token
      const token = (store as any).get("authToken") as string | null
      if (!token) {
        appState.getMainWindow()?.webContents.send(appState.PROCESSING_EVENTS.UNAUTHORIZED)
        return { success: false, error: "Unauthorized" }
      }
      const validation = await auth.validateToken(token)
      if (!validation.valid) {
        appState.getMainWindow()?.webContents.send(appState.PROCESSING_EVENTS.UNAUTHORIZED)
        return { success: false, error: "Unauthorized" }
      }
      // Log usage
      auth.logUsage("process_screenshots")
      // Use the new optimized method
      await appState.captureAndProcessInstantly()
      return { success: true, result: "Processing initiated" }
    } catch (error: any) {
      console.error("Error in instant processing:", error)
      // Fallback to legacy method
      try {
        await appState.processingHelper.processScreenshots()
        return { success: true, result: "Processing initiated (legacy)" }
      } catch (fallbackError: any) {
        console.error("Error in fallback processing:", fallbackError)
        return { success: false, error: fallbackError.message }
      }
    }
  })

  // Auth related handlers
  ipcMain.handle("auth-request-pair", async (_event, deviceLabel?: string) => {
    try {
      const res = await auth.requestPairing(deviceLabel)
      // Also return portal URL to open for user convenience
      return { success: true, ...res, portalBaseUrl: auth.getBaseUrl() }
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  // Exchange one-time code shown on website for device token
  ipcMain.handle("auth-exchange-login-code", async (_event, code: string) => {
    try {
      const res = await auth.exchangeLoginCode(code)
      if (!res.success || !res.token || !res.userId) throw new Error(res.error || 'Exchange failed')
      auth.setAuthState({ token: res.token, userId: res.userId })
      return { success: true }
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  ipcMain.handle("auth-poll-approval", async (_event, id: string, code: string) => {
    try {
      const res = await auth.pollApproval(id, code)
      return { success: true, ...res }
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  ipcMain.handle("auth-save-token", async (_event, token: string, userId?: string, deviceLabel?: string) => {
    try {
      if (!token) throw new Error("Token required")
      let uidString: string
      if (userId) {
        uidString = userId
      } else {
        const v = await auth.validateToken(token)
        if (!v.valid || !v.userId) throw new Error("Invalid token")
        uidString = v.userId
      }
      auth.setAuthState({ token, userId: uidString, deviceLabel })
      // Log pairing event
      auth.logUsage("device_paired", { deviceLabel })
      return { success: true }
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  ipcMain.handle("auth-get-status", async () => {
    try {
      const token = (store as any).get("authToken") as string | null
      if (!token) return { authenticated: false }
      const v = await auth.validateToken(token)
      return { authenticated: v.valid, userId: v.userId || null }
    } catch (e: any) {
      return { authenticated: false, error: e.message }
    }
  })

  ipcMain.handle("auth-log-usage", async (_event, action: string, metadata?: any) => {
    try {
      await auth.logUsage(action, metadata)
      return { success: true }
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  // Auto-pair handler for deep link authentication
  ipcMain.handle("auth-process-auto-pair", async (_event, token: string, userId: string, email: string) => {
    try {
      const result = await auth.processAutoPairToken(token, userId, email)
      return result
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  // ============================================
  // Supabase Auth Handlers (New Authentication System)
  // ============================================

  // Sign in with email and password
  ipcMain.handle("supabase-auth-sign-in", async (_event, email: string, password: string) => {
    try {
      const result = await supabaseAuth.signInWithPassword(email, password)
      return result
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  // Sign up with email and password
  ipcMain.handle("supabase-auth-sign-up", async (_event, email: string, password: string, metadata?: { full_name?: string }) => {
    try {
      const result = await supabaseAuth.signUp(email, password, metadata)
      return result
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  // Sign in with OAuth provider
  ipcMain.handle("supabase-auth-oauth", async (_event, provider: 'google' | 'github' | 'apple') => {
    try {
      const result = await supabaseAuth.signInWithOAuth(provider)
      return result
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  // Handle OAuth callback
  ipcMain.handle("supabase-auth-oauth-callback", async (_event, url: string) => {
    try {
      const result = await supabaseAuth.handleOAuthCallback(url)
      return result
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  // Sign out
  ipcMain.handle("supabase-auth-sign-out", async () => {
    try {
      const result = await supabaseAuth.signOut()
      return result
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  // Get current session
  ipcMain.handle("supabase-auth-get-session", async () => {
    try {
      const result = await supabaseAuth.getSession()
      return result
    } catch (e: any) {
      return { session: null, user: null, error: e.message }
    }
  })

  // Refresh session
  ipcMain.handle("supabase-auth-refresh-session", async () => {
    try {
      const result = await supabaseAuth.refreshSession()
      return result
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  // Reset password
  ipcMain.handle("supabase-auth-reset-password", async (_event, email: string) => {
    try {
      const result = await supabaseAuth.resetPassword(email)
      return result
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  // Update password
  ipcMain.handle("supabase-auth-update-password", async (_event, newPassword: string) => {
    try {
      const result = await supabaseAuth.updatePassword(newPassword)
      return result
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  // Resend verification email
  ipcMain.handle("supabase-auth-resend-verification", async (_event, email: string) => {
    try {
      const result = await supabaseAuth.resendVerificationEmail(email)
      return result
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  // Check if authenticated
  ipcMain.handle("supabase-auth-is-authenticated", async () => {
    return supabaseAuth.isAuthenticated()
  })

  // Log usage
  ipcMain.handle("supabase-auth-log-usage", async (_event, action: string, metadata?: Record<string, any>) => {
    try {
      await supabaseAuth.logUsage(action, metadata)
      return { success: true }
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  })

  // AI Settings handlers
  ipcMain.handle("get-ai-settings", async () => {
    try {
      const settings = (store as any).get("aiSettings") as AISettings | null
      return settings || {
        selectedProvider: 'openai' as AIProvider,
        providers: {
          openai: {
            name: 'OpenAI',
            apiKey: (store as any).get("openaiApiKey") || '', // Migrate old API key
            models: [],
            selectedModel: '',
            selectedChatModel: '',
            selectedScreenshotModel: '',
            isLoading: false
          },
          google: {
            name: 'Google (Gemini)',
            apiKey: '',
            models: [],
            selectedModel: '',
            selectedChatModel: '',
            selectedScreenshotModel: '',
            isLoading: false
          },
          anthropic: {
            name: 'Anthropic (Claude)',
            apiKey: '',
            models: [],
            selectedModel: '',
            selectedChatModel: '',
            selectedScreenshotModel: '',
            isLoading: false
          }
        }
      }
    } catch (error: any) {
      console.error("Error getting AI settings:", error.message)
      return null
    }
  })

  ipcMain.handle("save-ai-settings", async (_event, settings: AISettings) => {
    try {
      (store as any).set("aiSettings", settings)
      console.log("AI settings saved")
      return { success: true }
    } catch (error: any) {
      console.error("Error saving AI settings:", error.message)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("fetch-ai-models", async (_event, provider: AIProvider, apiKey: string) => {
    try {
      let models: string[] = []

      switch (provider) {
        case 'openai': {
          const openaiResponse = await axios.get('https://api.openai.com/v1/models', {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            }
          })
          models = openaiResponse.data.data
            .filter((model: any) => model.id.includes('gpt'))
            .map((model: any) => model.id)
            .sort()
          break
        }
        case 'google': {
          const googleResponse = await axios.get(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`)
          models = googleResponse.data.models
            .filter((model: any) => model.name.includes('gemini'))
            .map((model: any) => model.name.split('/').pop())
            .sort()
          break
        }
        case 'anthropic': {
          // Try to fetch models from Anthropic API
          try {
            const anthropicResponse = await axios.get('https://api.anthropic.com/v1/models', {
              headers: {
                'x-api-key': apiKey,
                'anthropic-version': '2023-06-01',
                'Content-Type': 'application/json'
              }
            })

            if (anthropicResponse.data?.data && Array.isArray(anthropicResponse.data.data)) {
              models = anthropicResponse.data.data
                .filter((model: any) => model.id.includes('claude'))
                .sort((a: any, b: any) => {
                  const dateA = new Date(a.created_at || 0).getTime()
                  const dateB = new Date(b.created_at || 0).getTime()
                  return dateB - dateA
                })
                .map((model: any) => model.id)

              if (models.length > 0) {
                console.log('Fetched Claude models from API:', models)
                break
              }
            }
          } catch (apiError) {
            console.log('Could not fetch models from Anthropic API, using known models list')
          }

          // Fallback to known models list (updated with latest models)
          models = [
            'claude-sonnet-4-20250514',
            'claude-3-5-sonnet-20241022',
            'claude-3-5-sonnet-latest',
            'claude-3-5-haiku-20241022',
            'claude-3-5-haiku-latest',
            'claude-3-opus-20240229',
            'claude-3-opus-latest',
            'claude-3-sonnet-20240229',
            'claude-3-haiku-20240307',
            'claude-instant-1.2'
          ]
          break
        }
        default: {
          throw new Error(`Unsupported provider: ${provider}`)
        }
      }

      return models
    } catch (error: any) {
      console.error(`Error fetching models for ${provider}:`, error.message)
      throw new Error(`Failed to fetch models: ${error.response?.data?.error?.message || error.message}`)
    }
  })

  // Chat functionality
  ipcMain.handle("send-chat-message", async (_event, message: string) => {
    try {
      const response = await appState.sendChatMessage(message)
      return response
    } catch (error: any) {
      console.error("Error sending chat message:", error)
      return { text: `Error: ${error.message || 'Failed to send message'}` }
    }
  })

  // Click-through control handlers
  ipcMain.handle("set-click-through", async (_event, enable: boolean) => {
    try {
      appState.setClickThrough(enable)
      return { success: true }
    } catch (error: any) {
      console.error("Error setting click-through:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("enable-click-through", async () => {
    try {
      appState.enableClickThrough()
      return { success: true }
    } catch (error: any) {
      console.error("Error enabling click-through:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("disable-click-through", async () => {
    try {
      appState.disableClickThrough()
      return { success: true }
    } catch (error: any) {
      console.error("Error disabling click-through:", error)
      return { success: false, error: error.message }
    }
  })

  // Ghost mode (content protection) handlers
  ipcMain.handle("set-ghost-mode", async (_event, enable: boolean) => {
    try {
      appState.setGhostMode(enable)
      return { success: true, enabled: enable }
    } catch (error: any) {
      console.error("Error setting ghost mode:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("toggle-ghost-mode", async () => {
    try {
      const enabled = appState.toggleGhostMode()
      return { success: true, enabled }
    } catch (error: any) {
      console.error("Error toggling ghost mode:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("get-ghost-mode", async () => {
    try {
      const enabled = appState.isGhostModeEnabled()
      return { success: true, enabled }
    } catch (error: any) {
      console.error("Error getting ghost mode status:", error)
      return { success: false, error: error.message, enabled: true }
    }
  })

  // Chat settings handlers
  ipcMain.handle("get-chat-settings", async () => {
    try {
      const settings = (store as any).get("chatSettings") as ChatSettings | null
      return settings || {
        width: 480,
        height: 600,
        position: { x: 0, y: 0 },
        autoResize: true,
        maxHeight: 800,
        minHeight: 300
      }
    } catch (error: any) {
      console.error("Error getting chat settings:", error.message)
      return {
        width: 480,
        height: 600,
        position: { x: 0, y: 0 },
        autoResize: true,
        maxHeight: 800,
        minHeight: 300
      }
    }
  })

  ipcMain.handle("save-chat-settings", async (_event, settings: ChatSettings) => {
    try {
      (store as any).set("chatSettings", settings)
      console.log("Chat settings saved")
      return { success: true }
    } catch (error: any) {
      console.error("Error saving chat settings:", error.message)
      return { success: false, error: error.message }
    }
  })

  // Audio functionality handlers
  ipcMain.handle("start-audio-capture", async () => {
    try {
      await appState.startAudioCapture()
      return { success: true }
    } catch (error: any) {
      console.error("Error starting audio capture:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("stop-audio-capture", async () => {
    try {
      await appState.stopAudioCapture()
      return { success: true }
    } catch (error: any) {
      console.error("Error stopping audio capture:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("get-audio-status", async () => {
    try {
      return {
        isActive: appState.isAudioCaptureActive(),
        config: appState.getAudioConfig()
      }
    } catch (error: any) {
      console.error("Error getting audio status:", error)
      return { isActive: false, config: null, error: error.message }
    }
  })

  ipcMain.handle("get-conversation-history", async () => {
    try {
      return appState.getConversationHistory()
    } catch (error: any) {
      console.error("Error getting conversation history:", error)
      return []
    }
  })

  ipcMain.handle("get-current-transcript", async () => {
    try {
      return appState.getCurrentTranscript()
    } catch (error: any) {
      console.error("Error getting current transcript:", error)
      return ""
    }
  })

  ipcMain.handle("clear-audio-transcript", async () => {
    try {
      appState.clearAudioTranscript()
      return { success: true }
    } catch (error: any) {
      console.error("Error clearing audio transcript:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("update-audio-config", async (_event, config: any) => {
    try {
      appState.updateAudioConfig(config)
      return { success: true }
    } catch (error: any) {
      console.error("Error updating audio config:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("play-ai-response", async (_event, text: string) => {
    try {
      console.log("Playing AI response through system audio:", text)
      await appState.playAIResponse(text)
      return { success: true }
    } catch (error: any) {
      console.error("Error playing AI response:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("get-transcription-providers", async () => {
    try {
      const providers = appState.audioHelper.getTranscriptionProviders()
      return Array.from(providers.entries()).map(([key, value]) => ({
        id: key,
        ...value
      }))
    } catch (error: any) {
      console.error("Error getting transcription providers:", error)
      return []
    }
  })

  ipcMain.handle("set-transcription-provider", async (_event, provider: string, model?: string) => {
    try {
      appState.audioHelper.setTranscriptionProvider(provider, model)
      return { success: true }
    } catch (error: any) {
      console.error("Error setting transcription provider:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("get-transcription-models", async (_event, provider: string, apiKey: string) => {
    try {
      const { AIService } = await import('../src/lib/aiService')
      const aiService = new AIService()
      const models = await aiService.getTranscriptionModels(provider as any, apiKey)
      return models
    } catch (error: any) {
      console.error(`Error fetching transcription models for ${provider}:`, error)
      return []
    }
  })

  ipcMain.handle("setup-audio-driver", async () => {
    try {
      const result = await appState.audioHelper.setupAudioDriver()
      return result
    } catch (error: any) {
      console.error("Error setting up audio driver:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("list-audio-devices", async () => {
    try {
      const devices = await appState.audioHelper.listAudioDevices()
      return devices
    } catch (error: any) {
      console.error("Error listing audio devices:", error)
      return { error: error.message }
    }
  })

  // ============================================================================
  // PowerHub Store IPC Handlers
  // ============================================================================

  ipcMain.handle("mcp-get-registry", async () => {
    try {
      const { getRegistryServers } = await import('./MCPManager')
      return getRegistryServers()
    } catch (error: any) {
      console.error("Error getting MCP registry:", error)
      return []
    }
  })

  ipcMain.handle("mcp-refresh-registry", async () => {
    try {
      const { fetchRegistry } = await import('./MCPManager')
      return await fetchRegistry()
    } catch (error: any) {
      console.error("Error refreshing MCP registry:", error)
      return []
    }
  })

  ipcMain.handle("mcp-get-installed", async () => {
    try {
      const { getInstalledServers } = await import('./MCPManager')
      return getInstalledServers()
    } catch (error: any) {
      console.error("Error getting installed MCP servers:", error)
      return []
    }
  })

  ipcMain.handle("mcp-get-last-sync", async () => {
    try {
      const { getLastRegistrySync } = await import('./MCPManager')
      return getLastRegistrySync()
    } catch (error: any) {
      console.error("Error getting last sync time:", error)
      return null
    }
  })

  ipcMain.handle("mcp-install-server", async (_event, server: any, envVars: Record<string, string>) => {
    try {
      const { installServer } = await import('./MCPManager')
      return await installServer(server, envVars)
    } catch (error: any) {
      console.error("Error installing MCP server:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("mcp-uninstall-server", async (_event, serverId: string) => {
    try {
      const { uninstallServer } = await import('./MCPManager')
      return await uninstallServer(serverId)
    } catch (error: any) {
      console.error("Error uninstalling MCP server:", error)
      return false
    }
  })

  ipcMain.handle("mcp-update-server", async (_event, serverId: string, version?: string) => {
    try {
      const { updateServer } = await import('./MCPManager')
      return await updateServer(serverId, version)
    } catch (error: any) {
      console.error("Error updating MCP server:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("mcp-start-server", async (_event, serverId: string) => {
    try {
      const { startServer } = await import('./MCPManager')
      return await startServer(serverId)
    } catch (error: any) {
      console.error("Error starting MCP server:", error)
      return false
    }
  })

  ipcMain.handle("mcp-stop-server", async (_event, serverId: string) => {
    try {
      const { stopServer } = await import('./MCPManager')
      return await stopServer(serverId)
    } catch (error: any) {
      console.error("Error stopping MCP server:", error)
      return false
    }
  })

  ipcMain.handle("mcp-toggle-server", async (_event, serverId: string, enabled: boolean) => {
    try {
      const { toggleServer } = await import('./MCPManager')
      return await toggleServer(serverId, enabled)
    } catch (error: any) {
      console.error("Error toggling MCP server:", error)
      return false
    }
  })

  ipcMain.handle("mcp-update-config", async (_event, serverId: string, updates: any) => {
    try {
      const { updateServerConfig } = await import('./MCPManager')
      return updateServerConfig(serverId, updates)
    } catch (error: any) {
      console.error("Error updating MCP server config:", error)
      return false
    }
  })

  ipcMain.handle("mcp-check-health", async (_event, serverId: string) => {
    try {
      const { checkServerHealth } = await import('./MCPManager')
      return checkServerHealth(serverId)
    } catch (error: any) {
      console.error("Error checking MCP server health:", error)
      return { serverId, status: 'error', error: error.message }
    }
  })

  ipcMain.handle("mcp-check-updates", async () => {
    try {
      const { checkForUpdates } = await import('./MCPManager')
      const updates = await checkForUpdates()
      // Convert Map to object for IPC serialization
      return Object.fromEntries(updates)
    } catch (error: any) {
      console.error("Error checking for MCP updates:", error)
      return {}
    }
  })

  // ============================================================================
  // Chat History IPC Handlers
  // ============================================================================

  ipcMain.handle("chat-get-sessions", async () => {
    try {
      const { chatHistoryManager } = await import('./ChatHistoryManager')
      return chatHistoryManager.getSessions()
    } catch (error: any) {
      console.error("Error getting chat sessions:", error)
      return []
    }
  })

  ipcMain.handle("chat-get-current-session", async () => {
    try {
      const { chatHistoryManager } = await import('./ChatHistoryManager')
      return chatHistoryManager.getCurrentSession()
    } catch (error: any) {
      console.error("Error getting current session:", error)
      return null
    }
  })

  ipcMain.handle("chat-get-session-messages", async (_event, sessionId?: string) => {
    try {
      const { chatHistoryManager } = await import('./ChatHistoryManager')
      if (sessionId) {
        return chatHistoryManager.getSessionMessages(sessionId)
      }
      return chatHistoryManager.getCurrentSessionMessages()
    } catch (error: any) {
      console.error("Error getting session messages:", error)
      return []
    }
  })

  ipcMain.handle("chat-create-new-session", async (_event, title?: string) => {
    try {
      const { chatHistoryManager } = await import('./ChatHistoryManager')
      return chatHistoryManager.createNewSession(title)
    } catch (error: any) {
      console.error("Error creating new session:", error)
      return null
    }
  })

  ipcMain.handle("chat-switch-session", async (_event, sessionId: string) => {
    try {
      const { chatHistoryManager } = await import('./ChatHistoryManager')
      return chatHistoryManager.switchSession(sessionId)
    } catch (error: any) {
      console.error("Error switching session:", error)
      return false
    }
  })

  ipcMain.handle("chat-delete-session", async (_event, sessionId: string) => {
    try {
      const { chatHistoryManager } = await import('./ChatHistoryManager')
      chatHistoryManager.deleteSession(sessionId)
      return { success: true }
    } catch (error: any) {
      console.error("Error deleting session:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("chat-clear-all-history", async () => {
    try {
      const { chatHistoryManager } = await import('./ChatHistoryManager')
      chatHistoryManager.clearAllHistory()
      return { success: true }
    } catch (error: any) {
      console.error("Error clearing chat history:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("chat-export-history", async () => {
    try {
      const { chatHistoryManager } = await import('./ChatHistoryManager')
      return chatHistoryManager.exportHistory()
    } catch (error: any) {
      console.error("Error exporting chat history:", error)
      return null
    }
  })

  ipcMain.handle("chat-search-messages", async (_event, query: string) => {
    try {
      const { chatHistoryManager } = await import('./ChatHistoryManager')
      return chatHistoryManager.searchMessages(query)
    } catch (error: any) {
      console.error("Error searching messages:", error)
      return []
    }
  })

  ipcMain.handle("chat-update-session-title", async (_event, sessionId: string, title: string) => {
    try {
      const { chatHistoryManager } = await import('./ChatHistoryManager')
      chatHistoryManager.updateSessionTitle(sessionId, title)
      return { success: true }
    } catch (error: any) {
      console.error("Error updating session title:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("chat-reload-session", async (_event, sessionId: string) => {
    try {
      const { chatHistoryManager } = await import('./ChatHistoryManager')
      // Switch to the session
      const switched = chatHistoryManager.switchSession(sessionId)
      if (!switched) {
        return { success: false, error: 'Session not found' }
      }

      // Reload ChatHelper with the session context
      await appState.chatHelper.reloadFromCurrentSession()

      // Return the session messages
      const messages = chatHistoryManager.getSessionMessages(sessionId)
      const session = chatHistoryManager.getCurrentSession()

      return {
        success: true,
        session,
        messages
      }
    } catch (error: any) {
      console.error("Error reloading session:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("chat-start-new-session-on-launch", async () => {
    try {
      const { chatHistoryManager } = await import('./ChatHistoryManager')

      // Create a new session for this launch
      const sessionId = chatHistoryManager.createNewSession(`Chat ${new Date().toLocaleString()}`)

      // Reset ChatHelper for the new session
      await appState.chatHelper.resetForNewSession()

      return {
        success: true,
        sessionId,
        session: chatHistoryManager.getCurrentSession()
      }
    } catch (error: any) {
      console.error("Error starting new session on launch:", error)
      return { success: false, error: error.message }
    }
  })

  // ============================================================================
  // MCP Logs IPC Handlers
  // ============================================================================

  ipcMain.handle("mcp-get-logs", async () => {
    try {
      const { mcpClient } = await import('./MCPClient')
      return mcpClient.getMCPLogs()
    } catch (error: any) {
      console.error("Error getting MCP logs:", error)
      return []
    }
  })

  ipcMain.handle("mcp-get-current-session-logs", async () => {
    try {
      const { mcpClient } = await import('./MCPClient')
      return mcpClient.getCurrentSessionLogs()
    } catch (error: any) {
      console.error("Error getting current session MCP logs:", error)
      return []
    }
  })

  ipcMain.handle("mcp-clear-logs", async () => {
    try {
      const { mcpClient } = await import('./MCPClient')
      mcpClient.clearMCPLogs()
      return { success: true }
    } catch (error: any) {
      console.error("Error clearing MCP logs:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("mcp-get-connected-servers", async () => {
    try {
      const { mcpClient } = await import('./MCPClient')
      return mcpClient.getConnectedServers()
    } catch (error: any) {
      console.error("Error getting connected MCP servers:", error)
      return []
    }
  })

  ipcMain.handle("mcp-call-tool", async (_event, serverId: string, toolName: string, args: Record<string, any>) => {
    try {
      const { mcpClient } = await import('./MCPClient')
      return await mcpClient.callTool(serverId, toolName, args)
    } catch (error: any) {
      console.error("Error calling MCP tool:", error)
      return { success: false, error: error.message, toolName, executionTime: 0 }
    }
  })

  ipcMain.handle("mcp-get-all-tools", async () => {
    try {
      const { getAllMCPTools } = await import('./MCPManager')
      const toolsMap = await getAllMCPTools()
      // Convert Map to object for IPC serialization
      const result: Record<string, any[]> = {}
      // Defensive check to ensure toolsMap is a Map before iterating
      if (toolsMap instanceof Map) {
        toolsMap.forEach((tools, serverId) => {
          result[serverId] = tools
        })
      }
      return result
    } catch (error: any) {
      console.error("Error getting all MCP tools:", error)
      return {}
    }
  })

  ipcMain.handle("mcp-get-connected-servers-with-tools", async () => {
    try {
      const { getConnectedMCPServers } = await import('./MCPManager')
      return getConnectedMCPServers()
    } catch (error: any) {
      console.error("Error getting connected MCP servers with tools:", error)
      return []
    }
  })

  ipcMain.handle("mcp-get-config", async () => {
    try {
      const { loadMCPConfig } = await import('./MCPManager')
      return loadMCPConfig()
    } catch (error: any) {
      console.error("Error getting MCP config:", error)
      return { mcpServers: {} }
    }
  })

  ipcMain.handle("mcp-save-config", async (_event, config: any) => {
    try {
      const fs = await import('fs')
      const path = await import('path')
      const { app } = await import('electron')

      const userDataPath = app.getPath('userData')
      const configPath = path.join(userDataPath, 'mcp_config.json')

      fs.writeFileSync(configPath, JSON.stringify(config, null, 2))
      return { success: true }
    } catch (error: any) {
      console.error("Error saving MCP config:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("mcp-get-config-path", async () => {
    try {
      const path = await import('path')
      const { app } = await import('electron')

      const userDataPath = app.getPath('userData')
      return path.join(userDataPath, 'mcp_config.json')
    } catch (error: any) {
      console.error("Error getting MCP config path:", error)
      return ''
    }
  })

  // ============================================================================
  // Terminal Executor IPC Handlers - Smart OS/Terminal Integration
  // ============================================================================

  ipcMain.handle("terminal-execute-command", async (_event, command: string, options?: { workingDir?: string; description?: string; timeout?: number }) => {
    try {
      const { terminalExecutor } = await import('./TerminalExecutor')
      const result = await terminalExecutor.executeCommand(command, options)
      return result
    } catch (error: any) {
      console.error("Error executing terminal command:", error)
      return { success: false, output: '', error: error.message, exitCode: 1, signal: null, executionTime: 0 }
    }
  })

  ipcMain.handle("terminal-execute-from-intent", async (_event, userMessage: string) => {
    try {
      const { terminalExecutor } = await import('./TerminalExecutor')
      const result = await terminalExecutor.executeFromIntent(userMessage)
      return result
    } catch (error: any) {
      console.error("Error executing from intent:", error)
      return { detected: false, error: error.message }
    }
  })

  ipcMain.handle("terminal-detect-intent", async (_event, message: string) => {
    try {
      const { terminalExecutor } = await import('./TerminalExecutor')
      return terminalExecutor.detectIntent(message)
    } catch (error: any) {
      console.error("Error detecting intent:", error)
      return null
    }
  })

  ipcMain.handle("terminal-has-intent", async (_event, message: string) => {
    try {
      const { terminalExecutor } = await import('./TerminalExecutor')
      return terminalExecutor.hasTerminalIntent(message)
    } catch (error: any) {
      console.error("Error checking terminal intent:", error)
      return false
    }
  })

  ipcMain.handle("terminal-cancel-command", async (_event, commandId: string) => {
    try {
      const { terminalExecutor } = await import('./TerminalExecutor')
      return terminalExecutor.cancelCommand(commandId)
    } catch (error: any) {
      console.error("Error cancelling command:", error)
      return false
    }
  })

  ipcMain.handle("terminal-get-logs", async () => {
    try {
      const { terminalExecutor } = await import('./TerminalExecutor')
      return terminalExecutor.getLogs()
    } catch (error: any) {
      console.error("Error getting terminal logs:", error)
      return []
    }
  })

  ipcMain.handle("terminal-get-recent-logs", async (_event, count?: number) => {
    try {
      const { terminalExecutor } = await import('./TerminalExecutor')
      return terminalExecutor.getRecentLogs(count)
    } catch (error: any) {
      console.error("Error getting recent terminal logs:", error)
      return []
    }
  })

  ipcMain.handle("terminal-clear-logs", async () => {
    try {
      const { terminalExecutor } = await import('./TerminalExecutor')
      terminalExecutor.clearLogs()
      return { success: true }
    } catch (error: any) {
      console.error("Error clearing terminal logs:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("terminal-get-command-history", async () => {
    try {
      const { terminalExecutor } = await import('./TerminalExecutor')
      return terminalExecutor.getCommandHistory()
    } catch (error: any) {
      console.error("Error getting command history:", error)
      return []
    }
  })

  ipcMain.handle("terminal-get-system-info", async () => {
    try {
      const { terminalExecutor } = await import('./TerminalExecutor')
      return await terminalExecutor.getSystemInfo()
    } catch (error: any) {
      console.error("Error getting system info:", error)
      return {}
    }
  })

  ipcMain.handle("terminal-get-available-intents", async () => {
    try {
      const { terminalExecutor } = await import('./TerminalExecutor')
      return terminalExecutor.getAvailableIntents()
    } catch (error: any) {
      console.error("Error getting available intents:", error)
      return []
    }
  })

  // ============================================================================
  // Execution Agent IPC Handlers - Intelligent Task Execution
  // ============================================================================

  ipcMain.handle("agent-get-installed-apps", async () => {
    try {
      const { executionAgent } = await import('./ExecutionAgent')
      return await executionAgent.getInstalledApps()
    } catch (error: any) {
      console.error("Error getting installed apps:", error)
      return []
    }
  })

  ipcMain.handle("agent-get-apps-by-type", async (_event, type: string) => {
    try {
      const { executionAgent } = await import('./ExecutionAgent')
      return await executionAgent.getAppsByType(type as any)
    } catch (error: any) {
      console.error("Error getting apps by type:", error)
      return []
    }
  })

  ipcMain.handle("agent-open-app", async (_event, appPath: string) => {
    try {
      const { executionAgent } = await import('./ExecutionAgent')
      await executionAgent.openApp(appPath)
      return { success: true }
    } catch (error: any) {
      console.error("Error opening app:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("agent-open-app-by-name", async (_event, appName: string) => {
    try {
      const { executionAgent } = await import('./ExecutionAgent')
      return await executionAgent.openAppByName(appName)
    } catch (error: any) {
      console.error("Error opening app by name:", error)
      return { success: false, message: error.message }
    }
  })

  ipcMain.handle("agent-get-mcp-status", async () => {
    try {
      const { executionAgent } = await import('./ExecutionAgent')
      return executionAgent.getMCPStatus()
    } catch (error: any) {
      console.error("Error getting MCP status:", error)
      return []
    }
  })

  ipcMain.handle("agent-check-mcp-available", async (_event, mcpId: string) => {
    try {
      const { executionAgent } = await import('./ExecutionAgent')
      return executionAgent.isMCPAvailable(mcpId)
    } catch (error: any) {
      console.error("Error checking MCP availability:", error)
      return { available: false, enabled: false, message: error.message }
    }
  })

  ipcMain.handle("agent-build-context", async () => {
    try {
      const { executionAgent } = await import('./ExecutionAgent')
      return await executionAgent.buildExecutionContext()
    } catch (error: any) {
      console.error("Error building execution context:", error)
      return null
    }
  })

  ipcMain.handle("agent-detect-task-intent", async (_event, message: string) => {
    try {
      const { executionAgent } = await import('./ExecutionAgent')
      return executionAgent.detectTaskIntent(message)
    } catch (error: any) {
      console.error("Error detecting task intent:", error)
      return null
    }
  })

  ipcMain.handle("agent-generate-execution-plan", async (_event, message: string) => {
    try {
      const { executionAgent } = await import('./ExecutionAgent')
      return await executionAgent.generateExecutionPlan(message)
    } catch (error: any) {
      console.error("Error generating execution plan:", error)
      return null
    }
  })

  ipcMain.handle("agent-execute-action", async (_event, option: any) => {
    try {
      const { executionAgent } = await import('./ExecutionAgent')
      return await executionAgent.executeAction(option)
    } catch (error: any) {
      console.error("Error executing action:", error)
      return { success: false, message: error.message }
    }
  })

  // ============================================================================
  // System Environment IPC Handlers - CLI Tool Detection & Management
  // ============================================================================

  ipcMain.handle("system-env-get-environment", async (_event, forceRefresh?: boolean) => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return await systemEnvironmentManager.getEnvironment(forceRefresh)
    } catch (error: any) {
      console.error("Error getting system environment:", error)
      return null
    }
  })

  ipcMain.handle("system-env-quick-check", async () => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return await systemEnvironmentManager.quickCheck()
    } catch (error: any) {
      console.error("Error performing quick check:", error)
      return { brew: false, wget: false, git: false, node: false }
    }
  })

  ipcMain.handle("system-env-is-tool-available", async (_event, toolName: string) => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return await systemEnvironmentManager.isCommandAvailable(toolName)
    } catch (error: any) {
      console.error("Error checking tool availability:", error)
      return false
    }
  })

  ipcMain.handle("system-env-get-tool-version", async (_event, toolName: string, versionFlag?: string) => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return await systemEnvironmentManager.getCommandVersion(toolName, versionFlag)
    } catch (error: any) {
      console.error("Error getting tool version:", error)
      return null
    }
  })

  ipcMain.handle("system-env-get-tool-path", async (_event, toolName: string) => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return await systemEnvironmentManager.getCommandPath(toolName)
    } catch (error: any) {
      console.error("Error getting tool path:", error)
      return null
    }
  })

  ipcMain.handle("system-env-get-tools-by-category", async (_event, category: string) => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return systemEnvironmentManager.getToolsByCategory(category as any)
    } catch (error: any) {
      console.error("Error getting tools by category:", error)
      return []
    }
  })

  ipcMain.handle("system-env-get-available-tools", async () => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return systemEnvironmentManager.getAvailableTools()
    } catch (error: any) {
      console.error("Error getting available tools:", error)
      return []
    }
  })

  ipcMain.handle("system-env-get-missing-essential", async () => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return systemEnvironmentManager.getMissingEssentialTools()
    } catch (error: any) {
      console.error("Error getting missing essential tools:", error)
      return []
    }
  })

  ipcMain.handle("system-env-get-install-command", async (_event, toolName: string) => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return systemEnvironmentManager.getInstallCommand(toolName)
    } catch (error: any) {
      console.error("Error getting install command:", error)
      return null
    }
  })

  ipcMain.handle("system-env-get-summary", async () => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return systemEnvironmentManager.getSummary()
    } catch (error: any) {
      console.error("Error getting system summary:", error)
      return 'Failed to get system summary'
    }
  })

  ipcMain.handle("system-env-refresh", async () => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      systemEnvironmentManager.clearCache()
      return await systemEnvironmentManager.getEnvironment(true)
    } catch (error: any) {
      console.error("Error refreshing system environment:", error)
      return null
    }
  })

  ipcMain.handle("system-env-export-json", async () => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return systemEnvironmentManager.exportAsJSON()
    } catch (error: any) {
      console.error("Error exporting system environment:", error)
      return '{}'
    }
  })

  ipcMain.handle("terminal-get-detailed-report", async () => {
    try {
      const { terminalExecutor } = await import('./TerminalExecutor')
      return await terminalExecutor.getDetailedSystemReport()
    } catch (error: any) {
      console.error("Error getting detailed system report:", error)
      return { environment: null, summary: 'Error', missingTools: [], availablePackageManagers: [] }
    }
  })

  ipcMain.handle("terminal-execute-with-tool-check", async (_event, command: string, options?: { workingDir?: string; description?: string; timeout?: number }) => {
    try {
      const { terminalExecutor } = await import('./TerminalExecutor')
      return await terminalExecutor.executeWithToolCheck(command, options)
    } catch (error: any) {
      console.error("Error executing with tool check:", error)
      return { success: false, output: '', error: error.message, exitCode: 1, signal: null, executionTime: 0, toolAvailable: false }
    }
  })

  ipcMain.handle("terminal-refresh-system-env", async () => {
    try {
      const { terminalExecutor } = await import('./TerminalExecutor')
      return await terminalExecutor.refreshSystemEnvironment()
    } catch (error: any) {
      console.error("Error refreshing system environment:", error)
      return null
    }
  })

  ipcMain.handle("system-env-get-stats", async () => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return systemEnvironmentManager.getStats()
    } catch (error: any) {
      console.error("Error getting system stats:", error)
      return null
    }
  })

  ipcMain.handle("system-env-get-unavailable-with-hints", async () => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return systemEnvironmentManager.getUnavailableToolsWithHints()
    } catch (error: any) {
      console.error("Error getting unavailable tools:", error)
      return []
    }
  })

  ipcMain.handle("system-env-get-detailed-report", async () => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return systemEnvironmentManager.getDetailedReport()
    } catch (error: any) {
      console.error("Error getting detailed report:", error)
      return null
    }
  })

  ipcMain.handle("system-env-has-all-essential", async () => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return systemEnvironmentManager.hasAllEssentialTools()
    } catch (error: any) {
      console.error("Error checking essential tools:", error)
      return false
    }
  })

  ipcMain.handle("system-env-get-scan-status", async () => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return systemEnvironmentManager.getScanStatus()
    } catch (error: any) {
      console.error("Error getting scan status:", error)
      return 'error'
    }
  })

  ipcMain.handle("system-env-is-ready", async () => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return systemEnvironmentManager.isReady()
    } catch (error: any) {
      console.error("Error checking if ready:", error)
      return false
    }
  })

  ipcMain.handle("system-env-wait-for-ready", async (_event, timeoutMs?: number) => {
    try {
      const { systemEnvironmentManager } = await import('./SystemEnvironmentManager')
      return await systemEnvironmentManager.waitForReady(timeoutMs)
    } catch (error: any) {
      console.error("Error waiting for ready:", error)
      return null
    }
  })

  // ============================================================================
  // Remote MCP Server IPC Handlers
  // ============================================================================

  ipcMain.handle("remote-mcp-get-registry", async () => {
    try {
      const { getRemoteRegistry } = await import('./RemoteMCPManager')
      return getRemoteRegistry()
    } catch (error: any) {
      console.error("Error getting remote MCP registry:", error)
      return []
    }
  })

  ipcMain.handle("remote-mcp-refresh-registry", async () => {
    try {
      const { refreshRemoteRegistry } = await import('./RemoteMCPManager')
      return await refreshRemoteRegistry()
    } catch (error: any) {
      console.error("Error refreshing remote MCP registry:", error)
      return []
    }
  })

  ipcMain.handle("remote-mcp-get-installed", async () => {
    try {
      const { getInstalledRemoteServers } = await import('./RemoteMCPManager')
      return getInstalledRemoteServers()
    } catch (error: any) {
      console.error("Error getting installed remote MCP servers:", error)
      return []
    }
  })

  ipcMain.handle("remote-mcp-install-server", async (_event, server: any, auth: any, headers?: Record<string, string>) => {
    try {
      const { installRemoteServer } = await import('./RemoteMCPManager')
      return await installRemoteServer(server, auth, headers)
    } catch (error: any) {
      console.error("Error installing remote MCP server:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("remote-mcp-install-custom-server", async (_event, name: string, url: string, auth: any, headers?: Record<string, string>) => {
    try {
      const { installCustomRemoteServer } = await import('./RemoteMCPManager')
      return await installCustomRemoteServer(name, url, auth, headers)
    } catch (error: any) {
      console.error("Error installing custom remote MCP server:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("remote-mcp-uninstall-server", async (_event, serverId: string) => {
    try {
      const { uninstallRemoteServer } = await import('./RemoteMCPManager')
      return await uninstallRemoteServer(serverId)
    } catch (error: any) {
      console.error("Error uninstalling remote MCP server:", error)
      return false
    }
  })

  ipcMain.handle("remote-mcp-connect-server", async (_event, serverId: string) => {
    try {
      const { connectRemoteServer } = await import('./RemoteMCPManager')
      return await connectRemoteServer(serverId)
    } catch (error: any) {
      console.error("Error connecting to remote MCP server:", error)
      return false
    }
  })

  ipcMain.handle("remote-mcp-disconnect-server", async (_event, serverId: string) => {
    try {
      const { disconnectRemoteServer } = await import('./RemoteMCPManager')
      return await disconnectRemoteServer(serverId)
    } catch (error: any) {
      console.error("Error disconnecting from remote MCP server:", error)
      return false
    }
  })

  ipcMain.handle("remote-mcp-toggle-server", async (_event, serverId: string, enabled: boolean) => {
    try {
      const { toggleRemoteServer } = await import('./RemoteMCPManager')
      return await toggleRemoteServer(serverId, enabled)
    } catch (error: any) {
      console.error("Error toggling remote MCP server:", error)
      return false
    }
  })

  ipcMain.handle("remote-mcp-update-config", async (_event, serverId: string, updates: any) => {
    try {
      const { updateRemoteServerConfig } = await import('./RemoteMCPManager')
      return updateRemoteServerConfig(serverId, updates)
    } catch (error: any) {
      console.error("Error updating remote MCP server config:", error)
      return false
    }
  })

  ipcMain.handle("remote-mcp-test-connection", async (_event, server: any) => {
    try {
      const { testRemoteConnection } = await import('./RemoteMCPManager')
      return await testRemoteConnection(server)
    } catch (error: any) {
      console.error("Error testing remote MCP connection:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("remote-mcp-check-health", async (_event, serverId: string) => {
    try {
      const { checkRemoteServerHealth } = await import('./RemoteMCPManager')
      return checkRemoteServerHealth(serverId)
    } catch (error: any) {
      console.error("Error checking remote MCP server health:", error)
      return { serverId, status: 'error', isConnected: false, error: error.message }
    }
  })

  ipcMain.handle("remote-mcp-get-connected-servers", async () => {
    try {
      const { getConnectedRemoteServers } = await import('./RemoteMCPManager')
      return getConnectedRemoteServers()
    } catch (error: any) {
      console.error("Error getting connected remote MCP servers:", error)
      return []
    }
  })

  ipcMain.handle("remote-mcp-get-all-tools", async () => {
    try {
      const { getAllRemoteTools } = await import('./RemoteMCPManager')
      const toolsMap = getAllRemoteTools()
      // Convert Map to object for IPC serialization
      const result: Record<string, any[]> = {}
      toolsMap.forEach((tools, serverId) => {
        result[serverId] = tools
      })
      return result
    } catch (error: any) {
      console.error("Error getting all remote MCP tools:", error)
      return {}
    }
  })

  ipcMain.handle("remote-mcp-call-tool", async (_event, serverId: string, toolName: string, args: Record<string, any>) => {
    try {
      const { callRemoteTool } = await import('./RemoteMCPManager')
      return await callRemoteTool(serverId, toolName, args)
    } catch (error: any) {
      console.error("Error calling remote MCP tool:", error)
      return { success: false, error: error.message, toolName, executionTime: 0 }
    }
  })

  ipcMain.handle("remote-mcp-find-tool-server", async (_event, toolName: string) => {
    try {
      const { findRemoteToolServer } = await import('./RemoteMCPManager')
      return findRemoteToolServer(toolName)
    } catch (error: any) {
      console.error("Error finding remote tool server:", error)
      return null
    }
  })

  // ============================================================================
  // Combined MCP Tools (Local + Remote)
  // ============================================================================

  ipcMain.handle("mcp-get-all-connected-servers-with-tools", async () => {
    try {
      const { getConnectedMCPServers } = await import('./MCPManager')
      const { getConnectedRemoteServers } = await import('./RemoteMCPManager')

      const localServers = (await getConnectedMCPServers()).map(s => ({ ...s, isRemote: false }))
      const remoteServers = getConnectedRemoteServers()

      return [...localServers, ...remoteServers]
    } catch (error: any) {
      console.error("Error getting all connected MCP servers:", error)
      return []
    }
  })

  ipcMain.handle("mcp-call-any-tool", async (_event, toolName: string, args: Record<string, any>) => {
    try {
      // First try to find in local servers
      const { mcpClient } = await import('./MCPClient')
      const localServer = mcpClient.findToolServer(toolName)

      if (localServer) {
        return await mcpClient.callTool(localServer.serverId, toolName, args)
      }

      // Then try remote servers
      const { findRemoteToolServer, callRemoteTool } = await import('./RemoteMCPManager')
      const remoteServer = findRemoteToolServer(toolName)

      if (remoteServer) {
        return await callRemoteTool(remoteServer.serverId, toolName, args)
      }

      return { success: false, error: `Tool not found: ${toolName}`, toolName, executionTime: 0 }
    } catch (error: any) {
      console.error("Error calling MCP tool:", error)
      return { success: false, error: error.message, toolName, executionTime: 0 }
    }
  })

  // ============================================================================
  // Intelligent MCP Server Selection IPC Handlers
  // ============================================================================

  ipcMain.handle("mcp-analyze-intent", async (_event, prompt: string) => {
    try {
      const { mcpServerSelector } = await import('./MCPServerSelector')
      const { getRegistryServers, getInstalledServers } = await import('./MCPManager')

      // Update selector with current servers
      mcpServerSelector.updateServers(getRegistryServers(), getInstalledServers())

      return mcpServerSelector.analyzeIntent(prompt)
    } catch (error: any) {
      console.error("Error analyzing intent:", error)
      return { primaryIntent: 'unknown', confidence: 0, secondaryIntents: [], entities: {}, matchedKeywords: [] }
    }
  })

  ipcMain.handle("mcp-select-servers", async (_event, prompt: string) => {
    try {
      const { mcpServerSelector } = await import('./MCPServerSelector')
      const { getRegistryServers, getInstalledServers } = await import('./MCPManager')

      // Update selector with current servers
      mcpServerSelector.updateServers(getRegistryServers(), getInstalledServers())

      return mcpServerSelector.selectServers(prompt)
    } catch (error: any) {
      console.error("Error selecting servers:", error)
      return { recommendedServers: [], intent: { primaryIntent: 'unknown', confidence: 0 }, suggestedTools: [], requiresUserAction: false }
    }
  })

  ipcMain.handle("mcp-find-tool-for-action", async (_event, action: string, context?: string) => {
    try {
      const { mcpServerSelector } = await import('./MCPServerSelector')
      const { getRegistryServers, getInstalledServers } = await import('./MCPManager')

      mcpServerSelector.updateServers(getRegistryServers(), getInstalledServers())

      return mcpServerSelector.findToolForAction(action, context)
    } catch (error: any) {
      console.error("Error finding tool for action:", error)
      return null
    }
  })

  ipcMain.handle("mcp-get-servers-for-tool", async (_event, toolName: string) => {
    try {
      const { mcpServerSelector } = await import('./MCPServerSelector')
      const { getRegistryServers, getInstalledServers } = await import('./MCPManager')

      mcpServerSelector.updateServers(getRegistryServers(), getInstalledServers())

      return mcpServerSelector.getServersForTool(toolName)
    } catch (error: any) {
      console.error("Error getting servers for tool:", error)
      return []
    }
  })

  // ============================================================================
  // MCP Tool Orchestration IPC Handlers
  // ============================================================================

  ipcMain.handle("mcp-create-execution-plan", async (_event, userRequest: string) => {
    try {
      const { mcpToolOrchestrator } = await import('./MCPToolOrchestrator')
      const { mcpServerSelector } = await import('./MCPServerSelector')
      const { getRegistryServers, getInstalledServers } = await import('./MCPManager')

      // Update selector with current servers
      mcpServerSelector.updateServers(getRegistryServers(), getInstalledServers())

      return mcpToolOrchestrator.createPlan(userRequest)
    } catch (error: any) {
      console.error("Error creating execution plan:", error)
      return { planId: '', userRequest, steps: [], estimatedTime: 0, confidence: 0, requiredServers: [], missingServers: [], canExecute: false, blockingReason: error.message }
    }
  })

  ipcMain.handle("mcp-execute-plan", async (_event, plan: any, context?: any) => {
    try {
      const { mcpToolOrchestrator } = await import('./MCPToolOrchestrator')
      const { mcpClient } = await import('./MCPClient')

      // Set up tool executor if not already set
      mcpToolOrchestrator.setToolExecutor(async (serverId, toolName, args) => {
        return await mcpClient.callTool(serverId, toolName, args)
      })

      return await mcpToolOrchestrator.executePlan(plan, context)
    } catch (error: any) {
      console.error("Error executing plan:", error)
      return { planId: plan.planId, success: false, stepResults: [], totalExecutionTime: 0, failedSteps: [], summary: `Execution failed: ${error.message}` }
    }
  })

  ipcMain.handle("mcp-analyze-request", async (_event, userRequest: string) => {
    try {
      const { mcpToolOrchestrator } = await import('./MCPToolOrchestrator')
      const { mcpServerSelector } = await import('./MCPServerSelector')
      const { getRegistryServers, getInstalledServers } = await import('./MCPManager')

      mcpServerSelector.updateServers(getRegistryServers(), getInstalledServers())

      return mcpToolOrchestrator.analyzeRequest(userRequest)
    } catch (error: any) {
      console.error("Error analyzing request:", error)
      return { plan: { steps: [], canExecute: false }, recommendations: [], alternatives: [] }
    }
  })

  ipcMain.handle("mcp-get-execution-history", async (_event, planId: string) => {
    try {
      const { mcpToolOrchestrator } = await import('./MCPToolOrchestrator')
      return mcpToolOrchestrator.getExecutionHistory(planId)
    } catch (error: any) {
      console.error("Error getting execution history:", error)
      return undefined
    }
  })

  // ============================================================================
  // Connect MCP and Terminal log events to ConsoleWindowManager
  // This ensures logs are forwarded to console windows in real-time
  // ============================================================================

  // Connect MCPClient log events to ConsoleWindowManager
  import('./MCPClient').then(({ mcpClient }) => {
    mcpClient.on('log', (log: any) => {
      consoleWindowManager.sendMCPLog(log)
    })
  }).catch((err) => {
    console.warn('Failed to connect MCPClient log events:', err)
  })

  // Connect TerminalExecutor log events to ConsoleWindowManager
  import('./TerminalExecutor').then(({ terminalExecutor }) => {
    terminalExecutor.on('log', (log: any) => {
      consoleWindowManager.sendTerminalLog(log)
    })
  }).catch((err) => {
    console.warn('Failed to connect TerminalExecutor log events:', err)
  })

  // Connect RemoteMCPClient log events to ConsoleWindowManager
  import('./RemoteMCPClient').then(({ remoteMCPClient }) => {
    remoteMCPClient.on('log', (log: any) => {
      consoleWindowManager.sendMCPLog({ ...log, isRemote: true })
    })
  }).catch((err) => {
    console.warn('Failed to connect RemoteMCPClient log events:', err)
  })

  // ============================================================================
  // Model Registry IPC Handlers - Unified Model Loading Layer
  // ============================================================================

  ipcMain.handle("model-registry-get-all-models", async (_event, apiKeys: Record<string, string>) => {
    try {
      const { modelRegistry } = await import('../src/lib/ModelRegistry')
      return await modelRegistry.getAllModels(apiKeys)
    } catch (error: any) {
      console.error("Error getting all models:", error)
      return []
    }
  })

  ipcMain.handle("model-registry-get-provider-models", async (_event, provider: string, apiKey: string) => {
    try {
      const { modelRegistry } = await import('../src/lib/ModelRegistry')
      return await modelRegistry.getModelsForProvider(provider as 'openai' | 'google' | 'anthropic', apiKey)
    } catch (error: any) {
      console.error(`Error getting models for ${provider}:`, error)
      return []
    }
  })

  ipcMain.handle("model-registry-get-provider-status", async (_event, provider: string) => {
    try {
      const { modelRegistry } = await import('../src/lib/ModelRegistry')
      return modelRegistry.getProviderStatus(provider as 'openai' | 'google' | 'anthropic')
    } catch (error: any) {
      console.error(`Error getting provider status for ${provider}:`, error)
      return null
    }
  })

  ipcMain.handle("model-registry-get-all-statuses", async () => {
    try {
      const { modelRegistry } = await import('../src/lib/ModelRegistry')
      return modelRegistry.getAllProviderStatuses()
    } catch (error: any) {
      console.error("Error getting all provider statuses:", error)
      return []
    }
  })

  ipcMain.handle("model-registry-clear-cache", async (_event, provider?: string) => {
    try {
      const { modelRegistry } = await import('../src/lib/ModelRegistry')
      modelRegistry.clearCache(provider as 'openai' | 'google' | 'anthropic' | undefined)
      return { success: true }
    } catch (error: any) {
      console.error("Error clearing model registry cache:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("model-registry-get-chat-models", async (_event, apiKeys: Record<string, string>) => {
    try {
      const { modelRegistry } = await import('../src/lib/ModelRegistry')
      const allModels = await modelRegistry.getAllModels(apiKeys)
      return modelRegistry.getChatModels(allModels)
    } catch (error: any) {
      console.error("Error getting chat models:", error)
      return []
    }
  })

  ipcMain.handle("model-registry-get-vision-models", async (_event, apiKeys: Record<string, string>) => {
    try {
      const { modelRegistry } = await import('../src/lib/ModelRegistry')
      const allModels = await modelRegistry.getAllModels(apiKeys)
      return modelRegistry.getVisionModels(allModels)
    } catch (error: any) {
      console.error("Error getting vision models:", error)
      return []
    }
  })

  // ============================================================================
  // Figma OAuth IPC Handlers
  // ============================================================================

  ipcMain.handle("figma-oauth-get-state", async () => {
    try {
      const { getFigmaOAuthState } = await import('./FigmaOAuthManager')
      return getFigmaOAuthState()
    } catch (error: any) {
      console.error("Error getting Figma OAuth state:", error)
      return { isConfigured: false, isAuthenticated: false }
    }
  })

  ipcMain.handle("figma-oauth-save-credentials", async (_event, clientId: string, clientSecret: string) => {
    try {
      const { saveFigmaOAuthCredentials } = await import('./FigmaOAuthManager')
      saveFigmaOAuthCredentials({ clientId, clientSecret })
      return { success: true }
    } catch (error: any) {
      console.error("Error saving Figma OAuth credentials:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("figma-oauth-start-flow", async () => {
    try {
      const { startFigmaOAuthFlow } = await import('./FigmaOAuthManager')
      return await startFigmaOAuthFlow()
    } catch (error: any) {
      console.error("Error starting Figma OAuth flow:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("figma-oauth-handle-callback", async (_event, code: string, state: string) => {
    try {
      const { handleFigmaOAuthCallback } = await import('./FigmaOAuthManager')
      return await handleFigmaOAuthCallback(code, state)
    } catch (error: any) {
      console.error("Error handling Figma OAuth callback:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("figma-oauth-refresh-token", async () => {
    try {
      const { refreshFigmaOAuthToken } = await import('./FigmaOAuthManager')
      return await refreshFigmaOAuthToken()
    } catch (error: any) {
      console.error("Error refreshing Figma OAuth token:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("figma-oauth-get-access-token", async () => {
    try {
      const { getFigmaAccessToken } = await import('./FigmaOAuthManager')
      return await getFigmaAccessToken()
    } catch (error: any) {
      console.error("Error getting Figma access token:", error)
      return { error: error.message }
    }
  })

  ipcMain.handle("figma-oauth-logout", async () => {
    try {
      const { clearFigmaOAuthTokens } = await import('./FigmaOAuthManager')
      clearFigmaOAuthTokens()
      return { success: true }
    } catch (error: any) {
      console.error("Error logging out of Figma:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("figma-oauth-clear-all", async () => {
    try {
      const { clearFigmaOAuth } = await import('./FigmaOAuthManager')
      clearFigmaOAuth()
      return { success: true }
    } catch (error: any) {
      console.error("Error clearing Figma OAuth:", error)
      return { success: false, error: error.message }
    }
  })

  // ============================================================================
  // Keyboard Shortcuts IPC Handlers
  // ============================================================================

  ipcMain.handle("get-shortcuts", async () => {
    try {
      const shortcutManager = appState.shortcutsHelper.getManager()
      return shortcutManager.getShortcuts()
    } catch (error: any) {
      console.error("Error getting shortcuts:", error)
      return []
    }
  })

  ipcMain.handle("get-shortcuts-by-category", async () => {
    try {
      const shortcutManager = appState.shortcutsHelper.getManager()
      return shortcutManager.getShortcutsByCategory()
    } catch (error: any) {
      console.error("Error getting shortcuts by category:", error)
      return { primary: [], navigation: [], window: [], system: [] }
    }
  })

  ipcMain.handle("save-shortcuts", async (_event, shortcuts: Record<string, string>) => {
    try {
      const shortcutManager = appState.shortcutsHelper.getManager()
      return shortcutManager.saveShortcuts(shortcuts)
    } catch (error: any) {
      console.error("Error saving shortcuts:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("reset-shortcuts", async () => {
    try {
      const shortcutManager = appState.shortcutsHelper.getManager()
      return shortcutManager.resetToDefaults()
    } catch (error: any) {
      console.error("Error resetting shortcuts:", error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle("validate-shortcut", async (_event, id: string, accelerator: string) => {
    try {
      const shortcutManager = appState.shortcutsHelper.getManager()
      return shortcutManager.validateShortcut(id, accelerator)
    } catch (error: any) {
      console.error("Error validating shortcut:", error)
      return { valid: false, error: error.message }
    }
  })
}
