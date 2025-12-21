// electron/adk/adkHandlers.ts
// IPC handlers for ADK integration
// Bridges the ADK system with the Electron renderer process

import { ipcMain } from 'electron';
import { initializeAdk, createSystemAgent, processWithAdk, getAdkAdapter } from './index';

// ============================================================================
// State
// ============================================================================

let adkInitialized = false;

// ============================================================================
// IPC Handlers
// ============================================================================

/**
 * Register all ADK-related IPC handlers
 */
export function registerAdkHandlers(): void {
    // Initialize ADK system
    ipcMain.handle('adk:initialize', async (event, config: { apiKey: string; model?: string }) => {
        try {
            if (adkInitialized) {
                return { success: true, message: 'ADK already initialized' };
            }

            await createSystemAgent({
                apiKey: config.apiKey,
                model: config.model,
            });

            adkInitialized = true;
            console.log('[ADK Handlers] ADK system initialized successfully');

            return { success: true, message: 'ADK initialized successfully' };
        } catch (error) {
            console.error('[ADK Handlers] Failed to initialize ADK:', error);
            return {
                success: false,
                error: error instanceof Error ? error.message : String(error),
            };
        }
    });

    // Process a message through ADK
    ipcMain.handle('adk:process', async (event, params: { message: string; userId?: string }) => {
        try {
            if (!adkInitialized) {
                return {
                    success: false,
                    error: 'ADK not initialized. Call adk:initialize first.',
                };
            }

            const result = await processWithAdk(params.message, params.userId);

            return {
                success: true,
                response: result.response,
                toolCalls: result.toolCalls,
            };
        } catch (error) {
            console.error('[ADK Handlers] Error processing message:', error);
            return {
                success: false,
                error: error instanceof Error ? error.message : String(error),
            };
        }
    });

    // Get ADK status
    ipcMain.handle('adk:status', async () => {
        const adapter = getAdkAdapter();

        return {
            initialized: adkInitialized,
            adapterReady: adapter.isInitialized(),
            registeredTools: adapter.getAllTools().map(t => t.name),
            hasSystemAgent: !!adapter.getAgent('system-agent'),
        };
    });

    // Get available tools
    ipcMain.handle('adk:getTools', async () => {
        const adapter = getAdkAdapter();

        return adapter.getAllTools().map(tool => ({
            name: tool.name,
            description: tool.description,
        }));
    });

    // Clear session (for testing or reset)
    ipcMain.handle('adk:clearSession', async (event, userId?: string) => {
        const adapter = getAdkAdapter();
        adapter.clearSessions();

        return { success: true, message: 'Sessions cleared' };
    });

    console.log('[ADK Handlers] All handlers registered');
}

/**
 * Check if ADK is initialized
 */
export function isAdkInitialized(): boolean {
    return adkInitialized;
}

/**
 * Get the ADK adapter instance
 */
export { getAdkAdapter } from './index';

export default registerAdkHandlers;
