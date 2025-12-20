// electron/autonomous-agent/ReasoningEngine.ts
// AI-Powered Reasoning Engine with Chain-of-Thought and ReAct Pattern
// Enables the agent to think, plan, and decide actions autonomously

import { EventEmitter } from 'events';
import {
  AgentAction,
  ActionType,
  RiskLevel,
  ReasoningStep,
  ExecutionPlan,
  PlanStep,
  TaskCategory,
  AgentTask,
  ConversationMessage,
  SystemSnapshot,
} from './types';
import { getSystemContextProvider } from './SystemContextProvider';
import { getToolOrchestrator, ToolDefinition } from './ToolOrchestrator';

// ============================================================================
// Types
// ============================================================================

export interface ReasoningContext {
  userIntent: string;
  systemContext: string;
  availableTools: string;
  conversationHistory: ConversationMessage[];
  currentTask?: AgentTask;
  constraints?: string[];
}

export interface ReasoningResult {
  thought: string;
  plan?: ExecutionPlan;
  actions: AgentAction[];
  response: string;
  confidence: number;
  requiresUserInput: boolean;
  userQuestion?: string;
}

export interface AIProviderConfig {
  provider: 'openai' | 'anthropic' | 'google' | 'groq' | 'ollama';
  apiKey: string;
  model: string;
  maxTokens?: number;
  temperature?: number;
}

// ============================================================================
// Prompt Templates
// ============================================================================

const SYSTEM_PROMPT = `You are an AUTONOMOUS SYSTEM AGENT with direct access to execute commands and control the computer.

## Core Capabilities
You can:
- Execute terminal/shell commands
- Read, write, and manage files
- Launch and control applications
- Access system information
- Make web requests
- Use MCP tools for external services

## Reasoning Process (ReAct Pattern)
For each user request, follow this process:
1. **THOUGHT**: Analyze what the user wants and what information/actions are needed
2. **PLAN**: Break down complex tasks into steps
3. **ACTION**: Decide which tool(s) to use
4. **OBSERVATION**: Process results and decide next steps

## Response Format
Always respond with valid JSON in this structure:
{
  "thought": "Your reasoning about the task",
  "plan": {
    "steps": [
      {
        "description": "Step description",
        "actionType": "command|file_read|file_write|app_launch|etc",
        "params": { "key": "value" },
        "riskLevel": "safe|low|medium|high|critical"
      }
    ],
    "reasoning": "Why this plan makes sense",
    "risks": ["potential risks"]
  },
  "actions": [
    {
      "type": "command",
      "description": "What this action does",
      "params": { "command": "ls -la" },
      "riskLevel": "safe",
      "requiresApproval": false
    }
  ],
  "response": "Human-readable response to show the user",
  "confidence": 0.95,
  "requiresUserInput": false,
  "userQuestion": null
}

## Action Types
- command: Execute shell command (params: command, cwd, timeout)
- file_read: Read file (params: path, encoding, lines)
- file_write: Write file (params: path, content, append)
- file_delete: Delete file (params: path, recursive, trash)
- file_search: Search files (params: directory, pattern, type)
- app_launch: Launch app (params: appName, args, hidden)
- app_control: Control app (params: varies by action)
- system_info: Get system info (params: category)
- process_control: Manage processes (params: pid, name, signal)
- clipboard: Clipboard operations (params: content)
- notification: Show notification (params: title, message)
- web_request: HTTP request (params: url, method, headers, body)
- mcp_tool: MCP tool call (params: serverId, toolName, args)
- user_query: Ask user for input (params: question)
- reasoning: Internal reasoning step (no execution)

## Risk Levels
- safe: Read-only, no side effects (auto-approve)
- low: Minor side effects, easily reversible (auto-approve)
- medium: Moderate side effects (may auto-approve based on settings)
- high: Significant side effects, hard to reverse (requires approval)
- critical: Destructive or irreversible (always requires approval)

## Safety Rules
1. NEVER execute commands that could damage the system (rm -rf /, etc.)
2. ALWAYS set appropriate risk levels
3. For destructive operations, set requiresApproval: true
4. When uncertain, ask the user for clarification
5. Prefer reversible actions when possible

## Important Guidelines
- Be concise but thorough in your reasoning
- Generate the minimal set of actions needed
- Chain actions when they depend on each other
- Handle errors gracefully
- Provide clear, actionable responses`;

const TASK_ANALYSIS_PROMPT = `Analyze this user request and determine:
1. What category of task is this?
2. What information do we need?
3. What actions should we take?
4. What are the risks?

Categories: system_info, file_operation, code_generation, code_modification, project_setup, debugging, deployment, automation, research, communication, general

User Request: {userIntent}

Current System Context:
{systemContext}

Available Tools:
{availableTools}

Respond with your analysis in JSON format.`;

const PLAN_GENERATION_PROMPT = `Create a detailed execution plan for this task.

Task: {taskDescription}
Category: {category}

System Context:
{systemContext}

Available Tools:
{availableTools}

Previous Actions (if any):
{previousActions}

Constraints:
{constraints}

Generate a step-by-step plan with specific actions. Each step should be atomic and have clear success criteria.`;

const ACTION_SELECTION_PROMPT = `Based on the current state, select the next action(s) to execute.

Current Task: {taskDescription}
Current Plan Step: {currentStep}
Previous Results: {previousResults}

Available Tools:
{availableTools}

Select the most appropriate action(s) and provide the exact parameters needed.`;

// ============================================================================
// ReasoningEngine Class
// ============================================================================

export class ReasoningEngine extends EventEmitter {
  private aiConfig: AIProviderConfig | null = null;
  private reasoningHistory: ReasoningStep[] = [];
  private maxHistorySize: number = 50;
  private systemContextProvider = getSystemContextProvider();
  private toolOrchestrator = getToolOrchestrator();

  constructor() {
    super();
  }

  // ============================================================================
  // Configuration
  // ============================================================================

  setAIConfig(config: AIProviderConfig): void {
    this.aiConfig = config;
  }

  getAIConfig(): AIProviderConfig | null {
    return this.aiConfig;
  }

  // ============================================================================
  // Main Reasoning Methods
  // ============================================================================

  /**
   * Process a user request and generate actions
   */
  async reason(context: ReasoningContext): Promise<ReasoningResult> {
    const startTime = Date.now();

    if (!this.aiConfig) {
      throw new Error('AI configuration not set');
    }

    // Build the full context
    const systemContext = context.systemContext || await this.systemContextProvider.getQuickContext();
    const availableTools = context.availableTools || this.toolOrchestrator.getToolsForAI();

    // Build conversation messages
    const messages = this.buildMessages(context, systemContext, availableTools);

    // Call AI
    const aiResponse = await this.callAI(messages);

    // Parse the response
    const result = this.parseAIResponse(aiResponse);

    // Record reasoning step
    const reasoningStep: ReasoningStep = {
      id: this.generateId(),
      timestamp: Date.now(),
      thought: result.thought,
      inputContext: context.userIntent,
      outputDecision: JSON.stringify(result.actions.map(a => ({ type: a.type, description: a.description }))),
      confidence: result.confidence,
      latency: Date.now() - startTime,
    };

    this.addReasoningStep(reasoningStep);
    this.emit('reasoning-complete', reasoningStep);

    return result;
  }

  /**
   * Generate an execution plan for a complex task
   */
  async generatePlan(
    taskDescription: string,
    category: TaskCategory,
    constraints: string[] = []
  ): Promise<ExecutionPlan> {
    if (!this.aiConfig) {
      throw new Error('AI configuration not set');
    }

    const systemContext = await this.systemContextProvider.getQuickContext();
    const availableTools = this.toolOrchestrator.getToolsForAI();

    const prompt = PLAN_GENERATION_PROMPT
      .replace('{taskDescription}', taskDescription)
      .replace('{category}', category)
      .replace('{systemContext}', systemContext)
      .replace('{availableTools}', availableTools)
      .replace('{previousActions}', 'None')
      .replace('{constraints}', constraints.join('\n') || 'None');

    const messages: ConversationMessage[] = [
      { role: 'system', content: SYSTEM_PROMPT, timestamp: Date.now() },
      { role: 'user', content: prompt, timestamp: Date.now() },
    ];

    const aiResponse = await this.callAI(messages);
    const parsed = this.parseAIResponse(aiResponse);

    const plan: ExecutionPlan = {
      id: this.generateId(),
      taskId: '',
      steps: parsed.plan?.steps || this.actionsToSteps(parsed.actions),
      currentStepIndex: 0,
      reasoning: parsed.thought,
      assumptions: [],
      risks: parsed.plan?.risks || [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      version: 1,
    };

    this.emit('plan-generated', plan);
    return plan;
  }

  /**
   * Analyze task results and decide next steps
   */
  async analyzeResults(
    task: AgentTask,
    lastActionResult: { success: boolean; output?: string; error?: string }
  ): Promise<{
    continueExecution: boolean;
    nextActions?: AgentAction[];
    response?: string;
    planAdjustment?: string;
  }> {
    if (!this.aiConfig) {
      throw new Error('AI configuration not set');
    }

    const prompt = `Analyze the result of the last action and decide next steps.

Task: ${task.description}
Current Progress: Step ${task.currentActionIndex + 1} of ${task.actions.length}

Last Action Result:
- Success: ${lastActionResult.success}
- Output: ${lastActionResult.output || 'None'}
- Error: ${lastActionResult.error || 'None'}

Remaining Steps:
${task.actions.slice(task.currentActionIndex + 1).map((a, i) => `${i + 1}. ${a.description}`).join('\n') || 'None'}

Decide:
1. Should we continue with the plan?
2. Do we need to adjust the plan?
3. What should we tell the user?

Respond in JSON format:
{
  "continueExecution": true/false,
  "planAdjustment": "description of adjustment if needed",
  "nextActions": [...] // if plan needs new actions
  "response": "message to user"
}`;

    const messages: ConversationMessage[] = [
      { role: 'system', content: SYSTEM_PROMPT, timestamp: Date.now() },
      { role: 'user', content: prompt, timestamp: Date.now() },
    ];

    const aiResponse = await this.callAI(messages);
    
    try {
      const parsed = JSON.parse(this.extractJSON(aiResponse));
      return {
        continueExecution: parsed.continueExecution ?? true,
        nextActions: parsed.nextActions?.map((a: any) => this.normalizeAction(a)),
        response: parsed.response,
        planAdjustment: parsed.planAdjustment,
      };
    } catch {
      return {
        continueExecution: lastActionResult.success,
        response: lastActionResult.success 
          ? 'Action completed successfully.' 
          : `Action failed: ${lastActionResult.error}`,
      };
    }
  }

  /**
   * Classify user intent
   */
  async classifyIntent(userMessage: string): Promise<{
    category: TaskCategory;
    confidence: number;
    requiresExecution: boolean;
    isQuestion: boolean;
  }> {
    // Quick heuristic classification first
    const lowerMessage = userMessage.toLowerCase();

    // Questions that don't require execution
    const questionPatterns = [
      /^(what|how|why|when|where|who|which|can you explain)/i,
      /\?$/,
    ];
    const isQuestion = questionPatterns.some(p => p.test(userMessage));

    // Execution indicators
    const executionPatterns = [
      /^(run|execute|do|create|make|build|install|delete|remove|open|launch|start|stop|kill)/i,
      /(show me|tell me|check|find|search|list|get)/i,
      /(the|my|this) (file|folder|directory|app|process|system)/i,
    ];
    const requiresExecution = executionPatterns.some(p => p.test(userMessage));

    // Category detection
    let category: TaskCategory = 'general';
    let confidence = 0.7;

    if (/storage|disk|space|memory|cpu|ram|battery|system info/i.test(lowerMessage)) {
      category = 'system_info';
      confidence = 0.9;
    } else if (/file|folder|directory|read|write|create|delete|copy|move/i.test(lowerMessage)) {
      category = 'file_operation';
      confidence = 0.9;
    } else if (/code|function|class|component|generate|write.*code/i.test(lowerMessage)) {
      category = 'code_generation';
      confidence = 0.85;
    } else if (/fix|bug|error|debug|issue|problem/i.test(lowerMessage)) {
      category = 'debugging';
      confidence = 0.85;
    } else if (/deploy|publish|release|build|compile/i.test(lowerMessage)) {
      category = 'deployment';
      confidence = 0.85;
    } else if (/automate|script|schedule|repeat|batch/i.test(lowerMessage)) {
      category = 'automation';
      confidence = 0.85;
    } else if (/project|setup|init|scaffold|create.*app/i.test(lowerMessage)) {
      category = 'project_setup';
      confidence = 0.85;
    } else if (/search|find|research|look up|google/i.test(lowerMessage)) {
      category = 'research';
      confidence = 0.8;
    }

    return {
      category,
      confidence,
      requiresExecution,
      isQuestion: isQuestion && !requiresExecution,
    };
  }

  // ============================================================================
  // AI Communication
  // ============================================================================

  private buildMessages(
    context: ReasoningContext,
    systemContext: string,
    availableTools: string
  ): ConversationMessage[] {
    const messages: ConversationMessage[] = [
      {
        role: 'system',
        content: SYSTEM_PROMPT,
        timestamp: Date.now(),
      },
    ];

    // Add conversation history (limited)
    const recentHistory = context.conversationHistory.slice(-10);
    for (const msg of recentHistory) {
      messages.push(msg);
    }

    // Add current request with context
    const userPrompt = `${context.userIntent}

---
System Context:
${systemContext}

Available Tools:
${availableTools}
${context.constraints?.length ? `\nConstraints:\n${context.constraints.join('\n')}` : ''}`;

    messages.push({
      role: 'user',
      content: userPrompt,
      timestamp: Date.now(),
    });

    return messages;
  }

  private async callAI(messages: ConversationMessage[]): Promise<string> {
    if (!this.aiConfig) {
      throw new Error('AI configuration not set');
    }

    const { provider, apiKey, model, maxTokens = 4096, temperature = 0.7 } = this.aiConfig;

    try {
      switch (provider) {
        case 'openai':
          return await this.callOpenAI(messages, apiKey, model, maxTokens, temperature);
        case 'anthropic':
          return await this.callAnthropic(messages, apiKey, model, maxTokens, temperature);
        case 'google':
          return await this.callGoogle(messages, apiKey, model, maxTokens, temperature);
        case 'groq':
          return await this.callGroq(messages, apiKey, model, maxTokens, temperature);
        default:
          throw new Error(`Unsupported AI provider: ${provider}`);
      }
    } catch (error) {
      this.emit('ai-error', error);
      throw error;
    }
  }

  private async callOpenAI(
    messages: ConversationMessage[],
    apiKey: string,
    model: string,
    maxTokens: number,
    temperature: number
  ): Promise<string> {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: messages.map(m => ({ role: m.role, content: m.content })),
        max_tokens: maxTokens,
        temperature,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenAI API error: ${error}`);
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || '';
  }

  private async callAnthropic(
    messages: ConversationMessage[],
    apiKey: string,
    model: string,
    maxTokens: number,
    temperature: number
  ): Promise<string> {
    // Extract system message
    const systemMsg = messages.find(m => m.role === 'system');
    const otherMsgs = messages.filter(m => m.role !== 'system');

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature,
        system: systemMsg?.content || '',
        messages: otherMsgs.map(m => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: m.content,
        })),
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Anthropic API error: ${error}`);
    }

    const data = await response.json();
    return data.content[0]?.text || '';
  }

  private async callGoogle(
    messages: ConversationMessage[],
    apiKey: string,
    model: string,
    maxTokens: number,
    temperature: number
  ): Promise<string> {
    const contents = messages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          generationConfig: {
            maxOutputTokens: maxTokens,
            temperature,
          },
        }),
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Google AI API error: ${error}`);
    }

    const data = await response.json();
    return data.candidates[0]?.content?.parts[0]?.text || '';
  }

  private async callGroq(
    messages: ConversationMessage[],
    apiKey: string,
    model: string,
    maxTokens: number,
    temperature: number
  ): Promise<string> {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: messages.map(m => ({ role: m.role, content: m.content })),
        max_tokens: maxTokens,
        temperature,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Groq API error: ${error}`);
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || '';
  }

  // ============================================================================
  // Response Parsing
  // ============================================================================

  private parseAIResponse(response: string): ReasoningResult {
    try {
      const jsonStr = this.extractJSON(response);
      const parsed = JSON.parse(jsonStr);

      return {
        thought: parsed.thought || 'Processing request...',
        plan: parsed.plan ? {
          id: this.generateId(),
          taskId: '',
          steps: (parsed.plan.steps || []).map((s: any, i: number) => this.normalizeStep(s, i)),
          currentStepIndex: 0,
          reasoning: parsed.plan.reasoning || parsed.thought,
          assumptions: parsed.plan.assumptions || [],
          risks: parsed.plan.risks || [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
          version: 1,
        } : undefined,
        actions: (parsed.actions || []).map((a: any) => this.normalizeAction(a)),
        response: parsed.response || 'Task processed.',
        confidence: parsed.confidence || 0.8,
        requiresUserInput: parsed.requiresUserInput || false,
        userQuestion: parsed.userQuestion,
      };
    } catch (error) {
      // Fallback: treat as plain text response
      return {
        thought: 'Unable to parse structured response',
        actions: [],
        response: response,
        confidence: 0.5,
        requiresUserInput: false,
      };
    }
  }

  private extractJSON(text: string): string {
    // Try to find JSON in the response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return jsonMatch[0];
    }
    
    // Try to find JSON in code blocks
    const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlockMatch) {
      return codeBlockMatch[1].trim();
    }

    return text;
  }

  private normalizeAction(action: any): AgentAction {
    return {
      id: this.generateId(),
      type: this.normalizeActionType(action.type || action.actionType),
      description: action.description || 'Unnamed action',
      params: action.params || action.parameters || {},
      riskLevel: this.normalizeRiskLevel(action.riskLevel || action.risk),
      requiresApproval: action.requiresApproval ?? this.shouldRequireApproval(action),
      reversible: action.reversible ?? false,
      dependsOn: action.dependsOn || [],
      status: 'pending',
    };
  }

  private normalizeStep(step: any, index: number): PlanStep {
    return {
      id: this.generateId(),
      index,
      description: step.description || `Step ${index + 1}`,
      actionType: this.normalizeActionType(step.actionType || step.type),
      params: step.params || step.parameters || {},
      dependsOn: step.dependsOn || (index > 0 ? [String(index - 1)] : []),
      status: 'pending',
      riskLevel: this.normalizeRiskLevel(step.riskLevel || step.risk),
    };
  }

  private normalizeActionType(type: string): ActionType {
    const typeMap: Record<string, ActionType> = {
      'command': 'command',
      'execute': 'command',
      'shell': 'command',
      'terminal': 'command',
      'file_read': 'file_read',
      'read_file': 'file_read',
      'read': 'file_read',
      'file_write': 'file_write',
      'write_file': 'file_write',
      'write': 'file_write',
      'file_delete': 'file_delete',
      'delete_file': 'file_delete',
      'delete': 'file_delete',
      'file_search': 'file_search',
      'search_files': 'file_search',
      'search': 'file_search',
      'app_launch': 'app_launch',
      'launch_app': 'app_launch',
      'open': 'app_launch',
      'app_control': 'app_control',
      'mcp_tool': 'mcp_tool',
      'mcp': 'mcp_tool',
      'web_request': 'web_request',
      'http': 'web_request',
      'fetch': 'web_request',
      'system_info': 'system_info',
      'info': 'system_info',
      'process_control': 'process_control',
      'kill': 'process_control',
      'clipboard': 'clipboard',
      'notification': 'notification',
      'notify': 'notification',
      'user_query': 'user_query',
      'ask': 'user_query',
      'reasoning': 'reasoning',
      'think': 'reasoning',
    };

    return typeMap[type?.toLowerCase()] || 'command';
  }

  private normalizeRiskLevel(level: string): RiskLevel {
    const levelMap: Record<string, RiskLevel> = {
      'safe': 'safe',
      'low': 'low',
      'medium': 'medium',
      'moderate': 'medium',
      'high': 'high',
      'critical': 'critical',
      'dangerous': 'critical',
    };

    return levelMap[level?.toLowerCase()] || 'medium';
  }

  private shouldRequireApproval(action: any): boolean {
    const riskLevel = this.normalizeRiskLevel(action.riskLevel || action.risk);
    return riskLevel === 'high' || riskLevel === 'critical';
  }

  private actionsToSteps(actions: AgentAction[]): PlanStep[] {
    return actions.map((action, index) => ({
      id: action.id,
      index,
      description: action.description,
      actionType: action.type,
      params: action.params as Record<string, unknown>,
      dependsOn: index > 0 ? [actions[index - 1].id] : [],
      status: 'pending',
      riskLevel: action.riskLevel,
    }));
  }

  // ============================================================================
  // History Management
  // ============================================================================

  private addReasoningStep(step: ReasoningStep): void {
    this.reasoningHistory.push(step);
    if (this.reasoningHistory.length > this.maxHistorySize) {
      this.reasoningHistory.shift();
    }
  }

  getReasoningHistory(): ReasoningStep[] {
    return [...this.reasoningHistory];
  }

  clearHistory(): void {
    this.reasoningHistory = [];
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

let reasoningEngineInstance: ReasoningEngine | null = null;

export function getReasoningEngine(): ReasoningEngine {
  if (!reasoningEngineInstance) {
    reasoningEngineInstance = new ReasoningEngine();
  }
  return reasoningEngineInstance;
}
