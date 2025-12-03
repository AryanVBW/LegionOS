// electron/system-agent/systemAgentHandlers.ts
// IPC handlers for System Agent functionality
// Exposes system agent capabilities to the renderer process

import { ipcMain, BrowserWindow } from 'electron';
import { getSystemAgent } from './SystemAgentManager';
import { getCommandExecutor } from './CommandExecutor';
import { getAppAutomation } from './AppAutomationBridge';
import { getFileSystemManager } from './FileSystemManager';
import { getPermissionManager } from './PermissionManager';
import { getSecureStorage } from './SecureStorageManager';
import { getBackgroundTaskManager } from './BackgroundTaskManager';

/**
 * Register all System Agent IPC handlers
 */
export function registerSystemAgentHandlers(mainWindow: BrowserWindow): void {
  const agent = getSystemAgent();
  const executor = getCommandExecutor();
  const automation = getAppAutomation();
  const filesystem = getFileSystemManager();
  const permissions = getPermissionManager();
  const storage = getSecureStorage();
  const backgroundTasks = getBackgroundTaskManager();

  // Set main window reference
  agent.setMainWindow(mainWindow);

  // ============================================================================
  // Agent Core Handlers
  // ============================================================================

  ipcMain.handle('system-agent:get-status', async () => {
    try {
      return await agent.getStatus();
    } catch (error: any) {
      console.error('[SystemAgent] Error getting status:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('system-agent:get-capabilities', async () => {
    try {
      return await agent.getCapabilities();
    } catch (error: any) {
      console.error('[SystemAgent] Error getting capabilities:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('system-agent:execute-task', async (_, task) => {
    try {
      return await agent.executeTask(task);
    } catch (error: any) {
      console.error('[SystemAgent] Error executing task:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('system-agent:get-task-history', async (_, limit?: number) => {
    try {
      return agent.getTaskHistory(limit);
    } catch (error: any) {
      console.error('[SystemAgent] Error getting task history:', error);
      return [];
    }
  });

  // ============================================================================
  // Command Execution Handlers
  // ============================================================================

  ipcMain.handle('system-agent:run-command', async (_, command: string, args?: string[], options?: any) => {
    try {
      return await executor.execute(command, args || [], options || {});
    } catch (error: any) {
      console.error('[SystemAgent] Error running command:', error);
      return { success: false, error: error.message, stdout: '', stderr: '', exitCode: -1 };
    }
  });

  ipcMain.handle('system-agent:run-applescript', async (_, script: string) => {
    try {
      return await executor.executeAppleScript(script);
    } catch (error: any) {
      console.error('[SystemAgent] Error running AppleScript:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('system-agent:run-jxa', async (_, script: string) => {
    try {
      return await executor.executeJXA(script);
    } catch (error: any) {
      console.error('[SystemAgent] Error running JXA:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('system-agent:analyze-command', async (_, command: string, args?: string[]) => {
    try {
      return executor.analyzeCommand(command, args || []);
    } catch (error: any) {
      console.error('[SystemAgent] Error analyzing command:', error);
      return { riskLevel: 'blocked', reasons: [error.message], requiresConfirmation: true };
    }
  });

  ipcMain.handle('system-agent:abort-command', async (_, processId: string) => {
    try {
      return executor.abort(processId);
    } catch (error: any) {
      console.error('[SystemAgent] Error aborting command:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:get-running-processes', async () => {
    try {
      return executor.getRunningProcesses();
    } catch (error: any) {
      console.error('[SystemAgent] Error getting running processes:', error);
      return [];
    }
  });

  // ============================================================================
  // App Automation Handlers
  // ============================================================================

  ipcMain.handle('system-agent:get-running-apps', async () => {
    try {
      return await automation.getRunningApps();
    } catch (error: any) {
      console.error('[SystemAgent] Error getting running apps:', error);
      return [];
    }
  });

  ipcMain.handle('system-agent:launch-app', async (_, appName: string, hide?: boolean) => {
    try {
      return await automation.launchApp(appName, hide);
    } catch (error: any) {
      console.error('[SystemAgent] Error launching app:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:quit-app', async (_, appName: string, saveChanges?: boolean) => {
    try {
      return await automation.quitApp(appName, saveChanges);
    } catch (error: any) {
      console.error('[SystemAgent] Error quitting app:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:activate-app', async (_, appName: string) => {
    try {
      return await automation.activateApp(appName);
    } catch (error: any) {
      console.error('[SystemAgent] Error activating app:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:get-app-windows', async (_, appName: string) => {
    try {
      return await automation.getAppWindows(appName);
    } catch (error: any) {
      console.error('[SystemAgent] Error getting app windows:', error);
      return [];
    }
  });

  ipcMain.handle('system-agent:type-text', async (_, text: string, delay?: number) => {
    try {
      return await automation.typeText(text, delay);
    } catch (error: any) {
      console.error('[SystemAgent] Error typing text:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:press-key', async (_, key: string, modifiers?: string[]) => {
    try {
      return await automation.pressKey(key, modifiers as any);
    } catch (error: any) {
      console.error('[SystemAgent] Error pressing key:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:click-at', async (_, x: number, y: number, button?: string) => {
    try {
      return await automation.clickAt(x, y, button as any);
    } catch (error: any) {
      console.error('[SystemAgent] Error clicking:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:get-clipboard', async () => {
    try {
      return await automation.getClipboard();
    } catch (error: any) {
      console.error('[SystemAgent] Error getting clipboard:', error);
      return '';
    }
  });

  ipcMain.handle('system-agent:set-clipboard', async (_, text: string) => {
    try {
      return await automation.setClipboard(text);
    } catch (error: any) {
      console.error('[SystemAgent] Error setting clipboard:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:show-notification', async (_, options: any) => {
    try {
      return await automation.showNotification(options);
    } catch (error: any) {
      console.error('[SystemAgent] Error showing notification:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:open-url', async (_, url: string) => {
    try {
      return await automation.openURL(url);
    } catch (error: any) {
      console.error('[SystemAgent] Error opening URL:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:reveal-in-finder', async (_, path: string) => {
    try {
      return await automation.revealInFinder(path);
    } catch (error: any) {
      console.error('[SystemAgent] Error revealing in Finder:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:get-volume', async () => {
    try {
      return await automation.getVolume();
    } catch (error: any) {
      console.error('[SystemAgent] Error getting volume:', error);
      return 0;
    }
  });

  ipcMain.handle('system-agent:set-volume', async (_, level: number) => {
    try {
      return await automation.setVolume(level);
    } catch (error: any) {
      console.error('[SystemAgent] Error setting volume:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:say', async (_, text: string, voice?: string, rate?: number) => {
    try {
      return await automation.say(text, voice, rate);
    } catch (error: any) {
      console.error('[SystemAgent] Error with TTS:', error);
      return false;
    }
  });

  // ============================================================================
  // File System Handlers
  // ============================================================================

  ipcMain.handle('system-agent:fs-read', async (_, path: string, encoding?: string) => {
    try {
      return await filesystem.readFile(path, encoding as any);
    } catch (error: any) {
      console.error('[SystemAgent] Error reading file:', error);
      throw error;
    }
  });

  ipcMain.handle('system-agent:fs-write', async (_, path: string, content: string, options?: any) => {
    try {
      return await filesystem.writeFile(path, content, options);
    } catch (error: any) {
      console.error('[SystemAgent] Error writing file:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:fs-append', async (_, path: string, content: string) => {
    try {
      return await filesystem.appendFile(path, content);
    } catch (error: any) {
      console.error('[SystemAgent] Error appending to file:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:fs-delete', async (_, path: string, options?: any) => {
    try {
      return await filesystem.deleteFile(path, options);
    } catch (error: any) {
      console.error('[SystemAgent] Error deleting file:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:fs-copy', async (_, source: string, destination: string, options?: any) => {
    try {
      return await filesystem.copy(source, destination, options);
    } catch (error: any) {
      console.error('[SystemAgent] Error copying:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:fs-move', async (_, source: string, destination: string) => {
    try {
      return await filesystem.move(source, destination);
    } catch (error: any) {
      console.error('[SystemAgent] Error moving:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:fs-list', async (_, path: string, options?: any) => {
    try {
      return await filesystem.listDirectory(path, options);
    } catch (error: any) {
      console.error('[SystemAgent] Error listing directory:', error);
      throw error;
    }
  });

  ipcMain.handle('system-agent:fs-info', async (_, path: string) => {
    try {
      return await filesystem.getFileInfo(path);
    } catch (error: any) {
      console.error('[SystemAgent] Error getting file info:', error);
      throw error;
    }
  });

  ipcMain.handle('system-agent:fs-exists', async (_, path: string) => {
    try {
      return await filesystem.exists(path);
    } catch (error: any) {
      console.error('[SystemAgent] Error checking existence:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:fs-search', async (_, rootPath: string, options?: any) => {
    try {
      return await filesystem.search(rootPath, options);
    } catch (error: any) {
      console.error('[SystemAgent] Error searching:', error);
      return [];
    }
  });

  ipcMain.handle('system-agent:fs-mkdir', async (_, path: string, options?: any) => {
    try {
      return await filesystem.createDirectory(path, options);
    } catch (error: any) {
      console.error('[SystemAgent] Error creating directory:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:fs-hash', async (_, path: string, algorithm?: string) => {
    try {
      return await filesystem.getFileHash(path, algorithm as any);
    } catch (error: any) {
      console.error('[SystemAgent] Error hashing file:', error);
      throw error;
    }
  });

  ipcMain.handle('system-agent:fs-disk-space', async (_, path?: string) => {
    try {
      return await filesystem.getDiskSpace(path);
    } catch (error: any) {
      console.error('[SystemAgent] Error getting disk space:', error);
      throw error;
    }
  });

  // ============================================================================
  // Permission Handlers
  // ============================================================================

  ipcMain.handle('system-agent:get-permissions', async () => {
    try {
      return permissions.getGrantedPermissions();
    } catch (error: any) {
      console.error('[SystemAgent] Error getting permissions:', error);
      return [];
    }
  });

  ipcMain.handle('system-agent:check-permission', async (_, category: string, resource?: string) => {
    try {
      return await permissions.isGranted(category as any, resource);
    } catch (error: any) {
      console.error('[SystemAgent] Error checking permission:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:request-permission', async (_, category: string, reason: string, resource?: string) => {
    try {
      const result = await permissions.checkAndRequest({
        category: category as any,
        resource,
        reason,
        requestedBy: 'renderer'
      });
      return result;
    } catch (error: any) {
      console.error('[SystemAgent] Error requesting permission:', error);
      return { granted: false, reason: error.message };
    }
  });

  ipcMain.handle('system-agent:revoke-permission', async (_, category: string, resource?: string) => {
    try {
      return await permissions.revokePermission(category as any, resource);
    } catch (error: any) {
      console.error('[SystemAgent] Error revoking permission:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:get-macos-permissions', async () => {
    try {
      return await permissions.getMacOSPermissionStatus();
    } catch (error: any) {
      console.error('[SystemAgent] Error getting macOS permissions:', error);
      return {};
    }
  });

  ipcMain.handle('system-agent:open-system-preferences', async (_, permissionType: string) => {
    try {
      await permissions.openSystemPreferences(permissionType);
      return true;
    } catch (error: any) {
      console.error('[SystemAgent] Error opening System Preferences:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:request-accessibility', async () => {
    try {
      return permissions.requestAccessibilityPermission();
    } catch (error: any) {
      console.error('[SystemAgent] Error requesting accessibility:', error);
      return false;
    }
  });

  // ============================================================================
  // Secure Storage Handlers
  // ============================================================================

  ipcMain.handle('system-agent:storage-set', async (_, key: string, value: any) => {
    try {
      await storage.set(key, value);
      return true;
    } catch (error: any) {
      console.error('[SystemAgent] Error setting storage:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:storage-get', async (_, key: string) => {
    try {
      return await storage.get(key);
    } catch (error: any) {
      console.error('[SystemAgent] Error getting storage:', error);
      return null;
    }
  });

  ipcMain.handle('system-agent:storage-delete', async (_, key: string) => {
    try {
      return await storage.delete(key);
    } catch (error: any) {
      console.error('[SystemAgent] Error deleting storage:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:store-credential', async (_, service: string, account: string, password: string) => {
    try {
      await storage.storeCredential(service, account, password);
      return true;
    } catch (error: any) {
      console.error('[SystemAgent] Error storing credential:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:get-credential', async (_, service: string, account: string) => {
    try {
      return await storage.getCredential(service, account);
    } catch (error: any) {
      console.error('[SystemAgent] Error getting credential:', error);
      return null;
    }
  });

  ipcMain.handle('system-agent:get-audit-logs', async (_, options?: any) => {
    try {
      return await storage.getAuditLogs(options);
    } catch (error: any) {
      console.error('[SystemAgent] Error getting audit logs:', error);
      return [];
    }
  });

  ipcMain.handle('system-agent:get-storage-stats', async () => {
    try {
      return await storage.getStats();
    } catch (error: any) {
      console.error('[SystemAgent] Error getting storage stats:', error);
      return {};
    }
  });

  // ============================================================================
  // Background Task Handlers
  // ============================================================================

  ipcMain.handle('system-agent:bg-get-tasks', async () => {
    try {
      return backgroundTasks.getAllTasks().map(t => ({
        id: t.id,
        name: t.name,
        type: t.type,
        status: t.status,
        enabled: t.enabled,
        lastRun: t.lastRun,
        nextRun: t.nextRun,
        runCount: t.runCount,
        successCount: t.successCount,
        failureCount: t.failureCount
      }));
    } catch (error: any) {
      console.error('[SystemAgent] Error getting background tasks:', error);
      return [];
    }
  });

  ipcMain.handle('system-agent:bg-get-task', async (_, taskId: string) => {
    try {
      return backgroundTasks.getTask(taskId);
    } catch (error: any) {
      console.error('[SystemAgent] Error getting background task:', error);
      return null;
    }
  });

  ipcMain.handle('system-agent:bg-start-task', async (_, taskId: string) => {
    try {
      return backgroundTasks.startTask(taskId);
    } catch (error: any) {
      console.error('[SystemAgent] Error starting background task:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:bg-stop-task', async (_, taskId: string) => {
    try {
      return backgroundTasks.stopTask(taskId);
    } catch (error: any) {
      console.error('[SystemAgent] Error stopping background task:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:bg-pause-task', async (_, taskId: string) => {
    try {
      return backgroundTasks.pauseTask(taskId);
    } catch (error: any) {
      console.error('[SystemAgent] Error pausing background task:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:bg-resume-task', async (_, taskId: string) => {
    try {
      return backgroundTasks.resumeTask(taskId);
    } catch (error: any) {
      console.error('[SystemAgent] Error resuming background task:', error);
      return false;
    }
  });

  ipcMain.handle('system-agent:bg-get-system-state', async () => {
    try {
      return backgroundTasks.getSystemState();
    } catch (error: any) {
      console.error('[SystemAgent] Error getting system state:', error);
      return {};
    }
  });

  // ============================================================================
  // Event Forwarding Setup
  // ============================================================================

  // Forward dangerous command events to renderer
  executor.on('dangerous-command', (data) => {
    mainWindow.webContents.send('system-agent:dangerous-command', data);
  });

  // Forward background task events
  backgroundTasks.on('task-completed', (result) => {
    mainWindow.webContents.send('system-agent:task-completed', result);
  });

  backgroundTasks.on('task-error', (result) => {
    mainWindow.webContents.send('system-agent:task-error', result);
  });

  backgroundTasks.on('system-suspend', () => {
    mainWindow.webContents.send('system-agent:system-suspend');
  });

  backgroundTasks.on('system-resume', () => {
    mainWindow.webContents.send('system-agent:system-resume');
  });

  console.log('[SystemAgent] IPC handlers registered');
}
