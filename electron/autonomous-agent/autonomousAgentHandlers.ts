// electron/autonomous-agent/autonomousAgentHandlers.ts
// IPC Handlers for the Autonomous Agent System
// Exposes agent capabilities to the renderer process

import { ipcMain, BrowserWindow } from 'electron';
import { 
  getAutonomousAgent, 
  AutonomousAgentCore 
} from './AutonomousAgentCore';
import { getSystemContextProvider } from './SystemContextProvider';
import { getToolOrchestrator } from './ToolOrchestrator';
import { getReasoningEngine, AIProviderConfig } from './ReasoningEngine';
import { AgentConfig, AgentEvent, AgentTask, AgentAction } from './types';

// ============================================================================
// Handler Registration
// ============================================================================

let mainWindow: BrowserWindow | null = null;
let agent: AutonomousAgentCore | null = null;

export function registerAutonomousAgentHandlers(window: BrowserWindow): void {
  mainWindow = window;
  agent = getAutonomousAgent();

  // Forward agent events to renderer
  agent.on('agent-event', (event: AgentEvent) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('autonomous-agent:event', event);
    }
  });

  // ============================================================================
  // Initialization
  // ============================================================================

  ipcMain.handle('autonomous-agent:initialize', async (_event, aiConfig: AIProviderConfig) => {
    try {
      await agent!.initialize(aiConfig);
      return { success: true };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : String(error) 
      };
    }
  });

  ipcMain.handle('autonomous-agent:is-initialized', async () => {
    return agent!.isInitialized();
  });

  // ============================================================================
  // Main Request Processing
  // ============================================================================

  ipcMain.handle('autonomous-agent:process-request', async (_event, userMessage: string) => {
    try {
      const result = await agent!.processRequest(userMessage);
      return { success: true, ...result };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : String(error) 
      };
    }
  });

  ipcMain.handle('autonomous-agent:approve-and-execute', async (_event, taskId?: string, approvedActionIds?: string[]) => {
    try {
      const result = await agent!.approveAndExecute(taskId, approvedActionIds);
      return { success: true, ...result };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : String(error) 
      };
    }
  });

  ipcMain.handle('autonomous-agent:reject-pending', async (_event, taskId?: string) => {
    try {
      const result = agent!.rejectPendingActions(taskId);
      return { success: true, ...result };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : String(error) 
      };
    }
  });

  // ============================================================================
  // Task Control
  // ============================================================================

  ipcMain.handle('autonomous-agent:pause', async () => {
    try {
      agent!.pauseExecution();
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle('autonomous-agent:resume', async () => {
    try {
      agent!.resumeExecution();
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle('autonomous-agent:cancel', async () => {
    try {
      agent!.cancelExecution();
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle('autonomous-agent:rollback', async (_event, taskId: string, checkpointId?: string) => {
    try {
      const success = await agent!.rollbackTask(taskId, checkpointId);
      return { success };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // ============================================================================
  // State & History
  // ============================================================================

  ipcMain.handle('autonomous-agent:get-current-task', async () => {
    return agent!.getCurrentTask();
  });

  ipcMain.handle('autonomous-agent:get-task-history', async () => {
    return agent!.getTaskHistory();
  });

  ipcMain.handle('autonomous-agent:get-conversation-history', async () => {
    return agent!.getConversationHistory();
  });

  ipcMain.handle('autonomous-agent:clear-conversation', async () => {
    agent!.clearConversation();
    return { success: true };
  });

  ipcMain.handle('autonomous-agent:get-working-memory', async () => {
    return agent!.getWorkingMemory();
  });

  ipcMain.handle('autonomous-agent:is-running', async () => {
    return agent!.isRunning();
  });

  // ============================================================================
  // Configuration
  // ============================================================================

  ipcMain.handle('autonomous-agent:get-config', async () => {
    return agent!.getConfig();
  });

  ipcMain.handle('autonomous-agent:update-config', async (_event, config: Partial<AgentConfig>) => {
    try {
      agent!.updateConfig(config);
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // ============================================================================
  // System Context
  // ============================================================================

  ipcMain.handle('autonomous-agent:get-system-snapshot', async (_event, forceRefresh?: boolean) => {
    try {
      const contextProvider = getSystemContextProvider();
      const snapshot = await contextProvider.getSystemSnapshot(forceRefresh);
      return { success: true, snapshot };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle('autonomous-agent:get-quick-context', async () => {
    try {
      const contextProvider = getSystemContextProvider();
      const context = await contextProvider.getQuickContext();
      return { success: true, context };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle('autonomous-agent:get-git-status', async (_event, directory: string) => {
    try {
      const contextProvider = getSystemContextProvider();
      const status = await contextProvider.getGitStatus(directory);
      return { success: true, status };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // ============================================================================
  // Tool Orchestrator
  // ============================================================================

  ipcMain.handle('autonomous-agent:get-available-tools', async () => {
    try {
      const orchestrator = getToolOrchestrator();
      const tools = orchestrator.getAllTools();
      return { success: true, tools };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle('autonomous-agent:execute-tool', async (_event, toolName: string, params: Record<string, unknown>) => {
    try {
      const orchestrator = getToolOrchestrator();
      const result = await orchestrator.executeTool(toolName, params);
      return { success: true, result };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle('autonomous-agent:analyze-command-security', async (_event, command: string) => {
    try {
      const orchestrator = getToolOrchestrator();
      const analysis = orchestrator.analyzeCommandSecurity(command);
      return { success: true, analysis };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // ============================================================================
  // Reasoning Engine
  // ============================================================================

  ipcMain.handle('autonomous-agent:classify-intent', async (_event, message: string) => {
    try {
      const engine = getReasoningEngine();
      const classification = await engine.classifyIntent(message);
      return { success: true, classification };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle('autonomous-agent:get-reasoning-history', async () => {
    try {
      const engine = getReasoningEngine();
      const history = engine.getReasoningHistory();
      return { success: true, history };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // ============================================================================
  // Observations
  // ============================================================================

  ipcMain.handle('autonomous-agent:add-observation', async (
    _event, 
    type: 'system' | 'file' | 'process' | 'network' | 'user' | 'error',
    content: string,
    importance?: 'low' | 'medium' | 'high' | 'critical'
  ) => {
    try {
      agent!.addObservation(type, content, importance);
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  console.log('[AutonomousAgent] IPC handlers registered');
}

// ============================================================================
// Cleanup
// ============================================================================

export function unregisterAutonomousAgentHandlers(): void {
  const handlers = [
    'autonomous-agent:initialize',
    'autonomous-agent:is-initialized',
    'autonomous-agent:process-request',
    'autonomous-agent:approve-and-execute',
    'autonomous-agent:reject-pending',
    'autonomous-agent:pause',
    'autonomous-agent:resume',
    'autonomous-agent:cancel',
    'autonomous-agent:rollback',
    'autonomous-agent:get-current-task',
    'autonomous-agent:get-task-history',
    'autonomous-agent:get-conversation-history',
    'autonomous-agent:clear-conversation',
    'autonomous-agent:get-working-memory',
    'autonomous-agent:is-running',
    'autonomous-agent:get-config',
    'autonomous-agent:update-config',
    'autonomous-agent:get-system-snapshot',
    'autonomous-agent:get-quick-context',
    'autonomous-agent:get-git-status',
    'autonomous-agent:get-available-tools',
    'autonomous-agent:execute-tool',
    'autonomous-agent:analyze-command-security',
    'autonomous-agent:classify-intent',
    'autonomous-agent:get-reasoning-history',
    'autonomous-agent:add-observation',
  ];

  for (const handler of handlers) {
    ipcMain.removeHandler(handler);
  }

  mainWindow = null;
  agent = null;

  console.log('[AutonomousAgent] IPC handlers unregistered');
}
