import { contextBridge, ipcRenderer } from "electron"
const { shell } = require("electron")

// Types for the exposed Electron API
interface ElectronAPI {
  updateContentDimensions: (dimensions: {
    width: number
    height: number
  }) => Promise<void>
  getScreenshots: () => Promise<{
    success: boolean
    previews?: Array<{ path: string; preview: string }> | null
    error?: string
  }>
  deleteScreenshot: (
    path: string
  ) => Promise<{ success: boolean; error?: string }>
  onScreenshotTaken: (
    callback: (data: { path: string; preview: string }) => void
  ) => () => void
  onSolutionsReady: (callback: (solutions: string) => void) => () => void
  onResetView: (callback: () => void) => () => void
  onSolutionStart: (callback: () => void) => () => void
  onDebugStart: (callback: () => void) => () => void
  onDebugSuccess: (callback: (data: any) => void) => () => void
  onSolutionError: (callback: (error: string) => void) => () => void
  onProcessingNoScreenshots: (callback: () => void) => () => void
  onProblemExtracted: (callback: (data: any) => void) => () => void
  onSolutionSuccess: (callback: (data: any) => void) => () => void

  onUnauthorized: (callback: () => void) => () => void
  onDebugError: (callback: (error: string) => void) => () => void
  takeScreenshot: () => Promise<void>
  processScreenshots: () => Promise<{ success: boolean; result?: any; error?: string }>

  // New optimized methods
  captureCurrentScreen: () => Promise<{ id: string; preview: string; timestamp: number }>
  captureAndProcessInstantly: () => Promise<{ success: boolean; message?: string; error?: string }>
  moveWindowLeft: () => Promise<void>
  moveWindowRight: () => Promise<void>
  updateApiKey: (apiKey: string) => Promise<void>
  setApiKey: (apiKey: string) => Promise<{ success: boolean }>
  openExternal: (url: string) => void
  showItemInFolder: (path: string) => void
  openPath: (path: string) => Promise<string>
  sendChatMessage: (message: string) => Promise<{ text: string }>
  onToggleChat: (callback: () => void) => () => void
  onToggleSettings: (callback: () => void) => () => void

  // AI Settings methods
  getAISettings: () => Promise<any>
  saveAISettings: (settings: any) => Promise<{ success: boolean; error?: string }>
  fetchAIModels: (provider: string, apiKey: string) => Promise<string[]>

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
  mcpCheckUpdates: () => Promise<Map<string, string>>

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
  onFigmaOAuthResult: (callback: (result: { success: boolean; error?: string }) => void) => () => void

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

  // Execution Agent methods - Intelligent Task Execution
  agentGetInstalledApps: () => Promise<any[]>
  agentGetAppsByType: (type: string) => Promise<any[]>
  agentOpenApp: (appPath: string) => Promise<{ success: boolean; error?: string }>
  agentOpenAppByName: (appName: string) => Promise<{ success: boolean; message: string }>
  agentGetMCPStatus: () => Promise<any[]>
  agentCheckMCPAvailable: (mcpId: string) => Promise<{ available: boolean; enabled: boolean; message: string }>
  agentBuildContext: () => Promise<any>
  agentDetectTaskIntent: (message: string) => Promise<any>
  agentGenerateExecutionPlan: (message: string) => Promise<any>
  agentExecuteAction: (option: any) => Promise<{ success: boolean; message: string; data?: any }>

  // System Environment methods - CLI Tool Detection & Management
  systemEnvGetEnvironment: (forceRefresh?: boolean) => Promise<any>
  systemEnvQuickCheck: () => Promise<{ brew: boolean; wget: boolean; git: boolean; node: boolean }>
  systemEnvIsToolAvailable: (toolName: string) => Promise<boolean>
  systemEnvGetToolVersion: (toolName: string, versionFlag?: string) => Promise<string | null>
  systemEnvGetToolPath: (toolName: string) => Promise<string | null>
  systemEnvGetToolsByCategory: (category: string) => Promise<any[]>
  systemEnvGetAvailableTools: () => Promise<any[]>
  systemEnvGetMissingEssential: () => Promise<any[]>
  systemEnvGetInstallCommand: (toolName: string) => Promise<string | null>
  systemEnvGetSummary: () => Promise<string>
  systemEnvRefresh: () => Promise<any>
  systemEnvExportJSON: () => Promise<string>
  systemEnvGetStats: () => Promise<any>
  systemEnvGetUnavailableWithHints: () => Promise<any[]>
  systemEnvGetDetailedReport: () => Promise<any>
  systemEnvHasAllEssential: () => Promise<boolean>
  systemEnvGetScanStatus: () => Promise<'idle' | 'scanning' | 'completed' | 'error'>
  systemEnvIsReady: () => Promise<boolean>
  systemEnvWaitForReady: (timeoutMs?: number) => Promise<any>

  // Enhanced Terminal methods
  terminalGetDetailedReport: () => Promise<{
    environment: any;
    summary: string;
    missingTools: any[];
    availablePackageManagers: string[];
  }>
  terminalExecuteWithToolCheck: (command: string, options?: { workingDir?: string; description?: string; timeout?: number }) => Promise<{
    success: boolean;
    output: string;
    error?: string;
    exitCode: number | null;
    signal: string | null;
    executionTime: number;
    toolAvailable: boolean;
    installHint?: string;
  }>
  terminalRefreshSystemEnv: () => Promise<any>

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

  // Window bounds methods
  getWindowBounds: () => Promise<{ x: number; y: number; width: number; height: number } | null>

  // Keyboard Shortcuts methods
  getShortcuts: () => Promise<any[]>
  getShortcutsByCategory: () => Promise<{ primary: any[]; navigation: any[]; window: any[]; system: any[] }>
  saveShortcuts: (shortcuts: Record<string, string>) => Promise<{ success: boolean; error?: string }>
  resetShortcuts: () => Promise<{ success: boolean; error?: string }>
  validateShortcut: (id: string, accelerator: string) => Promise<{ valid: boolean; error?: string; conflictWith?: string }>
  onShortcutsUpdated: (callback: (shortcuts: any[]) => void) => () => void
}

export const PROCESSING_EVENTS = {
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

// Expose the Electron API to the renderer process
contextBridge.exposeInMainWorld("electronAPI", {
  updateContentDimensions: (dimensions: { width: number; height: number }) =>
    ipcRenderer.invoke("update-content-dimensions", dimensions),
  getWindowBounds: () => ipcRenderer.invoke("get-window-bounds"),
  takeScreenshot: () => ipcRenderer.invoke("take-screenshot"),
  getScreenshots: () => ipcRenderer.invoke("get-screenshots"),
  deleteScreenshot: (path: string) =>
    ipcRenderer.invoke("delete-screenshot", path),
  processScreenshots: () => ipcRenderer.invoke("process-screenshots"),

  // New optimized methods
  captureCurrentScreen: () => ipcRenderer.invoke("capture-current-screen"),
  captureAndProcessInstantly: () => ipcRenderer.invoke("capture-and-process-instantly"),

  // Event listeners
  onScreenshotTaken: (
    callback: (data: { path: string; preview: string }) => void
  ) => {
    const subscription = (_: any, data: { path: string; preview: string }) =>
      callback(data)
    ipcRenderer.on("screenshot-taken", subscription)
    return () => {
      ipcRenderer.removeListener("screenshot-taken", subscription)
    }
  },
  onSolutionsReady: (callback: (solutions: string) => void) => {
    const subscription = (_: any, solutions: string) => callback(solutions)
    ipcRenderer.on("solutions-ready", subscription)
    return () => {
      ipcRenderer.removeListener("solutions-ready", subscription)
    }
  },
  onResetView: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on("reset-view", subscription)
    return () => {
      ipcRenderer.removeListener("reset-view", subscription)
    }
  },
  onSolutionStart: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on(PROCESSING_EVENTS.INITIAL_START, subscription)
    return () => {
      ipcRenderer.removeListener(PROCESSING_EVENTS.INITIAL_START, subscription)
    }
  },
  onDebugStart: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on(PROCESSING_EVENTS.DEBUG_START, subscription)
    return () => {
      ipcRenderer.removeListener(PROCESSING_EVENTS.DEBUG_START, subscription)
    }
  },

  onDebugSuccess: (callback: (data: any) => void) => {
    ipcRenderer.on("debug-success", (_event, data) => callback(data))
    return () => {
      ipcRenderer.removeListener("debug-success", (_event, data) =>
        callback(data)
      )
    }
  },
  onDebugError: (callback: (error: string) => void) => {
    const subscription = (_: any, error: string) => callback(error)
    ipcRenderer.on(PROCESSING_EVENTS.DEBUG_ERROR, subscription)
    return () => {
      ipcRenderer.removeListener(PROCESSING_EVENTS.DEBUG_ERROR, subscription)
    }
  },
  onSolutionError: (callback: (error: string) => void) => {
    const subscription = (_: any, error: string) => callback(error)
    ipcRenderer.on(PROCESSING_EVENTS.INITIAL_SOLUTION_ERROR, subscription)
    return () => {
      ipcRenderer.removeListener(
        PROCESSING_EVENTS.INITIAL_SOLUTION_ERROR,
        subscription
      )
    }
  },
  onProcessingNoScreenshots: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on(PROCESSING_EVENTS.NO_SCREENSHOTS, subscription)
    return () => {
      ipcRenderer.removeListener(PROCESSING_EVENTS.NO_SCREENSHOTS, subscription)
    }
  },

  onProblemExtracted: (callback: (data: any) => void) => {
    const subscription = (_: any, data: any) => callback(data)
    ipcRenderer.on(PROCESSING_EVENTS.PROBLEM_EXTRACTED, subscription)
    return () => {
      ipcRenderer.removeListener(
        PROCESSING_EVENTS.PROBLEM_EXTRACTED,
        subscription
      )
    }
  },
  onSolutionSuccess: (callback: (data: any) => void) => {
    const subscription = (_: any, data: any) => callback(data)
    ipcRenderer.on(PROCESSING_EVENTS.SOLUTION_SUCCESS, subscription)
    return () => {
      ipcRenderer.removeListener(
        PROCESSING_EVENTS.SOLUTION_SUCCESS,
        subscription
      )
    }
  },
  onUnauthorized: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on(PROCESSING_EVENTS.UNAUTHORIZED, subscription)
    return () => {
      ipcRenderer.removeListener(PROCESSING_EVENTS.UNAUTHORIZED, subscription)
    }
  },
  onApiKeyOutOfCredits: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on(PROCESSING_EVENTS.API_KEY_OUT_OF_CREDITS, subscription)
    return () => {
      ipcRenderer.removeListener(
        PROCESSING_EVENTS.API_KEY_OUT_OF_CREDITS,
        subscription
      )
    }
  },
  moveWindowLeft: () => ipcRenderer.invoke("move-window-left"),
  moveWindowRight: () => ipcRenderer.invoke("move-window-right"),
  updateApiKey: (apiKey: string) => ipcRenderer.invoke("update-api-key", apiKey),
  setApiKey: (apiKey: string) => ipcRenderer.invoke("set-api-key", apiKey),
  openExternal: (url: string) => shell.openExternal(url),
  showItemInFolder: (path: string) => shell.showItemInFolder(path),
  openPath: (path: string) => shell.openPath(path),
  sendChatMessage: (message: string) => ipcRenderer.invoke("send-chat-message", message),
  // Add a handler for the toggle-chat event
  onToggleChat: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on("toggle-chat", subscription)
    return () => {
      ipcRenderer.removeListener("toggle-chat", subscription)
    }
  },

  // Add a handler for the toggle-settings event
  onToggleSettings: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on("toggle-settings", subscription)
    return () => {
      ipcRenderer.removeListener("toggle-settings", subscription)
    }
  },

  // AI Settings methods
  getAISettings: () => ipcRenderer.invoke("get-ai-settings"),
  saveAISettings: (settings: any) => ipcRenderer.invoke("save-ai-settings", settings),
  fetchAIModels: (provider: string, apiKey: string) => ipcRenderer.invoke("fetch-ai-models", provider, apiKey),

  // Keyboard Shortcuts methods (moved earlier to ensure proper bundling)
  getShortcuts: () => ipcRenderer.invoke("get-shortcuts"),
  getShortcutsByCategory: () => ipcRenderer.invoke("get-shortcuts-by-category"),
  saveShortcuts: (shortcuts: Record<string, string>) => ipcRenderer.invoke("save-shortcuts", shortcuts),
  resetShortcuts: () => ipcRenderer.invoke("reset-shortcuts"),
  validateShortcut: (id: string, accelerator: string) => ipcRenderer.invoke("validate-shortcut", id, accelerator),
  onShortcutsUpdated: (callback: (shortcuts: any[]) => void) => {
    const subscription = (_: any, shortcuts: any[]) => callback(shortcuts)
    ipcRenderer.on("shortcuts-updated", subscription)
    return () => {
      ipcRenderer.removeListener("shortcuts-updated", subscription)
    }
  },

  // Click-through control methods
  setClickThrough: (enable: boolean) => ipcRenderer.invoke("set-click-through", enable),
  enableClickThrough: () => ipcRenderer.invoke("enable-click-through"),
  disableClickThrough: () => ipcRenderer.invoke("disable-click-through"),

  // Ghost mode (content protection) methods
  setGhostMode: (enable: boolean) => ipcRenderer.invoke("set-ghost-mode", enable),
  toggleGhostMode: () => ipcRenderer.invoke("toggle-ghost-mode"),
  getGhostMode: () => ipcRenderer.invoke("get-ghost-mode"),

  // Chat settings methods
  getChatSettings: () => ipcRenderer.invoke("get-chat-settings"),
  saveChatSettings: (settings: any) => ipcRenderer.invoke("save-chat-settings", settings),

  // Audio functionality methods
  startAudioCapture: () => ipcRenderer.invoke("start-audio-capture"),
  stopAudioCapture: () => ipcRenderer.invoke("stop-audio-capture"),
  getAudioStatus: () => ipcRenderer.invoke("get-audio-status"),
  getConversationHistory: () => ipcRenderer.invoke("get-conversation-history"),
  getCurrentTranscript: () => ipcRenderer.invoke("get-current-transcript"),
  clearAudioTranscript: () => ipcRenderer.invoke("clear-audio-transcript"),
  updateAudioConfig: (config: any) => ipcRenderer.invoke("update-audio-config", config),
  playAIResponse: (text: string) => ipcRenderer.invoke("play-ai-response", text),

  // Audio event listeners
  onAudioQuestionDetected: (callback: (data: { question: string; suggestedAnswer: string; interactionId: string }) => void) => {
    const subscription = (_: any, data: { question: string; suggestedAnswer: string; interactionId: string }) => callback(data)
    ipcRenderer.on("audio-question-detected", subscription)
    return () => {
      ipcRenderer.removeListener("audio-question-detected", subscription)
    }
  },
  onAudioTranscriptionReceived: (callback: (transcription: any) => void) => {
    const subscription = (_: any, transcription: any) => callback(transcription)
    ipcRenderer.on("audio-transcription-received", subscription)
    return () => {
      ipcRenderer.removeListener("audio-transcription-received", subscription)
    }
  },
  onAudioUserResponseRecorded: (callback: (data: { interactionId: string; response: string }) => void) => {
    const subscription = (_: any, data: { interactionId: string; response: string }) => callback(data)
    ipcRenderer.on("audio-user-response-recorded", subscription)
    return () => {
      ipcRenderer.removeListener("audio-user-response-recorded", subscription)
    }
  },
  onAudioCaptureStarted: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on("audio-capture-started", subscription)
    return () => {
      ipcRenderer.removeListener("audio-capture-started", subscription)
    }
  },
  onAudioCaptureStopped: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on("audio-capture-stopped", subscription)
    return () => {
      ipcRenderer.removeListener("audio-capture-stopped", subscription)
    }
  },
  onAudioLevelUpdate: (callback: (data: { speaker: string; level: number; timestamp: number }) => void) => {
    const subscription = (_: any, data: { speaker: string; level: number; timestamp: number }) => callback(data)
    ipcRenderer.on("audio-level-update", subscription)
    return () => {
      ipcRenderer.removeListener("audio-level-update", subscription)
    }
  },

  // Transcription methods
  getTranscriptionProviders: () => ipcRenderer.invoke("get-transcription-providers"),
  setTranscriptionProvider: (provider: string, model?: string) => ipcRenderer.invoke("set-transcription-provider", provider, model),
  getTranscriptionModels: (provider: string, apiKey: string) => ipcRenderer.invoke("get-transcription-models", provider, apiKey),

  // Audio driver setup
  setupAudioDriver: () => ipcRenderer.invoke("setup-audio-driver"),
  listAudioDevices: () => ipcRenderer.invoke("list-audio-devices"),

  // MCP Store methods
  mcpGetRegistry: () => ipcRenderer.invoke("mcp-get-registry"),
  mcpRefreshRegistry: () => ipcRenderer.invoke("mcp-refresh-registry"),
  mcpGetInstalled: () => ipcRenderer.invoke("mcp-get-installed"),
  mcpGetLastSync: () => ipcRenderer.invoke("mcp-get-last-sync"),
  mcpInstallServer: (server: any, envVars: Record<string, string>) => ipcRenderer.invoke("mcp-install-server", server, envVars),
  mcpUninstallServer: (serverId: string) => ipcRenderer.invoke("mcp-uninstall-server", serverId),
  mcpUpdateServer: (serverId: string, version?: string) => ipcRenderer.invoke("mcp-update-server", serverId, version),
  mcpStartServer: (serverId: string) => ipcRenderer.invoke("mcp-start-server", serverId),
  mcpStopServer: (serverId: string) => ipcRenderer.invoke("mcp-stop-server", serverId),
  mcpToggleServer: (serverId: string, enabled: boolean) => ipcRenderer.invoke("mcp-toggle-server", serverId, enabled),
  mcpUpdateConfig: (serverId: string, updates: any) => ipcRenderer.invoke("mcp-update-config", serverId, updates),
  mcpCheckHealth: (serverId: string) => ipcRenderer.invoke("mcp-check-health", serverId),
  mcpCheckUpdates: () => ipcRenderer.invoke("mcp-check-updates"),

  // Chat History methods
  chatGetSessions: () => ipcRenderer.invoke("chat-get-sessions"),
  chatGetCurrentSession: () => ipcRenderer.invoke("chat-get-current-session"),
  chatGetSessionMessages: (sessionId?: string) => ipcRenderer.invoke("chat-get-session-messages", sessionId),
  chatCreateNewSession: (title?: string) => ipcRenderer.invoke("chat-create-new-session", title),
  chatSwitchSession: (sessionId: string) => ipcRenderer.invoke("chat-switch-session", sessionId),
  chatDeleteSession: (sessionId: string) => ipcRenderer.invoke("chat-delete-session", sessionId),
  chatClearAllHistory: () => ipcRenderer.invoke("chat-clear-all-history"),
  chatExportHistory: () => ipcRenderer.invoke("chat-export-history"),
  chatSearchMessages: (query: string) => ipcRenderer.invoke("chat-search-messages", query),
  chatUpdateSessionTitle: (sessionId: string, title: string) => ipcRenderer.invoke("chat-update-session-title", sessionId, title),
  chatReloadSession: (sessionId: string) => ipcRenderer.invoke("chat-reload-session", sessionId),
  chatStartNewSessionOnLaunch: () => ipcRenderer.invoke("chat-start-new-session-on-launch"),

  // MCP Logs methods
  mcpGetLogs: () => ipcRenderer.invoke("mcp-get-logs"),
  mcpGetCurrentSessionLogs: () => ipcRenderer.invoke("mcp-get-current-session-logs"),
  mcpClearLogs: () => ipcRenderer.invoke("mcp-clear-logs"),
  mcpGetConnectedServers: () => ipcRenderer.invoke("mcp-get-connected-servers"),
  mcpCallTool: (serverId: string, toolName: string, args: Record<string, any>) => ipcRenderer.invoke("mcp-call-tool", serverId, toolName, args),
  mcpGetAllTools: () => ipcRenderer.invoke("mcp-get-all-tools"),
  mcpGetConnectedServersWithTools: () => ipcRenderer.invoke("mcp-get-connected-servers-with-tools"),

  // MCP State change listener
  onMCPStateChanged: (callback: (servers: any[]) => void) => {
    const subscription = (_: any, servers: any[]) => callback(servers)
    ipcRenderer.on("mcp-state-changed", subscription)
    return () => {
      ipcRenderer.removeListener("mcp-state-changed", subscription)
    }
  },

  // MCP Config methods
  mcpGetConfig: () => ipcRenderer.invoke("mcp-get-config"),
  mcpSaveConfig: (config: any) => ipcRenderer.invoke("mcp-save-config", config),
  mcpGetConfigPath: () => ipcRenderer.invoke("mcp-get-config-path"),

  // Remote MCP Server methods
  remoteMcpGetRegistry: () => ipcRenderer.invoke("remote-mcp-get-registry"),
  remoteMcpRefreshRegistry: () => ipcRenderer.invoke("remote-mcp-refresh-registry"),
  remoteMcpGetInstalled: () => ipcRenderer.invoke("remote-mcp-get-installed"),
  remoteMcpInstallServer: (server: any, auth: any, headers?: Record<string, string>) =>
    ipcRenderer.invoke("remote-mcp-install-server", server, auth, headers),
  remoteMcpInstallCustomServer: (name: string, url: string, auth: any, headers?: Record<string, string>) =>
    ipcRenderer.invoke("remote-mcp-install-custom-server", name, url, auth, headers),
  remoteMcpUninstallServer: (serverId: string) =>
    ipcRenderer.invoke("remote-mcp-uninstall-server", serverId),
  remoteMcpConnectServer: (serverId: string) =>
    ipcRenderer.invoke("remote-mcp-connect-server", serverId),
  remoteMcpDisconnectServer: (serverId: string) =>
    ipcRenderer.invoke("remote-mcp-disconnect-server", serverId),
  remoteMcpToggleServer: (serverId: string, enabled: boolean) =>
    ipcRenderer.invoke("remote-mcp-toggle-server", serverId, enabled),
  remoteMcpUpdateConfig: (serverId: string, updates: any) =>
    ipcRenderer.invoke("remote-mcp-update-config", serverId, updates),
  remoteMcpTestConnection: (server: any) =>
    ipcRenderer.invoke("remote-mcp-test-connection", server),
  remoteMcpCheckHealth: (serverId: string) =>
    ipcRenderer.invoke("remote-mcp-check-health", serverId),
  remoteMcpGetConnectedServers: () =>
    ipcRenderer.invoke("remote-mcp-get-connected-servers"),
  remoteMcpGetAllTools: () =>
    ipcRenderer.invoke("remote-mcp-get-all-tools"),
  remoteMcpCallTool: (serverId: string, toolName: string, args: Record<string, any>) =>
    ipcRenderer.invoke("remote-mcp-call-tool", serverId, toolName, args),
  remoteMcpFindToolServer: (toolName: string) =>
    ipcRenderer.invoke("remote-mcp-find-tool-server", toolName),

  // Combined MCP methods (Local + Remote)
  mcpGetAllConnectedServersWithTools: () =>
    ipcRenderer.invoke("mcp-get-all-connected-servers-with-tools"),
  mcpCallAnyTool: (toolName: string, args: Record<string, any>) =>
    ipcRenderer.invoke("mcp-call-any-tool", toolName, args),

  // Remote MCP State change listener
  onRemoteMCPStateChanged: (callback: (servers: any[]) => void) => {
    const subscription = (_: any, servers: any[]) => callback(servers)
    ipcRenderer.on("remote-mcp-state-changed", subscription)
    return () => {
      ipcRenderer.removeListener("remote-mcp-state-changed", subscription)
    }
  },

  // Figma OAuth methods
  figmaOAuthGetState: () =>
    ipcRenderer.invoke("figma-oauth-get-state"),
  figmaOAuthSaveCredentials: (clientId: string, clientSecret: string) =>
    ipcRenderer.invoke("figma-oauth-save-credentials", clientId, clientSecret),
  figmaOAuthStartFlow: () =>
    ipcRenderer.invoke("figma-oauth-start-flow"),
  figmaOAuthHandleCallback: (code: string, state: string) =>
    ipcRenderer.invoke("figma-oauth-handle-callback", code, state),
  figmaOAuthRefreshToken: () =>
    ipcRenderer.invoke("figma-oauth-refresh-token"),
  figmaOAuthGetAccessToken: () =>
    ipcRenderer.invoke("figma-oauth-get-access-token"),
  figmaOAuthLogout: () =>
    ipcRenderer.invoke("figma-oauth-logout"),
  figmaOAuthClearAll: () =>
    ipcRenderer.invoke("figma-oauth-clear-all"),
  onFigmaOAuthResult: (callback: (result: { success: boolean; error?: string }) => void) => {
    const subscription = (_event: any, result: { success: boolean; error?: string }) => callback(result);
    ipcRenderer.on("figma-oauth-result", subscription);
    return () => {
      ipcRenderer.removeListener("figma-oauth-result", subscription);
    };
  },

  // Terminal Executor methods - Smart OS/Terminal Integration
  terminalExecuteCommand: (command: string, options?: { workingDir?: string; description?: string; timeout?: number }) =>
    ipcRenderer.invoke("terminal-execute-command", command, options),
  terminalExecuteFromIntent: (userMessage: string) =>
    ipcRenderer.invoke("terminal-execute-from-intent", userMessage),
  terminalDetectIntent: (message: string) =>
    ipcRenderer.invoke("terminal-detect-intent", message),
  terminalHasIntent: (message: string) =>
    ipcRenderer.invoke("terminal-has-intent", message),
  terminalCancelCommand: (commandId: string) =>
    ipcRenderer.invoke("terminal-cancel-command", commandId),
  terminalGetLogs: () =>
    ipcRenderer.invoke("terminal-get-logs"),
  terminalGetRecentLogs: (count?: number) =>
    ipcRenderer.invoke("terminal-get-recent-logs", count),
  terminalClearLogs: () =>
    ipcRenderer.invoke("terminal-clear-logs"),
  terminalGetCommandHistory: () =>
    ipcRenderer.invoke("terminal-get-command-history"),
  terminalGetSystemInfo: () =>
    ipcRenderer.invoke("terminal-get-system-info"),
  terminalGetAvailableIntents: () =>
    ipcRenderer.invoke("terminal-get-available-intents"),

  // Console Window methods - Separate windows for MCP and Terminal consoles
  consoleOpen: (type: 'mcp' | 'terminal') =>
    ipcRenderer.invoke("console-open", type),
  consoleClose: (type: 'mcp' | 'terminal') =>
    ipcRenderer.invoke("console-close", type),
  consoleToggle: (type: 'mcp' | 'terminal') =>
    ipcRenderer.invoke("console-toggle", type),
  consoleIsVisible: (type: 'mcp' | 'terminal') =>
    ipcRenderer.invoke("console-is-visible", type),
  consoleSendMCPLogs: (logs: any[]) =>
    ipcRenderer.invoke("console-send-mcp-logs", logs),
  consoleSendTerminalLogs: (logs: any[]) =>
    ipcRenderer.invoke("console-send-terminal-logs", logs),
  consoleClearMCP: () =>
    ipcRenderer.invoke("console-clear-mcp"),
  consoleClearTerminal: () =>
    ipcRenderer.invoke("console-clear-terminal"),
  consoleGetState: (type: 'mcp' | 'terminal') =>
    ipcRenderer.invoke("console-get-state", type),

  // Console event listeners
  onConsoleMCPClosed: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on("console-mcp-closed", subscription)
    return () => {
      ipcRenderer.removeListener("console-mcp-closed", subscription)
    }
  },
  onConsoleTerminalClosed: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on("console-terminal-closed", subscription)
    return () => {
      ipcRenderer.removeListener("console-terminal-closed", subscription)
    }
  },
  onConsoleMCPVisibilityChanged: (callback: (isVisible: boolean) => void) => {
    const subscription = (_: any, isVisible: boolean) => callback(isVisible)
    ipcRenderer.on("console-mcp-visibility-changed", subscription)
    return () => {
      ipcRenderer.removeListener("console-mcp-visibility-changed", subscription)
    }
  },
  onConsoleTerminalVisibilityChanged: (callback: (isVisible: boolean) => void) => {
    const subscription = (_: any, isVisible: boolean) => callback(isVisible)
    ipcRenderer.on("console-terminal-visibility-changed", subscription)
    return () => {
      ipcRenderer.removeListener("console-terminal-visibility-changed", subscription)
    }
  },
  onMCPLog: (callback: (log: any) => void) => {
    const subscription = (_: any, log: any) => callback(log)
    ipcRenderer.on("mcp-log", subscription)
    return () => {
      ipcRenderer.removeListener("mcp-log", subscription)
    }
  },
  onTerminalLog: (callback: (log: any) => void) => {
    const subscription = (_: any, log: any) => callback(log)
    ipcRenderer.on("terminal-log", subscription)
    return () => {
      ipcRenderer.removeListener("terminal-log", subscription)
    }
  },
  onMCPClearLogs: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on("mcp-clear-logs", subscription)
    return () => {
      ipcRenderer.removeListener("mcp-clear-logs", subscription)
    }
  },
  onTerminalClearLogs: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on("terminal-clear-logs", subscription)
    return () => {
      ipcRenderer.removeListener("terminal-clear-logs", subscription)
    }
  },

  // Execution Agent methods - Intelligent Task Execution
  agentGetInstalledApps: () =>
    ipcRenderer.invoke("agent-get-installed-apps"),
  agentGetAppsByType: (type: string) =>
    ipcRenderer.invoke("agent-get-apps-by-type", type),
  agentOpenApp: (appPath: string) =>
    ipcRenderer.invoke("agent-open-app", appPath),
  agentOpenAppByName: (appName: string) =>
    ipcRenderer.invoke("agent-open-app-by-name", appName),
  agentGetMCPStatus: () =>
    ipcRenderer.invoke("agent-get-mcp-status"),
  agentCheckMCPAvailable: (mcpId: string) =>
    ipcRenderer.invoke("agent-check-mcp-available", mcpId),
  agentBuildContext: () =>
    ipcRenderer.invoke("agent-build-context"),
  agentDetectTaskIntent: (message: string) =>
    ipcRenderer.invoke("agent-detect-task-intent", message),
  agentGenerateExecutionPlan: (message: string) =>
    ipcRenderer.invoke("agent-generate-execution-plan", message),
  agentExecuteAction: (option: any) =>
    ipcRenderer.invoke("agent-execute-action", option),

  // System Environment methods - CLI Tool Detection & Management
  systemEnvGetEnvironment: (forceRefresh?: boolean) =>
    ipcRenderer.invoke("system-env-get-environment", forceRefresh),
  systemEnvQuickCheck: () =>
    ipcRenderer.invoke("system-env-quick-check"),
  systemEnvIsToolAvailable: (toolName: string) =>
    ipcRenderer.invoke("system-env-is-tool-available", toolName),
  systemEnvGetToolVersion: (toolName: string, versionFlag?: string) =>
    ipcRenderer.invoke("system-env-get-tool-version", toolName, versionFlag),
  systemEnvGetToolPath: (toolName: string) =>
    ipcRenderer.invoke("system-env-get-tool-path", toolName),
  systemEnvGetToolsByCategory: (category: string) =>
    ipcRenderer.invoke("system-env-get-tools-by-category", category),
  systemEnvGetAvailableTools: () =>
    ipcRenderer.invoke("system-env-get-available-tools"),
  systemEnvGetMissingEssential: () =>
    ipcRenderer.invoke("system-env-get-missing-essential"),
  systemEnvGetInstallCommand: (toolName: string) =>
    ipcRenderer.invoke("system-env-get-install-command", toolName),
  systemEnvGetSummary: () =>
    ipcRenderer.invoke("system-env-get-summary"),
  systemEnvRefresh: () =>
    ipcRenderer.invoke("system-env-refresh"),
  systemEnvExportJSON: () =>
    ipcRenderer.invoke("system-env-export-json"),
  systemEnvGetStats: () =>
    ipcRenderer.invoke("system-env-get-stats"),
  systemEnvGetUnavailableWithHints: () =>
    ipcRenderer.invoke("system-env-get-unavailable-with-hints"),
  systemEnvGetDetailedReport: () =>
    ipcRenderer.invoke("system-env-get-detailed-report"),
  systemEnvHasAllEssential: () =>
    ipcRenderer.invoke("system-env-has-all-essential"),
  systemEnvGetScanStatus: () =>
    ipcRenderer.invoke("system-env-get-scan-status"),
  systemEnvIsReady: () =>
    ipcRenderer.invoke("system-env-is-ready"),
  systemEnvWaitForReady: (timeoutMs?: number) =>
    ipcRenderer.invoke("system-env-wait-for-ready", timeoutMs),

  // Enhanced Terminal methods
  terminalGetDetailedReport: () =>
    ipcRenderer.invoke("terminal-get-detailed-report"),
  terminalExecuteWithToolCheck: (command: string, options?: { workingDir?: string; description?: string; timeout?: number }) =>
    ipcRenderer.invoke("terminal-execute-with-tool-check", command, options),
  terminalRefreshSystemEnv: () =>
    ipcRenderer.invoke("terminal-refresh-system-env"),

  // Auto Update methods - Mandatory update system
  updateCheck: () => ipcRenderer.invoke("update-check"),
  updateGetStatus: () => ipcRenderer.invoke("update-get-status"),
  updateDownload: () => ipcRenderer.invoke("update-download"),
  updateInstall: () => ipcRenderer.invoke("update-install"),
  updateOpenReleases: () => ipcRenderer.invoke("update-open-releases"),
  updateDismiss: () => ipcRenderer.invoke("update-dismiss"),
  updateGetVersion: () => ipcRenderer.invoke("update-get-version"),
  updateDownloadAdditional: (fileUrl: string, fileName: string) =>
    ipcRenderer.invoke("update-download-additional", fileUrl, fileName),

  // Auto Update event listeners
  onUpdateAvailable: (callback: (status: any) => void) => {
    const subscription = (_: any, status: any) => callback(status)
    ipcRenderer.on("update-available", subscription)
    return () => {
      ipcRenderer.removeListener("update-available", subscription)
    }
  },
  onUpdateNotAvailable: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on("update-not-available", subscription)
    return () => {
      ipcRenderer.removeListener("update-not-available", subscription)
    }
  },
  onUpdateDownloadProgress: (callback: (progress: { percent: number; bytesPerSecond: number; transferred: number; total: number }) => void) => {
    const subscription = (_: any, progress: any) => callback(progress)
    ipcRenderer.on("update-download-progress", subscription)
    return () => {
      ipcRenderer.removeListener("update-download-progress", subscription)
    }
  },
  onUpdateDownloaded: (callback: (info: any) => void) => {
    const subscription = (_: any, info: any) => callback(info)
    ipcRenderer.on("update-downloaded", subscription)
    return () => {
      ipcRenderer.removeListener("update-downloaded", subscription)
    }
  },
  onUpdateError: (callback: (data: { error: string }) => void) => {
    const subscription = (_: any, data: any) => callback(data)
    ipcRenderer.on("update-error", subscription)
    return () => {
      ipcRenderer.removeListener("update-error", subscription)
    }
  },
  onUpdateChecking: (callback: () => void) => {
    const subscription = () => callback()
    ipcRenderer.on("update-checking", subscription)
    return () => {
      ipcRenderer.removeListener("update-checking", subscription)
    }
  },
  onAdditionalFileProgress: (callback: (data: { fileName: string; percent: number; transferred: number; total: number }) => void) => {
    const subscription = (_: any, data: any) => callback(data)
    ipcRenderer.on("additional-file-progress", subscription)
    return () => {
      ipcRenderer.removeListener("additional-file-progress", subscription)
    }
  }
} as ElectronAPI)

// Auth API exposure
contextBridge.exposeInMainWorld("authAPI", {
  requestPair: (deviceLabel?: string) => ipcRenderer.invoke("auth-request-pair", deviceLabel),
  pollApproval: (id: string, code: string) => ipcRenderer.invoke("auth-poll-approval", id, code),
  saveToken: (token: string, userId?: string, deviceLabel?: string) => ipcRenderer.invoke("auth-save-token", token, userId, deviceLabel),
  getStatus: () => ipcRenderer.invoke("auth-get-status"),
  logUsage: (action: string, metadata?: any) => ipcRenderer.invoke("auth-log-usage", action, metadata),
  exchangeLoginCode: (code: string) => ipcRenderer.invoke("auth-exchange-login-code", code),
})

// ============================================================================
// System Agent API - Full macOS System Integration
// ============================================================================
contextBridge.exposeInMainWorld("systemAgentAPI", {
  // Agent Core
  getStatus: () => ipcRenderer.invoke("system-agent:get-status"),
  getCapabilities: () => ipcRenderer.invoke("system-agent:get-capabilities"),
  executeTask: (task: any) => ipcRenderer.invoke("system-agent:execute-task", task),
  getTaskHistory: (limit?: number) => ipcRenderer.invoke("system-agent:get-task-history", limit),

  // Command Execution
  runCommand: (command: string, args?: string[], options?: any) =>
    ipcRenderer.invoke("system-agent:run-command", command, args, options),
  runAppleScript: (script: string) => ipcRenderer.invoke("system-agent:run-applescript", script),
  runJXA: (script: string) => ipcRenderer.invoke("system-agent:run-jxa", script),
  analyzeCommand: (command: string, args?: string[]) =>
    ipcRenderer.invoke("system-agent:analyze-command", command, args),
  abortCommand: (processId: string) => ipcRenderer.invoke("system-agent:abort-command", processId),
  getRunningProcesses: () => ipcRenderer.invoke("system-agent:get-running-processes"),

  // App Automation
  getRunningApps: () => ipcRenderer.invoke("system-agent:get-running-apps"),
  launchApp: (appName: string, hide?: boolean) =>
    ipcRenderer.invoke("system-agent:launch-app", appName, hide),
  quitApp: (appName: string, saveChanges?: boolean) =>
    ipcRenderer.invoke("system-agent:quit-app", appName, saveChanges),
  activateApp: (appName: string) => ipcRenderer.invoke("system-agent:activate-app", appName),
  getAppWindows: (appName: string) => ipcRenderer.invoke("system-agent:get-app-windows", appName),
  typeText: (text: string, delay?: number) => ipcRenderer.invoke("system-agent:type-text", text, delay),
  pressKey: (key: string, modifiers?: string[]) =>
    ipcRenderer.invoke("system-agent:press-key", key, modifiers),
  clickAt: (x: number, y: number, button?: string) =>
    ipcRenderer.invoke("system-agent:click-at", x, y, button),
  getClipboard: () => ipcRenderer.invoke("system-agent:get-clipboard"),
  setClipboard: (text: string) => ipcRenderer.invoke("system-agent:set-clipboard", text),
  showNotification: (options: any) => ipcRenderer.invoke("system-agent:show-notification", options),
  openURL: (url: string) => ipcRenderer.invoke("system-agent:open-url", url),
  revealInFinder: (path: string) => ipcRenderer.invoke("system-agent:reveal-in-finder", path),
  getVolume: () => ipcRenderer.invoke("system-agent:get-volume"),
  setVolume: (level: number) => ipcRenderer.invoke("system-agent:set-volume", level),
  say: (text: string, voice?: string, rate?: number) =>
    ipcRenderer.invoke("system-agent:say", text, voice, rate),

  // File System
  fsRead: (path: string, encoding?: string) => ipcRenderer.invoke("system-agent:fs-read", path, encoding),
  fsWrite: (path: string, content: string, options?: any) =>
    ipcRenderer.invoke("system-agent:fs-write", path, content, options),
  fsAppend: (path: string, content: string) => ipcRenderer.invoke("system-agent:fs-append", path, content),
  fsDelete: (path: string, options?: any) => ipcRenderer.invoke("system-agent:fs-delete", path, options),
  fsCopy: (source: string, destination: string, options?: any) =>
    ipcRenderer.invoke("system-agent:fs-copy", source, destination, options),
  fsMove: (source: string, destination: string) =>
    ipcRenderer.invoke("system-agent:fs-move", source, destination),
  fsList: (path: string, options?: any) => ipcRenderer.invoke("system-agent:fs-list", path, options),
  fsInfo: (path: string) => ipcRenderer.invoke("system-agent:fs-info", path),
  fsExists: (path: string) => ipcRenderer.invoke("system-agent:fs-exists", path),
  fsSearch: (rootPath: string, options?: any) =>
    ipcRenderer.invoke("system-agent:fs-search", rootPath, options),
  fsMkdir: (path: string, options?: any) => ipcRenderer.invoke("system-agent:fs-mkdir", path, options),
  fsHash: (path: string, algorithm?: string) => ipcRenderer.invoke("system-agent:fs-hash", path, algorithm),
  fsDiskSpace: (path?: string) => ipcRenderer.invoke("system-agent:fs-disk-space", path),

  // Permissions
  getPermissions: () => ipcRenderer.invoke("system-agent:get-permissions"),
  checkPermission: (category: string, resource?: string) =>
    ipcRenderer.invoke("system-agent:check-permission", category, resource),
  requestPermission: (category: string, reason: string, resource?: string) =>
    ipcRenderer.invoke("system-agent:request-permission", category, reason, resource),
  revokePermission: (category: string, resource?: string) =>
    ipcRenderer.invoke("system-agent:revoke-permission", category, resource),
  getMacOSPermissions: () => ipcRenderer.invoke("system-agent:get-macos-permissions"),
  openSystemPreferences: (permissionType: string) =>
    ipcRenderer.invoke("system-agent:open-system-preferences", permissionType),
  requestAccessibility: () => ipcRenderer.invoke("system-agent:request-accessibility"),

  // Secure Storage
  storageSet: (key: string, value: any) => ipcRenderer.invoke("system-agent:storage-set", key, value),
  storageGet: (key: string) => ipcRenderer.invoke("system-agent:storage-get", key),
  storageDelete: (key: string) => ipcRenderer.invoke("system-agent:storage-delete", key),
  storeCredential: (service: string, account: string, password: string) =>
    ipcRenderer.invoke("system-agent:store-credential", service, account, password),
  getCredential: (service: string, account: string) =>
    ipcRenderer.invoke("system-agent:get-credential", service, account),
  getAuditLogs: (options?: any) => ipcRenderer.invoke("system-agent:get-audit-logs", options),
  getStorageStats: () => ipcRenderer.invoke("system-agent:get-storage-stats"),

  // Background Tasks
  bgGetTasks: () => ipcRenderer.invoke("system-agent:bg-get-tasks"),
  bgGetTask: (taskId: string) => ipcRenderer.invoke("system-agent:bg-get-task", taskId),
  bgStartTask: (taskId: string) => ipcRenderer.invoke("system-agent:bg-start-task", taskId),
  bgStopTask: (taskId: string) => ipcRenderer.invoke("system-agent:bg-stop-task", taskId),
  bgPauseTask: (taskId: string) => ipcRenderer.invoke("system-agent:bg-pause-task", taskId),
  bgResumeTask: (taskId: string) => ipcRenderer.invoke("system-agent:bg-resume-task", taskId),
  bgGetSystemState: () => ipcRenderer.invoke("system-agent:bg-get-system-state"),

  // Event Listeners
  onDangerousCommand: (callback: (data: any) => void) => {
    const handler = (_: any, data: any) => callback(data)
    ipcRenderer.on("system-agent:dangerous-command", handler)
    return () => ipcRenderer.removeListener("system-agent:dangerous-command", handler)
  },
  onTaskCompleted: (callback: (result: any) => void) => {
    const handler = (_: any, result: any) => callback(result)
    ipcRenderer.on("system-agent:task-completed", handler)
    return () => ipcRenderer.removeListener("system-agent:task-completed", handler)
  },
  onTaskError: (callback: (result: any) => void) => {
    const handler = (_: any, result: any) => callback(result)
    ipcRenderer.on("system-agent:task-error", handler)
    return () => ipcRenderer.removeListener("system-agent:task-error", handler)
  },
  onSystemSuspend: (callback: () => void) => {
    ipcRenderer.on("system-agent:system-suspend", callback)
    return () => ipcRenderer.removeListener("system-agent:system-suspend", callback)
  },
  onSystemResume: (callback: () => void) => {
    ipcRenderer.on("system-agent:system-resume", callback)
    return () => ipcRenderer.removeListener("system-agent:system-resume", callback)
  }
})

// Add this focus restoration handler
ipcRenderer.on("restore-focus", () => {
  // Try to focus the active element if it exists
  const activeElement = document.activeElement as HTMLElement
  if (activeElement && typeof activeElement.focus === "function") {
    activeElement.focus()
  }
})

// ============================================================================
// Autonomous Agent API - AI-Powered System Agent
// ============================================================================
contextBridge.exposeInMainWorld("autonomousAgentAPI", {
  // Initialization
  initialize: (aiConfig: { provider: string; apiKey: string; model: string; maxTokens?: number; temperature?: number }) =>
    ipcRenderer.invoke("autonomous-agent:initialize", aiConfig),
  isInitialized: () => ipcRenderer.invoke("autonomous-agent:is-initialized"),

  // Main Request Processing
  processRequest: (userMessage: string) =>
    ipcRenderer.invoke("autonomous-agent:process-request", userMessage),
  approveAndExecute: (taskId?: string, approvedActionIds?: string[]) =>
    ipcRenderer.invoke("autonomous-agent:approve-and-execute", taskId, approvedActionIds),
  rejectPending: (taskId?: string) =>
    ipcRenderer.invoke("autonomous-agent:reject-pending", taskId),

  // Task Control
  pause: () => ipcRenderer.invoke("autonomous-agent:pause"),
  resume: () => ipcRenderer.invoke("autonomous-agent:resume"),
  cancel: () => ipcRenderer.invoke("autonomous-agent:cancel"),
  rollback: (taskId: string, checkpointId?: string) =>
    ipcRenderer.invoke("autonomous-agent:rollback", taskId, checkpointId),

  // State & History
  getCurrentTask: () => ipcRenderer.invoke("autonomous-agent:get-current-task"),
  getTaskHistory: () => ipcRenderer.invoke("autonomous-agent:get-task-history"),
  getConversationHistory: () => ipcRenderer.invoke("autonomous-agent:get-conversation-history"),
  clearConversation: () => ipcRenderer.invoke("autonomous-agent:clear-conversation"),
  getWorkingMemory: () => ipcRenderer.invoke("autonomous-agent:get-working-memory"),
  isRunning: () => ipcRenderer.invoke("autonomous-agent:is-running"),

  // Configuration
  getConfig: () => ipcRenderer.invoke("autonomous-agent:get-config"),
  updateConfig: (config: any) => ipcRenderer.invoke("autonomous-agent:update-config", config),

  // System Context
  getSystemSnapshot: (forceRefresh?: boolean) =>
    ipcRenderer.invoke("autonomous-agent:get-system-snapshot", forceRefresh),
  getQuickContext: () => ipcRenderer.invoke("autonomous-agent:get-quick-context"),
  getGitStatus: (directory: string) =>
    ipcRenderer.invoke("autonomous-agent:get-git-status", directory),

  // Tool Orchestrator
  getAvailableTools: () => ipcRenderer.invoke("autonomous-agent:get-available-tools"),
  executeTool: (toolName: string, params: Record<string, unknown>) =>
    ipcRenderer.invoke("autonomous-agent:execute-tool", toolName, params),
  analyzeCommandSecurity: (command: string) =>
    ipcRenderer.invoke("autonomous-agent:analyze-command-security", command),

  // Reasoning Engine
  classifyIntent: (message: string) =>
    ipcRenderer.invoke("autonomous-agent:classify-intent", message),
  getReasoningHistory: () => ipcRenderer.invoke("autonomous-agent:get-reasoning-history"),

  // Observations
  addObservation: (type: string, content: string, importance?: string) =>
    ipcRenderer.invoke("autonomous-agent:add-observation", type, content, importance),

  // Event Listeners
  onEvent: (callback: (event: any) => void) => {
    const handler = (_: any, event: any) => callback(event)
    ipcRenderer.on("autonomous-agent:event", handler)
    return () => ipcRenderer.removeListener("autonomous-agent:event", handler)
  },
})

// ============================================================================
// Model Registry API - Unified Model Loading Layer
// ============================================================================
contextBridge.exposeInMainWorld("modelRegistryAPI", {
  // Get all models from all configured providers
  getAllModels: (apiKeys: Record<string, string>) =>
    ipcRenderer.invoke("model-registry-get-all-models", apiKeys),

  // Get models for a specific provider
  getProviderModels: (provider: string, apiKey: string) =>
    ipcRenderer.invoke("model-registry-get-provider-models", provider, apiKey),

  // Get provider status (availability, rate limits, etc.)
  getProviderStatus: (provider: string) =>
    ipcRenderer.invoke("model-registry-get-provider-status", provider),

  // Get all provider statuses
  getAllProviderStatuses: () =>
    ipcRenderer.invoke("model-registry-get-all-statuses"),

  // Clear model cache (for refresh)
  clearCache: (provider?: string) =>
    ipcRenderer.invoke("model-registry-clear-cache", provider),

  // Get only chat-capable models
  getChatModels: (apiKeys: Record<string, string>) =>
    ipcRenderer.invoke("model-registry-get-chat-models", apiKeys),

  // Get only vision-capable models
  getVisionModels: (apiKeys: Record<string, string>) =>
    ipcRenderer.invoke("model-registry-get-vision-models", apiKeys),
})

// ============================================================================
// Supabase Auth API - New Authentication System
// ============================================================================

// Queue for auth tokens that arrive before the listener is registered
// This fixes the race condition where deep link tokens arrive before React mounts
let pendingAuthTokens: { accessToken: string; refreshToken: string; userId: string; email: string } | null = null
let authTokensCallback: ((data: { accessToken: string; refreshToken: string; userId: string; email: string }) => void) | null = null

// Queue for OAuth callback URLs that arrive before the listener is registered
let pendingOAuthCallbackUrl: { url: string } | null = null
let oauthCallbackUrlCallback: ((data: { url: string }) => void) | null = null

// Pre-register the IPC listener to capture auth tokens immediately
ipcRenderer.on("supabase-auth-tokens", (_: any, data: { accessToken: string; refreshToken: string; userId: string; email: string }) => {
  const receiveTime = Date.now()
  console.log(`[Preload] Received auth tokens from main process at: ${receiveTime} for:`, data.email)
  if (authTokensCallback) {
    // Listener is ready, deliver immediately
    const deliveryStart = Date.now()
    console.log('[Preload] Delivering auth tokens to registered callback')
    try {
      authTokensCallback(data)
      console.log(`[Preload] Auth tokens delivered to callback in ${Date.now() - deliveryStart}ms`)
    } catch (error) {
      console.error('[Preload] Error invoking auth tokens callback:', error)
    }
  } else {
    // Queue the tokens for when the listener is registered
    console.log('[Preload] Queuing auth tokens until listener is registered (no callback yet)')
    pendingAuthTokens = data
  }
})

// Pre-register the IPC listener to capture OAuth callback URLs immediately
ipcRenderer.on("supabase-oauth-callback-url", (_: any, data: { url: string }) => {
  console.log('[Preload] Received OAuth callback URL from main process')
  if (oauthCallbackUrlCallback) {
    // Listener is ready, deliver immediately
    console.log('[Preload] Delivering OAuth callback URL to registered callback')
    try {
      oauthCallbackUrlCallback(data)
    } catch (error) {
      console.error('[Preload] Error invoking OAuth callback URL callback:', error)
    }
  } else {
    // Queue the URL for when the listener is registered
    console.log('[Preload] Queuing OAuth callback URL until listener is registered')
    pendingOAuthCallbackUrl = data
  }
})

contextBridge.exposeInMainWorld("supabaseAuthAPI", {
  // Sign in with email and password
  signIn: (email: string, password: string) =>
    ipcRenderer.invoke("supabase-auth-sign-in", email, password),

  // Sign up with email and password
  signUp: (email: string, password: string, metadata?: { full_name?: string }) =>
    ipcRenderer.invoke("supabase-auth-sign-up", email, password, metadata),

  // Sign in with OAuth provider (opens browser)
  signInWithOAuth: (provider: 'google' | 'github' | 'apple') =>
    ipcRenderer.invoke("supabase-auth-oauth", provider),

  // Handle OAuth callback from deep link
  handleOAuthCallback: (url: string) =>
    ipcRenderer.invoke("supabase-auth-oauth-callback", url),

  // Sign out
  signOut: () =>
    ipcRenderer.invoke("supabase-auth-sign-out"),

  // Get current session
  getSession: () =>
    ipcRenderer.invoke("supabase-auth-get-session"),

  // Refresh session
  refreshSession: () =>
    ipcRenderer.invoke("supabase-auth-refresh-session"),

  // Reset password (sends email)
  resetPassword: (email: string) =>
    ipcRenderer.invoke("supabase-auth-reset-password", email),

  // Update password (when logged in or with reset token)
  updatePassword: (newPassword: string) =>
    ipcRenderer.invoke("supabase-auth-update-password", newPassword),

  // Resend verification email
  resendVerificationEmail: (email: string) =>
    ipcRenderer.invoke("supabase-auth-resend-verification", email),

  // Check if authenticated
  isAuthenticated: () =>
    ipcRenderer.invoke("supabase-auth-is-authenticated"),

  // Log usage
  logUsage: (action: string, metadata?: Record<string, any>) =>
    ipcRenderer.invoke("supabase-auth-log-usage", action, metadata),

  // Listen for OAuth callback URL from deep link (for PKCE code exchange)
  // Uses a queuing mechanism to handle URLs that arrive before the listener is registered
  onOAuthCallbackUrl: (callback: (data: { url: string }) => void) => {
    console.log('[Preload] onOAuthCallbackUrl callback registered, hasPending:', !!pendingOAuthCallbackUrl)

    // Register the callback
    oauthCallbackUrlCallback = callback

    // If there's a pending URL, deliver it immediately
    if (pendingOAuthCallbackUrl) {
      console.log('[Preload] Delivering queued OAuth callback URL to newly registered callback')
      try {
        const url = pendingOAuthCallbackUrl
        pendingOAuthCallbackUrl = null // Clear before calling to prevent duplicate delivery
        callback(url)
      } catch (error) {
        console.error('[Preload] Error delivering queued OAuth callback URL:', error)
      }
    }

    // Return cleanup function
    return () => {
      console.log('[Preload] onOAuthCallbackUrl callback unregistered')
      oauthCallbackUrlCallback = null
    }
  },

  // Listen for OAuth callback success from deep link
  onOAuthCallbackSuccess: (callback: (data: { user: any }) => void) => {
    const subscription = (_: any, data: { user: any }) => callback(data)
    ipcRenderer.on("supabase-auth-callback-success", subscription)
    return () => {
      ipcRenderer.removeListener("supabase-auth-callback-success", subscription)
    }
  },

  // Listen for direct auth tokens from website deep link
  // This is the primary flow when user signs in on the website and returns to the app
  // Uses a queuing mechanism to handle tokens that arrive before the listener is registered
  onAuthTokens: (callback: (data: { accessToken: string; refreshToken: string; userId: string; email: string }) => void) => {
    console.log('[Preload] onAuthTokens callback registered, hasPending:', !!pendingAuthTokens)

    // Register the callback
    authTokensCallback = callback

    // If there are pending tokens, deliver them immediately
    if (pendingAuthTokens) {
      console.log('[Preload] Delivering queued auth tokens to newly registered callback for:', pendingAuthTokens.email)
      try {
        const tokens = pendingAuthTokens
        pendingAuthTokens = null // Clear before calling to prevent duplicate delivery
        callback(tokens)
      } catch (error) {
        console.error('[Preload] Error delivering queued auth tokens:', error)
      }
    }

    // Return cleanup function
    return () => {
      console.log('[Preload] onAuthTokens callback unregistered')
      authTokensCallback = null
    }
  },
})
