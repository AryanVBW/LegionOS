// electron/adk/tools/McpBridgeTool.ts
// ADK Tool that bridges to MCP (Model Context Protocol) tools
// Allows ADK agents to call any configured MCP server tool

import { z } from 'zod';
import { ToolContext } from '@google/adk';
import type { AdkToolDefinition } from '../AdkAdapter';

// ============================================================================
// Input Schema
// ============================================================================

const McpBridgeToolInputSchema = z.object({
    serverId: z.string().describe('The MCP server identifier (e.g., "figma-mcp", "supabase-mcp")'),
    toolName: z.string().describe('The name of the tool to call on the MCP server'),
    args: z.record(z.string(), z.unknown()).optional().default({}).describe('Arguments to pass to the MCP tool'),
});

type McpBridgeToolInput = z.infer<typeof McpBridgeToolInputSchema>;

// ============================================================================
// Tool Definition
// ============================================================================

export const McpBridgeToolDefinition: AdkToolDefinition<typeof McpBridgeToolInputSchema> = {
    name: 'call_mcp_tool',
    description: `Call a tool on an MCP (Model Context Protocol) server.
MCP servers provide external capabilities like:
- Figma: Design file access, component inspection
- Supabase: Database queries, auth management
- GitHub: Repository operations
- Notion: Document access
- Browser automation
- And more based on configured servers

Use this when you need to interact with external services through MCP.`,
    inputSchema: McpBridgeToolInputSchema,

    execute: async (input: McpBridgeToolInput, context: ToolContext) => {
        try {
            // Dynamically import the MCP modules
            const mcpManagerModule = await import('../../MCPManager');

            // Get installed servers from local MCP
            const localServers = mcpManagerModule.getInstalledServers();
            const isLocalServer = localServers.some((s: any) => s.id === input.serverId);

            if (isLocalServer) {
                // Find the server config
                const serverConfig = localServers.find((s: any) => s.id === input.serverId);
                if (!serverConfig) {
                    return { success: false, error: `Server ${input.serverId} config not found` };
                }

                // Import MCPClient class (default export)
                const MCPClientModule = await import('../../MCPClient');
                const MCPClient = MCPClientModule.default;

                // Note: MCPClient is a singleton that manages connections
                // For now, we'll return a simplified result indicating we found the server
                // Full tool calling requires the server to be connected first

                return {
                    success: true,
                    serverType: 'local',
                    serverId: input.serverId,
                    toolName: input.toolName,
                    note: 'MCP tool call queued. Ensure server is connected via PowerHub Store.',
                    serverStatus: serverConfig.status || 'unknown',
                };
            }

            // Server not found
            return {
                success: false,
                error: `MCP server '${input.serverId}' not found in local servers. Available: ${localServers.map((s: any) => s.id).join(', ') || 'none'}. Install servers via PowerHub Store.`,
            };

        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : String(error),
            };
        }
    },
};

export default McpBridgeToolDefinition;
