// electron/autonomous-agent/AutonomousAgentCore.ts
// The Brain of the Autonomous Agent System
// Orchestrates reasoning, planning, execution, and learning
// Inspired by Gemini CLI, Cursor, Windsurf Cascade architectures

import { EventEmitter } from 'events';
import {
  AgentTask,
  AgentAction,
  ActionResult,
  TaskResult,
  TaskStatus,
  TaskCategory,
  AgentConfig,
  DEFAULT_AGENT_CONFIG,
  AgentEvent,
  AgentEventType,
  WorkingMemory,
  Observation,
  ErrorRecord,
  Checkpoint,
  ConversationMessage,
  RiskLevel,
  ExecutionPlan,
} from './types';
import { getSystemContextProvider, SystemContextProvider } from './SystemContextProvider';
import { getToolOrchestrator, ToolOrchestrator } from './ToolOrchestrator';
import { getReasoningEngine, ReasoningEngine, AIProviderConfig } from './ReasoningEngine';

// ============================================================================
// AutonomousAgentCore Class
// ============================================================================

export class AutonomousAgentCore extends EventEmitter {
  // Subsystems
  private contextProvider: SystemContextProvider;
  private toolOrchestrator: ToolOrchestrator;
  private reasoningEngine: ReasoningEngine;

  // State
  private config: AgentConfig;
  private initialized: boolean = false;
  private currentTask: AgentTask | null = null;
  private taskQueue: AgentTask[] = [];
  private taskHistory: AgentTask[] = [];
  private workingMemory: WorkingMemory;
  private conversationHistory: ConversationMessage[] = [];

  // Execution control
  private isExecuting: boolean = false;
  private isPaused: boolean = false;
  private abortController: AbortController | null = null;

  // Limits
  private readonly MAX_TASK_HISTORY = 100;
  private readonly MAX_CONVERSATION_HISTORY = 50;
  private readonly MAX_WORKING_MEMORY_ACTIONS = 20;

  constructor(config: Partial<AgentConfig> = {}) {
    super();

    this.config = { ...DEFAULT_AGENT_CONFIG, ...config };
    this.contextProvider = getSystemContextProvider();
    this.toolOrchestrator = getToolOrchestrator();
    this.reasoningEngine = getReasoningEngine();

    this.workingMemory = {
      recentActions: [],
      observations: [],
      scratchpad: {},
      recentErrors: [],
      metrics: {
        actionsExecuted: 0,
        successRate: 1,
        averageLatency: 0,
      },
    };

    this.setupEventHandlers();
  }

  // ============================================================================
  // Initialization
  // ============================================================================

  async initialize(aiConfig: AIProviderConfig): Promise<void> {
    if (this.initialized) return;

    try {
      this.emitEvent('info', 'Initializing Autonomous Agent...');

      // Set AI configuration
      this.reasoningEngine.setAIConfig(aiConfig);

      // Initialize system context
      await this.contextProvider.getSystemSnapshot();

      this.initialized = true;
      this.emitEvent('info', 'Autonomous Agent initialized successfully');

    } catch (error) {
      this.emitEvent('error', `Initialization failed: ${error}`);
      throw error;
    }
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  // ============================================================================
  // Main Entry Point - Process User Request
  // ============================================================================

  /**
   * Process a user request - the main entry point for the agent
   */
  async processRequest(userMessage: string): Promise<{
    response: string;
    task?: AgentTask;
    requiresApproval?: boolean;
    pendingActions?: AgentAction[];
  }> {
    if (!this.initialized) {
      throw new Error('Agent not initialized. Call initialize() first.');
    }

    const startTime = Date.now();

    // Add to conversation history
    this.addToConversation('user', userMessage);

    try {
      // Step 1: Classify the intent
      const intent = await this.reasoningEngine.classifyIntent(userMessage);
      this.emitEvent('info', `Intent classified: ${intent.category} (confidence: ${intent.confidence})`);

      // Step 2: If it's just a question, answer directly
      if (intent.isQuestion && !intent.requiresExecution) {
        const response = await this.handleQuestion(userMessage);
        this.addToConversation('assistant', response);
        return { response };
      }

      // Step 3: Generate reasoning and actions
      const reasoningResult = await this.reasoningEngine.reason({
        userIntent: userMessage,
        systemContext: await this.contextProvider.getQuickContext(),
        availableTools: this.toolOrchestrator.getToolsForAI(),
        conversationHistory: this.conversationHistory.slice(-10),
      });

      // Step 4: If user input is required, ask
      if (reasoningResult.requiresUserInput && reasoningResult.userQuestion) {
        this.addToConversation('assistant', reasoningResult.userQuestion);
        return {
          response: reasoningResult.userQuestion,
          requiresApproval: false,
        };
      }

      // Step 5: If no actions needed, return response
      if (reasoningResult.actions.length === 0) {
        this.addToConversation('assistant', reasoningResult.response);
        return { response: reasoningResult.response };
      }

      // Step 6: Create task
      const task = this.createTask(userMessage, intent.category, reasoningResult);

      // Step 7: Check if approval is needed
      const actionsNeedingApproval = task.actions.filter(a => 
        a.requiresApproval || !this.canAutoApprove(a.riskLevel)
      );

      if (actionsNeedingApproval.length > 0 && this.config.mode !== 'autonomous') {
        // Return pending actions for approval
        this.currentTask = task;
        task.status = 'waiting_approval';

        const approvalMessage = this.formatApprovalRequest(task, actionsNeedingApproval);
        this.addToConversation('assistant', approvalMessage);

        return {
          response: approvalMessage,
          task,
          requiresApproval: true,
          pendingActions: actionsNeedingApproval,
        };
      }

      // Step 8: Execute task
      const result = await this.executeTask(task);

      // Step 9: Format and return response
      const response = this.formatTaskResult(task, result);
      this.addToConversation('assistant', response);

      return {
        response,
        task,
      };

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.recordError(errorMsg);
      this.emitEvent('error', errorMsg);

      const response = `I encountered an error: ${errorMsg}`;
      this.addToConversation('assistant', response);

      return { response };
    }
  }

  /**
   * Approve pending actions and continue execution
   */
  async approveAndExecute(taskId?: string, approvedActionIds?: string[]): Promise<{
    response: string;
    task?: AgentTask;
  }> {
    const task = taskId 
      ? this.taskHistory.find(t => t.id === taskId) || this.currentTask
      : this.currentTask;

    if (!task) {
      return { response: 'No pending task to approve.' };
    }

    // Mark approved actions
    if (approvedActionIds) {
      for (const action of task.actions) {
        if (approvedActionIds.includes(action.id)) {
          action.requiresApproval = false;
        }
      }
    } else {
      // Approve all
      for (const action of task.actions) {
        action.requiresApproval = false;
      }
    }

    task.status = 'pending';

    // Execute
    const result = await this.executeTask(task);
    const response = this.formatTaskResult(task, result);
    this.addToConversation('assistant', response);

    return { response, task };
  }

  /**
   * Reject pending actions
   */
  rejectPendingActions(taskId?: string): { response: string } {
    const task = taskId 
      ? this.taskHistory.find(t => t.id === taskId) || this.currentTask
      : this.currentTask;

    if (!task) {
      return { response: 'No pending task to reject.' };
    }

    task.status = 'cancelled';
    this.currentTask = null;

    const response = 'Task cancelled. Let me know if you need anything else.';
    this.addToConversation('assistant', response);

    return { response };
  }

  // ============================================================================
  // Task Management
  // ============================================================================

  private createTask(
    userIntent: string,
    category: TaskCategory,
    reasoningResult: { thought: string; plan?: ExecutionPlan; actions: AgentAction[]; response: string }
  ): AgentTask {
    const task: AgentTask = {
      id: this.generateId(),
      description: userIntent,
      userIntent,
      category,
      priority: 'normal',
      plan: reasoningResult.plan,
      actions: reasoningResult.actions,
      currentActionIndex: 0,
      status: 'pending',
      progress: 0,
      context: {
        workingDirectory: process.cwd(),
        relevantFiles: [],
        conversationHistory: this.conversationHistory.slice(-5),
      },
      createdAt: Date.now(),
      checkpoints: [],
    };

    this.taskHistory.unshift(task);
    if (this.taskHistory.length > this.MAX_TASK_HISTORY) {
      this.taskHistory.pop();
    }

    this.emitEvent('task_created', undefined, task.id);
    return task;
  }

  private async executeTask(task: AgentTask): Promise<TaskResult> {
    if (this.isExecuting) {
      throw new Error('Another task is already executing');
    }

    this.isExecuting = true;
    this.currentTask = task;
    this.abortController = new AbortController();

    task.status = 'executing';
    task.startedAt = Date.now();
    this.emitEvent('task_started', undefined, task.id);

    const results: { action: AgentAction; result: ActionResult }[] = [];
    let successCount = 0;
    let failedCount = 0;

    try {
      // Create initial checkpoint if enabled
      if (this.config.createCheckpoints) {
        await this.createCheckpoint(task, 'Task start');
      }

      // Execute actions
      for (let i = 0; i < task.actions.length; i++) {
        if (this.abortController.signal.aborted || this.isPaused) {
          task.status = this.isPaused ? 'paused' : 'cancelled';
          break;
        }

        const action = task.actions[i];
        task.currentActionIndex = i;
        task.progress = Math.round((i / task.actions.length) * 100);

        // Check dependencies
        if (action.dependsOn && action.dependsOn.length > 0) {
          const unmetDeps = action.dependsOn.filter(depId => {
            const depAction = task.actions.find(a => a.id === depId);
            return depAction && depAction.status !== 'completed';
          });

          if (unmetDeps.length > 0) {
            action.status = 'failed';
            action.error = `Unmet dependencies: ${unmetDeps.join(', ')}`;
            failedCount++;
            continue;
          }
        }

        // Execute action
        this.emitEvent('action_started', undefined, task.id, action.id);
        const result = await this.executeAction(action);
        results.push({ action, result });

        if (result.success) {
          action.status = 'completed';
          action.result = result;
          successCount++;

          // Record side effects
          if (result.sideEffects && this.config.createCheckpoints) {
            await this.createCheckpoint(task, `After: ${action.description}`);
          }
        } else {
          action.status = 'failed';
          action.error = result.error;
          failedCount++;

          // Analyze failure and decide whether to continue
          const analysis = await this.reasoningEngine.analyzeResults(task, result);
          
          if (!analysis.continueExecution) {
            this.emitEvent('action_failed', result.error, task.id, action.id);
            break;
          }

          // Adjust plan if needed
          if (analysis.nextActions && analysis.nextActions.length > 0) {
            task.actions.splice(i + 1, 0, ...analysis.nextActions);
          }
        }

        this.emitEvent('action_completed', undefined, task.id, action.id);

        // Add to working memory
        this.addToWorkingMemory(action);
      }

      // Determine final status
      task.progress = 100;
      task.completedAt = Date.now();

      if (failedCount === 0) {
        task.status = 'completed';
      } else if (successCount === 0) {
        task.status = 'failed';
      } else {
        task.status = 'completed'; // Partial success
      }

      // Build result
      const taskResult: TaskResult = {
        success: failedCount === 0,
        summary: this.buildTaskSummary(task, results),
        artifacts: results.flatMap(r => r.result.artifacts || []),
        sideEffects: results.flatMap(r => r.result.sideEffects || []),
        metrics: {
          totalActions: task.actions.length,
          successfulActions: successCount,
          failedActions: failedCount,
          totalDuration: (task.completedAt || Date.now()) - (task.startedAt || Date.now()),
        },
      };

      task.result = taskResult;
      this.emitEvent(task.status === 'completed' ? 'task_completed' : 'task_failed', undefined, task.id);

      return taskResult;

    } catch (error) {
      task.status = 'failed';
      task.error = error instanceof Error ? error.message : String(error);
      task.completedAt = Date.now();

      this.emitEvent('task_failed', task.error, task.id);

      return {
        success: false,
        summary: `Task failed: ${task.error}`,
        metrics: {
          totalActions: task.actions.length,
          successfulActions: successCount,
          failedActions: failedCount + 1,
          totalDuration: (task.completedAt || Date.now()) - (task.startedAt || Date.now()),
        },
      };

    } finally {
      this.isExecuting = false;
      this.currentTask = null;
      this.abortController = null;
    }
  }

  private async executeAction(action: AgentAction): Promise<ActionResult> {
    const startTime = Date.now();
    action.status = 'executing';
    action.startTime = startTime;

    try {
      let result: ActionResult;

      switch (action.type) {
        case 'command':
          result = await this.toolOrchestrator.executeTool('execute_command', action.params as Record<string, unknown>);
          break;

        case 'file_read':
          result = await this.toolOrchestrator.executeTool('read_file', action.params as Record<string, unknown>);
          break;

        case 'file_write':
          result = await this.toolOrchestrator.executeTool('write_file', action.params as Record<string, unknown>);
          break;

        case 'file_delete':
          result = await this.toolOrchestrator.executeTool('delete_file', action.params as Record<string, unknown>);
          break;

        case 'file_search':
          result = await this.toolOrchestrator.executeTool('search_files', action.params as Record<string, unknown>);
          break;

        case 'app_launch':
          result = await this.toolOrchestrator.executeTool('launch_app', action.params as Record<string, unknown>);
          break;

        case 'app_control':
          const appControlTool = (action.params as any).action === 'quit' ? 'quit_app' : 'run_applescript';
          result = await this.toolOrchestrator.executeTool(appControlTool, action.params as Record<string, unknown>);
          break;

        case 'system_info':
          result = await this.toolOrchestrator.executeTool('get_system_info', action.params as Record<string, unknown>);
          break;

        case 'process_control':
          result = await this.toolOrchestrator.executeTool('kill_process', action.params as Record<string, unknown>);
          break;

        case 'clipboard':
          const clipboardTool = (action.params as any).content ? 'set_clipboard' : 'get_clipboard';
          result = await this.toolOrchestrator.executeTool(clipboardTool, action.params as Record<string, unknown>);
          break;

        case 'notification':
          result = await this.toolOrchestrator.executeTool('show_notification', action.params as Record<string, unknown>);
          break;

        case 'web_request':
          result = await this.toolOrchestrator.executeTool('http_request', action.params as Record<string, unknown>);
          break;

        case 'mcp_tool':
          const mcpParams = action.params as { serverId: string; toolName: string; args: Record<string, unknown> };
          result = await this.toolOrchestrator.executeTool(
            `mcp:${mcpParams.serverId}:${mcpParams.toolName}`,
            mcpParams.args
          );
          break;

        case 'reasoning':
          // Internal reasoning step - no execution
          result = { success: true, output: action.description };
          break;

        case 'user_query':
          // This should have been handled earlier
          result = { success: true, output: 'User query pending' };
          break;

        default:
          result = { success: false, error: `Unknown action type: ${action.type}` };
      }

      action.endTime = Date.now();
      action.duration = action.endTime - startTime;

      return result;

    } catch (error) {
      action.endTime = Date.now();
      action.duration = action.endTime - startTime;

      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  // ============================================================================
  // Question Handling
  // ============================================================================

  private async handleQuestion(question: string): Promise<string> {
    // For questions, we still use the reasoning engine but don't execute actions
    const result = await this.reasoningEngine.reason({
      userIntent: question,
      systemContext: await this.contextProvider.getQuickContext(),
      availableTools: '',
      conversationHistory: this.conversationHistory.slice(-10),
      constraints: ['This is a question - provide information only, do not execute any actions'],
    });

    return result.response;
  }

  // ============================================================================
  // Approval & Safety
  // ============================================================================

  private canAutoApprove(riskLevel: RiskLevel): boolean {
    const riskOrder: RiskLevel[] = ['safe', 'low', 'medium', 'high', 'critical'];
    const actionRiskIndex = riskOrder.indexOf(riskLevel);
    const autoApproveIndex = riskOrder.indexOf(this.config.autoApproveRiskLevel);
    return actionRiskIndex <= autoApproveIndex;
  }

  private formatApprovalRequest(task: AgentTask, actions: AgentAction[]): string {
    let message = `I need your approval to proceed with the following actions:\n\n`;

    for (const action of actions) {
      const riskEmoji = this.getRiskEmoji(action.riskLevel);
      message += `${riskEmoji} **${action.description}**\n`;
      message += `   Type: ${action.type} | Risk: ${action.riskLevel}\n`;
      
      if (action.params && Object.keys(action.params).length > 0) {
        const paramsStr = JSON.stringify(action.params, null, 2)
          .split('\n')
          .map(line => `   ${line}`)
          .join('\n');
        message += `   Parameters:\n${paramsStr}\n`;
      }
      message += '\n';
    }

    message += `\nReply with "approve" to proceed, or "reject" to cancel.`;
    return message;
  }

  private getRiskEmoji(level: RiskLevel): string {
    const emojis: Record<RiskLevel, string> = {
      safe: '✅',
      low: '🟢',
      medium: '🟡',
      high: '🟠',
      critical: '🔴',
    };
    return emojis[level] || '⚪';
  }

  // ============================================================================
  // Checkpoints & Rollback
  // ============================================================================

  private async createCheckpoint(task: AgentTask, description: string): Promise<void> {
    const checkpoint: Checkpoint = {
      id: this.generateId(),
      taskId: task.id,
      actionId: task.actions[task.currentActionIndex]?.id || '',
      timestamp: Date.now(),
      systemState: {},
      fileStates: new Map(),
      rollbackActions: [],
      description,
    };

    task.checkpoints.push(checkpoint);
    this.emitEvent('checkpoint_created', description, task.id);
  }

  async rollbackTask(taskId: string, checkpointId?: string): Promise<boolean> {
    const task = this.taskHistory.find(t => t.id === taskId);
    if (!task) return false;

    const checkpoint = checkpointId
      ? task.checkpoints.find(c => c.id === checkpointId)
      : task.checkpoints[task.checkpoints.length - 1];

    if (!checkpoint) return false;

    this.emitEvent('rollback_started', undefined, taskId);

    // Execute rollback actions
    for (const action of checkpoint.rollbackActions) {
      await this.executeAction(action);
    }

    // Restore file states
    for (const [filePath, _content] of checkpoint.fileStates) {
      await this.toolOrchestrator.rollbackFileChange(filePath);
    }

    this.emitEvent('rollback_completed', undefined, taskId);
    return true;
  }

  // ============================================================================
  // Working Memory
  // ============================================================================

  private addToWorkingMemory(action: AgentAction): void {
    this.workingMemory.recentActions.unshift(action);
    if (this.workingMemory.recentActions.length > this.MAX_WORKING_MEMORY_ACTIONS) {
      this.workingMemory.recentActions.pop();
    }

    // Update metrics
    const successCount = this.workingMemory.recentActions.filter(a => a.status === 'completed').length;
    this.workingMemory.metrics.actionsExecuted++;
    this.workingMemory.metrics.successRate = successCount / this.workingMemory.recentActions.length;

    if (action.duration) {
      const totalLatency = this.workingMemory.metrics.averageLatency * (this.workingMemory.metrics.actionsExecuted - 1);
      this.workingMemory.metrics.averageLatency = (totalLatency + action.duration) / this.workingMemory.metrics.actionsExecuted;
    }
  }

  addObservation(type: Observation['type'], content: string, importance: Observation['importance'] = 'medium'): void {
    const observation: Observation = {
      id: this.generateId(),
      timestamp: Date.now(),
      type,
      content,
      importance,
      expiresAt: Date.now() + this.config.observationRetentionMs,
    };

    this.workingMemory.observations.unshift(observation);

    // Clean up expired observations
    this.workingMemory.observations = this.workingMemory.observations.filter(
      o => !o.expiresAt || o.expiresAt > Date.now()
    );

    this.emitEvent('observation', content);
  }

  private recordError(message: string, actionId?: string): void {
    const error: ErrorRecord = {
      id: this.generateId(),
      timestamp: Date.now(),
      actionId,
      type: 'execution_error',
      message,
      resolved: false,
    };

    this.workingMemory.recentErrors.unshift(error);
    if (this.workingMemory.recentErrors.length > 20) {
      this.workingMemory.recentErrors.pop();
    }
  }

  // ============================================================================
  // Conversation Management
  // ============================================================================

  private addToConversation(role: 'user' | 'assistant' | 'system', content: string): void {
    this.conversationHistory.push({
      role,
      content,
      timestamp: Date.now(),
    });

    if (this.conversationHistory.length > this.MAX_CONVERSATION_HISTORY) {
      this.conversationHistory.shift();
    }
  }

  getConversationHistory(): ConversationMessage[] {
    return [...this.conversationHistory];
  }

  clearConversation(): void {
    this.conversationHistory = [];
  }

  // ============================================================================
  // Task Control
  // ============================================================================

  pauseExecution(): void {
    this.isPaused = true;
    if (this.currentTask) {
      this.currentTask.status = 'paused';
      this.emitEvent('task_paused', undefined, this.currentTask.id);
    }
  }

  resumeExecution(): void {
    this.isPaused = false;
    if (this.currentTask && this.currentTask.status === 'paused') {
      this.executeTask(this.currentTask);
      this.emitEvent('task_resumed', undefined, this.currentTask.id);
    }
  }

  cancelExecution(): void {
    if (this.abortController) {
      this.abortController.abort();
    }
    if (this.currentTask) {
      this.currentTask.status = 'cancelled';
      this.emitEvent('task_cancelled', undefined, this.currentTask.id);
    }
  }

  // ============================================================================
  // Result Formatting
  // ============================================================================

  private formatTaskResult(task: AgentTask, result: TaskResult): string {
    const statusEmoji = result.success ? '✅' : '❌';
    let response = `${statusEmoji} **${result.summary}**\n\n`;

    if (result.details) {
      response += `${result.details}\n\n`;
    }

    // Add action outputs
    const completedActions = task.actions.filter(a => a.status === 'completed' && a.result?.output);
    if (completedActions.length > 0) {
      for (const action of completedActions) {
        if (action.result?.output && action.result.output.length > 0) {
          response += `**${action.description}:**\n`;
          response += `\`\`\`\n${action.result.output.substring(0, 2000)}\n\`\`\`\n\n`;
        }
      }
    }

    // Add metrics
    if (result.metrics) {
      response += `\n📊 *${result.metrics.successfulActions}/${result.metrics.totalActions} actions completed in ${result.metrics.totalDuration}ms*`;
    }

    return response;
  }

  private buildTaskSummary(task: AgentTask, results: { action: AgentAction; result: ActionResult }[]): string {
    const successCount = results.filter(r => r.result.success).length;
    const totalCount = results.length;

    if (successCount === totalCount) {
      return `Successfully completed: ${task.description}`;
    } else if (successCount === 0) {
      return `Failed to complete: ${task.description}`;
    } else {
      return `Partially completed: ${task.description} (${successCount}/${totalCount} actions succeeded)`;
    }
  }

  // ============================================================================
  // Event Handling
  // ============================================================================

  private setupEventHandlers(): void {
    this.toolOrchestrator.on('tool-execution-start', (data) => {
      this.emitEvent('info', `Executing: ${data.toolName}`);
    });

    this.toolOrchestrator.on('tool-execution-error', (data) => {
      this.emitEvent('warning', `Tool error: ${data.error}`);
    });

    this.reasoningEngine.on('reasoning-complete', (step) => {
      this.emitEvent('reasoning_step', step.thought);
    });
  }

  private emitEvent(type: AgentEventType, message?: string, taskId?: string, actionId?: string): void {
    const event: AgentEvent = {
      id: this.generateId(),
      type,
      timestamp: Date.now(),
      taskId,
      actionId,
      message,
    };

    this.emit('agent-event', event);
    this.emit(type, event);
  }

  // ============================================================================
  // Getters
  // ============================================================================

  getCurrentTask(): AgentTask | null {
    return this.currentTask;
  }

  getTaskHistory(): AgentTask[] {
    return [...this.taskHistory];
  }

  getWorkingMemory(): WorkingMemory {
    return { ...this.workingMemory };
  }

  getConfig(): AgentConfig {
    return { ...this.config };
  }

  updateConfig(config: Partial<AgentConfig>): void {
    this.config = { ...this.config, ...config };
  }

  isRunning(): boolean {
    return this.isExecuting;
  }

  // ============================================================================
  // Utilities
  // ============================================================================

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

let autonomousAgentInstance: AutonomousAgentCore | null = null;

export function getAutonomousAgent(): AutonomousAgentCore {
  if (!autonomousAgentInstance) {
    autonomousAgentInstance = new AutonomousAgentCore();
  }
  return autonomousAgentInstance;
}

export function createAutonomousAgent(config?: Partial<AgentConfig>): AutonomousAgentCore {
  return new AutonomousAgentCore(config);
}
