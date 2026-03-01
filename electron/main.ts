import { app, BrowserWindow, protocol, dialog } from "electron"
import path from "path"
import { initializeIpcHandlers } from "./ipcHandlers"
import { WindowHelper } from "./WindowHelper"
import { ScreenshotHelper } from "./ScreenshotHelper"
import { ShortcutsHelper } from "./shortcuts"
import { ProcessingHelper } from "./ProcessingHelper"
import { ChatHelper } from "./ChatHelper"
import { AudioHelper } from "./AudioHelper"
import { autoUpdater } from "electron-updater"
import { initAutoUpdater } from "./autoUpdater"
import { AuthManager } from "./AuthManager"
import { supabaseAuth } from "./SupabaseAuthManager"
import { URL } from "url"
import { consoleWindowManager } from "./ConsoleWindowManager"
import { loggingService } from "./LoggingService"

// Global error handler for uncaught exceptions (like spawn ENOENT)
process.on('uncaughtException', (error: Error) => {
  console.error('[Main] Uncaught Exception:', error.message)

  // Log the crash to Supabase
  loggingService.logUncaughtException(error).catch(() => {
    // Ignore logging errors to prevent infinite loops
  })

  // Handle specific ENOENT errors gracefully
  if (error.message.includes('ENOENT') && error.message.includes('spawn')) {
    const command = error.message.match(/spawn\s+(\w+)/)?.[1] || 'unknown'
    console.warn(`[Main] Command not found: ${command} - continuing without it`)

    // Don't crash the app for missing optional commands like brew
    if (['brew', 'ffmpeg', 'node', 'npm'].includes(command)) {
      console.log(`[Main] Optional dependency '${command}' not found. Some features may be unavailable.`)
      return // Don't rethrow - allow app to continue
    }
  }

  // For other critical errors, show dialog and exit gracefully
  if (app.isReady()) {
    dialog.showErrorBox('Application Error',
      `An unexpected error occurred:\n\n${error.message}\n\nThe application will continue, but some features may not work correctly.`)
  }
})

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason: any) => {
  console.error('[Main] Unhandled Promise Rejection:', reason)

  // Log the rejection to Supabase
  loggingService.logUnhandledRejection(reason).catch(() => {
    // Ignore logging errors to prevent infinite loops
  })
  // Don't crash - just log
})

export class AppState {
  private static instance: AppState | null = null

  private windowHelper: WindowHelper
  private screenshotHelper: ScreenshotHelper
  public shortcutsHelper: ShortcutsHelper
  public processingHelper: ProcessingHelper
  public chatHelper: ChatHelper
  public audioHelper: AudioHelper

  // View management
  private view: "queue" = "queue"

  private problemInfo: {
    problem_statement: string
    input_format: Record<string, any>
    output_format: Record<string, any>
    constraints: Array<Record<string, any>>
    test_cases: Array<Record<string, any>>
  } | null = null // Allow null

  private hasDebugged: boolean = false

  // Processing events
  public readonly PROCESSING_EVENTS = {
    //global states
    UNAUTHORIZED: "procesing-unauthorized",
    NO_SCREENSHOTS: "processing-no-screenshots",
    API_KEY_OUT_OF_CREDITS: "processing-api-key-out-of-credits",

    //states for generating the initial solution
    INITIAL_START: "initial-start",
    PROBLEM_EXTRACTED: "problem-extracted",
    SOLUTION_SUCCESS: "solution-success",
    INITIAL_SOLUTION_ERROR: "solution-error",

    //states for processing the debugging
    DEBUG_START: "debug-start",
    DEBUG_SUCCESS: "debug-success",
    DEBUG_ERROR: "debug-error"
  } as const

  constructor() {
    // Initialize WindowHelper with this
    this.windowHelper = new WindowHelper(this)

    // Initialize ScreenshotHelper
    this.screenshotHelper = new ScreenshotHelper(this.view)

    // Initialize ProcessingHelper
    this.processingHelper = new ProcessingHelper(this)

    // Initialize ShortcutsHelper
    this.shortcutsHelper = new ShortcutsHelper(this)

    // Initialize ChatHelper
    this.chatHelper = new ChatHelper()

    // Initialize AudioHelper
    this.audioHelper = new AudioHelper()

    // Set up audio helper with AI service integration
    this.setupAudioIntegration()
  }

  public static getInstance(): AppState {
    if (!AppState.instance) {
      AppState.instance = new AppState()
    }
    return AppState.instance
  }

  // Getters and Setters
  public getMainWindow(): BrowserWindow | null {
    return this.windowHelper.getMainWindow()
  }

  public getView(): "queue" {
    return this.view
  }

  public setView(view: "queue"): void {
    this.view = view
    this.screenshotHelper.setView(view)
  }

  public isVisible(): boolean {
    return this.windowHelper.isVisible()
  }

  public getScreenshotHelper(): ScreenshotHelper {
    return this.screenshotHelper
  }

  public getProblemInfo(): any {
    return this.problemInfo
  }

  public setProblemInfo(problemInfo: any): void {
    this.problemInfo = problemInfo
  }

  public getScreenshotQueue() {
    return this.screenshotHelper.getScreenshotQueue()
  }

  public getExtraScreenshotQueue() {
    return this.screenshotHelper.getExtraScreenshotQueue()
  }

  // Window management methods
  public createWindow(): void {
    this.windowHelper.createWindow()
    // Set main window reference for console window manager
    const mainWindow = this.windowHelper.getMainWindow()
    if (mainWindow) {
      consoleWindowManager.setMainWindow(mainWindow)
    }
  }

  public hideMainWindow(): void {
    this.windowHelper.hideMainWindow()
  }

  public showMainWindow(): void {
    this.windowHelper.showMainWindow()
  }

  public toggleMainWindow(): void {
    this.windowHelper.toggleMainWindow()
  }

  public setWindowDimensions(width: number, height: number): void {
    this.windowHelper.setWindowDimensions(width, height)
  }

  // Click-through control methods
  public setClickThrough(enable: boolean): void {
    this.windowHelper.setClickThrough(enable)
  }

  public enableClickThrough(): void {
    this.windowHelper.enableClickThrough()
  }

  public disableClickThrough(): void {
    this.windowHelper.disableClickThrough()
  }

  // Ghost mode (content protection) methods
  public setGhostMode(enable: boolean): void {
    this.windowHelper.setGhostMode(enable)
    // Sync ghost mode to all console windows
    consoleWindowManager.setGhostMode(enable)
  }

  public toggleGhostMode(): boolean {
    const enabled = this.windowHelper.toggleGhostMode()
    // Sync ghost mode to all console windows
    consoleWindowManager.setGhostMode(enabled)
    return enabled
  }

  public isGhostModeEnabled(): boolean {
    return this.windowHelper.isGhostModeEnabled()
  }

  public clearQueues(): void {
    this.screenshotHelper.clearQueues()

    // Clear problem info
    this.problemInfo = null

    // Reset view to initial state
    this.setView("queue")
  }

  // Screenshot management methods
  public async takeScreenshot() {
    if (!this.getMainWindow()) throw new Error("No main window available")

    const screenshot = await this.screenshotHelper.takeScreenshot(
      () => this.hideMainWindow(),
      () => this.showMainWindow()
    )

    return screenshot
  }

  // New optimized method for instant screen capture
  public async captureCurrentScreen() {
    if (!this.getMainWindow()) throw new Error("No main window available")

    const screenshot = await this.screenshotHelper.captureCurrentScreen()
    return screenshot
  }

  // New method for instant capture and processing
  public async captureAndProcessInstantly() {
    if (!this.getMainWindow()) throw new Error("No main window available")

    await this.processingHelper.captureAndProcessInstantly()
  }

  public async getImagePreview(buffer: Buffer): Promise<string> {
    return this.screenshotHelper.getImagePreview(buffer)
  }

  // New method to get current screenshot
  public getCurrentScreenshot() {
    return this.screenshotHelper.getCurrentScreenshot()
  }

  // New method to check if capture is in progress
  public isCapturingScreenshot(): boolean {
    return this.screenshotHelper.isCapturingScreenshot()
  }

  public async deleteScreenshot(
    id: string
  ): Promise<{ success: boolean; error?: string }> {
    return this.screenshotHelper.deleteScreenshot(id)
  }

  // New methods to move the window
  public moveWindowLeft(): void {
    this.windowHelper.moveWindowLeft()
  }

  public moveWindowRight(): void {
    this.windowHelper.moveWindowRight()
  }
  public moveWindowDown(): void {
    this.windowHelper.moveWindowDown()
  }
  public moveWindowUp(): void {
    this.windowHelper.moveWindowUp()
  }

  public setHasDebugged(value: boolean): void {
    this.hasDebugged = value
  }

  public getHasDebugged(): boolean {
    return this.hasDebugged
  }

  // Chat methods
  public async sendChatMessage(message: string): Promise<{ text: string }> {
    return this.chatHelper.sendMessage(message)
  }

  // Audio methods
  public async startAudioCapture(): Promise<void> {
    return this.audioHelper.startAudioCapture()
  }

  public async stopAudioCapture(): Promise<void> {
    return this.audioHelper.stopAudioCapture()
  }

  public isAudioCaptureActive(): boolean {
    return this.audioHelper.isAudioCaptureActive()
  }

  public getConversationHistory() {
    return this.audioHelper.getConversationHistory()
  }

  public getCurrentTranscript(): string {
    return this.audioHelper.getCurrentTranscript()
  }

  public clearAudioTranscript(): void {
    this.audioHelper.clearTranscript()
  }

  public updateAudioConfig(config: any): void {
    this.audioHelper.updateAudioConfig(config)
  }

  public getAudioConfig() {
    return this.audioHelper.getAudioConfig()
  }

  public async playAIResponse(text: string): Promise<void> {
    return this.audioHelper.playAIResponse(text)
  }

  // Audio integration setup
  private setupAudioIntegration(): void {
    // Create a simplified AI service for the main process
    const mainProcessAIService = {
      generateResponse: async (prompt: string) => {
        try {
          // Get AI settings from store
          const store = require('./store').getStore()
          const aiSettings = store.get('aiSettings')

          if (!aiSettings) {
            throw new Error('AI settings not configured')
          }

          const currentProvider = aiSettings.providers[aiSettings.selectedProvider]
          if (!currentProvider.apiKey) {
            throw new Error('AI API key not configured')
          }

          // Import and use AI service
          const { AIService } = await import('../src/lib/aiService')
          const aiService = new AIService()

          const messages = [
            { role: 'user' as const, content: prompt }
          ]

          const response = await aiService.sendChatMessage(
            messages,
            aiSettings.selectedProvider,
            currentProvider.apiKey,
            currentProvider.selectedChatModel
          )

          if (response.success) {
            return response.data
          } else {
            throw new Error(response.error || 'AI request failed')
          }
        } catch (error) {
          console.error('AI service error in audio integration:', error)
          return 'AI service unavailable'
        }
      },

      transcribeAudio: async (audioData: any, provider: string, apiKey: string) => {
        try {
          console.log(`Transcribing with ${provider}, audio data type:`, typeof audioData)

          // Import and use AI service
          const { AIService } = await import('../src/lib/aiService')
          const aiService = new AIService()

          const result = await aiService.transcribeAudio(audioData, provider as any, apiKey)
          console.log('Transcription result:', result)
          return result
        } catch (error) {
          console.error(`Transcription error with ${provider}:`, error)
          throw error
        }
      }
    }

    this.audioHelper.setAIService(mainProcessAIService)

    // Set up audio event listeners
    this.audioHelper.on('questionDetected', (data) => {
      // Broadcast to renderer process
      const mainWindow = this.getMainWindow()
      if (mainWindow) {
        mainWindow.webContents.send('audio-question-detected', data)
      }
    })

    this.audioHelper.on('transcriptionReceived', (transcription) => {
      // Broadcast to renderer process
      const mainWindow = this.getMainWindow()
      if (mainWindow) {
        mainWindow.webContents.send('audio-transcription-received', transcription)
      }
    })

    this.audioHelper.on('audioLevel', (audioData) => {
      // Broadcast audio level data for waveform visualization
      const mainWindow = this.getMainWindow()
      if (mainWindow) {
        mainWindow.webContents.send('audio-level-update', audioData)
      }
    })

    this.audioHelper.on('userResponseRecorded', (data) => {
      // Broadcast to renderer process
      const mainWindow = this.getMainWindow()
      if (mainWindow) {
        mainWindow.webContents.send('audio-user-response-recorded', data)
      }
    })

    this.audioHelper.on('audioCaptureStarted', () => {
      const mainWindow = this.getMainWindow()
      if (mainWindow) {
        mainWindow.webContents.send('audio-capture-started')
      }
    })

    this.audioHelper.on('audioCaptureStopped', () => {
      const mainWindow = this.getMainWindow()
      if (mainWindow) {
        mainWindow.webContents.send('audio-capture-stopped')
      }
    })
  }
}

// Application initialization
async function initializeApp() {
  const appState = AppState.getInstance()

  // Create main window
  app.whenReady().then(async () => {
    // Log app launch event
    loggingService.logAppLaunch().catch(err => {
      console.warn('[Main] Failed to log app launch:', err)
    })

    // Initialize MCP Manager to refresh registry cache
    const { initializeMCPManager } = await import('./MCPManager')
    initializeMCPManager()

    // Initialize System Environment Manager - silent background scan
    // Detects all CLI tools, package managers, shells, and system info
    const { initializeSystemEnvironment } = await import('./SystemEnvironmentManager')
    initializeSystemEnvironment() // Runs silently in background, non-blocking

    appState.createWindow()
    initializeIpcHandlers(appState)
    initAutoUpdater()
    setupDeepLinking(appState)

    // Register global shortcuts after window creation
    appState.shortcutsHelper.registerGlobalShortcuts()

    // Initialize System Agent for full macOS integration
    // Provides command execution, app automation, file management, and background tasks
    const mainWindow = appState.getMainWindow()
    if (mainWindow) {
      const { initializeSystemAgent } = await import('./system-agent/SystemAgentManager')
      const { registerSystemAgentHandlers } = await import('./system-agent/systemAgentHandlers')

      // Initialize the agent with main window reference
      await initializeSystemAgent(mainWindow)

      // Register IPC handlers for renderer communication
      registerSystemAgentHandlers(mainWindow)

      console.log('[Main] System Agent initialized')

      // Initialize Autonomous Agent
      const { registerAutonomousAgentHandlers } = await import('./autonomous-agent/autonomousAgentHandlers')
      registerAutonomousAgentHandlers(mainWindow)
      console.log('[Main] Autonomous Agent handlers registered')

      // Initialize Google ADK Integration
      try {
        const { registerAdkHandlers } = await import('./adk/adkHandlers')
        registerAdkHandlers()
        console.log('[Main] Google ADK handlers registered')
      } catch (adkErr) {
        console.warn('[Main] Google ADK handlers could not be registered (non-fatal):', adkErr instanceof Error ? adkErr.message : adkErr)
      }
    }
  })

  app.on("activate", () => {
    console.log("App activated")
    if (appState.getMainWindow() === null) {
      appState.createWindow()
    }
  })

  // Quit when all windows are closed, except on macOS
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit()
    }
  })

  // Log app close event before quitting
  app.on('before-quit', async (event) => {
    // Prevent default quit to allow async logging
    event.preventDefault()

    try {
      // Log app close event with session duration
      await loggingService.logAppClose()

      // Flush any pending logs
      await loggingService.flushPendingLogs()
    } catch (err) {
      console.warn('[Main] Failed to log app close:', err)
    }

    // Remove the listener to prevent infinite loop and quit
    app.removeAllListeners('before-quit')
    app.quit()
  })

  app.dock?.hide() // Hide dock icon (optional)
  app.commandLine.appendSwitch("disable-background-timer-throttling")
}

// Start the application
initializeApp().catch(console.error)

function setupDeepLinking(appState: AppState) {
  const auth = new AuthManager()

  // Register the app as the default protocol client for nexus-v
  if (process.defaultApp) {
    if (process.argv.length >= 2) {
      app.setAsDefaultProtocolClient('nexus-v', process.execPath, [path.resolve(process.argv[1])])
    }
  } else {
    app.setAsDefaultProtocolClient('nexus-v')
  }

  // Helper function to handle Supabase OAuth callback
  const handleSupabaseOAuthCallback = async (urlStr: string) => {
    try {
      const win = appState.getMainWindow()
      if (win) {
        // Forward the URL to renderer for code exchange
        // The renderer's Supabase client has the PKCE code verifier needed to exchange the code
        console.log('[DeepLink] Forwarding OAuth callback URL to renderer for code exchange')
        win.webContents.send('supabase-oauth-callback-url', { url: urlStr })
        win.show()
        win.focus()
        return true
      } else {
        // If no window exists, create one first
        appState.createWindow()
        const newWin = appState.getMainWindow()
        if (newWin) {
          // Wait for window to be ready before sending
          newWin.webContents.once('did-finish-load', () => {
            newWin.webContents.send('supabase-oauth-callback-url', { url: urlStr })
          })
          return true
        }
      }
      return false
    } catch (e) {
      console.error('[DeepLink] Error forwarding OAuth callback:', e)
      return false
    }
  }


  // macOS: handle URLs when the app is already running
  app.on('open-url', async (event, urlStr) => {
    event.preventDefault()
    try {
      const url = new URL(urlStr)

      // Handle direct token flow from website (access_token + refresh_token in query params)
      // This is the primary flow when user signs in on the website and is redirected back to the app
      if (url.hostname === 'auth' &&
        url.searchParams.has('access_token') &&
        url.searchParams.has('refresh_token')) {
        const startTime = Date.now()
        console.log('[DeepLink] Received direct auth tokens from website at:', startTime)

        const accessToken = url.searchParams.get('access_token')!
        const refreshToken = url.searchParams.get('refresh_token')!
        const userId = url.searchParams.get('user_id') || ''
        const email = url.searchParams.get('email') || ''

        // OPTIMIZATION: Send tokens to renderer FIRST for fast UI response
        // Then persist in main process in the background (non-blocking)
        const win = appState.getMainWindow()
        if (win) {
          // Send tokens directly to renderer IMMEDIATELY - don't wait for persistence
          const ipcStartTime = Date.now()
          win.webContents.send('supabase-auth-tokens', {
            accessToken,
            refreshToken,
            userId,
            email
          })
          console.log(`[DeepLink] Auth tokens sent to renderer in ${Date.now() - ipcStartTime}ms`)
          win.show()
          win.focus()
        } else {
          // Create window first, then send tokens
          appState.createWindow()
          const newWin = appState.getMainWindow()
          if (newWin) {
            newWin.webContents.once('did-finish-load', () => {
              newWin.webContents.send('supabase-auth-tokens', {
                accessToken,
                refreshToken,
                userId,
                email
              })
              console.log('[DeepLink] Auth tokens sent to renderer after window creation')
            })
          }
        }

        // Persist session in main process in the BACKGROUND (non-blocking)
        // This ensures the session is available on app restart but doesn't block the UI
        const persistStartTime = Date.now()
        supabaseAuth.handleOAuthCallback(urlStr)
          .then(result => {
            if (result.success) {
              console.log(`[DeepLink] Session persisted in main process for: ${email} (took ${Date.now() - persistStartTime}ms)`)
            } else {
              console.error('[DeepLink] Failed to persist session in main process:', result.error)
            }
          })
          .catch(error => {
            console.error('[DeepLink] Error persisting session:', error)
          })

        console.log(`[DeepLink] Total deep link handling time: ${Date.now() - startTime}ms (persistence running in background)`)
        return
      }

      // Handle Supabase OAuth callback (PKCE code flow - used for in-app OAuth)
      if (url.hostname === 'auth' && (
        url.pathname === '/callback' ||
        url.hash.includes('access_token') ||
        url.searchParams.has('code')
      )) {
        const handled = await handleSupabaseOAuthCallback(urlStr)
        if (handled) return
      }

      // Handle Figma OAuth callback (nexus-v://oauth/figma/callback?code=...&state=...)
      if (url.hostname === 'oauth' && url.pathname === '/figma/callback') {
        console.log('[DeepLink] Received Figma OAuth callback')
        const code = url.searchParams.get('code')
        const state = url.searchParams.get('state')

        if (code && state) {
          try {
            const { handleFigmaOAuthCallback } = await import('./FigmaOAuthManager')
            const result = await handleFigmaOAuthCallback(code, state)

            const win = appState.getMainWindow()
            if (win) {
              // Notify renderer about OAuth result
              win.webContents.send('figma-oauth-result', result)
              win.show()
              win.focus()
            }

            if (result.success) {
              console.log('[DeepLink] Figma OAuth completed successfully')
              // Notify RemoteMCPManager to reconnect with new credentials
              const { connectToFigmaRemoteMCP } = await import('./RemoteMCPManager')
              connectToFigmaRemoteMCP().catch(err => {
                console.error('[DeepLink] Failed to connect to Figma Remote MCP:', err)
              })
            } else {
              console.error('[DeepLink] Figma OAuth failed:', result.error)
            }
          } catch (error) {
            console.error('[DeepLink] Error handling Figma OAuth callback:', error)
          }
        } else {
          console.error('[DeepLink] Figma OAuth callback missing code or state parameters')
        }
        return
      }

      if (url.hostname === 'auth') {
        // Handle auto-pair token authentication
        const token = url.searchParams.get('token')
        const userId = url.searchParams.get('userId')
        const email = url.searchParams.get('email')
        const deviceLabel = url.searchParams.get('device') || undefined

        // Handle login code exchange (legacy)
        const code = url.searchParams.get('code')

        // Auto-pair flow
        if (token && userId && email) {
          const result = await auth.processAutoPairToken(token, userId, email)
          if (result.success) {
            const win = appState.getMainWindow()
            if (win) {
              win.show()
              win.focus()
            } else {
              appState.createWindow()
            }
          } else {
            console.error('Auto-pair failed:', result.error)
          }
        }
        // Legacy code exchange flow
        else if (code) {
          const exchangeResult = await auth.exchangeLoginCode(code)
          if (exchangeResult.success && exchangeResult.token) {
            auth.setAuthState({
              token: exchangeResult.token,
              userId: exchangeResult.userId || '',
              deviceLabel
            })
            const win = appState.getMainWindow()
            if (win) {
              win.show()
              win.focus()
            } else {
              appState.createWindow()
            }
          }
        }
        // Legacy direct token flow
        else if (token) {
          const v = await auth.validateToken(token)
          if (v.valid) {
            auth.setAuthState({
              token,
              userId: v.userId || userId || '',
              deviceLabel
            })
            const win = appState.getMainWindow()
            if (win) {
              win.show()
              win.focus()
            } else {
              appState.createWindow()
            }
          }
        }
      }
    } catch (e) {
      console.error('Failed to handle deep link:', e)
    }
  })

  // Windows/Linux: capture protocol URL passed as argv on second-instance
  const gotLock = app.requestSingleInstanceLock()
  if (!gotLock) {
    app.quit()
    return
  }

  app.on('second-instance', async (_event, argv) => {
    try {
      const deepLinkArg = argv.find((a) => a.startsWith('nexus-v://'))
      if (deepLinkArg) {
        const url = new URL(deepLinkArg)

        // Handle Figma OAuth callback (nexus-v://oauth/figma/callback?code=...&state=...)
        if (url.hostname === 'oauth' && url.pathname === '/figma/callback') {
          console.log('[DeepLink] (second-instance) Received Figma OAuth callback')
          const code = url.searchParams.get('code')
          const state = url.searchParams.get('state')

          if (code && state) {
            try {
              const { handleFigmaOAuthCallback } = await import('./FigmaOAuthManager')
              const result = await handleFigmaOAuthCallback(code, state)

              const win = appState.getMainWindow()
              if (win) {
                win.webContents.send('figma-oauth-result', result)
                win.show()
                win.focus()
              }

              if (result.success) {
                console.log('[DeepLink] (second-instance) Figma OAuth completed successfully')
                const { connectToFigmaRemoteMCP } = await import('./RemoteMCPManager')
                connectToFigmaRemoteMCP().catch(err => {
                  console.error('[DeepLink] (second-instance) Failed to connect to Figma Remote MCP:', err)
                })
              } else {
                console.error('[DeepLink] (second-instance) Figma OAuth failed:', result.error)
              }
            } catch (error) {
              console.error('[DeepLink] (second-instance) Error handling Figma OAuth callback:', error)
            }
          }
          // Continue to show window at end of handler
        }

        if (url.hostname === 'auth') {
          // Handle direct token flow from website (access_token + refresh_token in query params)
          if (url.searchParams.has('access_token') && url.searchParams.has('refresh_token')) {
            const startTime = Date.now()
            console.log('[DeepLink] (second-instance) Received direct auth tokens from website at:', startTime)

            const accessToken = url.searchParams.get('access_token')!
            const refreshToken = url.searchParams.get('refresh_token')!
            const userId = url.searchParams.get('user_id') || ''
            const email = url.searchParams.get('email') || ''

            // OPTIMIZATION: Send tokens to renderer FIRST for fast UI response
            const win = appState.getMainWindow()
            if (win) {
              const ipcStartTime = Date.now()
              win.webContents.send('supabase-auth-tokens', {
                accessToken,
                refreshToken,
                userId,
                email
              })
              console.log(`[DeepLink] (second-instance) Auth tokens sent to renderer in ${Date.now() - ipcStartTime}ms`)
            }

            // Persist session in main process in the BACKGROUND (non-blocking)
            const persistStartTime = Date.now()
            supabaseAuth.handleOAuthCallback(deepLinkArg)
              .then(result => {
                if (result.success) {
                  console.log(`[DeepLink] (second-instance) Session persisted for: ${email} (took ${Date.now() - persistStartTime}ms)`)
                } else {
                  console.error('[DeepLink] (second-instance) Failed to persist session:', result.error)
                }
              })
              .catch(error => {
                console.error('[DeepLink] (second-instance) Error persisting session:', error)
              })

            console.log(`[DeepLink] (second-instance) Total handling time: ${Date.now() - startTime}ms`)
          } else {
            const token = url.searchParams.get('token')
            const userId = url.searchParams.get('userId')
            const email = url.searchParams.get('email')
            const deviceLabel = url.searchParams.get('device') || undefined
            const code = url.searchParams.get('code')

            // Auto-pair flow
            if (token && userId && email) {
              const result = await auth.processAutoPairToken(token, userId, email)
              if (!result.success) {
                console.error('Auto-pair failed:', result.error)
              }
            }
            // Legacy code exchange flow
            else if (code) {
              const exchangeResult = await auth.exchangeLoginCode(code)
              if (exchangeResult.success && exchangeResult.token) {
                auth.setAuthState({
                  token: exchangeResult.token,
                  userId: exchangeResult.userId || '',
                  deviceLabel
                })
              }
            }
            // Legacy direct token flow
            else if (token) {
              const v = await auth.validateToken(token)
              if (v.valid) {
                auth.setAuthState({
                  token,
                  userId: v.userId || userId || '',
                  deviceLabel
                })
              }
            }
          }
        }
      }
    } catch (e) {
      console.error('Failed to process second-instance deep link:', e)
    }

    const win = appState.getMainWindow()
    if (win) {
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
    }
  })
}
