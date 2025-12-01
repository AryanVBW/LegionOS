// electron/WindowHelper.ts

import { BrowserWindow, screen } from "electron"
import { AppState } from "main"
import path from "node:path"

const isDev = process.env.NODE_ENV === "development"

const startUrl = isDev
  ? "http://localhost:5173"
  : `file://${path.join(__dirname, "../dist/index.html")}`

export class WindowHelper {
  private mainWindow: BrowserWindow | null = null
  private isWindowVisible: boolean = false
  private windowPosition: { x: number; y: number } | null = null
  private windowSize: { width: number; height: number } | null = null
  private appState: AppState

  // Initialize with explicit number type and 0 value
  private screenWidth: number = 0
  private screenHeight: number = 0
  private step: number = 0
  private currentX: number = 0
  private currentY: number = 0

  // Add this property to track focus
  private wasFocused: boolean = false
  
  // Ghost mode state (content protection)
  private ghostModeEnabled: boolean = true

  constructor(appState: AppState) {
    this.appState = appState
  }

  public setWindowDimensions(width: number, height: number): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return

    // Get current window position
    const [currentX, currentY] = this.mainWindow.getPosition()

    // Get screen dimensions
    const primaryDisplay = screen.getPrimaryDisplay()
    const workArea = primaryDisplay.workAreaSize

    // Allow more flexible width - up to 90% of screen width
    const maxAllowedWidth = Math.floor(workArea.width * 0.9)
    const maxAllowedHeight = Math.floor(workArea.height * 0.95)

    // Ensure dimensions don't exceed max allowed and add some padding
    const newWidth = Math.min(width + 40, maxAllowedWidth)
    const newHeight = Math.min(Math.ceil(height + 20), maxAllowedHeight)

    // Center the window horizontally if it would go off screen
    const maxX = workArea.width - newWidth
    const newX = Math.min(Math.max(currentX, 0), maxX)

    // Ensure window doesn't go off the bottom of the screen
    const maxY = workArea.height - newHeight
    const newY = Math.min(Math.max(currentY, 0), maxY)

    // Update window bounds
    this.mainWindow.setBounds({
      x: newX,
      y: newY,
      width: newWidth,
      height: newHeight
    })

    // Update internal state
    this.windowPosition = { x: newX, y: newY }
    this.windowSize = { width: newWidth, height: newHeight }
    this.currentX = newX
    this.currentY = newY
  }

  public createWindow(): void {
    if (this.mainWindow !== null) return

    const primaryDisplay = screen.getPrimaryDisplay()
    const workArea = primaryDisplay.workAreaSize
    this.screenWidth = workArea.width
    this.screenHeight = workArea.height

    this.step = Math.floor(this.screenWidth / 10) // 10 steps
    this.currentX = 0 // Start at the left

    const windowSettings: Electron.BrowserWindowConstructorOptions = {
      width: Math.floor(workArea.width * 0.6), // Start with 60% of screen width
      height: Math.floor(workArea.height * 0.8), // Start with 80% of screen height
      minWidth: 400,
      minHeight: 300,
      maxWidth: Math.floor(workArea.width * 0.9), // Allow up to 90% of screen width
      maxHeight: Math.floor(workArea.height * 0.95), // Allow up to 95% of screen height
      x: this.currentX,
      y: 0,
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: true,
        preload: path.join(__dirname, "preload.js")
      },
      show: true,
      frame: false,
      transparent: true,
      fullscreenable: false,
      hasShadow: false,
      backgroundColor: "#00000000",
      focusable: true,
      alwaysOnTop: true,
      resizable: true, // Allow resizing
      // Enable click-through by default - interactive elements will handle their own clicks
      skipTaskbar: true,
      // Explicitly set type to avoid textured deprecation warning
      type: process.platform === 'darwin' ? 'panel' : undefined
    }

    this.mainWindow = new BrowserWindow(windowSettings)
    // this.mainWindow.webContents.openDevTools()
    this.mainWindow.setContentProtection(true)
    this.mainWindow.setHiddenInMissionControl(true)
    
    // Enable click-through by default
    this.setClickThrough(true)

    if (process.platform === "darwin") {
      this.mainWindow.setVisibleOnAllWorkspaces(true, {
        visibleOnFullScreen: true
      })
      // Fix the deprecated textured window type by using floating level
      // instead of textured type (which is the default on macOS)
      this.mainWindow.setAlwaysOnTop(true, "floating")
      
      // Remove the textured window type property which is causing the deprecation warning
      if (this.mainWindow.setWindowButtonVisibility) {
        // This is a macOS-specific method
        this.mainWindow.setWindowButtonVisibility(false)
      }
    }

    this.mainWindow.loadURL(startUrl).catch((err) => {
      console.error("Failed to load URL:", err)
    })

    const bounds = this.mainWindow.getBounds()
    this.windowPosition = { x: bounds.x, y: bounds.y }
    this.windowSize = { width: bounds.width, height: bounds.height }
    this.currentX = bounds.x
    this.currentY = bounds.y

    this.setupWindowListeners()
    this.isWindowVisible = true
  }

  private setupWindowListeners(): void {
    if (!this.mainWindow) return

    this.mainWindow.on("move", () => {
      if (this.mainWindow) {
        const bounds = this.mainWindow.getBounds()
        this.windowPosition = { x: bounds.x, y: bounds.y }
        this.currentX = bounds.x
        this.currentY = bounds.y
      }
    })

    this.mainWindow.on("resize", () => {
      if (this.mainWindow) {
        const bounds = this.mainWindow.getBounds()
        this.windowSize = { width: bounds.width, height: bounds.height }
      }
    })

    this.mainWindow.on("closed", () => {
      this.mainWindow = null
      this.isWindowVisible = false
      this.windowPosition = null
      this.windowSize = null
    })
  }

  public getMainWindow(): BrowserWindow | null {
    return this.mainWindow
  }

  public isVisible(): boolean {
    return this.isWindowVisible
  }

  public hideMainWindow(): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) {
      console.warn("Main window does not exist or is destroyed.")
      return
    }

    // Store focus state before hiding
    this.wasFocused = this.mainWindow.isFocused()

    const bounds = this.mainWindow.getBounds()
    this.windowPosition = { x: bounds.x, y: bounds.y }
    this.windowSize = { width: bounds.width, height: bounds.height }
    this.mainWindow.hide()
    this.isWindowVisible = false
  }

  public showMainWindow(): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) {
      console.warn("Main window does not exist or is destroyed.")
      return
    }

    const focusedWindow = BrowserWindow.getFocusedWindow()

    if (this.windowPosition && this.windowSize) {
      this.mainWindow.setBounds({
        x: this.windowPosition.x,
        y: this.windowPosition.y,
        width: this.windowSize.width,
        height: this.windowSize.height
      })
    }

    this.mainWindow.showInactive()

    if (focusedWindow && !focusedWindow.isDestroyed()) {
      focusedWindow.focus()
    }

    this.isWindowVisible = true
  }

  public toggleMainWindow(): void {
    if (this.isWindowVisible) {
      this.hideMainWindow()
    } else {
      this.showMainWindow()
    }
  }

  // New methods for window movement
  public moveWindowRight(): void {
    if (!this.mainWindow) return

    const windowWidth = this.windowSize?.width || 0
    const halfWidth = windowWidth / 2

    // Ensure currentX and currentY are numbers
    this.currentX = Number(this.currentX) || 0
    this.currentY = Number(this.currentY) || 0

    this.currentX = Math.min(
      this.screenWidth - halfWidth,
      this.currentX + this.step
    )
    this.mainWindow.setPosition(
      Math.round(this.currentX),
      Math.round(this.currentY)
    )
  }

  public moveWindowLeft(): void {
    if (!this.mainWindow) return

    const windowWidth = this.windowSize?.width || 0
    const halfWidth = windowWidth / 2

    // Ensure currentX and currentY are numbers
    this.currentX = Number(this.currentX) || 0
    this.currentY = Number(this.currentY) || 0

    this.currentX = Math.max(-halfWidth, this.currentX - this.step)
    this.mainWindow.setPosition(
      Math.round(this.currentX),
      Math.round(this.currentY)
    )
  }

  public moveWindowDown(): void {
    if (!this.mainWindow) return

    const windowHeight = this.windowSize?.height || 0
    const halfHeight = windowHeight / 2

    // Ensure currentX and currentY are numbers
    this.currentX = Number(this.currentX) || 0
    this.currentY = Number(this.currentY) || 0

    this.currentY = Math.min(
      this.screenHeight - halfHeight,
      this.currentY + this.step
    )
    this.mainWindow.setPosition(
      Math.round(this.currentX),
      Math.round(this.currentY)
    )
  }

  public moveWindowUp(): void {
    if (!this.mainWindow) return

    const windowHeight = this.windowSize?.height || 0
    const halfHeight = windowHeight / 2

    // Ensure currentX and currentY are numbers
    this.currentX = Number(this.currentX) || 0
    this.currentY = Number(this.currentY) || 0

    this.currentY = Math.max(-halfHeight, this.currentY - this.step)
    this.mainWindow.setPosition(
      Math.round(this.currentX),
      Math.round(this.currentY)
    )
  }

  // Click-through control methods
  public setClickThrough(enable: boolean): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return
    
    this.mainWindow.setIgnoreMouseEvents(enable, { forward: true })
  }

  public enableClickThrough(): void {
    this.setClickThrough(true)
  }

  public disableClickThrough(): void {
    this.setClickThrough(false)
  }

  // Ghost mode (content protection) methods
  // Ghost Mode ON: invisible to screen capture + click-through enabled
  // Ghost Mode OFF (Visible): visible to screen capture + solid window (no click-through)
  public setGhostMode(enable: boolean): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return
    
    this.mainWindow.setContentProtection(enable)
    this.ghostModeEnabled = enable
    
    // In Ghost Mode, enable click-through by default (will be temporarily disabled on interactive elements)
    // In Visible Mode, disable click-through completely (solid window)
    if (enable) {
      // Ghost Mode: enable click-through
      this.mainWindow.setIgnoreMouseEvents(true, { forward: true })
    } else {
      // Visible Mode: disable click-through (solid window)
      this.mainWindow.setIgnoreMouseEvents(false)
    }
  }

  public toggleGhostMode(): boolean {
    this.setGhostMode(!this.ghostModeEnabled)
    return this.ghostModeEnabled
  }

  public isGhostModeEnabled(): boolean {
    return this.ghostModeEnabled
  }
}
