// electron/adk/AdkAdapter.ts
// Adapter layer for Google ADK integration
// Provides a stable internal API to isolate ADK-specific code

import {
    LlmAgent,
    FunctionTool,
    ToolContext,
    InMemoryRunner,
    InMemorySessionService,
    createSession,
    Gemini,
    type Session,
} from '@google/adk';
import { z, ZodObject } from 'zod';

// ============================================================================
// Types
// ============================================================================

export interface AdkToolDefinition<TInput extends ZodObject<any> = ZodObject<any>, TOutput = unknown> {
    name: string;
    description: string;
    inputSchema: TInput;
    execute: (input: z.infer<TInput>, context: ToolContext) => Promise<TOutput>;
}

export interface AdkAgentConfig {
    name: string;
    model: string;
    apiKey: string;
    instructions: string;
    tools?: FunctionTool[];
}

export interface AdkRunResult {
    response: string;
    toolCalls: Array<{
        toolName: string;
        input: unknown;
        output: unknown;
    }>;
    usage?: {
        inputTokens: number;
        outputTokens: number;
    };
}

// ============================================================================
// AdkAdapter Class
// ============================================================================

export class AdkAdapter {
    private agents: Map<string, LlmAgent> = new Map();
    private tools: Map<string, FunctionTool> = new Map();
    private sessionService: InMemorySessionService;
    private sessions: Map<string, Session> = new Map();
    private initialized: boolean = false;

    constructor() {
        this.sessionService = new InMemorySessionService();
    }

    /**
     * Initialize the adapter with default configuration
     */
    async initialize(): Promise<void> {
        if (this.initialized) return;
        this.initialized = true;
        console.log('[ADK] Adapter initialized');
    }

    /**
     * Create an ADK Tool from a definition
     */
    createTool<TInput extends ZodObject<any>, TOutput>(
        definition: AdkToolDefinition<TInput, TOutput>
    ): FunctionTool {
        // Use type assertion to bypass strict type checking for ZodObject variations
        const tool = new FunctionTool({
            name: definition.name,
            description: definition.description,
            parameters: definition.inputSchema as any,
            execute: async (input: z.infer<TInput>, context?: ToolContext) => {
                try {
                    const result = await definition.execute(input, context as ToolContext);
                    return {
                        success: true,
                        data: result,
                    };
                } catch (error) {
                    return {
                        success: false,
                        error: error instanceof Error ? error.message : String(error),
                    };
                }
            },
        });

        this.tools.set(definition.name, tool);
        return tool;
    }

    /**
     * Create an LLM-powered agent
     */
    createAgent(config: AdkAgentConfig): LlmAgent {
        // Create the Gemini model instance
        // Note: GeminiParams only accepts model, apiKey, vertexai options
        // Temperature/maxTokens are controlled at the agent level, not model level
        const model = new Gemini({
            model: config.model,
            apiKey: config.apiKey,
        });

        const agent = new LlmAgent({
            name: config.name,
            model: model,
            instruction: config.instructions,
            tools: config.tools || [],
        });

        this.agents.set(config.name, agent);
        return agent;
    }

    /**
     * Get or create a session for a user
     */
    async getOrCreateSession(userId: string, agentName: string): Promise<Session> {
        const sessionKey = `${userId}:${agentName}`;

        if (this.sessions.has(sessionKey)) {
            return this.sessions.get(sessionKey)!;
        }

        const session = createSession({
            id: `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            appName: 'nexus-v',
        });

        this.sessions.set(sessionKey, session);
        return session;
    }

    /**
     * Run an agent with a user message
     */
    async runAgent(
        agentName: string,
        userMessage: string,
        userId: string = 'default-user'
    ): Promise<AdkRunResult> {
        const agent = this.agents.get(agentName);
        if (!agent) {
            throw new Error(`Agent '${agentName}' not found. Create it first using createAgent().`);
        }

        const session = await this.getOrCreateSession(userId, agentName);
        const toolCalls: AdkRunResult['toolCalls'] = [];
        let responseText = '';

        try {
            const runner = new InMemoryRunner({
                agent: agent,
                appName: 'nexus-v',
            });

            // Run the agent and collect responses
            const runResult = runner.runAsync({
                userId: userId,
                sessionId: session.id,
                newMessage: {
                    role: 'user',
                    parts: [{ text: userMessage }],
                },
            });

            // Process events from the run
            for await (const event of runResult) {
                if (event.content?.parts) {
                    for (const part of event.content.parts) {
                        if ('text' in part && part.text) {
                            responseText += part.text;
                        }
                        if ('functionCall' in part && part.functionCall) {
                            toolCalls.push({
                                toolName: part.functionCall.name || 'unknown',
                                input: part.functionCall.args,
                                output: null, // Will be filled by response
                            });
                        }
                        if ('functionResponse' in part && part.functionResponse) {
                            const lastCall = toolCalls[toolCalls.length - 1];
                            if (lastCall) {
                                lastCall.output = part.functionResponse.response;
                            }
                        }
                    }
                }
            }

            return {
                response: responseText,
                toolCalls,
            };
        } catch (error) {
            console.error('[ADK] Agent run error:', error);
            throw error;
        }
    }

    /**
     * Get a registered agent by name
     */
    getAgent(name: string): LlmAgent | undefined {
        return this.agents.get(name);
    }

    /**
     * Get a registered tool by name
     */
    getTool(name: string): FunctionTool | undefined {
        return this.tools.get(name);
    }

    /**
     * Get all registered tools
     */
    getAllTools(): FunctionTool[] {
        return Array.from(this.tools.values());
    }

    /**
     * Check if adapter is initialized
     */
    isInitialized(): boolean {
        return this.initialized;
    }

    /**
     * Clear all sessions (for testing or reset)
     */
    clearSessions(): void {
        this.sessions.clear();
    }
}

// Singleton instance
let adkAdapterInstance: AdkAdapter | null = null;

export function getAdkAdapter(): AdkAdapter {
    if (!adkAdapterInstance) {
        adkAdapterInstance = new AdkAdapter();
    }
    return adkAdapterInstance;
}

export default AdkAdapter;
