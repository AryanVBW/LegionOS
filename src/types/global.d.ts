interface Window {
  electronAPI: {
    updateContentDimensions: (dimensions: {
      width: number
      height: number
    }) => Promise<void>
    getWindowBounds: () => Promise<{ x: number; y: number; width: number; height: number } | null>
    getScreenshots: () => Promise<Array<{ id: string; preview: string }>>

    //GLOBAL EVENTS
    onUnauthorized: (callback: () => void) => () => void
    onApiKeyOutOfCredits: (callback: () => void) => () => void
    onScreenshotTaken: (
      callback: (data: { path: string; preview: string }) => void
    ) => () => void
    onProcessingNoScreenshots: (callback: () => void) => () => void
    onResetView: (callback: () => void) => () => void
    takeScreenshot: () => Promise<void>
    processScreenshots: () => Promise<{ success: boolean; result?: any; error?: string }>

    // New optimized methods
    captureCurrentScreen: () => Promise<{ id: string; preview: string; timestamp: number }>
    captureAndProcessInstantly: () => Promise<{ success: boolean; message?: string; error?: string }>

    //INITIAL SOLUTION EVENTS
    deleteScreenshot: (
      path: string
    ) => Promise<{ success: boolean; error?: string }>
    onSolutionStart: (callback: () => void) => () => void
    onSolutionError: (callback: (error: string) => void) => () => void
    onSolutionSuccess: (callback: (data: any) => void) => () => void
    onProblemExtracted: (callback: (data: any) => void) => () => void

    onDebugSuccess: (callback: (data: any) => void) => () => void

    onDebugStart: (callback: () => void) => () => void
    onDebugError: (callback: (error: string) => void) => () => void

    openExternal: (url: string) => Promise<void>
    showItemInFolder: (path: string) => void
    openPath: (path: string) => Promise<string>

    // Chat functionality
    sendChatMessage: (message: string) => Promise<{ text: string }>
    onToggleChat: (callback: () => void) => () => void
    onToggleSettings: (callback: () => void) => () => void

    // AI Settings functionality
    getAISettings: () => Promise<{
      selectedProvider: 'openai' | 'google' | 'anthropic';
      providers: Record<string, {
        name: string;
        apiKey: string;
        models: string[];
        selectedModel: string;
        selectedChatModel: string;
        selectedScreenshotModel: string;
        isLoading: boolean;
      }>;
    } | null>
    saveAISettings: (settings: {
      selectedProvider: 'openai' | 'google' | 'anthropic';
      providers: Record<string, {
        name: string;
        apiKey: string;
        models: string[];
        selectedModel: string;
        selectedChatModel: string;
        selectedScreenshotModel: string;
        isLoading: boolean;
      }>;
    }) => Promise<{ success: boolean; error?: string }>
    fetchAIModels: (provider: 'openai' | 'google' | 'anthropic', apiKey: string) => Promise<string[]>

    // Additional optimized methods
    getCurrentScreenshot: () => Promise<{ id: string; preview: string; timestamp: number } | null>
    isCapturingScreenshot: () => Promise<boolean>

    // Click-through control methods
    setClickThrough: (enable: boolean) => Promise<{ success: boolean; error?: string }>
    enableClickThrough: () => Promise<{ success: boolean; error?: string }>
    disableClickThrough: () => Promise<{ success: boolean; error?: string }>

    // Ghost mode (content protection) methods
    setGhostMode: (enable: boolean) => Promise<{ success: boolean; enabled?: boolean; error?: string }>
    toggleGhostMode: () => Promise<{ success: boolean; enabled?: boolean; error?: string }>
    getGhostMode: () => Promise<{ success: boolean; enabled: boolean; error?: string }>

    // Chat settings methods
    getChatSettings: () => Promise<{
      width: number;
      height: number;
      position: { x: number; y: number };
      autoResize: boolean;
      maxHeight: number;
      minHeight: number;
    }>
    saveChatSettings: (settings: {
      width: number;
      height: number;
      position: { x: number; y: number };
      autoResize: boolean;
      maxHeight: number;
      minHeight: number;
    }) => Promise<{ success: boolean; error?: string }>

    // Audio functionality methods
    startAudioCapture: () => Promise<{ success: boolean; error?: string }>
    stopAudioCapture: () => Promise<{ success: boolean; error?: string }>
    getAudioStatus: () => Promise<{ isActive: boolean; config: any; error?: string }>
    getConversationHistory: () => Promise<any[]>
    getCurrentTranscript: () => Promise<string>
    clearAudioTranscript: () => Promise<{ success: boolean; error?: string }>
    updateAudioConfig: (config: any) => Promise<{ success: boolean; error?: string }>
    playAIResponse: (text: string) => Promise<{ success: boolean; error?: string }>

    // Audio event listeners
    onAudioQuestionDetected: (callback: (data: { question: string; suggestedAnswer: string; interactionId: string }) => void) => () => void
    onAudioTranscriptionReceived: (callback: (transcription: any) => void) => () => void
    onAudioUserResponseRecorded: (callback: (data: { interactionId: string; response: string }) => void) => () => void
    onAudioCaptureStarted: (callback: () => void) => () => void
    onAudioCaptureStopped: (callback: () => void) => () => void
    onAudioLevelUpdate: (callback: (data: { speaker: string; level: number; timestamp: number }) => void) => () => void

    // Transcription methods
    getTranscriptionProviders: () => Promise<any[]>
    setTranscriptionProvider: (provider: string, model?: string) => Promise<{ success: boolean; error?: string }>
    getTranscriptionModels: (provider: string, apiKey: string) => Promise<string[]>

    // Audio driver setup
    setupAudioDriver: () => Promise<any>
    listAudioDevices: () => Promise<any>

    // MCP Store methods
    mcpGetRegistry: () => Promise<any[]>
    mcpRefreshRegistry: () => Promise<any[]>
    mcpGetInstalled: () => Promise<any[]>
    mcpGetLastSync: () => Promise<string | null>
    mcpInstallServer: (server: any, envVars: Record<string, string>) => Promise<any>
    mcpUninstallServer: (serverId: string) => Promise<boolean>
    mcpUpdateServer: (serverId: string, version?: string) => Promise<any>
    mcpStartServer: (serverId: string) => Promise<boolean>
    mcpStopServer: (serverId: string) => Promise<boolean>
    mcpToggleServer: (serverId: string, enabled: boolean) => Promise<boolean>
    mcpUpdateConfig: (serverId: string, updates: any) => Promise<boolean>
    mcpCheckHealth: (serverId: string) => Promise<any>
    mcpCheckUpdates: () => Promise<Record<string, string>>

    // Chat History methods
    chatGetSessions: () => Promise<any[]>
    chatGetCurrentSession: () => Promise<any>
    chatGetSessionMessages: (sessionId?: string) => Promise<any[]>
    chatCreateNewSession: (title?: string) => Promise<string | null>
    chatSwitchSession: (sessionId: string) => Promise<boolean>
    chatDeleteSession: (sessionId: string) => Promise<{ success: boolean; error?: string }>
    chatClearAllHistory: () => Promise<{ success: boolean; error?: string }>
    chatExportHistory: () => Promise<any>
    chatSearchMessages: (query: string) => Promise<any[]>
    chatUpdateSessionTitle: (sessionId: string, title: string) => Promise<{ success: boolean; error?: string }>
    chatReloadSession: (sessionId: string) => Promise<{ success: boolean; session?: any; messages?: any[]; error?: string }>
    chatStartNewSessionOnLaunch: () => Promise<{ success: boolean; sessionId?: string; session?: any; error?: string }>

    // MCP Logs methods
    mcpGetLogs: () => Promise<any[]>
    mcpGetCurrentSessionLogs: () => Promise<any[]>
    mcpClearLogs: () => Promise<{ success: boolean; error?: string }>
    mcpGetConnectedServers: () => Promise<any[]>
    mcpCallTool: (serverId: string, toolName: string, args: Record<string, any>) => Promise<any>
    mcpGetAllTools: () => Promise<any>
    mcpGetConnectedServersWithTools: () => Promise<any[]>

    // MCP State change listener
    onMCPStateChanged: (callback: (servers: any[]) => void) => () => void

    // MCP Config methods
    mcpGetConfig: () => Promise<any>
    mcpSaveConfig: (config: any) => Promise<{ success: boolean; error?: string }>
    mcpGetConfigPath: () => Promise<string>

    // Remote MCP Server methods
    remoteMcpGetRegistry: () => Promise<any[]>
    remoteMcpRefreshRegistry: () => Promise<any[]>
    remoteMcpGetInstalled: () => Promise<any[]>
    remoteMcpInstallServer: (server: any, auth: any, headers?: Record<string, string>) => Promise<{ success: boolean; serverId?: string; error?: string }>
    remoteMcpInstallCustomServer: (name: string, url: string, auth: any, headers?: Record<string, string>) => Promise<{ success: boolean; serverId?: string; error?: string }>
    remoteMcpUninstallServer: (serverId: string) => Promise<boolean>
    remoteMcpConnectServer: (serverId: string) => Promise<boolean>
    remoteMcpDisconnectServer: (serverId: string) => Promise<boolean>
    remoteMcpToggleServer: (serverId: string, enabled: boolean) => Promise<boolean>
    remoteMcpUpdateConfig: (serverId: string, updates: any) => Promise<boolean>
    remoteMcpTestConnection: (server: any) => Promise<{ success: boolean; serverInfo?: any; error?: string }>
    remoteMcpCheckHealth: (serverId: string) => Promise<{ serverId: string; status: string; isConnected: boolean; error?: string }>
    remoteMcpGetConnectedServers: () => Promise<any[]>
    remoteMcpGetAllTools: () => Promise<any>
    remoteMcpCallTool: (serverId: string, toolName: string, args: Record<string, any>) => Promise<any>
    remoteMcpFindToolServer: (toolName: string) => Promise<{ serverId: string; serverName: string } | null>

    // Combined MCP methods (Local + Remote)
    mcpGetAllConnectedServersWithTools: () => Promise<any[]>
    mcpCallAnyTool: (toolName: string, args: Record<string, any>) => Promise<any>

    // Remote MCP State change listener
    onRemoteMCPStateChanged: (callback: (servers: any[]) => void) => () => void

    // Figma OAuth methods
    figmaOAuthGetState: () => Promise<{ isConfigured: boolean; isAuthenticated: boolean; credentials?: any; tokens?: any }>
    figmaOAuthSaveCredentials: (clientId: string, clientSecret: string) => Promise<{ success: boolean; error?: string }>
    figmaOAuthStartFlow: () => Promise<{ success: boolean; error?: string }>
    figmaOAuthHandleCallback: (code: string, state: string) => Promise<{ success: boolean; error?: string }>
    figmaOAuthRefreshToken: () => Promise<{ success: boolean; error?: string }>
    figmaOAuthGetAccessToken: () => Promise<{ token?: string; error?: string }>
    figmaOAuthLogout: () => Promise<{ success: boolean; error?: string }>
    figmaOAuthClearAll: () => Promise<{ success: boolean; error?: string }>

    // Terminal Executor methods - Smart OS/Terminal Integration
    terminalExecuteCommand: (command: string, options?: { workingDir?: string; description?: string; timeout?: number }) => Promise<{
      success: boolean;
      output: string;
      error?: string;
      exitCode: number | null;
      signal: string | null;
      executionTime: number;
      pid?: number;
    }>
    terminalExecuteFromIntent: (userMessage: string) => Promise<{
      detected: boolean;
      intent?: string;
      command?: string;
      result?: {
        success: boolean;
        output: string;
        error?: string;
        exitCode: number | null;
        signal: string | null;
        executionTime: number;
      };
    }>
    terminalDetectIntent: (message: string) => Promise<{ intent: string; command: string; arg?: string } | null>
    terminalHasIntent: (message: string) => Promise<boolean>
    terminalCancelCommand: (commandId: string) => Promise<boolean>
    terminalGetLogs: () => Promise<any[]>
    terminalGetRecentLogs: (count?: number) => Promise<any[]>
    terminalClearLogs: () => Promise<{ success: boolean; error?: string }>
    terminalGetCommandHistory: () => Promise<any[]>
    terminalGetSystemInfo: () => Promise<Record<string, string>>
    terminalGetAvailableIntents: () => Promise<string[]>

    // Console Window methods - Separate windows for MCP and Terminal consoles
    consoleOpen: (type: 'mcp' | 'terminal') => Promise<{ success: boolean }>
    consoleClose: (type: 'mcp' | 'terminal') => Promise<{ success: boolean }>
    consoleToggle: (type: 'mcp' | 'terminal') => Promise<{ success: boolean; isVisible: boolean }>
    consoleIsVisible: (type: 'mcp' | 'terminal') => Promise<boolean>
    consoleSendMCPLogs: (logs: any[]) => Promise<{ success: boolean }>
    consoleSendTerminalLogs: (logs: any[]) => Promise<{ success: boolean }>
    consoleClearMCP: () => Promise<{ success: boolean }>
    consoleClearTerminal: () => Promise<{ success: boolean }>
    consoleGetState: (type: 'mcp' | 'terminal') => Promise<{ isVisible: boolean; position: { x: number; y: number }; size: { width: number; height: number } }>

    // Console event listeners
    onConsoleMCPClosed: (callback: () => void) => () => void
    onConsoleTerminalClosed: (callback: () => void) => () => void
    onConsoleMCPVisibilityChanged: (callback: (isVisible: boolean) => void) => () => void
    onConsoleTerminalVisibilityChanged: (callback: (isVisible: boolean) => void) => () => void
    onMCPLog: (callback: (log: any) => void) => () => void
    onTerminalLog: (callback: (log: any) => void) => () => void
    onMCPClearLogs: (callback: () => void) => () => void
    onTerminalClearLogs: (callback: () => void) => () => void

    // Auto Update methods - Mandatory update system
    updateCheck: () => Promise<{
      available: boolean;
      mandatory: boolean;
      currentVersion: string;
      latestVersion: string;
      releaseNotes: string;
      releaseDate: string;
      downloadUrl: string;
      downloadSize?: number;
      additionalFiles?: Array<{
        name: string;
        url: string;
        size: number;
        required: boolean;
        description?: string;
      }>;
      error?: string;
    }>
    updateGetStatus: () => Promise<any>
    updateDownload: () => Promise<{ success: boolean; error?: string }>
    updateInstall: () => void
    updateOpenReleases: () => Promise<{ success: boolean }>
    updateDismiss: () => Promise<{ success: boolean }>
    updateGetVersion: () => Promise<string>
    updateDownloadAdditional: (fileUrl: string, fileName: string) => Promise<{ success: boolean; path?: string; error?: string }>

    // Auto Update event listeners
    onUpdateAvailable: (callback: (status: any) => void) => () => void
    onUpdateNotAvailable: (callback: () => void) => () => void
    onUpdateDownloadProgress: (callback: (progress: { percent: number; bytesPerSecond: number; transferred: number; total: number }) => void) => () => void
    onUpdateDownloaded: (callback: (info: any) => void) => () => void
    onUpdateError: (callback: (data: { error: string }) => void) => () => void
    onUpdateChecking: (callback: () => void) => () => void
    onAdditionalFileProgress: (callback: (data: { fileName: string; percent: number; transferred: number; total: number }) => void) => () => void

    // Keyboard Shortcuts methods
    getShortcuts: () => Promise<any[]>
    getShortcutsByCategory: () => Promise<{ primary: any[]; navigation: any[]; window: any[]; system: any[] }>
    saveShortcuts: (shortcuts: Record<string, string>) => Promise<{ success: boolean; error?: string }>
    resetShortcuts: () => Promise<{ success: boolean; error?: string }>
    validateShortcut: (id: string, accelerator: string) => Promise<{ valid: boolean; error?: string; conflictWith?: string }>
    onShortcutsUpdated: (callback: (shortcuts: any[]) => void) => () => void
  }
  authAPI: {
    requestPair: (deviceLabel?: string) => Promise<{ success: boolean; id?: string; code?: string; expires_at?: string; error?: string }>
    pollApproval: (id: string, code: string) => Promise<{ success: boolean; approved?: boolean; token?: string; error?: string }>
    saveToken: (token: string, userId?: string, deviceLabel?: string) => Promise<{ success: boolean; error?: string }>
    getStatus: () => Promise<{ authenticated: boolean; userId?: string | null; error?: string }>
    logUsage: (action: string, metadata?: any) => Promise<{ success: boolean; error?: string }>
    exchangeLoginCode: (code: string) => Promise<{ success: boolean; error?: string }>
  }

  // Model Registry API - Unified Model Loading Layer
  modelRegistryAPI: {
    getAllModels: (apiKeys: Record<string, string>) => Promise<NormalizedModel[]>
    getProviderModels: (provider: string, apiKey: string) => Promise<NormalizedModel[]>
    getProviderStatus: (provider: string) => Promise<ProviderStatus | null>
    getAllProviderStatuses: () => Promise<ProviderStatus[]>
    clearCache: (provider?: string) => Promise<{ success: boolean; error?: string }>
    getChatModels: (apiKeys: Record<string, string>) => Promise<NormalizedModel[]>
    getVisionModels: (apiKeys: Record<string, string>) => Promise<NormalizedModel[]>
  }
}

// Model Registry Types
interface NormalizedModel {
  id: string
  provider: 'openai' | 'google' | 'anthropic'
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

interface ModelCapabilities {
  chat: boolean
  completion: boolean
  vision: boolean
  functionCalling: boolean
  streaming: boolean
  transcription: boolean
  embedding: boolean
}

interface ModelPricing {
  inputPer1kTokens?: number
  outputPer1kTokens?: number
  currency: string
}

interface ProviderStatus {
  provider: 'openai' | 'google' | 'anthropic'
  available: boolean
  lastChecked: Date
  error?: string
  modelCount: number
  rateLimited?: boolean
  rateLimitResetAt?: Date
}

// Supabase Auth API Types
interface SupabaseUser {
  id: string
  email?: string
  user_metadata?: Record<string, any>
  app_metadata?: Record<string, any>
  created_at?: string
}

interface SupabaseSession {
  access_token: string
  refresh_token: string
  expires_at?: number
  user: SupabaseUser
}

interface SupabaseAuthAPI {
  signIn: (email: string, password: string) => Promise<{
    success: boolean
    user?: SupabaseUser
    session?: SupabaseSession
    error?: string
  }>
  signUp: (email: string, password: string, metadata?: { full_name?: string }) => Promise<{
    success: boolean
    user?: SupabaseUser
    session?: SupabaseSession
    needsVerification?: boolean
    error?: string
  }>
  signInWithOAuth: (provider: 'google' | 'github' | 'apple') => Promise<{
    success: boolean
    url?: string
    error?: string
  }>
  handleOAuthCallback: (url: string) => Promise<{
    success: boolean
    user?: SupabaseUser
    session?: SupabaseSession
    error?: string
  }>
  signOut: () => Promise<{ success: boolean; error?: string }>
  getSession: () => Promise<{
    session: SupabaseSession | null
    user: SupabaseUser | null
    error?: string
  }>
  refreshSession: () => Promise<{
    success: boolean
    session?: SupabaseSession
    error?: string
  }>
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>
  updatePassword: (newPassword: string) => Promise<{ success: boolean; error?: string }>
  resendVerificationEmail: (email: string) => Promise<{ success: boolean; error?: string }>
  isAuthenticated: () => Promise<boolean>
  logUsage: (action: string, metadata?: Record<string, any>) => Promise<{ success: boolean; error?: string }>
  onOAuthCallbackUrl: (callback: (data: { url: string }) => void) => () => void
  onOAuthCallbackSuccess: (callback: (data: { user: SupabaseUser }) => void) => () => void
  onAuthTokens: (callback: (data: { accessToken: string; refreshToken: string; userId: string; email: string }) => void) => () => void
}

// Autonomous Agent API Types
interface AutonomousAgentAPI {
  // Initialization
  initialize: (aiConfig: { provider: string; apiKey: string; model: string; maxTokens?: number; temperature?: number }) => Promise<{ success: boolean; error?: string }>
  isInitialized: () => Promise<boolean>

  // Main Request Processing
  processRequest: (userMessage: string) => Promise<{ success: boolean; response: string; task?: any; requiresApproval?: boolean; pendingActions?: any[]; error?: string }>
  approveAndExecute: (taskId?: string, approvedActionIds?: string[]) => Promise<{ success: boolean; response: string; task?: any; error?: string }>
  rejectPending: (taskId?: string) => Promise<{ success: boolean; response: string; error?: string }>

  // Task Control
  pause: () => Promise<{ success: boolean; error?: string }>
  resume: () => Promise<{ success: boolean; error?: string }>
  cancel: () => Promise<{ success: boolean; error?: string }>
  rollback: (taskId: string, checkpointId?: string) => Promise<{ success: boolean; error?: string }>

  // State & History
  getCurrentTask: () => Promise<any>
  getTaskHistory: () => Promise<any[]>
  getConversationHistory: () => Promise<any[]>
  clearConversation: () => Promise<{ success: boolean }>
  getWorkingMemory: () => Promise<any>
  isRunning: () => Promise<boolean>

  // Configuration
  getConfig: () => Promise<any>
  updateConfig: (config: any) => Promise<{ success: boolean; error?: string }>

  // System Context
  getSystemSnapshot: (forceRefresh?: boolean) => Promise<{ success: boolean; snapshot?: any; error?: string }>
  getQuickContext: () => Promise<{ success: boolean; context?: string; error?: string }>
  getGitStatus: (directory: string) => Promise<{ success: boolean; status?: any; error?: string }>

  // Tool Orchestrator
  getAvailableTools: () => Promise<{ success: boolean; tools?: any[]; error?: string }>
  executeTool: (toolName: string, params: Record<string, unknown>) => Promise<{ success: boolean; result?: any; error?: string }>
  analyzeCommandSecurity: (command: string) => Promise<{ success: boolean; analysis?: any; error?: string }>

  // Reasoning Engine
  classifyIntent: (message: string) => Promise<{ success: boolean; classification?: any; error?: string }>
  getReasoningHistory: () => Promise<{ success: boolean; history?: any[]; error?: string }>

  // Observations
  addObservation: (type: string, content: string, importance?: string) => Promise<{ success: boolean; error?: string }>

  // Event Listeners
  onEvent: (callback: (event: any) => void) => () => void
}

interface Window {
  supabaseAuthAPI: SupabaseAuthAPI
  autonomousAgentAPI: AutonomousAgentAPI
}