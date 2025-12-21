// electron/adk/tools/CommandTool.ts
// ADK Tool wrapper for the CommandExecutor
// Provides safe, validated command execution through ADK's tool interface

import { z } from 'zod';
import { ToolContext } from '@google/adk';
import type { AdkToolDefinition } from '../AdkAdapter';

// ============================================================================
// Input Schema
// ============================================================================

const CommandToolInputSchema = z.object({
    command: z.string().describe('The command to execute (e.g., "ls", "pwd", "git")'),
    args: z.array(z.string()).optional().describe('Arguments to pass to the command'),
    cwd: z.string().optional().describe('Working directory for the command'),
    timeout: z.number().optional().describe('Timeout in milliseconds (default: 30000)'),
    description: z.string().optional().describe('Human-readable description of what this command does'),
});

type CommandToolInput = z.infer<typeof CommandToolInputSchema>;

// ============================================================================
// Dynamic Import Helper
// ============================================================================

async function getCommandExecutor() {
    const module = await import('../../system-agent/CommandExecutor');
    return module.getCommandExecutor();
}

// ============================================================================
// Tool Definition
// ============================================================================

export const CommandToolDefinition: AdkToolDefinition<typeof CommandToolInputSchema> = {
    name: 'execute_command',
    description: `Execute a shell command on the user's system. 
This tool provides safe command execution with:
- Automatic blocking of dangerous commands (rm -rf /, etc.)
- Timeout protection
- Output capture
- Permission checks

Use this for: file operations, running scripts, system queries, development tasks.
IMPORTANT: Always describe what the command does for user transparency.`,
    inputSchema: CommandToolInputSchema,

    execute: async (input: CommandToolInput, context: ToolContext) => {
        const executor = await getCommandExecutor();

        // Analyze command risk before execution
        const analysis = executor.analyzeCommand(input.command, input.args || []);

        if (analysis.riskLevel === 'blocked') {
            return {
                success: false,
                blocked: true,
                reason: `Command blocked for safety: ${analysis.reasons.join(', ')}`,
                suggestedAlternative: analysis.suggestedAlternative,
            };
        }

        // Execute the command
        const result = await executor.execute(input.command, input.args || [], {
            cwd: input.cwd,
            timeout: input.timeout || 30000,
            description: input.description,
            captureOutput: true,
        });

        return {
            success: result.success,
            stdout: result.stdout,
            stderr: result.stderr,
            exitCode: result.exitCode,
            duration: result.duration,
            timedOut: result.timedOut,
            error: result.error,
        };
    },
};

export default CommandToolDefinition;
