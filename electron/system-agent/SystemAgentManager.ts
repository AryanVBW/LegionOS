// electron/system-agent/SystemAgentManager.ts
// Main orchestrator for the macOS System Agent
// Coordinates all subsystems and provides unified API for system operations

import { EventEmitter } from 'events';
import { BrowserWindow } from 'electron';

import { getSecureStorage, initializeSecureStorage, SecureStorageManager } from './SecureStorageManager';
import { getPermissionManager, initializePermissionManager, PermissionManager, PermissionCategory } from './PermissionManager';
import { getCommandExecutor, CommandExecutor, ExecutionResult } from './CommandExecutor';
import { getAppAutomation, AppAutomationBridge } from './AppAutomationBridge';
import { getFileSystemManager, FileSystemManager } from './FileSystemManager';
import { getBackgroundTaskManager, initializeBackgroundTaskManager, BackgroundTaskManager } from './BackgroundTaskManager';

// ============================================================================
// Types
// ============================================================================

export type AgentTaskType = 
  | 'command'
  | 'automation'
  | 'file'
  | 'network'
  | 'system'
  | 'background';

export interface AgentTask {
  id: string;
  type: AgentTaskType;
  action: string;
  params: Record<string, unknown>;
  description?: string;
  timeout?: number;
  priority?: 'low' | 'normal' | 'high' | 'critical';
}

export interface TaskResult {
  taskId: string;
  success: boolean;
  data?: unknown;
  error?: string;
  duration: number;
  timestamp: Date;
}

export interface AgentCapabilities {
  commands: {
    available: boolean;
    elevated: boolean;
  };
  automation: {
    available: boolean;
    accessibility: boolean;
  };
  filesystem: {
    read: boolean;
    write: boolean;
  };
  network: {
    available: boolean;
  };
  system: {
    screenCapture: boolean;
    microphone: boolean;
    camera: boolean;
  };
}

export interface AgentStatus {
  initialized: boolean;
  ready: boolean;
  capabilities: AgentCapabilities;
  runningTasks: number;
  backgroundTasks: number;
  systemState: {
    isOnBattery: boolean;
    isIdle: boolean;
    isSuspended: boolean;
  };
  permissions: {
    granted: number;
    pending: number;
  };
}

// ============================================================================
// SystemAgentManager Class
// ============================================================================

export class SystemAgentManager extends EventEmitter {
  // Subsystems
  private storage: SecureStorageManager;
  private permissions: PermissionManager;
  private executor: CommandExecutor;
  private automation: AppAutomationBridge;
  private filesystem: FileSystemManager;
  private backgroundTasks: BackgroundTaskManager;

  // State
  private initialized: boolean = false;
  private mainWindow: BrowserWindow | null = null;
  private runningTasks: Map<string, AgentTask> = new Map();
  private taskHistory: TaskResult[] = [];
  private readonly MAX_HISTORY = 1000;

  constructor() {
    super();
    
    // Initialize subsystem references
    this.storage = getSecureStorage();
    this.permissions = getPermissionManager();
    this.executor = getCommandExecutor();
    this.automation = getAppAutomation();
    this.filesystem = getFileSystemManager();
    this.backgroundTasks = getBackgroundTaskManager();
  }

  // ============================================================================
  // Initialization
  // ============================================================================

  /**
   * Initialize the System Agent
   */
  async initialize(mainWindow?: BrowserWindow): Promise<void> {
    if (this.initialized) return;

    try {
      console.log('[SystemAgent] Initializing...');

      // Set main window
      if (mainWindow) {
        this.mainWindow = mainWindow;
      }

      // Initialize subsystems in order
      await initializeSecureStorage();
      await initializePermissionManager(mainWindow);
      await initializeBackgroundTaskManager();

      // Set up event forwarding
      this.setupEventForwarding();

      this.initialized = true;
      this.emit('initialized');
      console.log('[SystemAgent] Initialization complete');

    } catch (error) {
      console.error('[SystemAgent] Initialization failed:', error);
      this.emit('initialization-error', error);
      throw error;
    }
  }

  /**
   * Set the main window reference
   */
  setMainWindow(window: BrowserWindow): void {
    this.mainWindow = window;
    this.permissions.setMainWindow(window);
  }

  private setupEventForwarding(): void {
    // Forward executor events
    this.executor.on('dangerous-command', (data) => {
      this.emit('dangerous-command', data);
      this.notifyRenderer('system-agent:dangerous-command', data);
    });

    this.executor.on('stdout', (data) => {
      this.emit('command-stdout', data);
    });

    this.executor.on('stderr', (data) => {
      this.emit('command-stderr', data);
    });

    // Forward background task events
    this.backgroundTasks.on('task-completed', (result) => {
      this.emit('background-task-completed', result);
    });

    this.backgroundTasks.on('task-error', (result) => {
      this.emit('background-task-error', result);
    });

    this.backgroundTasks.on('system-suspend', () => {
      this.emit('system-suspend');
      this.notifyRenderer('system-agent:system-suspend', {});
    });

    this.backgroundTasks.on('system-resume', () => {
      this.emit('system-resume');
      this.notifyRenderer('system-agent:system-resume', {});
    });
  }

  private notifyRenderer(channel: string, data: unknown): void {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send(channel, data);
    }
  }

  // ============================================================================
  // Task Execution
  // ============================================================================

  /**
   * Execute an agent task
   */
  async executeTask(task: AgentTask): Promise<TaskResult> {
    const startTime = Date.now();

    if (!this.initialized) {
      return {
        taskId: task.id,
        success: false,
        error: 'System Agent not initialized',
        duration: 0,
        timestamp: new Date()
      };
    }

    // Track running task
    this.runningTasks.set(task.id, task);
    this.emit('task-started', { taskId: task.id, type: task.type });

    try {
      let result: unknown;

      switch (task.type) {
        case 'command':
          result = await this.executeCommandTask(task);
          break;
        case 'automation':
          result = await this.executeAutomationTask(task);
          break;
        case 'file':
          result = await this.executeFileTask(task);
          break;
        case 'network':
          result = await this.executeNetworkTask(task);
          break;
        case 'system':
          result = await this.executeSystemTask(task);
          break;
        case 'background':
          result = await this.executeBackgroundTask(task);
          break;
        default:
          throw new Error(`Unknown task type: ${task.type}`);
      }

      const taskResult: TaskResult = {
        taskId: task.id,
        success: true,
        data: result,
        duration: Date.now() - startTime,
        timestamp: new Date()
      };

      this.addToHistory(taskResult);
      this.emit('task-completed', taskResult);
      return taskResult;

    } catch (error) {
      const taskResult: TaskResult = {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        duration: Date.now() - startTime,
        timestamp: new Date()
      };

      this.addToHistory(taskResult);
      this.emit('task-failed', taskResult);
      return taskResult;

    } finally {
      this.runningTasks.delete(task.id);
    }
  }

  private async executeCommandTask(task: AgentTask): Promise<ExecutionResult> {
    const { command, args = [], options = {} } = task.params as {
      command: string;
      args?: string[];
      options?: Record<string, unknown>;
    };

    return this.executor.execute(command, args, {
      ...options,
      description: task.description,
      timeout: task.timeout
    } as any);
  }

  private async executeAutomationTask(task: AgentTask): Promise<unknown> {
    const { action, ...params } = task.params;

    switch (action) {
      case 'launch-app':
        return this.automation.launchApp(params.appName as string);
      case 'quit-app':
        return this.automation.quitApp(params.appName as string);
      case 'activate-app':
        return this.automation.activateApp(params.appName as string);
      case 'get-running-apps':
        return this.automation.getRunningApps();
      case 'type-text':
        return this.automation.typeText(params.text as string);
      case 'press-key':
        return this.automation.pressKey(params.key as string, params.modifiers as any);
      case 'click':
        return this.automation.clickAt(params.x as number, params.y as number);
      case 'get-clipboard':
        return this.automation.getClipboard();
      case 'set-clipboard':
        return this.automation.setClipboard(params.text as string);
      case 'show-notification':
        return this.automation.showNotification(params as any);
      case 'open-url':
        return this.automation.openURL(params.url as string);
      case 'reveal-in-finder':
        return this.automation.revealInFinder(params.path as string);
      case 'execute-applescript':
        return this.executor.executeAppleScript(params.script as string);
      case 'execute-jxa':
        return this.executor.executeJXA(params.script as string);
      default:
        throw new Error(`Unknown automation action: ${action}`);
    }
  }

  private async executeFileTask(task: AgentTask): Promise<unknown> {
    const { action, ...params } = task.params;

    switch (action) {
      case 'read':
        return this.filesystem.readFile(params.path as string);
      case 'write':
        return this.filesystem.writeFile(params.path as string, params.content as string);
      case 'append':
        return this.filesystem.appendFile(params.path as string, params.content as string);
      case 'delete':
        return this.filesystem.deleteFile(params.path as string, { trash: params.trash as boolean });
      case 'copy':
        return this.filesystem.copy(params.source as string, params.destination as string);
      case 'move':
        return this.filesystem.move(params.source as string, params.destination as string);
      case 'list':
        return this.filesystem.listDirectory(params.path as string, params.options as any);
      case 'info':
        return this.filesystem.getFileInfo(params.path as string);
      case 'exists':
        return this.filesystem.exists(params.path as string);
      case 'search':
        return this.filesystem.search(params.path as string, params.options as any);
      case 'create-directory':
        return this.filesystem.createDirectory(params.path as string);
      case 'delete-directory':
        return this.filesystem.deleteDirectory(params.path as string, params.options as any);
      case 'hash':
        return this.filesystem.getFileHash(params.path as string, params.algorithm as any);
      default:
        throw new Error(`Unknown file action: ${action}`);
    }
  }

  private async executeNetworkTask(task: AgentTask): Promise<unknown> {
    const { action, ...params } = task.params;

    switch (action) {
      case 'curl':
        return this.executor.execute('curl', params.args as string[]);
      case 'wget':
        return this.executor.execute('wget', params.args as string[]);
      case 'ping':
        return this.executor.execute('ping', ['-c', '4', params.host as string]);
      case 'dig':
        return this.executor.execute('dig', [params.domain as string]);
      case 'nslookup':
        return this.executor.execute('nslookup', [params.domain as string]);
      case 'ssh':
        return this.executor.execute('ssh', params.args as string[]);
      default:
        throw new Error(`Unknown network action: ${action}`);
    }
  }

  private async executeSystemTask(task: AgentTask): Promise<unknown> {
    const { action, ...params } = task.params;

    switch (action) {
      case 'get-volume':
        return this.automation.getVolume();
      case 'set-volume':
        return this.automation.setVolume(params.level as number);
      case 'mute':
        return this.automation.setMuted(true);
      case 'unmute':
        return this.automation.setMuted(false);
      case 'say':
        return this.automation.say(params.text as string, params.voice as string);
      case 'get-brightness':
        return this.automation.getBrightness();
      case 'show-alert':
        return this.automation.showAlert(
          params.title as string,
          params.message as string,
          params.buttons as string[]
        );
      case 'show-prompt':
        return this.automation.showPrompt(params.message as string, params.defaultAnswer as string);
      case 'pick-file':
        return this.automation.showFilePicker(params as any);
      case 'pick-folder':
        return this.automation.showFolderPicker(params.prompt as string);
      default:
        throw new Error(`Unknown system action: ${action}`);
    }
  }

  private async executeBackgroundTask(task: AgentTask): Promise<unknown> {
    const { action, ...params } = task.params;

    switch (action) {
      case 'register':
        return this.backgroundTasks.registerTask(params as any);
      case 'unregister':
        return this.backgroundTasks.unregisterTask(params.taskId as string);
      case 'start':
        return this.backgroundTasks.startTask(params.taskId as string);
      case 'stop':
        return this.backgroundTasks.stopTask(params.taskId as string);
      case 'pause':
        return this.backgroundTasks.pauseTask(params.taskId as string);
      case 'resume':
        return this.backgroundTasks.resumeTask(params.taskId as string);
      case 'list':
        return this.backgroundTasks.getAllTasks();
      case 'status':
        return this.backgroundTasks.getTask(params.taskId as string);
      default:
        throw new Error(`Unknown background action: ${action}`);
    }
  }

  // ============================================================================
  // Convenience Methods
  // ============================================================================

  /**
   * Execute a shell command
   */
  async runCommand(command: string, args: string[] = [], options: Record<string, unknown> = {}): Promise<ExecutionResult> {
    return this.executor.execute(command, args, options as any);
  }

  /**
   * Execute AppleScript
   */
  async runAppleScript(script: string): Promise<ExecutionResult> {
    return this.executor.executeAppleScript(script);
  }

  /**
   * Execute JXA
   */
  async runJXA(script: string): Promise<ExecutionResult> {
    return this.executor.executeJXA(script);
  }

  /**
   * Read a file
   */
  async readFile(path: string): Promise<string> {
    return this.filesystem.readFile(path);
  }

  /**
   * Write a file
   */
  async writeFile(path: string, content: string): Promise<boolean> {
    return this.filesystem.writeFile(path, content);
  }

  /**
   * Launch an application
   */
  async launchApp(appName: string): Promise<boolean> {
    return this.automation.launchApp(appName);
  }

  /**
   * Show a notification
   */
  async notify(title: string, message: string): Promise<boolean> {
    return this.automation.showNotification({ title, message });
  }

  // ============================================================================
  // Status & Capabilities
  // ============================================================================

  /**
   * Get agent status
   */
  async getStatus(): Promise<AgentStatus> {
    const capabilities = await this.getCapabilities();
    const systemState = this.backgroundTasks.getSystemState();
    const permissions = this.permissions.getGrantedPermissions();

    return {
      initialized: this.initialized,
      ready: this.initialized,
      capabilities,
      runningTasks: this.runningTasks.size,
      backgroundTasks: this.backgroundTasks.getAllTasks().length,
      systemState: {
        isOnBattery: systemState.isOnBattery,
        isIdle: systemState.isIdle,
        isSuspended: systemState.isSuspended
      },
      permissions: {
        granted: permissions.length,
        pending: 0
      }
    };
  }

  /**
   * Get agent capabilities
   */
  async getCapabilities(): Promise<AgentCapabilities> {
    const macOSPerms = await this.permissions.getMacOSPermissionStatus();

    return {
      commands: {
        available: true,
        elevated: true  // Can request elevation
      },
      automation: {
        available: macOSPerms.automation,
        accessibility: macOSPerms.accessibility
      },
      filesystem: {
        read: true,
        write: true
      },
      network: {
        available: true
      },
      system: {
        screenCapture: macOSPerms.screenCapture === 'granted',
        microphone: macOSPerms.microphone === 'granted',
        camera: macOSPerms.camera === 'granted'
      }
    };
  }

  /**
   * Check if a specific capability is available
   */
  async hasCapability(category: PermissionCategory): Promise<boolean> {
    return this.permissions.isGranted(category);
  }

  /**
   * Request a permission
   */
  async requestPermission(category: PermissionCategory, reason: string): Promise<boolean> {
    const result = await this.permissions.checkAndRequest({
      category,
      reason,
      requestedBy: 'SystemAgentManager'
    });
    return result.granted;
  }

  // ============================================================================
  // Subsystem Access
  // ============================================================================

  /**
   * Get the command executor
   */
  getExecutor(): CommandExecutor {
    return this.executor;
  }

  /**
   * Get the automation bridge
   */
  getAutomation(): AppAutomationBridge {
    return this.automation;
  }

  /**
   * Get the filesystem manager
   */
  getFilesystem(): FileSystemManager {
    return this.filesystem;
  }

  /**
   * Get the permission manager
   */
  getPermissions(): PermissionManager {
    return this.permissions;
  }

  /**
   * Get the secure storage
   */
  getStorage(): SecureStorageManager {
    return this.storage;
  }

  /**
   * Get the background task manager
   */
  getBackgroundTasks(): BackgroundTaskManager {
    return this.backgroundTasks;
  }

  // ============================================================================
  // History & Logging
  // ============================================================================

  private addToHistory(result: TaskResult): void {
    this.taskHistory.unshift(result);
    if (this.taskHistory.length > this.MAX_HISTORY) {
      this.taskHistory.pop();
    }
  }

  /**
   * Get task history
   */
  getTaskHistory(limit: number = 100): TaskResult[] {
    return this.taskHistory.slice(0, limit);
  }

  /**
   * Get audit logs
   */
  async getAuditLogs(options: { days?: number; type?: string; limit?: number } = {}) {
    return this.storage.getAuditLogs(options);
  }

  /**
   * Clear task history
   */
  clearTaskHistory(): void {
    this.taskHistory = [];
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  /**
   * Shutdown the agent
   */
  async shutdown(): Promise<void> {
    console.log('[SystemAgent] Shutting down...');

    // Abort all running commands
    this.executor.abortAll();

    // Stop all background tasks
    this.backgroundTasks.shutdown();

    // Stop file watchers
    this.filesystem.unwatchAll();

    // Clear state
    this.runningTasks.clear();
    this.initialized = false;

    this.emit('shutdown');
    console.log('[SystemAgent] Shutdown complete');
  }

  /**
   * Check if initialized
   */
  isInitialized(): boolean {
    return this.initialized;
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

let systemAgentInstance: SystemAgentManager | null = null;

export function getSystemAgent(): SystemAgentManager {
  if (!systemAgentInstance) {
    systemAgentInstance = new SystemAgentManager();
  }
  return systemAgentInstance;
}

export async function initializeSystemAgent(mainWindow?: BrowserWindow): Promise<SystemAgentManager> {
  const agent = getSystemAgent();
  await agent.initialize(mainWindow);
  return agent;
}
