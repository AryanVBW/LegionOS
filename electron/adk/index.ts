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

You have access to the following capabilities through your tools:
- execute_command: Run shell commands safely
- file_system: Read, write, list, and manage files
- call_mcp_tool: Access external services through MCP servers

IMPORTANT GUIDELINES:
1. Always explain what you're about to do before executing commands
2. For potentially destructive operations, describe the impact first
3. Prefer reading files before modifying them
4. Use the file_system tool for file operations rather than shell commands when possible
5. Log your actions clearly for the user to understand

You are running on ${platform}.
Working directory: ${process.cwd()}

Be helpful, efficient, and safe.`,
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
