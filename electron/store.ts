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
      mcpLogsMaxEntries: 1000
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
    mcpLogsMaxEntries: 1000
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
    onDidAnyChange: () => { return { unsubscribe: () => {} }; },
    onDidChange: () => { return { unsubscribe: () => {} }; },
  } as unknown as Store<StoreSchema>;
}

export const store = storeInstance;
export type { ChatSettings };

// Helper function to get the store (for use in other modules)
export function getStore() {
  return storeInstance;
}
