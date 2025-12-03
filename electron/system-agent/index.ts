// electron/system-agent/index.ts
// Main entry point for the System Agent module
// Exports all components and provides initialization

export * from './SecureStorageManager';
export * from './PermissionManager';
export * from './CommandExecutor';
export * from './AppAutomationBridge';
export * from './FileSystemManager';
export * from './BackgroundTaskManager';
export * from './SystemAgentManager';

import { BrowserWindow } from 'electron';
import { getSystemAgent, initializeSystemAgent, SystemAgentManager } from './SystemAgentManager';

/**
 * Initialize the complete System Agent with all subsystems
 */
export async function initializeSystemAgentModule(mainWindow?: BrowserWindow): Promise<SystemAgentManager> {
  console.log('[SystemAgentModule] Initializing...');
  
  const agent = await initializeSystemAgent(mainWindow);
  
  console.log('[SystemAgentModule] Ready');
  return agent;
}

/**
 * Get the System Agent instance
 */
export { getSystemAgent };
