// src/types/autonomousAgent.ts
// TypeScript types for the Autonomous Agent API exposed to the renderer

// ============================================================================
// Core Types (mirrored from electron/autonomous-agent/types.ts)
// ============================================================================

export type AgentMode = 'autonomous' | 'supervised' | 'interactive' | 'background';

export type TaskStatus = 
  | 'pending'
  | 'planning'
  | 'executing'
  | 'waiting_input'
  | 'waiting_approval'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'paused';

export type ActionType =
  | 'command'
  | 'file_read'
  | 'file_write'
  | 'file_delete'
  | 'file_search'
  | 'app_launch'
  | 'app_control'
  | 'mcp_tool'
  | 'web_request'
  | 'system_info'
  | 'process_control'
  | 'clipboard'
  | 'notification'
  | 'reasoning'
  | 'user_query'
  | 'wait'
  | 'rollback'
  | 'checkpoint'
  | 'parallel'
  | 'conditional';

export type RiskLevel = 'safe' | 'low' | 'medium' | 'high' | 'critical';

export type TaskCategory =
  | 'system_info'
  | 'file_operation'
  | 'code_generation'
  | 'code_modification'
  | 'project_setup'
  | 'debugging'
  | 'deployment'
  | 'automation'
  | 'research'
  | 'communication'
  | 'general';

// ============================================================================
// Agent Action & Task Types
// ============================================================================

export interface AgentAction {
  id: string;
  type: ActionType;
  description: string;
  params: Record<string, unknown>;
  riskLevel: RiskLevel;
  requiresApproval: boolean;
  reversible: boolean;
  dependsOn?: string[];
  status: TaskStatus;
  result?: ActionResult;
  error?: string;
  startTime?: number;
  endTime?: number;
  duration?: number;
}

export interface ActionResult {
  success: boolean;
  output?: string;
  data?: unknown;
  error?: string;
  exitCode?: number;
}

export interface AgentTask {
  id: string;
  description: string;
  userIntent: string;
  category: TaskCategory;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  actions: AgentAction[];
  currentActionIndex: number;
  status: TaskStatus;
  progress: number;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  result?: TaskResult;
  error?: string;
}

export interface TaskResult {
  success: boolean;
  summary: string;
  details?: string;
  metrics?: {
    totalActions: number;
    successfulActions: number;
    failedActions: number;
    totalDuration: number;
  };
}

// ============================================================================
// System Context Types
// ============================================================================

export interface SystemSnapshot {
  timestamp: number;
  cpu: {
    model: string;
    cores: number;
    usage: number;
  };
  memory: {
    total: number;
    used: number;
    free: number;
    percentUsed: number;
  };
  disk: {
    total: number;
    used: number;
    free: number;
    percentUsed: number;
    mountPoint: string;
  }[];
  network: {
    connected: boolean;
    type: 'wifi' | 'ethernet' | 'cellular' | 'unknown';
    ssid?: string;
    localIP?: string;
    publicIP?: string;
  };
  os: {
    platform: string;
    version: string;
    arch: string;
    hostname: string;
    username: string;
    uptime: number;
  };
  workingDirectory: string;
  gitStatus?: GitStatus;
}

export interface GitStatus {
  isRepo: boolean;
  branch?: string;
  ahead?: number;
  behind?: number;
  staged?: number;
  modified?: number;
  untracked?: number;
  hasConflicts?: boolean;
  remoteUrl?: string;
}

// ============================================================================
// Configuration Types
// ============================================================================

export interface AgentConfig {
  mode: AgentMode;
  autoApproveRiskLevel: RiskLevel;
  maxConcurrentActions: number;
  defaultTimeout: number;
  maxRetries: number;
  enableRollback: boolean;
  createCheckpoints: boolean;
  blockDangerousCommands: boolean;
  requireApprovalForDestructive: boolean;
  maxWorkingMemoryItems: number;
  observationRetentionMs: number;
  enableChainOfThought: boolean;
  maxReasoningSteps: number;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  persistLogs: boolean;
}

export interface AIProviderConfig {
  provider: 'openai' | 'anthropic' | 'google' | 'groq' | 'ollama';
  apiKey: string;
  model: string;
  maxTokens?: number;
  temperature?: number;
}

// ============================================================================
// Event Types
// ============================================================================

export type AgentEventType =
  | 'task_created'
  | 'task_started'
  | 'task_completed'
  | 'task_failed'
  | 'task_cancelled'
  | 'task_paused'
  | 'task_resumed'
  | 'action_started'
  | 'action_completed'
  | 'action_failed'
  | 'action_approval_required'
  | 'plan_created'
  | 'plan_updated'
  | 'checkpoint_created'
  | 'rollback_started'
  | 'rollback_completed'
  | 'reasoning_step'
  | 'observation'
  | 'error'
  | 'warning'
  | 'info';

export interface AgentEvent {
  id: string;
  type: AgentEventType;
  timestamp: number;
  taskId?: string;
  actionId?: string;
  data?: unknown;
  message?: string;
}

// ============================================================================
// Working Memory Types
// ============================================================================

export interface WorkingMemory {
  currentTask?: AgentTask;
  recentActions: AgentAction[];
  observations: Observation[];
  scratchpad: Record<string, unknown>;
  recentErrors: ErrorRecord[];
  metrics: {
    actionsExecuted: number;
    successRate: number;
    averageLatency: number;
  };
}

export interface Observation {
  id: string;
  timestamp: number;
  type: 'system' | 'file' | 'process' | 'network' | 'user' | 'error';
  content: string;
  importance: 'low' | 'medium' | 'high' | 'critical';
  relatedActionId?: string;
  expiresAt?: number;
}

export interface ErrorRecord {
  id: string;
  timestamp: number;
  actionId?: string;
  type: string;
  message: string;
  resolved: boolean;
}

// ============================================================================
// Tool Types
// ============================================================================

export interface ToolDefinition {
  name: string;
  type: ActionType;
  description: string;
  parameters: ToolParameter[];
  riskLevel: RiskLevel;
  requiresApproval: boolean;
  reversible: boolean;
  examples?: string[];
}

export interface ToolParameter {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'array' | 'object';
  description: string;
  required: boolean;
  default?: unknown;
  enum?: unknown[];
}

export interface CommandSecurityAnalysis {
  blocked: boolean;
  reason?: string;
  riskLevel: RiskLevel;
}

// ============================================================================
// Reasoning Types
// ============================================================================

export interface ReasoningStep {
  id: string;
  timestamp: number;
  thought: string;
  observation?: string;
  action?: string;
  inputContext: string;
  outputDecision: string;
  confidence: number;
  alternatives?: string[];
  latency?: number;
}

export interface IntentClassification {
  category: TaskCategory;
  confidence: number;
  requiresExecution: boolean;
  isQuestion: boolean;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface AgentAPIResponse<T = unknown> {
  success: boolean;
  error?: string;
  data?: T;
}

export interface ProcessRequestResponse {
  success: boolean;
  response: string;
  task?: AgentTask;
  requiresApproval?: boolean;
  pendingActions?: AgentAction[];
  error?: string;
}

// ============================================================================
// Conversation Types
// ============================================================================

export interface ConversationMessage {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  timestamp: number;
  metadata?: {
    toolName?: string;
    toolResult?: unknown;
    reasoning?: ReasoningStep;
  };
}
