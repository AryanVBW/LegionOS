/**
 * MCP Tool Orchestrator - LLM-driven tool selection and execution
 * 
 * This module provides intelligent tool orchestration capabilities:
 * - Analyzes user requests to determine required tool sequences
 * - Chains multiple tool calls together for complex tasks
 * - Handles fallback mechanisms when primary tools are unavailable
 * - Provides context-aware tool selection
 * 
 * Protocol Version: 2025-06-18
 */

import { mcpServerSelector } from './MCPServerSelector';
import { MCPToolCallResult } from './MCPClient';

// ============================================================================
// Types and Interfaces
// ============================================================================

/** A single step in a tool execution plan */
export interface ToolExecutionStep {
  /** Step number in the sequence */
  stepNumber: number;
  /** Server to use */
  serverId: string;
  /** Tool to call */
  toolName: string;
  /** Arguments for the tool */
  args: Record<string, unknown>;
  /** Description of what this step does */
  description: string;
  /** Dependencies on previous steps (step numbers) */
  dependsOn: number[];
  /** Whether this step is optional */
  isOptional: boolean;
  /** Fallback tool if this one fails */
  fallback?: {
    serverId: string;
    toolName: string;
    args: Record<string, unknown>;
  };
}

/** Complete execution plan for a user request */
export interface ToolExecutionPlan {
  /** Unique plan ID */
  planId: string;
  /** Original user request */
  userRequest: string;
  /** Steps to execute */
  steps: ToolExecutionStep[];
  /** Estimated total execution time in ms */
  estimatedTime: number;
  /** Overall confidence in the plan */
  confidence: number;
  /** Servers required for this plan */
  requiredServers: string[];
  /** Servers that are not installed */
  missingServers: string[];
  /** Whether the plan can be executed */
  canExecute: boolean;
  /** Reason if plan cannot be executed */
  blockingReason?: string;
}

/** Result of executing a single step */
export interface StepExecutionResult {
  stepNumber: number;
  success: boolean;
  result?: any;
  error?: string;
  executionTime: number;
  usedFallback: boolean;
}

/** Result of executing a complete plan */
export interface PlanExecutionResult {
  planId: string;
  success: boolean;
  stepResults: StepExecutionResult[];
  finalResult?: any;
  totalExecutionTime: number;
  failedSteps: number[];
  summary: string;
}

/** Context for tool execution */
export interface ExecutionContext {
  /** Results from previous steps */
  previousResults: Map<number, any>;
  /** User-provided context */
  userContext?: string;
  /** Session ID for tracking */
  sessionId: string;
  /** Whether to continue on error */
  continueOnError: boolean;
  /** Maximum retries per step */
  maxRetries: number;
  /** Timeout per step in ms */
  stepTimeout: number;
}

// ============================================================================
// Task Pattern Recognition
// ============================================================================

/** Patterns for recognizing multi-step tasks */
interface TaskPattern {
  pattern: RegExp;
  steps: Array<{
    intent: string;
    toolHint: string;
    argExtractor?: (match: RegExpMatchArray, prompt: string) => Record<string, unknown>;
  }>;
}

const TASK_PATTERNS: TaskPattern[] = [
  {
    // "Search for X and save to file Y"
    pattern: /search\s+(?:for\s+)?["']?(.+?)["']?\s+(?:and|then)\s+save\s+(?:to|in)\s+["']?([^\s"']+)["']?/i,
    steps: [
      { intent: 'web-search', toolHint: 'search', argExtractor: (m) => ({ query: m[1] }) },
      { intent: 'file-system', toolHint: 'write_file', argExtractor: (m) => ({ path: m[2] }) },
    ],
  },
  {
    // "Read file X and query database with contents"
    pattern: /read\s+(?:file\s+)?["']?([^\s"']+)["']?\s+(?:and|then)\s+(?:query|search)\s+(?:the\s+)?database/i,
    steps: [
      { intent: 'file-system', toolHint: 'read_file', argExtractor: (m) => ({ path: m[1] }) },
      { intent: 'database', toolHint: 'query' },
    ],
  },
  {
    // "Navigate to X and take screenshot"
    pattern: /(?:navigate|go|open)\s+(?:to\s+)?["']?([^\s"']+)["']?\s+(?:and|then)\s+(?:take\s+)?screenshot/i,
    steps: [
      { intent: 'browser-automation', toolHint: 'navigate', argExtractor: (m) => ({ url: m[1] }) },
      { intent: 'browser-automation', toolHint: 'screenshot' },
    ],
  },
  {
    // "Get issues from GitHub and post to Slack"
    pattern: /get\s+(?:issues?|prs?)\s+from\s+(?:github|repo)\s+(?:and|then)\s+(?:post|send)\s+to\s+slack/i,
    steps: [
      { intent: 'version-control', toolHint: 'list_issues' },
      { intent: 'communication', toolHint: 'send_message' },
    ],
  },
  {
    // "Query database and create GitHub issue"
    pattern: /query\s+(?:the\s+)?database\s+(?:and|then)\s+create\s+(?:a\s+)?(?:github\s+)?issue/i,
    steps: [
      { intent: 'database', toolHint: 'query' },
      { intent: 'version-control', toolHint: 'create_issue' },
    ],
  },
];

// ============================================================================
// MCPToolOrchestrator Class
// ============================================================================

export class MCPToolOrchestrator {
  private planCounter: number = 0;
  private executionHistory: Map<string, PlanExecutionResult> = new Map();
  private toolExecutor?: (serverId: string, toolName: string, args: Record<string, unknown>) => Promise<MCPToolCallResult>;

  constructor() {}

  /**
   * Set the tool executor function (injected from MCPClient/MCPManager)
   */
  public setToolExecutor(
    executor: (serverId: string, toolName: string, args: Record<string, unknown>) => Promise<MCPToolCallResult>
  ): void {
    this.toolExecutor = executor;
  }

  /**
   * Generate a unique plan ID
   */
  private generatePlanId(): string {
    return `plan-${Date.now()}-${++this.planCounter}`;
  }

  /**
   * Create an execution plan for a user request
   */
  public createPlan(userRequest: string): ToolExecutionPlan {
    const planId = this.generatePlanId();
    const steps: ToolExecutionStep[] = [];
    let confidence = 0;

    // First, check for multi-step task patterns
    const patternMatch = this.matchTaskPattern(userRequest);

    if (patternMatch) {
      // Build steps from pattern match
      let stepNumber = 1;
      for (const stepDef of patternMatch.steps) {
        const selection = mcpServerSelector.selectServers(stepDef.intent);
        if (selection.recommendedServers.length > 0) {
          const server = selection.recommendedServers[0];
          const serverTools = 'tools' in server.server ? (server.server as any).tools : [];
          const tool = server.matchedTools[0] || this.findToolByHint(serverTools || [], stepDef.toolHint);

          if (tool) {
            const args = stepDef.argExtractor
              ? stepDef.argExtractor(patternMatch.match, userRequest)
              : {};

            steps.push({
              stepNumber,
              serverId: server.server.id,
              toolName: tool,
              args,
              description: `Step ${stepNumber}: ${stepDef.intent} operation`,
              dependsOn: stepNumber > 1 ? [stepNumber - 1] : [],
              isOptional: false,
              fallback: this.findFallback(stepDef.intent, tool),
            });
            stepNumber++;
          }
        }
      }
      confidence = 0.8;
    } else {
      // Single-step task - use server selector
      const selection = mcpServerSelector.selectServers(userRequest);

      if (selection.suggestedTools.length > 0) {
        const primaryTool = selection.suggestedTools[0];
        steps.push({
          stepNumber: 1,
          serverId: primaryTool.serverId,
          toolName: primaryTool.toolName,
          args: primaryTool.suggestedArgs || {},
          description: primaryTool.description,
          dependsOn: [],
          isOptional: false,
          fallback: selection.suggestedTools[1] ? {
            serverId: selection.suggestedTools[1].serverId,
            toolName: selection.suggestedTools[1].toolName,
            args: selection.suggestedTools[1].suggestedArgs || {},
          } : undefined,
        });
        confidence = selection.intent.confidence;
      }
    }

    // Determine required and missing servers
    const requiredServers = [...new Set(steps.map(s => s.serverId))];
    const selection = mcpServerSelector.selectServers(userRequest);
    const missingServers = requiredServers.filter(
      id => !selection.recommendedServers.find(r => r.server.id === id && r.isInstalled)
    );

    const canExecute = steps.length > 0 && missingServers.length === 0;
    const blockingReason = !canExecute
      ? missingServers.length > 0
        ? `Missing servers: ${missingServers.join(', ')}`
        : 'No suitable tools found for this request'
      : undefined;

    return {
      planId,
      userRequest,
      steps,
      estimatedTime: steps.length * 2000, // Rough estimate: 2s per step
      confidence,
      requiredServers,
      missingServers,
      canExecute,
      blockingReason,
    };
  }

  /**
   * Match user request against known task patterns
   */
  private matchTaskPattern(request: string): { pattern: TaskPattern; match: RegExpMatchArray; steps: TaskPattern['steps'] } | null {
    for (const pattern of TASK_PATTERNS) {
      const match = request.match(pattern.pattern);
      if (match) {
        return { pattern, match, steps: pattern.steps };
      }
    }
    return null;
  }

  /**
   * Find a tool by hint in a list of tools
   */
  private findToolByHint(tools: any[], hint: string): string | null {
    const tool = tools.find(t => t.name.toLowerCase().includes(hint.toLowerCase()));
    return tool?.name || null;
  }

  /**
   * Find a fallback tool for a given intent
   */
  private findFallback(_intent: string, primaryTool: string): ToolExecutionStep['fallback'] | undefined {
    const servers = mcpServerSelector.getServersForTool(primaryTool);
    const alternative = servers.find(s => s.isInstalled);

    if (alternative && alternative.serverId !== primaryTool) {
      return {
        serverId: alternative.serverId,
        toolName: primaryTool,
        args: {},
      };
    }
    return undefined;
  }

  /**
   * Execute a plan
   */
  public async executePlan(
    plan: ToolExecutionPlan,
    context?: Partial<ExecutionContext>
  ): Promise<PlanExecutionResult> {
    if (!this.toolExecutor) {
      throw new Error('Tool executor not set. Call setToolExecutor first.');
    }

    const execContext: ExecutionContext = {
      previousResults: new Map(),
      sessionId: `session-${Date.now()}`,
      continueOnError: context?.continueOnError ?? false,
      maxRetries: context?.maxRetries ?? 2,
      stepTimeout: context?.stepTimeout ?? 30000,
      ...context,
    };

    const startTime = Date.now();
    const stepResults: StepExecutionResult[] = [];
    const failedSteps: number[] = [];

    for (const step of plan.steps) {
      // Check dependencies
      const dependenciesMet = step.dependsOn.every(
        depStep => !failedSteps.includes(depStep)
      );

      if (!dependenciesMet && !step.isOptional) {
        stepResults.push({
          stepNumber: step.stepNumber,
          success: false,
          error: 'Dependencies not met',
          executionTime: 0,
          usedFallback: false,
        });
        failedSteps.push(step.stepNumber);

        if (!execContext.continueOnError) {
          break;
        }
        continue;
      }

      // Inject results from previous steps into args
      const enrichedArgs = this.enrichArgsWithContext(step.args, execContext.previousResults);

      // Execute with retries
      const result = await this.executeStepWithRetry(
        step,
        enrichedArgs,
        execContext.maxRetries
      );

      stepResults.push(result);

      if (result.success) {
        execContext.previousResults.set(step.stepNumber, result.result);
      } else {
        failedSteps.push(step.stepNumber);
        if (!execContext.continueOnError && !step.isOptional) {
          break;
        }
      }
    }

    const totalExecutionTime = Date.now() - startTime;
    const success = failedSteps.length === 0;
    const lastSuccessfulResult = stepResults
      .filter(r => r.success)
      .pop()?.result;

    const planResult: PlanExecutionResult = {
      planId: plan.planId,
      success,
      stepResults,
      finalResult: lastSuccessfulResult,
      totalExecutionTime,
      failedSteps,
      summary: this.generateSummary(plan, stepResults, success),
    };

    this.executionHistory.set(plan.planId, planResult);
    return planResult;
  }

  /**
   * Execute a single step with retry logic
   */
  private async executeStepWithRetry(
    step: ToolExecutionStep,
    args: Record<string, unknown>,
    maxRetries: number
  ): Promise<StepExecutionResult> {
    const startTime = Date.now();
    let lastError: string | undefined;
    let usedFallback = false;

    // Try primary tool
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await this.toolExecutor!(step.serverId, step.toolName, args);
        if (result.success) {
          return {
            stepNumber: step.stepNumber,
            success: true,
            result: result.result,
            executionTime: Date.now() - startTime,
            usedFallback: false,
          };
        }
        lastError = result.error;
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
      }
    }

    // Try fallback if available
    if (step.fallback) {
      usedFallback = true;
      try {
        const result = await this.toolExecutor!(
          step.fallback.serverId,
          step.fallback.toolName,
          { ...step.fallback.args, ...args }
        );
        if (result.success) {
          return {
            stepNumber: step.stepNumber,
            success: true,
            result: result.result,
            executionTime: Date.now() - startTime,
            usedFallback: true,
          };
        }
        lastError = result.error;
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
      }
    }

    return {
      stepNumber: step.stepNumber,
      success: false,
      error: lastError || 'Unknown error',
      executionTime: Date.now() - startTime,
      usedFallback,
    };
  }

  /**
   * Enrich arguments with results from previous steps
   */
  private enrichArgsWithContext(
    args: Record<string, unknown>,
    previousResults: Map<number, any>
  ): Record<string, unknown> {
    const enriched = { ...args };

    // Replace placeholders like ${step1.result} with actual values
    for (const [key, value] of Object.entries(enriched)) {
      if (typeof value === 'string') {
        const placeholderMatch = value.match(/\$\{step(\d+)\.(\w+)\}/);
        if (placeholderMatch) {
          const stepNum = parseInt(placeholderMatch[1], 10);
          const prop = placeholderMatch[2];
          const stepResult = previousResults.get(stepNum);
          if (stepResult) {
            enriched[key] = prop === 'result' ? stepResult : stepResult[prop];
          }
        }
      }
    }

    // If no explicit content arg, pass last result as context
    if (!enriched.content && previousResults.size > 0) {
      const lastResult = Array.from(previousResults.values()).pop();
      if (typeof lastResult === 'string') {
        enriched.context = lastResult;
      }
    }

    return enriched;
  }

  /**
   * Generate a human-readable summary of execution
   */
  private generateSummary(
    plan: ToolExecutionPlan,
    results: StepExecutionResult[],
    success: boolean
  ): string {
    const successCount = results.filter(r => r.success).length;
    const totalSteps = plan.steps.length;

    if (success) {
      return `Successfully completed all ${totalSteps} steps for: "${plan.userRequest}"`;
    } else {
      const failedStepNums = results.filter(r => !r.success).map(r => r.stepNumber);
      return `Completed ${successCount}/${totalSteps} steps. Failed steps: ${failedStepNums.join(', ')}`;
    }
  }

  /**
   * Get execution history for a plan
   */
  public getExecutionHistory(planId: string): PlanExecutionResult | undefined {
    return this.executionHistory.get(planId);
  }

  /**
   * Analyze a request and provide recommendations without executing
   */
  public analyzeRequest(userRequest: string): {
    plan: ToolExecutionPlan;
    recommendations: string[];
    alternatives: Array<{ description: string; plan: ToolExecutionPlan }>;
  } {
    const plan = this.createPlan(userRequest);
    const recommendations: string[] = [];
    const alternatives: Array<{ description: string; plan: ToolExecutionPlan }> = [];

    // Generate recommendations
    if (!plan.canExecute) {
      if (plan.missingServers.length > 0) {
        recommendations.push(`Install the following servers: ${plan.missingServers.join(', ')}`);
      }
      if (plan.steps.length === 0) {
        recommendations.push('Try rephrasing your request with more specific tool-related keywords');
      }
    }

    if (plan.confidence < 0.5) {
      recommendations.push('Consider being more specific about what you want to accomplish');
    }

    // Generate alternative approaches
    const selection = mcpServerSelector.selectServers(userRequest);
    if (selection.recommendedServers.length > 1) {
      for (const alt of selection.recommendedServers.slice(1, 3)) {
        if (alt.isInstalled) {
          const altPlan = this.createPlanForServer(userRequest, alt.server.id);
          if (altPlan.steps.length > 0) {
            alternatives.push({
              description: `Use ${alt.server.name} instead`,
              plan: altPlan,
            });
          }
        }
      }
    }

    return { plan, recommendations, alternatives };
  }

  /**
   * Create a plan specifically for a given server
   */
  private createPlanForServer(userRequest: string, serverId: string): ToolExecutionPlan {
    const planId = this.generatePlanId();
    const selection = mcpServerSelector.selectServers(userRequest);
    const serverRec = selection.recommendedServers.find(r => r.server.id === serverId);

    if (!serverRec) {
      return {
        planId,
        userRequest,
        steps: [],
        estimatedTime: 0,
        confidence: 0,
        requiredServers: [],
        missingServers: [],
        canExecute: false,
        blockingReason: 'Server not found in recommendations',
      };
    }

    const steps: ToolExecutionStep[] = [];
    if (serverRec.matchedTools.length > 0) {
      steps.push({
        stepNumber: 1,
        serverId,
        toolName: serverRec.matchedTools[0],
        args: {},
        description: `Execute ${serverRec.matchedTools[0]} on ${serverRec.server.name}`,
        dependsOn: [],
        isOptional: false,
      });
    }

    return {
      planId,
      userRequest,
      steps,
      estimatedTime: steps.length * 2000,
      confidence: selection.intent.confidence * 0.8,
      requiredServers: [serverId],
      missingServers: serverRec.isInstalled ? [] : [serverId],
      canExecute: serverRec.isInstalled && steps.length > 0,
    };
  }
}

// Export singleton instance
export const mcpToolOrchestrator = new MCPToolOrchestrator();

