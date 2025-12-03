/**
 * Auto Updater Module
 * 
 * This module has been replaced by the more robust AutoUpdateManager.
 * This file is kept for backward compatibility and delegates to the new manager.
 * 
 * @see AutoUpdateManager.ts for the full implementation
 */

import { BrowserWindow } from "electron"
import { initAutoUpdateManager } from "./AutoUpdateManager"

/**
 * Initialize the auto updater system
 * This is called from main.ts after the window is created
 */
export function initAutoUpdater() {
  // Get the main window
  const mainWindow = BrowserWindow.getAllWindows()[0]
  
  if (mainWindow) {
    // Initialize the new AutoUpdateManager
    initAutoUpdateManager(mainWindow)
    console.log('[AutoUpdater] Initialized via AutoUpdateManager')
  } else {
    console.warn('[AutoUpdater] No main window found, update manager not initialized')
  }
}
