// electron/ConsoleWindowManager.ts
// Manages separate windows for PowerHub Console and System Console

import { BrowserWindow, screen, ipcMain } from "electron"
import path from "node:path"

const isDev = process.env.NODE_ENV === "development"

const startUrl = isDev
  ? "http://localhost:5173"
  : `file://${path.join(__dirname, "../dist/index.html")}`

export type ConsoleType = 'mcp' | 'terminal'

interface ConsoleWindowState {
  window: BrowserWindow | null
  position: { x: number; y: number }
  size: { width: number; height: number }
  isVisible: boolean
}

export class ConsoleWindowManager {
  private mcpConsole: ConsoleWindowState = {
    window: null,
    position: { x: 100, y: 100 },
    size: { width: 360, height: 320 },
    isVisible: false
  }

  private terminalConsole: ConsoleWindowState = {
    window: null,
    position: { x: 150, y: 150 },
    size: { width: 400, height: 340 },
    isVisible: false
  }

  private mainWindow: BrowserWindow | null = null
  
  // Track ghost mode state to apply to console windows
  private ghostModeEnabled: boolean = false

  constructor() {
    this.setupIpcHandlers()
  }

  public setMainWindow(mainWindow: BrowserWindow | null): void {
    this.mainWindow = mainWindow
  }

  private getConsoleState(type: ConsoleType): ConsoleWindowState {
    return type === 'mcp' ? this.mcpConsole : this.terminalConsole
  }

  private createConsoleWindow(type: ConsoleType): BrowserWindow {
    const state = this.getConsoleState(type)
    const primaryDisplay = screen.getPrimaryDisplay()
    const workArea = primaryDisplay.workAreaSize

    // Position console windows relative to screen
    const defaultX = type === 'mcp' ? workArea.width - 400 : workArea.width - 450
    const defaultY = type === 'mcp' ? 100 : 200

    const windowSettings: Electron.BrowserWindowConstructorOptions = {
      width: state.size.width,
      height: state.size.height,
      minWidth: 280,
      minHeight: 200,
      maxWidth: 600,
      maxHeight: 500,
      x: state.position.x || defaultX,
      y: state.position.y || defaultY,
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: true,
        preload: path.join(__dirname, "preload.js")
      },
      show: false,
      frame: false,
      transparent: true,
      fullscreenable: false,
      hasShadow: true,
      backgroundColor: "#00000000",
      focusable: true,
      alwaysOnTop: true,
      resizable: true,
      skipTaskbar: true,
      parent: this.mainWindow || undefined,
      modal: false,
      title: type === 'mcp' ? 'PowerHub Console' : 'System Console',
      type: process.platform === 'darwin' ? 'panel' : undefined
    }

    const window = new BrowserWindow(windowSettings)

    // Load the app with a hash route for the console type
    const consoleUrl = `${startUrl}#/console/${type}`
    window.loadURL(consoleUrl).catch((err) => {
      console.error(`Failed to load ${type} console URL:`, err)
    })

    // Set up window listeners
    window.on("move", () => {
      const bounds = window.getBounds()
      state.position = { x: bounds.x, y: bounds.y }
    })

    window.on("resize", () => {
      const bounds = window.getBounds()
      state.size = { width: bounds.width, height: bounds.height }
    })

    window.on("closed", () => {
      state.window = null
      state.isVisible = false
      // Notify main window that console was closed (check if not destroyed)
      if (this.mainWindow && !this.mainWindow.isDestroyed()) {
        this.mainWindow.webContents.send(`console-${type}-closed`)
      }
    })

    window.on("hide", () => {
      state.isVisible = false
      if (this.mainWindow && !this.mainWindow.isDestroyed()) {
        this.mainWindow.webContents.send(`console-${type}-visibility-changed`, false)
      }
    })

    window.on("show", () => {
      state.isVisible = true
      if (this.mainWindow && !this.mainWindow.isDestroyed()) {
        this.mainWindow.webContents.send(`console-${type}-visibility-changed`, true)
      }
    })

    // macOS specific settings
    if (process.platform === "darwin") {
      window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
      window.setAlwaysOnTop(true, "floating")
    }
    
    // Apply current ghost mode settings to the new console window
    this.applyGhostModeToWindow(window)

    state.window = window
    return window
  }
  
  // Apply ghost mode settings to a specific window
  private applyGhostModeToWindow(window: BrowserWindow): void {
    if (!window || window.isDestroyed()) return
    
    window.setContentProtection(this.ghostModeEnabled)
    
    // In Ghost Mode, enable click-through (will be temporarily disabled on interactive elements)
    // In Visible Mode, disable click-through (solid window)
    if (this.ghostModeEnabled) {
      window.setIgnoreMouseEvents(true, { forward: true })
    } else {
      window.setIgnoreMouseEvents(false)
    }
  }
  
  // Sync ghost mode across all console windows
  public setGhostMode(enable: boolean): void {
    this.ghostModeEnabled = enable
    
    // Apply to MCP console window if it exists
    if (this.mcpConsole.window && !this.mcpConsole.window.isDestroyed()) {
      this.applyGhostModeToWindow(this.mcpConsole.window)
    }
    
    // Apply to Terminal console window if it exists
    if (this.terminalConsole.window && !this.terminalConsole.window.isDestroyed()) {
      this.applyGhostModeToWindow(this.terminalConsole.window)
    }
  }
  
  public isGhostModeEnabled(): boolean {
    return this.ghostModeEnabled
  }

  public openConsole(type: ConsoleType): void {
    const state = this.getConsoleState(type)

    if (state.window && !state.window.isDestroyed()) {
      // Window exists, just show it
      state.window.show()
      state.window.focus()
    } else {
      // Create new window
      const window = this.createConsoleWindow(type)
      window.once('ready-to-show', () => {
        window.show()
      })
    }
    state.isVisible = true
  }

  public closeConsole(type: ConsoleType): void {
    const state = this.getConsoleState(type)

    if (state.window && !state.window.isDestroyed()) {
      state.window.hide()
    }
    state.isVisible = false
  }

  public toggleConsole(type: ConsoleType): boolean {
    const state = this.getConsoleState(type)

    if (state.isVisible) {
      this.closeConsole(type)
      return false
    } else {
      this.openConsole(type)
      return true
    }
  }

  public isConsoleVisible(type: ConsoleType): boolean {
    return this.getConsoleState(type).isVisible
  }

  public getConsoleWindow(type: ConsoleType): BrowserWindow | null {
    return this.getConsoleState(type).window
  }

  // Send data to console windows
  public sendToConsole(type: ConsoleType, channel: string, ...args: any[]): void {
    const state = this.getConsoleState(type)
    if (state.window && !state.window.isDestroyed()) {
      state.window.webContents.send(channel, ...args)
    }
  }

  // Send MCP logs to MCP console
  public sendMCPLog(log: any): void {
    this.sendToConsole('mcp', 'mcp-log', log)
    // Also send to main window for inline display (check if not destroyed)
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('mcp-log', log)
    }
  }

  // Send terminal logs to terminal console
  public sendTerminalLog(log: any): void {
    this.sendToConsole('terminal', 'terminal-log', log)
    // Also send to main window for inline display (check if not destroyed)
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('terminal-log', log)
    }
  }

  // Clean up all console windows
  public cleanup(): void {
    if (this.mcpConsole.window && !this.mcpConsole.window.isDestroyed()) {
      this.mcpConsole.window.destroy()
    }
    if (this.terminalConsole.window && !this.terminalConsole.window.isDestroyed()) {
      this.terminalConsole.window.destroy()
    }
    this.mcpConsole.window = null
    this.terminalConsole.window = null
  }

  private setupIpcHandlers(): void {
    // Open/close/toggle console windows
    ipcMain.handle("console-open", async (_event, type: ConsoleType) => {
      this.openConsole(type)
      return { success: true }
    })

    ipcMain.handle("console-close", async (_event, type: ConsoleType) => {
      this.closeConsole(type)
      return { success: true }
    })

    ipcMain.handle("console-toggle", async (_event, type: ConsoleType) => {
      const isVisible = this.toggleConsole(type)
      return { success: true, isVisible }
    })

    ipcMain.handle("console-is-visible", async (_event, type: ConsoleType) => {
      return this.isConsoleVisible(type)
    })

    // Send data to console windows
    ipcMain.handle("console-send-mcp-logs", async (_event, logs: any[]) => {
      logs.forEach(log => this.sendMCPLog(log))
      return { success: true }
    })

    ipcMain.handle("console-send-terminal-logs", async (_event, logs: any[]) => {
      logs.forEach(log => this.sendTerminalLog(log))
      return { success: true }
    })

    // Clear console logs
    ipcMain.handle("console-clear-mcp", async () => {
      this.sendToConsole('mcp', 'mcp-clear-logs')
      return { success: true }
    })

    ipcMain.handle("console-clear-terminal", async () => {
      this.sendToConsole('terminal', 'terminal-clear-logs')
      return { success: true }
    })

    // Get console state
    ipcMain.handle("console-get-state", async (_event, type: ConsoleType) => {
      const state = this.getConsoleState(type)
      return {
        isVisible: state.isVisible,
        position: state.position,
        size: state.size
      }
    })
  }
}

// Singleton instance
export const consoleWindowManager = new ConsoleWindowManager()
