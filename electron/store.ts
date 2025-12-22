import Store from "electron-store";
import fs from 'fs';
import path from 'path';
import { app } from 'electron';

// Control logging to prevent duplicate messages
// Only log in the main process, not in the renderer process
const LOG_ENABLED = process.type === 'browser';

interface UserData {
  id: string;
  username: string;
  email?: string;
  token: string;
}

interface ChatSettings {
  width: number;
  height: number;
  position: { x: number; y: number };
  autoResize: boolean;
  maxHeight: number;
  minHeight: number;
}

// Chat message interface for persistence
export interface StoredChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  mcpUsed?: string[];
  sessionId: string;
}

// MCP Log entry interface for persistence
export interface StoredMCPLogEntry {
  id: string;
  timestamp: number;
  type: 'info' | 'action' | 'success' | 'error' | 'warning' | 'instruction' | 'tool_call' | 'tool_result';
  mcpName: string;
  message: string;
  details?: string;
  toolName?: string;
  toolArgs?: Record<string, any>;
  toolResult?: any;
  sessionId: string;
}

// System Environment types for CLI tool detection and caching
export type CLIToolCategory =
  | 'package_manager'
  | 'shell'
  | 'version_control'
  | 'language_runtime'
  | 'build_tool'
  | 'container'
  | 'database'
  | 'network'
  | 'system'
  | 'editor'
  | 'cloud'
  | 'utility';

export interface StoredCLITool {
  name: string;
  command: string;
  version: string | null;
  path: string | null;
  available: boolean;
  category: CLIToolCategory;
  description: string;
  installCommand?: string;
  lastChecked: number;
}

export interface StoredShellInfo {
  name: string;
  path: string;
  version: string | null;
  isDefault: boolean;
  isAvailable: boolean;
  configFiles: string[];
}

export interface StoredPackageManagerInfo {
  name: string;
  available: boolean;
  version: string | null;
  path: string | null;
  packages?: number;
  lastUpdated?: number;
}

export interface StoredSystemEnvironment {
  // System Info
  platform: string;
  arch: string;
  hostname: string;
  username: string;
  homeDir: string;
  tempDir: string;
  shell: string;
  termProgram: string | null;

  // Hardware
  cpuModel: string;
  cpuCores: number;
  totalMemoryGB: number;
  freeMemoryGB: number;

  // macOS Specific
  macOSVersion: string | null;
  macOSBuild: string | null;
  xcodeCLTInstalled: boolean;
  rosettaInstalled: boolean;
  sipEnabled: boolean | null;

  // Environment
  pathDirs: string[];
  envVars: Record<string, string>;

  // Shells
  shells: StoredShellInfo[];
  defaultShell: string;

  // Package Managers
  packageManagers: StoredPackageManagerInfo[];

  // CLI Tools
  cliTools: StoredCLITool[];

  // Detailed tool categorization
  availableTools: StoredCLITool[];
  unavailableTools: StoredCLITool[];
  essentialTools: StoredCLITool[];
  missingEssentialTools: StoredCLITool[];

  // Statistics
  stats: {
    totalTools: number;
    availableCount: number;
    unavailableCount: number;
    essentialCount: number;
    missingEssentialCount: number;
    packageManagerCount: number;
    shellCount: number;
    scanDurationMs: number;
  };

  // Timestamps
  lastFullScan: number;
  lastQuickCheck: number;
  scanStatus: 'idle' | 'scanning' | 'completed' | 'error';
  scanError?: string;
}

// Chat session for organizing history
export interface ChatSession {
  id: string;
  startedAt: number;
  lastMessageAt: number;
  messageCount: number;
  title?: string;
}

interface StoreSchema {
  openaiApiKey: string | null; // Keep for backward compatibility
  userData: string | null; // Serialized UserData
  chatSettings: ChatSettings | null; // Chat window configuration
  authToken: string | null;
  deviceLabel: string | null;
  pairedAt: string | null;
  userId: string | null;
  // Chat history persistence
  chatHistory: StoredChatMessage[];
  chatSessions: ChatSession[];
  currentSessionId: string | null;
  // MCP logs persistence
  mcpLogs: StoredMCPLogEntry[];
  mcpLogsMaxEntries: number;
  // System environment persistence
  systemEnvironment: StoredSystemEnvironment | null;
  // Keyboard shortcuts persistence
  keyboardShortcuts: Record<string, string> | null;
}

// Function to attempt to clear corrupted store data
function resetStoreIfCorrupted() {
  try {
    // Get user data path where electron-store saves files
    const userDataPath = app.getPath('userData');
    const storePath = path.join(userDataPath, 'config.json');

    // Check if the file exists before attempting to delete it
    if (fs.existsSync(storePath)) {
      // Try to read the file to see if it's corrupted
      try {
        const data = fs.readFileSync(storePath, 'utf8');
        // Test if it can be parsed as JSON
        JSON.parse(data);
        if (LOG_ENABLED) console.log('Store file is valid JSON, no need to reset');
      } catch (parseError) {
        // If parsing fails, the file is corrupted
        if (LOG_ENABLED) console.error('Corrupted store file detected, deleting...', parseError);
        fs.unlinkSync(storePath);
        if (LOG_ENABLED) console.log('Store file deleted successfully');
      }
    } else {
      if (LOG_ENABLED) console.log('Store file does not exist, no need to reset');
    }
  } catch (error) {
    if (LOG_ENABLED) console.error('Error checking/resetting store:', error);
  }
}

// Reset corrupted store before initializing
resetStoreIfCorrupted();

// Create the store with safe defaults
let storeInstance: Store<StoreSchema>;

try {
  storeInstance = new Store<StoreSchema>({
    name: 'config',  // Explicitly set the file name
    defaults: {
      openaiApiKey: null,
      userData: null,
      chatSettings: {
        width: 480,
        height: 600,
        position: { x: 0, y: 0 },
        autoResize: true,
        maxHeight: 800,
        minHeight: 300
      },
      authToken: null,
      deviceLabel: null,
      pairedAt: null,
      userId: null,
      // Chat history defaults
      chatHistory: [],
      chatSessions: [],
      currentSessionId: null,
      // MCP logs defaults
      mcpLogs: [],
      mcpLogsMaxEntries: 1000,
      // System environment defaults
      systemEnvironment: null,
      // Keyboard shortcuts defaults
      keyboardShortcuts: null
    },
    // Don't use encryption to avoid potential corruption issues
    // encryptionKey: "your-encryption-key"
  });
  if (LOG_ENABLED) console.log('Store initialized successfully');
} catch (error) {
  if (LOG_ENABLED) console.error('Error initializing store, falling back to memory store:', error);
  // Create an in-memory fallback store
  const memoryStore: { [key: string]: any } = {
    openaiApiKey: null,
    userData: null,
    chatSettings: {
      width: 480,
      height: 600,
      position: { x: 0, y: 0 },
      autoResize: true,
      maxHeight: 800,
      minHeight: 300
    },
    chatHistory: [],
    chatSessions: [],
    currentSessionId: null,
    mcpLogs: [],
    mcpLogsMaxEntries: 1000,
    systemEnvironment: null
  };
  storeInstance = {
    get: (key: string) => memoryStore[key],
    set: (key: string, value: any) => { memoryStore[key] = value; return storeInstance; },
    has: (key: string) => key in memoryStore,
    delete: (key: string) => { delete memoryStore[key]; return true; },
    clear: () => { Object.keys(memoryStore).forEach(k => delete memoryStore[k]); },
    store: memoryStore,
    size: 0,
    path: '',
    openInEditor: () => Promise.resolve(),
    onDidAnyChange: () => { return { unsubscribe: () => { } }; },
    onDidChange: () => { return { unsubscribe: () => { } }; },
  } as unknown as Store<StoreSchema>;
}

export const store = storeInstance;
export type { ChatSettings };

// Helper function to get the store (for use in other modules)
export function getStore() {
  return storeInstance;
}
