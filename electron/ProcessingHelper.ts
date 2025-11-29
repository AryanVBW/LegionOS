// ProcessingHelper.ts - Optimized for instant screen capture and processing

import fs from "node:fs"
import { ScreenshotHelper } from "./ScreenshotHelper"
import { AppState } from "./main"
import dotenv from "dotenv"
import {
  debugSolutionResponses,
  extractProblemInfo,
  generateSolutionResponses
} from "./handlers/problemHandler"
import axios from "axios"

dotenv.config()

const isDev = process.env.NODE_ENV === "development"

export class ProcessingHelper {
  private appState: AppState
  private screenshotHelper: ScreenshotHelper

  // AbortControllers for API requests
  private currentProcessingAbortController: AbortController | null = null
  private currentExtraProcessingAbortController: AbortController | null = null

  constructor(appState: AppState) {
    this.appState = appState
    this.screenshotHelper = appState.getScreenshotHelper()
  }

  // New optimized method for instant capture and processing
  public async captureAndProcessInstantly(): Promise<void> {
    const mainWindow = this.appState.getMainWindow()
    if (!mainWindow) return

    try {
      // Step 1: Capture current screen instantly
      console.log("Capturing current screen...")
      const screenshot = await this.screenshotHelper.captureAndProcess(
        () => this.appState.hideMainWindow(),
        () => this.appState.showMainWindow()
      )

      // Step 2: Process the captured screenshot immediately
      console.log("Processing captured screenshot...")
      mainWindow.webContents.send(this.appState.PROCESSING_EVENTS.INITIAL_START)

      // Initialize AbortController
      this.currentProcessingAbortController = new AbortController()
      const { signal } = this.currentProcessingAbortController

      // Convert to format expected by processing
      const screenshotData = {
        id: screenshot.id,
        preview: await this.screenshotHelper.getImagePreview(screenshot.buffer),
        data: screenshot.buffer.toString("base64")
      }

      const result = await this.processScreenshotInstantly(screenshotData, signal)

      if (!result.success) {
        if (result.error?.includes("API Key out of credits")) {
          mainWindow.webContents.send(
            this.appState.PROCESSING_EVENTS.API_KEY_OUT_OF_CREDITS
          )
        } else {
          mainWindow.webContents.send(
            this.appState.PROCESSING_EVENTS.INITIAL_SOLUTION_ERROR,
            result.error
          )
        }
      }
    } catch (error: any) {
      console.error("Error in instant capture and processing:", error)
      if (axios.isCancel(error)) {
        mainWindow.webContents.send(
          this.appState.PROCESSING_EVENTS.INITIAL_SOLUTION_ERROR,
          "Processing was canceled by the user."
        )
      } else {
        mainWindow.webContents.send(
          this.appState.PROCESSING_EVENTS.INITIAL_SOLUTION_ERROR,
          error.message || "An error occurred during processing"
        )
      }
    } finally {
      this.currentProcessingAbortController = null
    }
  }

  // Optimized processing method for single screenshot
  private async processScreenshotInstantly(
    screenshot: { id: string; data: string; preview: string },
    signal: AbortSignal
  ) {
    try {
      const mainWindow = this.appState.getMainWindow()
      let problemInfo

      // Extract problem info from the single screenshot
      console.log("Extracting problem information...")
      try {
        problemInfo = await extractProblemInfo([screenshot.data])

        // Store problem info in AppState
        this.appState.setProblemInfo(problemInfo)

        // Send problem extracted event
        if (mainWindow) {
          mainWindow.webContents.send(
            this.appState.PROCESSING_EVENTS.PROBLEM_EXTRACTED,
            problemInfo
          )
        }

        // For MCQ/Question detection, provide immediate answer
        if (problemInfo.has_question && problemInfo.answer) {
          console.log("Question detected, providing immediate answer...")
          
          // Create a quick response for the question
          const quickResponse = {
            thoughts: [
              "I can see this is a question that needs an immediate answer.",
              "Let me analyze the content and provide the correct response.",
              "I'm confident in my analysis and ready to provide the answer."
            ],
            answer: problemInfo.answer,
            explanation: problemInfo.explanation,
            confidence: problemInfo.confidence,
            key_concepts: problemInfo.key_concepts || [],
            content_type: problemInfo.content_type
          }

          // Send immediate answer
          if (mainWindow) {
            mainWindow.webContents.send(
              this.appState.PROCESSING_EVENTS.SOLUTION_SUCCESS,
              quickResponse
            )
          }

          return { success: true, data: quickResponse }
        }

      } catch (error: any) {
        console.error('Error in problem extraction:', error)
        
        if (error.message?.includes("API Key out of credits")) {
          throw new Error(error.message)
        }
        
        if (error.message?.includes("Invalid API Key")) {
          throw new Error('Invalid API Key. Please check your OpenAI API key in Settings.')
        }
        
        if (error.message?.includes("Bad Request") || error.message?.includes("400")) {
          throw new Error('Invalid request format. Please try again with a clearer image or check your AI settings.')
        }
        
        if (error.message?.includes("No image data") || error.message?.includes("Invalid image")) {
          throw new Error('Screenshot capture failed. Please try again.')
        }
        
        throw error
      }

      // If it's a coding problem, generate solution
      if (problemInfo.content_type === "coding_problem") {
        console.log("Generating coding solution...")
        if (mainWindow) {
          const solutionsResult = await this.generateSolutionsHelper(signal)
          if (solutionsResult.success) {
            mainWindow.webContents.send(
              this.appState.PROCESSING_EVENTS.SOLUTION_SUCCESS,
              solutionsResult.data
            )
          } else {
            throw new Error(
              solutionsResult.error || "Failed to generate solutions"
            )
          }
        }
      }

      return { success: true, data: problemInfo }
    } catch (error: any) {
      console.error("Error in instant processing:", error)
      return { success: false, error: error.message }
    }
  }

  // Legacy method for backward compatibility
  public async processScreenshots(): Promise<void> {
    const mainWindow = this.appState.getMainWindow()
    if (!mainWindow) return

    const view = this.appState.getView()

    if (view === "queue") {
      const screenshotQueue = this.screenshotHelper.getScreenshotQueue()
      if (screenshotQueue.length === 0) {
        // No screenshots in queue, capture current screen and process
        console.log("No screenshots in queue, capturing current screen...")
        await this.captureAndProcessInstantly()
        return
      }

      mainWindow.webContents.send(this.appState.PROCESSING_EVENTS.INITIAL_START)

      // Initialize AbortController
      this.currentProcessingAbortController = new AbortController()
      const { signal } = this.currentProcessingAbortController

      try {
        const screenshots = await Promise.all(
          screenshotQueue.map(async (screenshot) => ({
            id: screenshot.id,
            preview: await this.screenshotHelper.getImagePreview(
              screenshot.buffer
            ),
            data: screenshot.buffer.toString("base64")
          }))
        )

        const result = await this.processScreenshotsHelper(screenshots, signal)

        if (!result.success) {
          if (result.error?.includes("API Key out of credits")) {
            mainWindow.webContents.send(
              this.appState.PROCESSING_EVENTS.API_KEY_OUT_OF_CREDITS
            )
          } else {
            mainWindow.webContents.send(
              this.appState.PROCESSING_EVENTS.INITIAL_SOLUTION_ERROR,
              result.error
            )
          }
        }
      } catch (error: any) {
        if (axios.isCancel(error)) {
          mainWindow.webContents.send(
            this.appState.PROCESSING_EVENTS.INITIAL_SOLUTION_ERROR,
            "Processing was canceled by the user."
          )
        } else {
          mainWindow.webContents.send(
            this.appState.PROCESSING_EVENTS.INITIAL_SOLUTION_ERROR,
            error.message
          )
        }
      } finally {
        this.currentProcessingAbortController = null
      }
    }
  }

  private async processScreenshotsHelper(
    screenshots: Array<{ id: string; data: string; preview: string }>,
    signal: AbortSignal
  ) {
    try {
      const imageDataList = screenshots.map((screenshot) => screenshot.data)
      const mainWindow = this.appState.getMainWindow()
      let problemInfo

      // First function call - extract problem info
      try {
        problemInfo = await extractProblemInfo(imageDataList)

        // Store problem info in AppState
        this.appState.setProblemInfo(problemInfo)

        // Send first success event
        if (mainWindow) {
          mainWindow.webContents.send(
            this.appState.PROCESSING_EVENTS.PROBLEM_EXTRACTED,
            problemInfo
          )
        }

        // For MCQ/Question detection, provide immediate answer
        if (problemInfo.has_question && problemInfo.answer) {
          console.log("Question detected in legacy processing, providing immediate answer...")
          
          const quickResponse = {
            thoughts: [
              "I can see this is a question that needs an immediate answer.",
              "Let me analyze the content and provide the correct response.",  
              "I'm confident in my analysis and ready to provide the answer."
            ],
            answer: problemInfo.answer,
            explanation: problemInfo.explanation,
            confidence: problemInfo.confidence,
            key_concepts: problemInfo.key_concepts || [],
            content_type: problemInfo.content_type
          }

          // Send immediate answer
          if (mainWindow) {
            mainWindow.webContents.send(
              this.appState.PROCESSING_EVENTS.SOLUTION_SUCCESS,
              quickResponse
            )
          }

          return { success: true, data: quickResponse }
        }

      } catch (error: any) {
        console.error('Error in problem extraction:', error)
        
        if (error.message?.includes("API Key out of credits")) {
          throw new Error(error.message)
        }
        
        if (error.message?.includes("Invalid API Key")) {
          throw new Error('Invalid API Key. Please check your OpenAI API key in Settings.')
        }
        
        if (error.message?.includes("Bad Request") || error.message?.includes("400")) {
          throw new Error('Invalid request format. Please try again with a clearer image or check your AI settings.')
        }
        
        if (error.message?.includes("No image data") || error.message?.includes("Invalid image")) {
          throw new Error('Screenshot capture failed. Please try again.')
        }
        
        throw error
      }

      // Second function call - generate solutions (for coding problems)
      if (mainWindow && problemInfo.content_type === "coding_problem") {
        const solutionsResult = await this.generateSolutionsHelper(signal)
        if (solutionsResult.success) {
          mainWindow.webContents.send(
            this.appState.PROCESSING_EVENTS.SOLUTION_SUCCESS,
            solutionsResult.data
          )
        } else {
          throw new Error(
            solutionsResult.error || "Failed to generate solutions"
          )
        }
      }

      return { success: true, data: problemInfo }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  }

  private async generateSolutionsHelper(signal: AbortSignal) {
    try {
      const problemInfo = this.appState.getProblemInfo()
      if (!problemInfo) {
        throw new Error("No problem info available")
      }

      // Use the generateSolutionResponses function
      const solutions = await generateSolutionResponses(problemInfo)

      if (!solutions) {
        throw new Error("No solutions received")
      }

      return { success: true, data: solutions }
    } catch (error: any) {
      const mainWindow = this.appState.getMainWindow()

      // Check if error message indicates API key out of credits
      if (error.message?.includes("API Key out of credits")) {
        if (mainWindow) {
          mainWindow.webContents.send(
            this.appState.PROCESSING_EVENTS.API_KEY_OUT_OF_CREDITS
          )
        }
        return { success: false, error: error.message }
      }

      return { success: false, error: error.message }
    }
  }

  private async processExtraScreenshotsHelper(
    screenshots: Array<{ id: string; data: string; preview: string }>,
    signal: AbortSignal
  ) {
    try {
      const imageDataList = screenshots.map((screenshot) => screenshot.data)

      const problemInfo = this.appState.getProblemInfo()
      if (!problemInfo) {
        throw new Error("No problem info available")
      }

      // Use the debugSolutionResponses function
      const debugSolutions = await debugSolutionResponses(
        imageDataList,
        problemInfo
      )

      if (!debugSolutions) {
        throw new Error("No debug solutions received")
      }

      return { success: true, data: debugSolutions }
    } catch (error: any) {
      const mainWindow = this.appState.getMainWindow()

      // Check if error message indicates API key out of credits
      if (error.message?.includes("API Key out of credits")) {
        if (mainWindow) {
          mainWindow.webContents.send(
            this.appState.PROCESSING_EVENTS.API_KEY_OUT_OF_CREDITS
          )
        }
        return { success: false, error: error.message }
      }

      return { success: false, error: error.message }
    }
  }

  public cancelOngoingRequests(): void {
    let wasCancelled = false

    if (this.currentProcessingAbortController) {
      this.currentProcessingAbortController.abort()
      this.currentProcessingAbortController = null
      wasCancelled = true
    }

    if (this.currentExtraProcessingAbortController) {
      this.currentExtraProcessingAbortController.abort()
      this.currentExtraProcessingAbortController = null
      wasCancelled = true
    }

    // Reset hasDebugged flag
    this.appState.setHasDebugged(false)

    const mainWindow = this.appState.getMainWindow()
    if (wasCancelled && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(
        this.appState.PROCESSING_EVENTS.INITIAL_SOLUTION_ERROR,
        "Processing was canceled by the user."
      )
    }
  }
}