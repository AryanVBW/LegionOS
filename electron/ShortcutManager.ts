import { globalShortcut, app } from "electron"
import { store } from "./store"
import { AppState } from "./main"

// Shortcut categories for UI organization
export type ShortcutCategory = 'primary' | 'navigation' | 'window' | 'system'

// Shortcut configuration interface
export interface ShortcutConfig {
    id: string
    name: string
    description: string
    category: ShortcutCategory
    defaultAccelerator: string
    currentAccelerator: string
    icon?: string
}

// Default shortcuts configuration
export const DEFAULT_SHORTCUTS: Record<string, Omit<ShortcutConfig, 'currentAccelerator'>> = {
    'instant-capture': {
        id: 'instant-capture',
        name: 'Instant Capture & Process',
        description: 'Capture current screen and process immediately',
        category: 'primary',
        defaultAccelerator: 'CommandOrControl+Enter',
        icon: '🚀'
    },
    'take-screenshot': {
        id: 'take-screenshot',
        name: 'Take Screenshot',
        description: 'Take a manual screenshot (legacy)',
        category: 'primary',
        defaultAccelerator: 'CommandOrControl+H',
        icon: '📸'
    },
    'toggle-visibility': {
        id: 'toggle-visibility',
        name: 'Toggle Visibility',
        description: 'Show or hide the application window',
        category: 'window',
        defaultAccelerator: 'CommandOrControl+B',
        icon: '👁️'
    },
    'toggle-chat': {
        id: 'toggle-chat',
        name: 'Toggle Chat',
        description: 'Open or close the AI chat interface',
        category: 'navigation',
        defaultAccelerator: 'CommandOrControl+C',
        icon: '💬'
    },
    'toggle-settings': {
        id: 'toggle-settings',
        name: 'Toggle Settings',
        description: 'Open or close the settings panel',
        category: 'navigation',
        defaultAccelerator: 'CommandOrControl+S',
        icon: '⚙️'
    },
    'reset-view': {
        id: 'reset-view',
        name: 'Reset View',
        description: 'Cancel requests and return to main view',
        category: 'navigation',
        defaultAccelerator: 'CommandOrControl+R',
        icon: '🔄'
    },
    'move-window-left': {
        id: 'move-window-left',
        name: 'Move Window Left',
        description: 'Move the window to the left',
        category: 'window',
        defaultAccelerator: 'CommandOrControl+Left',
        icon: '⬅️'
    },
    'move-window-right': {
        id: 'move-window-right',
        name: 'Move Window Right',
        description: 'Move the window to the right',
        category: 'window',
        defaultAccelerator: 'CommandOrControl+Right',
        icon: '➡️'
    },
    'move-window-up': {
        id: 'move-window-up',
        name: 'Move Window Up',
        description: 'Move the window up',
        category: 'window',
        defaultAccelerator: 'CommandOrControl+Up',
        icon: '⬆️'
    },
    'move-window-down': {
        id: 'move-window-down',
        name: 'Move Window Down',
        description: 'Move the window down',
        category: 'window',
        defaultAccelerator: 'CommandOrControl+Down',
        icon: '⬇️'
    },
    'quit-app': {
        id: 'quit-app',
        name: 'Quit Application',
        description: 'Close the application completely',
        category: 'system',
        defaultAccelerator: 'CommandOrControl+Q',
        icon: '❌'
    }
}

// Store key for shortcuts
const SHORTCUTS_STORE_KEY = 'keyboardShortcuts'

export class ShortcutManager {
    private appState: AppState
    private shortcuts: Map<string, ShortcutConfig> = new Map()
    private handlers: Map<string, () => void | Promise<void>> = new Map()

    constructor(appState: AppState) {
        this.appState = appState
        this.loadShortcuts()
        this.initializeHandlers()
    }

    /**
     * Load shortcuts from store, merging with defaults
     */
    private loadShortcuts(): void {
        const stored = (store as any).get(SHORTCUTS_STORE_KEY) as Record<string, string> | null

        for (const [id, config] of Object.entries(DEFAULT_SHORTCUTS)) {
            const currentAccelerator = stored?.[id] || config.defaultAccelerator
            this.shortcuts.set(id, {
                ...config,
                currentAccelerator
            })
        }
    }

    /**
     * Initialize shortcut handlers
     */
    private initializeHandlers(): void {
        // Instant capture & process
        this.handlers.set('instant-capture', async () => {
            console.log("Processing command received - capturing current screen and processing...")
            try {
                await this.appState.captureAndProcessInstantly()
            } catch (error) {
                console.error("Error in instant capture and processing:", error)
                await this.appState.processingHelper.processScreenshots()
            }
        })

        // Take screenshot (legacy)
        this.handlers.set('take-screenshot', async () => {
            const mainWindow = this.appState.getMainWindow()
            if (mainWindow) {
                console.log("Taking screenshot (legacy method)...")
                try {
                    const screenshot = await this.appState.takeScreenshot()
                    const preview = await this.appState.getImagePreview(screenshot.buffer)
                    mainWindow.webContents.send("screenshot-taken", {
                        id: screenshot.id,
                        preview
                    })
                } catch (error) {
                    console.error("Error capturing screenshot:", error)
                }
            }
        })

        // Toggle visibility
        this.handlers.set('toggle-visibility', () => {
            this.appState.toggleMainWindow()
            const mainWindow = this.appState.getMainWindow()
            if (mainWindow && !this.appState.isVisible()) {
                if (process.platform === "darwin") {
                    mainWindow.setAlwaysOnTop(true, "normal")
                    setTimeout(() => {
                        if (mainWindow && !mainWindow.isDestroyed()) {
                            mainWindow.setAlwaysOnTop(true, "floating")
                        }
                    }, 100)
                }
            }
        })

        // Toggle chat
        this.handlers.set('toggle-chat', () => {
            console.log("Command/Ctrl + C pressed. Toggling chat...")
            const mainWindow = this.appState.getMainWindow()
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send("toggle-chat")
            }
        })

        // Toggle settings
        this.handlers.set('toggle-settings', () => {
            console.log("Command/Ctrl + S pressed. Toggling settings...")
            const mainWindow = this.appState.getMainWindow()
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send("toggle-settings")
            }
        })

        // Reset view
        this.handlers.set('reset-view', () => {
            console.log("Command + R pressed. Canceling requests and resetting queues...")
            this.appState.processingHelper.cancelOngoingRequests()
            this.appState.clearQueues()
            console.log("Cleared queues.")
            this.appState.setView("queue")
            const mainWindow = this.appState.getMainWindow()
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send("reset-view")
            }
        })

        // Move window shortcuts
        this.handlers.set('move-window-left', () => {
            console.log("Command/Ctrl + Left pressed. Moving window left.")
            this.appState.moveWindowLeft()
        })

        this.handlers.set('move-window-right', () => {
            console.log("Command/Ctrl + Right pressed. Moving window right.")
            this.appState.moveWindowRight()
        })

        this.handlers.set('move-window-up', () => {
            console.log("Command/Ctrl + Up pressed. Moving window Up.")
            this.appState.moveWindowUp()
        })

        this.handlers.set('move-window-down', () => {
            console.log("Command/Ctrl + down pressed. Moving window down.")
            this.appState.moveWindowDown()
        })

        // Quit application
        this.handlers.set('quit-app', () => {
            console.log("Command/Ctrl + Q pressed. Quitting application...")
            app.quit()
        })
    }

    /**
     * Get all shortcuts with their current configuration
     */
    public getShortcuts(): ShortcutConfig[] {
        return Array.from(this.shortcuts.values())
    }

    /**
     * Get shortcuts grouped by category
     */
    public getShortcutsByCategory(): Record<ShortcutCategory, ShortcutConfig[]> {
        const grouped: Record<ShortcutCategory, ShortcutConfig[]> = {
            primary: [],
            navigation: [],
            window: [],
            system: []
        }

        for (const shortcut of this.shortcuts.values()) {
            grouped[shortcut.category].push(shortcut)
        }

        return grouped
    }

    /**
     * Save shortcuts to store and re-register them
     */
    public saveShortcuts(shortcuts: Record<string, string>): { success: boolean; error?: string } {
        try {
            // Validate all shortcuts first
            for (const [id, accelerator] of Object.entries(shortcuts)) {
                const validation = this.validateShortcut(id, accelerator)
                if (!validation.valid) {
                    return { success: false, error: validation.error }
                }
            }

            // Save to store
            (store as any).set(SHORTCUTS_STORE_KEY, shortcuts)

            // Update in-memory shortcuts
            for (const [id, accelerator] of Object.entries(shortcuts)) {
                const existing = this.shortcuts.get(id)
                if (existing) {
                    this.shortcuts.set(id, { ...existing, currentAccelerator: accelerator })
                }
            }

            // Re-register shortcuts
            this.unregisterShortcuts()
            this.registerShortcuts()

            // Notify renderer of shortcut changes
            const mainWindow = this.appState.getMainWindow()
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send("shortcuts-updated", this.getShortcuts())
            }

            return { success: true }
        } catch (error: any) {
            console.error("Error saving shortcuts:", error)
            return { success: false, error: error.message }
        }
    }

    /**
     * Reset all shortcuts to their defaults
     */
    public resetToDefaults(): { success: boolean; error?: string } {
        try {
            // Clear stored shortcuts
            (store as any).delete(SHORTCUTS_STORE_KEY)

            // Reset in-memory shortcuts
            for (const [id, config] of Object.entries(DEFAULT_SHORTCUTS)) {
                this.shortcuts.set(id, {
                    ...config,
                    currentAccelerator: config.defaultAccelerator
                })
            }

            // Re-register shortcuts
            this.unregisterShortcuts()
            this.registerShortcuts()

            // Notify renderer
            const mainWindow = this.appState.getMainWindow()
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send("shortcuts-updated", this.getShortcuts())
            }

            return { success: true }
        } catch (error: any) {
            console.error("Error resetting shortcuts:", error)
            return { success: false, error: error.message }
        }
    }

    /**
     * Validate a shortcut for conflicts
     */
    public validateShortcut(id: string, accelerator: string): { valid: boolean; error?: string; conflictWith?: string } {
        // Check if accelerator is empty
        if (!accelerator || accelerator.trim() === '') {
            return { valid: false, error: 'Shortcut cannot be empty' }
        }

        // Check for conflicts with other shortcuts
        for (const [otherId, config] of this.shortcuts.entries()) {
            if (otherId !== id && config.currentAccelerator === accelerator) {
                return {
                    valid: false,
                    error: `Conflicts with "${config.name}"`,
                    conflictWith: otherId
                }
            }
        }

        // Validate the accelerator format
        const validModifiers = ['CommandOrControl', 'Control', 'Ctrl', 'Command', 'Cmd', 'Alt', 'Option', 'Shift', 'Super', 'Meta']
        const validKeys = [
            ...Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i)), // A-Z
            ...Array.from({ length: 10 }, (_, i) => String(i)), // 0-9
            ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`), // F1-F12
            'Enter', 'Return', 'Tab', 'Backspace', 'Delete', 'Escape', 'Esc',
            'Up', 'Down', 'Left', 'Right', 'Home', 'End', 'PageUp', 'PageDown',
            'Space', 'Insert', 'PrintScreen',
            'Plus', 'Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Semicolon',
            'Quote', 'Backquote', 'Backslash', 'Comma', 'Period', 'Slash'
        ]

        const parts = accelerator.split('+')
        const key = parts[parts.length - 1]
        const modifiers = parts.slice(0, -1)

        // Check if there's at least one modifier
        if (modifiers.length === 0) {
            return { valid: false, error: 'Shortcut must include at least one modifier key (Ctrl, Cmd, Alt, Shift)' }
        }

        // Check modifiers are valid
        for (const mod of modifiers) {
            if (!validModifiers.includes(mod)) {
                return { valid: false, error: `Invalid modifier: ${mod}` }
            }
        }

        // Check key is valid
        if (!validKeys.includes(key)) {
            return { valid: false, error: `Invalid key: ${key}` }
        }

        return { valid: true }
    }

    /**
     * Register all keyboard shortcuts with Electron
     */
    public registerShortcuts(): void {
        for (const [id, config] of this.shortcuts.entries()) {
            const handler = this.handlers.get(id)
            if (handler) {
                try {
                    const registered = globalShortcut.register(config.currentAccelerator, handler)
                    if (!registered) {
                        console.warn(`Failed to register shortcut: ${id} (${config.currentAccelerator})`)
                    }
                } catch (error) {
                    console.error(`Error registering shortcut ${id}:`, error)
                }
            }
        }

        // Unregister shortcuts when quitting
        app.on("will-quit", () => {
            this.unregisterShortcuts()
        })
    }

    /**
     * Unregister all keyboard shortcuts
     */
    public unregisterShortcuts(): void {
        globalShortcut.unregisterAll()
    }

    /**
     * Format accelerator for display (convert CommandOrControl to platform-specific)
     */
    public static formatAcceleratorForDisplay(accelerator: string): string {
        const isMac = process.platform === 'darwin'

        return accelerator
            .replace(/CommandOrControl/g, isMac ? '⌘' : 'Ctrl')
            .replace(/Control/g, isMac ? '⌃' : 'Ctrl')
            .replace(/Command/g, '⌘')
            .replace(/Alt/g, isMac ? '⌥' : 'Alt')
            .replace(/Option/g, '⌥')
            .replace(/Shift/g, isMac ? '⇧' : 'Shift')
            .replace(/\+/g, ' + ')
    }
}
