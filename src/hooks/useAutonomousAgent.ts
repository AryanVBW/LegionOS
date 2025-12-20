// src/hooks/useAutonomousAgent.ts
// React hook for interacting with the Autonomous Agent System

import { useState, useEffect, useCallback, useRef } from 'react';
import type {
  AgentTask,
  AgentAction,
  AgentConfig,
  AgentEvent,
  SystemSnapshot,
  WorkingMemory,
  ConversationMessage,
  TaskStatus,
} from '../types/autonomousAgent';

// ============================================================================
// Types
// ============================================================================

interface UseAutonomousAgentOptions {
  autoInitialize?: boolean;
  onEvent?: (event: AgentEvent) => void;
  onTaskComplete?: (task: AgentTask) => void;
  onError?: (error: string) => void;
}

interface UseAutonomousAgentReturn {
  // State
  isInitialized: boolean;
  isRunning: boolean;
  isLoading: boolean;
  currentTask: AgentTask | null;
  taskHistory: AgentTask[];
  conversationHistory: ConversationMessage[];
  workingMemory: WorkingMemory | null;
  systemSnapshot: SystemSnapshot | null;
  config: AgentConfig | null;
  error: string | null;

  // Actions
  initialize: (aiConfig: AIConfig) => Promise<boolean>;
  processRequest: (message: string) => Promise<ProcessRequestResult>;
  approveAndExecute: (taskId?: string, actionIds?: string[]) => Promise<ProcessRequestResult>;
  rejectPending: (taskId?: string) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  cancel: () => Promise<void>;
  rollback: (taskId: string, checkpointId?: string) => Promise<boolean>;
  clearConversation: () => Promise<void>;
  updateConfig: (config: Partial<AgentConfig>) => Promise<void>;
  refreshSystemSnapshot: () => Promise<void>;

  // Utilities
  classifyIntent: (message: string) => Promise<IntentClassification | null>;
  analyzeCommandSecurity: (command: string) => Promise<CommandSecurityAnalysis | null>;
  executeTool: (toolName: string, params: Record<string, unknown>) => Promise<any>;
}

interface AIConfig {
  provider: 'openai' | 'anthropic' | 'google' | 'groq';
  apiKey: string;
  model: string;
  maxTokens?: number;
  temperature?: number;
}

interface ProcessRequestResult {
  success: boolean;
  response: string;
  task?: AgentTask;
  requiresApproval?: boolean;
  pendingActions?: AgentAction[];
  error?: string;
}

interface IntentClassification {
  category: string;
  confidence: number;
  requiresExecution: boolean;
  isQuestion: boolean;
}

interface CommandSecurityAnalysis {
  blocked: boolean;
  reason?: string;
  riskLevel: string;
}

// ============================================================================
// Hook Implementation
// ============================================================================

export function useAutonomousAgent(options: UseAutonomousAgentOptions = {}): UseAutonomousAgentReturn {
  const { autoInitialize = false, onEvent, onTaskComplete, onError } = options;

  // State
  const [isInitialized, setIsInitialized] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTask, setCurrentTask] = useState<AgentTask | null>(null);
  const [taskHistory, setTaskHistory] = useState<AgentTask[]>([]);
  const [conversationHistory, setConversationHistory] = useState<ConversationMessage[]>([]);
  const [workingMemory, setWorkingMemory] = useState<WorkingMemory | null>(null);
  const [systemSnapshot, setSystemSnapshot] = useState<SystemSnapshot | null>(null);
  const [config, setConfig] = useState<AgentConfig | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Refs
  const eventCleanupRef = useRef<(() => void) | null>(null);

  // Get the API
  const getAPI = useCallback(() => {
    if (typeof window !== 'undefined' && window.autonomousAgentAPI) {
      return window.autonomousAgentAPI;
    }
    return null;
  }, []);

  // ============================================================================
  // Event Handling
  // ============================================================================

  useEffect(() => {
    const api = getAPI();
    if (!api) return;

    // Subscribe to agent events
    const cleanup = api.onEvent((event: AgentEvent) => {
      // Call user callback
      onEvent?.(event);

      // Handle specific events
      switch (event.type) {
        case 'task_started':
          setIsRunning(true);
          break;

        case 'task_completed':
        case 'task_failed':
        case 'task_cancelled':
          setIsRunning(false);
          // Refresh task history
          api.getTaskHistory().then(setTaskHistory);
          api.getCurrentTask().then(setCurrentTask);
          if (event.type === 'task_completed' && currentTask) {
            onTaskComplete?.(currentTask);
          }
          break;

        case 'task_paused':
          setIsRunning(false);
          break;

        case 'task_resumed':
          setIsRunning(true);
          break;

        case 'error':
          setError(event.message || 'Unknown error');
          onError?.(event.message || 'Unknown error');
          break;
      }
    });

    eventCleanupRef.current = cleanup;

    return () => {
      cleanup();
      eventCleanupRef.current = null;
    };
  }, [getAPI, onEvent, onTaskComplete, onError, currentTask]);

  // ============================================================================
  // Auto-initialize
  // ============================================================================

  useEffect(() => {
    const api = getAPI();
    if (!api) return;

    // Check if already initialized
    api.isInitialized().then((initialized) => {
      setIsInitialized(initialized);
      if (initialized) {
        // Load initial state
        Promise.all([
          api.getConfig(),
          api.getTaskHistory(),
          api.getConversationHistory(),
          api.getCurrentTask(),
          api.isRunning(),
        ]).then(([cfg, history, conversation, task, running]) => {
          setConfig(cfg);
          setTaskHistory(history);
          setConversationHistory(conversation);
          setCurrentTask(task);
          setIsRunning(running);
        });
      }
    });
  }, [getAPI, autoInitialize]);

  // ============================================================================
  // Actions
  // ============================================================================

  const initialize = useCallback(async (aiConfig: AIConfig): Promise<boolean> => {
    const api = getAPI();
    if (!api) {
      setError('Autonomous Agent API not available');
      return false;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await api.initialize(aiConfig);
      if (result.success) {
        setIsInitialized(true);
        // Load config
        const cfg = await api.getConfig();
        setConfig(cfg);
        return true;
      } else {
        setError(result.error || 'Initialization failed');
        return false;
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      setError(errorMsg);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [getAPI]);

  const processRequest = useCallback(async (message: string): Promise<ProcessRequestResult> => {
    const api = getAPI();
    if (!api) {
      return { success: false, response: '', error: 'API not available' };
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await api.processRequest(message);

      if (result.success) {
        // Update state
        if (result.task) {
          setCurrentTask(result.task);
        }
        // Refresh conversation history
        const conversation = await api.getConversationHistory();
        setConversationHistory(conversation);
      } else {
        setError(result.error || 'Request failed');
      }

      return result;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      setError(errorMsg);
      return { success: false, response: '', error: errorMsg };
    } finally {
      setIsLoading(false);
    }
  }, [getAPI]);

  const approveAndExecute = useCallback(async (
    taskId?: string,
    actionIds?: string[]
  ): Promise<ProcessRequestResult> => {
    const api = getAPI();
    if (!api) {
      return { success: false, response: '', error: 'API not available' };
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await api.approveAndExecute(taskId, actionIds);

      if (result.success) {
        if (result.task) {
          setCurrentTask(result.task);
        }
        const conversation = await api.getConversationHistory();
        setConversationHistory(conversation);
      } else {
        setError(result.error || 'Execution failed');
      }

      return result;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      setError(errorMsg);
      return { success: false, response: '', error: errorMsg };
    } finally {
      setIsLoading(false);
    }
  }, [getAPI]);

  const rejectPending = useCallback(async (taskId?: string): Promise<void> => {
    const api = getAPI();
    if (!api) return;

    try {
      await api.rejectPending(taskId);
      setCurrentTask(null);
      const conversation = await api.getConversationHistory();
      setConversationHistory(conversation);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      setError(errorMsg);
    }
  }, [getAPI]);

  const pause = useCallback(async (): Promise<void> => {
    const api = getAPI();
    if (!api) return;

    try {
      await api.pause();
      setIsRunning(false);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      setError(errorMsg);
    }
  }, [getAPI]);

  const resume = useCallback(async (): Promise<void> => {
    const api = getAPI();
    if (!api) return;

    try {
      await api.resume();
      setIsRunning(true);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      setError(errorMsg);
    }
  }, [getAPI]);

  const cancel = useCallback(async (): Promise<void> => {
    const api = getAPI();
    if (!api) return;

    try {
      await api.cancel();
      setIsRunning(false);
      setCurrentTask(null);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      setError(errorMsg);
    }
  }, [getAPI]);

  const rollback = useCallback(async (taskId: string, checkpointId?: string): Promise<boolean> => {
    const api = getAPI();
    if (!api) return false;

    try {
      const result = await api.rollback(taskId, checkpointId);
      return result.success;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      setError(errorMsg);
      return false;
    }
  }, [getAPI]);

  const clearConversation = useCallback(async (): Promise<void> => {
    const api = getAPI();
    if (!api) return;

    try {
      await api.clearConversation();
      setConversationHistory([]);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      setError(errorMsg);
    }
  }, [getAPI]);

  const updateConfig = useCallback(async (newConfig: Partial<AgentConfig>): Promise<void> => {
    const api = getAPI();
    if (!api) return;

    try {
      await api.updateConfig(newConfig);
      const cfg = await api.getConfig();
      setConfig(cfg);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      setError(errorMsg);
    }
  }, [getAPI]);

  const refreshSystemSnapshot = useCallback(async (): Promise<void> => {
    const api = getAPI();
    if (!api) return;

    try {
      const result = await api.getSystemSnapshot(true);
      if (result.success && result.snapshot) {
        setSystemSnapshot(result.snapshot);
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      setError(errorMsg);
    }
  }, [getAPI]);

  // ============================================================================
  // Utilities
  // ============================================================================

  const classifyIntent = useCallback(async (message: string): Promise<IntentClassification | null> => {
    const api = getAPI();
    if (!api) return null;

    try {
      const result = await api.classifyIntent(message);
      return result.success ? result.classification : null;
    } catch {
      return null;
    }
  }, [getAPI]);

  const analyzeCommandSecurity = useCallback(async (command: string): Promise<CommandSecurityAnalysis | null> => {
    const api = getAPI();
    if (!api) return null;

    try {
      const result = await api.analyzeCommandSecurity(command);
      return result.success ? result.analysis : null;
    } catch {
      return null;
    }
  }, [getAPI]);

  const executeTool = useCallback(async (toolName: string, params: Record<string, unknown>): Promise<any> => {
    const api = getAPI();
    if (!api) return null;

    try {
      const result = await api.executeTool(toolName, params);
      return result.success ? result.result : null;
    } catch {
      return null;
    }
  }, [getAPI]);

  // ============================================================================
  // Return
  // ============================================================================

  return {
    // State
    isInitialized,
    isRunning,
    isLoading,
    currentTask,
    taskHistory,
    conversationHistory,
    workingMemory,
    systemSnapshot,
    config,
    error,

    // Actions
    initialize,
    processRequest,
    approveAndExecute,
    rejectPending,
    pause,
    resume,
    cancel,
    rollback,
    clearConversation,
    updateConfig,
    refreshSystemSnapshot,

    // Utilities
    classifyIntent,
    analyzeCommandSecurity,
    executeTool,
  };
}

export default useAutonomousAgent;
