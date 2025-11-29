// ScreenshotHelper.ts - Optimized for instant screen capture and processing

import path from "node:path"
import fs from "node:fs"
import { app } from "electron"
import { v4 as uuidv4 } from "uuid"
import { execFile } from "child_process"
import { promisify } from "util"

const execFileAsync = promisify(execFile)


interface Screenshot {
  id: string
  buffer: Buffer
  timestamp: number
}

// Optimized ScreenshotHelper with instant capture capabilities
export class ScreenshotHelper {
  private currentScreenshot: Screenshot | null = null // Only store current screenshot
  private isCapturing: boolean = false
  private view: "queue" = "queue"

  constructor(view: "queue" = "queue") {
    this.view = view
  }

  public getView(): "queue" {
    return this.view
  }

  public setView(view: "queue"): void {
    this.view = view
  }

  // Legacy compatibility methods - now return current screenshot or empty array
  public getScreenshotQueue(): Screenshot[] {
    return this.currentScreenshot ? [this.currentScreenshot] : []
  }

  public getExtraScreenshotQueue(): Screenshot[] {
    return this.currentScreenshot ? [this.currentScreenshot] : []
  }

  public clearQueues(): void {
    this.currentScreenshot = null
  }

  // New method for instant screen capture
  public async captureCurrentScreen(): Promise<Screenshot> {
    if (this.isCapturing) {
      throw new Error("Screenshot capture already in progress")
    }

    this.isCapturing = true
    try {
      const screenshotBuffer = await this.captureScreenshotDirect()
      const screenshot: Screenshot = {
        id: uuidv4(),
        buffer: screenshotBuffer,
        timestamp: Date.now()
      }
      
      this.currentScreenshot = screenshot
      return screenshot
    } finally {
      this.isCapturing = false
    }
  }

  // Direct screenshot capture without window hiding (optimized)
  private async captureScreenshotDirect(): Promise<Buffer> {
    return process.platform === "darwin" 
      ? this.captureScreenshotMacDirect() 
      : this.captureScreenshotWindowsDirect()
  }

  private async captureScreenshotMacDirect(): Promise<Buffer> {
    const tmpPath = path.join(app.getPath("temp"), `${uuidv4()}.png`)
    // Use silent capture without UI sounds for better performance
    await execFileAsync("screencapture", ["-x", "-t", "png", tmpPath])
    const buffer = await fs.promises.readFile(tmpPath)
    await fs.promises.unlink(tmpPath)
    return buffer
  }

  private async captureScreenshotWindowsDirect(): Promise<Buffer> {
    // Optimized PowerShell script for faster execution
    const tmpPath = path.join(app.getPath("temp"), `${uuidv4()}.png`)
    const script = `
      Add-Type -AssemblyName System.Windows.Forms
      Add-Type -AssemblyName System.Drawing
      $screen = [System.Windows.Forms.Screen]::PrimaryScreen
      $bitmap = New-Object System.Drawing.Bitmap $screen.Bounds.Width, $screen.Bounds.Height
      $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
      $graphics.CopyFromScreen($screen.Bounds.X, $screen.Bounds.Y, 0, 0, $bitmap.Size)
      $bitmap.Save('${tmpPath.replace(/\\/g, "\\\\")}', [System.Drawing.Imaging.ImageFormat]::Png)
      $graphics.Dispose()
      $bitmap.Dispose()
    `
    await execFileAsync("powershell", ["-WindowStyle", "Hidden", "-command", script])
    const buffer = await fs.promises.readFile(tmpPath)
    await fs.promises.unlink(tmpPath)
    return buffer
  }

  // Legacy method for backward compatibility - now optimized to not require window hiding
  public async takeScreenshot(
    hideMainWindow: () => void,
    showMainWindow: () => void
  ): Promise<Screenshot> {
    // For backward compatibility, but now optimized to skip hiding/showing for better performance
    console.log("Taking screenshot using legacy method - redirecting to optimized capture")
    return this.captureCurrentScreen()
  }

  // New optimized method for instant capture and processing
  public async captureAndProcess(
    hideMainWindow: () => void,
    showMainWindow: () => void
  ): Promise<Screenshot> {
    // Hide window briefly to ensure clean capture
    hideMainWindow()
    await new Promise((resolve) => setTimeout(resolve, 50)) // Reduced delay for better performance

    try {
      const screenshot = await this.captureCurrentScreen()
      return screenshot
    } catch (error) {
      console.error("Screenshot error:", error)
      throw error
    } finally {
      await new Promise((resolve) => setTimeout(resolve, 25)) // Reduced delay
      showMainWindow()
    }
  }

  public async getImagePreview(buffer: Buffer): Promise<string> {
    return `data:image/png;base64,${buffer.toString("base64")}`
  }

  public async deleteScreenshot(
    id: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // Clear current screenshot if it matches the ID
      if (this.currentScreenshot && this.currentScreenshot.id === id) {
        this.currentScreenshot = null
      }
      return { success: true }
    } catch (error: any) {
      console.error("Error deleting screenshot:", error)
      return { success: false, error: error.message }
    }
  }

  // New method to get current screenshot directly
  public getCurrentScreenshot(): Screenshot | null {
    return this.currentScreenshot
  }

  // New method for checking if capture is in progress
  public isCapturingScreenshot(): boolean {
    return this.isCapturing
  }
}