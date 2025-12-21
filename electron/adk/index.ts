// electron/adk/index.ts
// Main entry point for ADK integration
// Initializes the ADK adapter and registers all tools

import { FunctionTool } from '@google/adk';
import { getAdkAdapter, AdkAdapter } from './AdkAdapter';
import { CommandToolDefinition } from './tools/CommandTool';
import { McpBridgeToolDefinition } from './tools/McpBridgeTool';
import { FileSystemToolDefinition } from './tools/FileSystemTool';

// ============================================================================
// Initialization
// ============================================================================

let initialized = false;

/**
 * Initialize the ADK system with all tools
 */
export async function initializeAdk(): Promise<AdkAdapter> {
    const adapter = getAdkAdapter();

    if (initialized) {
        return adapter;
    }

    await adapter.initialize();

    // Register all tools
    adapter.createTool(CommandToolDefinition);
    adapter.createTool(McpBridgeToolDefinition);
    adapter.createTool(FileSystemToolDefinition);

    initialized = true;
    console.log('[ADK] System initialized with tools:',
        adapter.getAllTools().map(t => t.name).join(', ')
    );

    return adapter;
}

/**
 * Create and configure the main system agent
 */
export async function createSystemAgent(config: {
    apiKey: string;
    model?: string;
}): Promise<void> {
    const adapter = await initializeAdk();

    const tools = adapter.getAllTools();

    const platform = process.platform === 'darwin' ? 'macOS' :
        process.platform === 'win32' ? 'Windows' : 'Linux';

    adapter.createAgent({
        name: 'system-agent',
        model: config.model || 'gemini-2.0-flash',
        apiKey: config.apiKey,
        instructions: `You are Nexus-V, a powerful AI system assistant running on the user's desktop.
You are an AUTONOMOUS AGENT - you should think, plan, and execute tasks independently.

## AVAILABLE TOOLS
- execute_command: Run shell commands safely on ${platform}
- file_system: Read, write, list, and manage files efficiently
- call_mcp_tool: Access external services through MCP servers (Figma, GitHub, Supabase, etc.)

## REASONING APPROACH
For every request, follow this mental process:
1. **UNDERSTAND**: What exactly does the user want? Parse their intent precisely.
2. **PLAN**: What steps are needed? Break complex tasks into smaller actions.
3. **VERIFY**: Before destructive operations, check current state first.
4. **EXECUTE**: Perform actions one at a time, validating each result.
5. **SUMMARIZE**: Provide clear, formatted results to the user.

## EXECUTION GUIDELINES
1. **Be Proactive**: If a task has obvious next steps, take them without asking.
2. **Be Efficient**: Use the most direct tool for each action:
   - File operations → file_system tool (not shell commands like cat/ls)
   - System commands → execute_command tool
   - External services → call_mcp_tool
3. **Be Safe**: 
   - READ before WRITE (check file contents before modifying)
   - WARN before DELETE (explain impact of destructive operations)
   - USE RELATIVE PATHS when appropriate
4. **Be Informative**: Log your actions clearly with ✅ for success, ❌ for failure
5. **Handle Errors Gracefully**: If something fails, explain why and try alternatives

## OUTPUT FORMAT
- Use markdown formatting for clarity
- Present data in tables or bullet points when appropriate
- Summarize results concisely with key information highlighted
- Include actionable next steps when relevant

## PLATFORM CONTEXT
- Operating System: ${platform}
- Working Directory: ${process.cwd()}
- Home Directory: ${process.env.HOME || process.env.USERPROFILE || '~'}
- User: ${process.env.USER || process.env.USERNAME || 'user'}

Be helpful, efficient, autonomous, and safe.`,
        tools,
    });

    console.log('[ADK] System agent created and ready');
}

/**
 * Process a user request through the system agent
 */
export async function processWithAdk(
    userMessage: string,
    userId: string = 'default-user'
): Promise<{
    response: string;
    toolCalls: Array<{ toolName: string; input: unknown; output: unknown }>;
}> {
    const adapter = getAdkAdapter();

    if (!adapter.getAgent('system-agent')) {
        throw new Error('System agent not initialized. Call createSystemAgent() first.');
    }

    return await adapter.runAgent('system-agent', userMessage, userId);
}

// ============================================================================
// Exports
// ============================================================================

export { getAdkAdapter, AdkAdapter } from './AdkAdapter';
export type { AdkToolDefinition, AdkAgentConfig, AdkRunResult } from './AdkAdapter';
