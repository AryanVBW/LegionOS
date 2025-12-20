// electron/autonomous-agent/types.ts
// Type definitions for the Autonomous Agent System
// Inspired by Gemini CLI, Cursor, Windsurf Cascade architectures

// ============================================================================
// Core Agent Types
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
  | 'command'           // Terminal/CLI command
  | 'file_read'         // Read file contents
  | 'file_write'        // Write/create file
  | 'file_delete'       // Delete file
  | 'file_search'       // Search files
  | 'app_launch'        // Launch application
  | 'app_control'       // Control application (AppleScript/JXA)
  | 'mcp_tool'          // MCP tool invocation
  | 'web_request'       // HTTP request
  | 'system_info'       // Get system information
  | 'process_control'   // Process management
  | 'clipboard'         // Clipboard operations
  | 'notification'      // System notification
  | 'reasoning'         // Internal reasoning step
  | 'user_query'        // Ask user for input
  | 'wait'              // Wait/delay
  | 'rollback'          // Rollback previous action
  | 'checkpoint'        // Create checkpoint for rollback
  | 'parallel'          // Execute multiple actions in parallel
  | 'conditional';      // Conditional execution

export type RiskLevel = 'safe' | 'low' | 'medium' | 'high' | 'critical';

// ============================================================================
// System Context Types
// ============================================================================

export interface SystemSnapshot {
  timestamp: number;
  
  // Hardware
  cpu: {
    model: string;
    cores: number;
    usage: number;
    temperature?: number;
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
  battery?: {
    level: number;
    charging: boolean;
    timeRemaining?: number;
  };
  
  // Network
  network: {
    connected: boolean;
    type: 'wifi' | 'ethernet' | 'cellular' | 'unknown';
    ssid?: string;
    localIP?: string;
    publicIP?: string;
    latency?: number;
  };
  
  // OS
  os: {
    platform: string;
    version: string;
    build?: string;
    arch: string;
    hostname: string;
    username: string;
    uptime: number;
  };
  
  // Running processes
  processes: ProcessInfo[];
  
  // Active applications
  activeApps: AppInfo[];
  
  // Environment
  environment: {
    shell: string;
    terminal?: string;
    editor?: string;
    pathDirs: string[];
    importantVars: Record<string, string>;
  };
  
  // Available tools
  availableTools: ToolInfo[];
  
  // Current working context
  workingDirectory: string;
  openFiles?: string[];
  gitStatus?: GitStatus;
}

export interface ProcessInfo {
  pid: number;
  name: string;
  cpu: number;
  memory: number;
  user: string;
  command?: string;
  startTime?: number;
}

export interface AppInfo {
  name: string;
  bundleId?: string;
  path: string;
  isRunning: boolean;
  isFrontmost: boolean;
  pid?: number;
  windows?: WindowInfo[];
}

export interface WindowInfo {
  title: string;
  index: number;
  bounds: { x: number; y: number; width: number; height: number };
  minimized: boolean;
  fullscreen: boolean;
}

export interface ToolInfo {
  name: string;
  type: 'cli' | 'mcp' | 'automation' | 'builtin';
  available: boolean;
  version?: string;
  path?: string;
  description?: string;
  capabilities?: string[];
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
// Action & Task Types
// ============================================================================

export interface AgentAction {
  id: string;
  type: ActionType;
  description: string;
  params: Record<string, unknown>;
  
  // Execution metadata
  riskLevel: RiskLevel;
  requiresApproval: boolean;
  reversible: boolean;
  rollbackAction?: Partial<AgentAction>;
  
  // Dependencies
  dependsOn?: string[];  // IDs of actions this depends on
  blockedBy?: string[];  // IDs of actions blocking this
  
  // Timing
  timeout?: number;
  retryCount?: number;
  maxRetries?: number;
  
  // Results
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
  artifacts?: Artifact[];
  sideEffects?: SideEffect[];
}

export interface Artifact {
  type: 'file' | 'directory' | 'url' | 'data' | 'screenshot';
  path?: string;
  url?: string;
  data?: unknown;
  description?: string;
}

export interface SideEffect {
  type: 'file_created' | 'file_modified' | 'file_deleted' | 'process_started' | 'process_killed' | 'setting_changed' | 'package_installed';
  target: string;
  previousState?: unknown;
  newState?: unknown;
  reversible: boolean;
}

// ============================================================================
// Task & Plan Types
// ============================================================================

export interface AgentTask {
  id: string;
  parentId?: string;  // For subtasks
  
  // Task definition
  description: string;
  userIntent: string;
  category: TaskCategory;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  
  // Execution plan
  plan?: ExecutionPlan;
  actions: AgentAction[];
  currentActionIndex: number;
  
  // State
  status: TaskStatus;
  progress: number;  // 0-100
  
  // Context
  context: TaskContext;
  
  // Timing
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  estimatedDuration?: number;
  
  // Results
  result?: TaskResult;
  error?: string;
  
  // Checkpoints for rollback
  checkpoints: Checkpoint[];
}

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

export interface ExecutionPlan {
  id: string;
  taskId: string;
  
  // Plan structure
  steps: PlanStep[];
  currentStepIndex: number;
  
  // Reasoning
  reasoning: string;
  assumptions: string[];
  risks: string[];
  
  // Alternatives
  alternativePlans?: ExecutionPlan[];
  fallbackPlan?: ExecutionPlan;
  
  // Metadata
  createdAt: number;
  updatedAt: number;
  version: number;
}

export interface PlanStep {
  id: string;
  index: number;
  description: string;
  actionType: ActionType;
  params: Record<string, unknown>;
  
  // Dependencies
  dependsOn: string[];
  
  // Conditions
  preconditions?: Condition[];
  postconditions?: Condition[];
  
  // Execution
  status: TaskStatus;
  result?: ActionResult;
  
  // Branching
  onSuccess?: string;  // Next step ID
  onFailure?: string;  // Fallback step ID
  
  // Metadata
  estimatedDuration?: number;
  riskLevel: RiskLevel;
}

export interface Condition {
  type: 'file_exists' | 'command_available' | 'process_running' | 'env_var_set' | 'custom';
  target: string;
  operator?: 'equals' | 'contains' | 'matches' | 'exists' | 'not_exists';
  value?: unknown;
  description?: string;
}

export interface TaskContext {
  // System state at task start
  systemSnapshot?: SystemSnapshot;
  
  // Working directory
  workingDirectory: string;
  
  // Relevant files
  relevantFiles: string[];
  
  // User preferences
  userPreferences?: Record<string, unknown>;
  
  // Previous related tasks
  relatedTaskIds?: string[];
  
  // Conversation context
  conversationHistory?: ConversationMessage[];
  
  // Custom context
  custom?: Record<string, unknown>;
}

export interface TaskResult {
  success: boolean;
  summary: string;
  details?: string;
  artifacts?: Artifact[];
  sideEffects?: SideEffect[];
  metrics?: {
    totalActions: number;
    successfulActions: number;
    failedActions: number;
    totalDuration: number;
    tokensUsed?: number;
  };
  nextSteps?: string[];
}

export interface Checkpoint {
  id: string;
  taskId: string;
  actionId: string;
  timestamp: number;
  
  // State snapshot
  systemState: Partial<SystemSnapshot>;
  fileStates: Map<string, string>;  // path -> content hash
  
  // Rollback info
  rollbackActions: AgentAction[];
  description: string;
}

// ============================================================================
// Reasoning & Memory Types
// ============================================================================

export interface ReasoningStep {
  id: string;
  timestamp: number;
  
  // Thought process
  thought: string;
  observation?: string;
  action?: string;
  
  // Context
  inputContext: string;
  outputDecision: string;
  
  // Confidence
  confidence: number;
  alternatives?: string[];
  
  // Metadata
  tokenCount?: number;
  latency?: number;
}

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

export interface WorkingMemory {
  // Current task focus
  currentTask?: AgentTask;
  
  // Recent actions and results
  recentActions: AgentAction[];
  
  // Important observations
  observations: Observation[];
  
  // Temporary data
  scratchpad: Record<string, unknown>;
  
  // Error tracking
  recentErrors: ErrorRecord[];
  
  // Performance metrics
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
  stack?: string;
  context?: Record<string, unknown>;
  resolved: boolean;
  resolution?: string;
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
// Configuration Types
// ============================================================================

export interface AgentConfig {
  // Mode settings
  mode: AgentMode;
  autoApproveRiskLevel: RiskLevel;  // Auto-approve actions at or below this level
  
  // Execution settings
  maxConcurrentActions: number;
  defaultTimeout: number;
  maxRetries: number;
  
  // Safety settings
  enableRollback: boolean;
  createCheckpoints: boolean;
  blockDangerousCommands: boolean;
  requireApprovalForDestructive: boolean;
  
  // Memory settings
  maxWorkingMemoryItems: number;
  observationRetentionMs: number;
  
  // Reasoning settings
  enableChainOfThought: boolean;
  maxReasoningSteps: number;
  reasoningModel?: string;
  
  // Logging
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  persistLogs: boolean;
  
  // Custom tool configs
  toolConfigs?: Record<string, unknown>;
}

export const DEFAULT_AGENT_CONFIG: AgentConfig = {
  mode: 'supervised',
  autoApproveRiskLevel: 'low',
  maxConcurrentActions: 3,
  defaultTimeout: 30000,
  maxRetries: 2,
  enableRollback: true,
  createCheckpoints: true,
  blockDangerousCommands: true,
  requireApprovalForDestructive: true,
  maxWorkingMemoryItems: 100,
  observationRetentionMs: 30 * 60 * 1000, // 30 minutes
  enableChainOfThought: true,
  maxReasoningSteps: 10,
  logLevel: 'info',
  persistLogs: true,
};
