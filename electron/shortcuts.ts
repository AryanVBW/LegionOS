import { ShortcutManager } from "./ShortcutManager"
import { AppState } from "./main"

/**
 * ShortcutsHelper - Wrapper class for backward compatibility
 * 
 * This class now delegates to ShortcutManager for all shortcut operations.
 * The ShortcutManager handles:
 * - Loading/saving custom shortcuts from electron-store
 * - Conflict detection and validation
 * - Dynamic registration/unregistration of shortcuts
 */
export class ShortcutsHelper {
  private shortcutManager: ShortcutManager

  constructor(appState: AppState) {
    this.shortcutManager = new ShortcutManager(appState)
  }

  /**
   * Register all global shortcuts
   * Delegates to ShortcutManager which reads from store
   */
  public registerGlobalShortcuts(): void {
    this.shortcutManager.registerShortcuts()
  }

  /**
   * Get the underlying ShortcutManager instance
   * Used by IPC handlers to access shortcut management functionality
   */
  public getManager(): ShortcutManager {
    return this.shortcutManager
  }
}
