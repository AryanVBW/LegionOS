# Nexus-V: Project Status Report

**Date:** 2025-05-27
**Prepared by:** Cascade (AI Coding Assistant)

## 1. Introduction

This document provides a comprehensive overview of the Nexus-V application, including its features, current working status, known issues, and module-level functionality. The information is compiled based on the existing codebase and documentation.

## 2. High-Level Architecture Overview

Nexus-V is an Electron-based desktop application with a React frontend. The architecture can be broadly divided into:

*   **Main Process (Electron):** Handles core application logic, window management, inter-process communication (IPC), global shortcut registration, background tasks (screenshot capture, AI processing), and interaction with the operating system. Key files and modules reside in the `/electron` directory.
*   **Renderer Process (React + Vite):** Manages the user interface and user interactions. The primary UI code is located in the `/src` directory, utilizing React, TypeScript, and Tailwind CSS.
*   **Potentially Auxiliary Renderer Process:** A directory named `/renderer` exists with a Create React App structure. Its exact role in the current application is unclear and requires further investigation. It might be deprecated, a separate utility, or an unintegrated module.

**Key Technologies:**
*   Electron
*   React
*   TypeScript
*   Vite
*   Tailwind CSS
*   Radix UI
*   OpenAI API
*   `electron-store` for local settings

## 3. Feature List

| Feature                      | Description                                                                 | Current Working Status             | Notes                                                                 |
| :--------------------------- | :-------------------------------------------------------------------------- | :--------------------------------- | :-------------------------------------------------------------------- |
| **Invisibility**             | Undetectable window bypassing most screen capture methods.                  | Assumed Working (as per docs)      | Compatibility notes in README.md (Zoom < 6.1.6, browsers, Discord). Not invisible to Zoom >= 6.1.6, macOS native screen recording. |
| **Smart Screenshot Capture** | Capture question text and code separately for better analysis.              | Assumed Working (as per docs)      | Uses global shortcut.                                                 |
| **AI-Powered Analysis**      | Automatically extracts and analyzes coding problems from screenshots.       | Assumed Working (as per docs)      | Requires OpenAI API key.                                              |
| **Solution Generation**      | Provides detailed explanations and solutions to coding problems.            | Assumed Working (as per docs)      |                                                                       |
| **Real-time Debugging**      | AI-assisted debugging of user's code.                                       | Assumed Working (as per docs)      | Includes testing approaches, fixing errors, line-by-line explanations. |
| **Window Management**        | Freely move and position the window; toggle visibility.                     | Assumed Working (as per docs)      | Uses global shortcuts.                                                |
| **Global Commands**          | Unidentifiable global keyboard shortcuts for core actions.                  | Assumed Working (as per docs)      | Toggle Visibility, Move Window, Take Screenshot, Process, Reset View. |
| **Authentication**           | Securely handles OpenAI API key input and storage.                          | Assumed Working (as per docs)      | Uses `electron-store`.                                                |
| **Local Configuration**      | Stores user settings locally.                                               | Assumed Working (as per docs)      | Uses `electron-store`.                                                |
| **Auto-Updater**             | (Inferred from `electron-updater` dependency and `autoUpdater.ts` file) | Needs Verification                 | Functionality to be confirmed by code review.                       |

## 4. Known Bugs

*(This section will be populated based on code review, testing, or existing bug tracking systems. Currently, no bugs are explicitly listed in the provided documentation.)*

**Categorization:**
*   **Critical:**
    *   [Bug ID/Name]: [Description]
*   **High:**
    *   [Bug ID/Name]: [Description]
*   **Medium:**
    *   [Bug ID/Name]: [Description]
*   **Low:**
    *   [Bug ID/Name]: [Description]

## 5. Module-wise Functionality Details

*(This section will detail the functionality of key modules within the `electron` and `src` directories. Information will be gathered through code review.)*

### 5.1. Electron Main Process (`/electron`)

*   **`main.ts`:**
    *   **Functionality:** Serves as the central hub for the Electron main process. It initializes and manages the application's core state and orchestrates various helper modules for window management, screenshot capturing, global shortcuts, data processing, and AI chat interactions. It also handles the application lifecycle, including startup and IPC handler registration. Implements an `AppState` singleton to provide a unified access point to application state and functionalities. Initializes the auto-updater.
    *   **Key Classes/Functions:**
        *   `AppState` (Class): Singleton managing overall application state, including current view (`queue` or `solutions`), problem information, and references to helper modules. Provides methods for window manipulation, screenshot operations, queue management, and chat.
        *   `initializeApp()` (Function): Asynchronous function that sets up the `AppState` instance, initializes IPC handlers, creates the main application window, registers global shortcuts, and initializes the auto-updater.
    *   **Dependencies:** `electron` (app, BrowserWindow), `./ipcHandlers`, `./WindowHelper`, `./ScreenshotHelper`, `./shortcuts`, `./ProcessingHelper`, `./ChatHelper`, `electron-updater`, `./autoUpdater`.
*   **`ipcHandlers.ts`:**
    *   **Functionality:** Manages Inter-Process Communication (IPC) between the Electron main process and the renderer process(es). It defines handlers for various asynchronous messages sent from the UI, allowing the renderer to request actions from the main process and receive responses. This includes operations related to window management, screenshot handling, authentication, data processing, and AI interactions.
    *   **Key Functions/Handlers:**
        *   `initializeIpcHandlers(appState: AppState)`: Registers all IPC event handlers. Receives an `AppState` instance to interact with the application's core logic.
        *   `update-content-dimensions`: Adjusts main window dimensions.
        *   `delete-screenshot`: Deletes a specified screenshot file.
        *   `take-screenshot`: Captures a screenshot and returns its path and preview.
        *   `get-screenshots`: Retrieves the current list of screenshot paths and previews based on the active view (queue/solutions).
        *   `toggle-window`: Toggles the main window's visibility.
        *   `reset-queues`: Clears screenshot queues and related problem information.
        *   `set-auth-state`, `get-auth-state`, `clear-auth-state`: Manage temporary authentication state during a web-based login flow.
        *   `listen-for-auth-callback`: Sets up a custom protocol handler (`nexus-v://auth`) to receive authentication tokens from a web portal.
        *   `verify-auth-token`: Verifies an authentication token with a backend API (`http://localhost:5000/api/auth/verify-token`) and stores user data.
        *   `open-dashboard`: Opens the user's dashboard in an external browser.
        *   `logout-user`: Clears stored user data and resets chat helper.
        *   `get-problem-info`: Retrieves the currently processed problem information.
        *   `get-solution`: Fetches the AI-generated solution for the current problem.
        *   `process-screenshots`: Initiates the AI processing of screenshots in the queue.
        *   `process-debug`: Starts the AI debugging process for the provided code and problem context.
        *   `send-chat-message`: Sends a message to the AI chat and returns the response.
        *   `get-api-key`, `set-api-key`: Manage the OpenAI API key via `electron-store`.
        *   `get-view`: Returns the current active view ('queue' or 'solutions').
        *   `set-view`: Sets the active view.
        *   `get-has-debugged`: Checks if a debugging session has occurred.
        *   `set-has-debugged`: Sets the flag indicating a debugging session.
    *   **Dependencies:** `electron` (ipcMain, shell, app, protocol), `./main` (AppState), `./store`, `axios`, `url`.
*   **`ChatHelper.ts`:**
    *   **Functionality:** Manages interactions with the AI chat backend. It handles sending user messages, receiving AI responses, maintaining a local conversation history, and managing user authentication for chat services.
    *   **Key Classes/Methods:**
        *   `ChatHelper` (Class):
            *   Constructor: Initializes with a system prompt for the AI and loads user data from `electron-store`.
            *   `setUserData(userData: UserData)`: Updates the stored user data (ID, token) for API authentication.
            *   `sendMessage(userMessage: string)`: Sends the user's message to a custom backend API (`http://localhost:5000/api/chat`), including the user's ID and authentication token. Appends user and AI messages to a local, size-limited conversation history. Handles API errors gracefully.
            *   `clearChat()`: Resets the local conversation history to the initial system message.
    *   **Dependencies:** `axios` (for HTTP requests), `electron-store` (indirectly via `./store` for user data), `electron` (ipcMain, though not directly used for its primary chat logic in the snippet, it's imported).
*   **`ProcessingHelper.ts`:**
    *   **Functionality:** Orchestrates the AI-driven analysis of captured screenshots. It manages the workflow for extracting problem information from images, generating solutions, and providing debugging assistance. It interacts with `ScreenshotHelper` to get image data and `AppState` to manage state and communicate with the UI via events.
    *   **Key Classes/Methods:**
        *   `ProcessingHelper` (Class):
            *   Constructor: Initializes with `AppState` to access shared state and helper modules.
            *   `processScreenshots()`: Main public method that triggers processing. Its behavior differs based on `AppState.getView()`:
                *   If view is 'queue' (initial processing): Reads screenshots from the main queue, calls `extractProblemInfo` (via `problemHandler.ts`) to understand the problem, then `generateSolutionResponses` (via `problemHandler.ts`) for solutions. Updates UI with events like `INITIAL_START`, `PROBLEM_EXTRACTED`, `SOLUTION_SUCCESS`, or errors (`API_KEY_OUT_OF_CREDITS`, `INITIAL_SOLUTION_ERROR`). Supports cancellation.
                *   If view is 'solutions' (debugging/extra info): Reads screenshots from main and extra queues, calls `debugSolutionResponses` (via `problemHandler.ts`) for debugging. Updates UI with `DEBUG_START`, `DEBUG_SUCCESS`, or `DEBUG_ERROR`. Supports cancellation.
            *   `processScreenshotsHelper(screenshots, signal)`: Private helper for initial problem extraction and solution generation.
            *   `processExtraScreenshotsHelper(screenshots, signal)`: Private helper for the debugging/extra information flow.
            *   `generateSolutionsHelper(signal)`: Private helper to call the solution generation part of `problemHandler.ts`.
            *   `cancelCurrentProcessing()` & `cancelCurrentExtraProcessing()`: Methods to abort ongoing API requests related to screenshot processing.
    *   **Dependencies:** `fs` (for reading image files), `./ScreenshotHelper`, `./main` (AppState), `dotenv`, `./handlers/problemHandler` (for AI interaction logic: `extractProblemInfo`, `generateSolutionResponses`, `debugSolutionResponses`), `axios` (for cancellation detection).
*   **`ScreenshotHelper.ts`:**
    *   **Functionality:** Manages all aspects of screenshot capture, storage, and queueing. It supports platform-specific capture methods and maintains separate queues for initial problem screenshots and additional context screenshots.
    *   **Key Classes/Methods:**
        *   `ScreenshotHelper` (Class):
            *   Constructor: Initializes screenshot storage directories (`userData/screenshots`, `userData/extra_screenshots`) and sets the initial view context.
            *   `takeScreenshot(hideMainWindow, showMainWindow)`: Captures a full-screen screenshot. It temporarily hides/shows the app window. Uses `screencapture` on macOS and a PowerShell script on Windows. Saves the PNG to a directory based on the current `view` ('queue' or 'solutions') and adds its path to the corresponding queue (`screenshotQueue` or `extraScreenshotQueue`). Manages queue size (max 5), removing the oldest if exceeded.
            *   `getImagePreview(filepath)`: Reads a screenshot file and returns a base64 data URI for UI display.
            *   `deleteScreenshot(path)`: Deletes a screenshot file and removes it from its queue.
            *   `clearQueues()`: Deletes all stored screenshot files and clears both queues.
            *   `getScreenshotQueue()` & `getExtraScreenshotQueue()`: Return the respective screenshot path arrays.
            *   `setView(view)` & `getView()`: Manage which queue/directory is active.
            *   `captureScreenshotMac()` & `captureScreenshotWindows()`: Private platform-specific capture implementations.
    *   **Dependencies:** `path`, `fs` (for file system operations), `electron` (app path), `uuid` (for unique filenames), `child_process` (execFile), `util` (promisify).
*   **`WindowHelper.ts`:**
    *   **Functionality:** Manages the creation, appearance, visibility, and positioning of the main application window. It aims to create an overlay-style, frameless, and transparent window that can be easily moved and toggled.
    *   **Key Classes/Methods:**
        *   `WindowHelper` (Class):
            *   Constructor: Initializes with `AppState`.
            *   `createWindow()`: Creates the `BrowserWindow` instance with specific settings for transparency, framelessness, always-on-top behavior, and content protection. Loads the UI content (dev or prod URL). Sets up event listeners for move, resize, and close.
            *   `setWindowDimensions(width, height)`: Adjusts the window size. Max width is dynamically set (40% or 75% of screen based on `appState.getHasDebugged()`). Ensures window stays on screen.
            *   `hideMainWindow()`: Hides the window and stores its last position/size. Tracks if it was focused.
            *   `showMainWindow()`: Shows the window, restoring its last position/size. Attempts to restore focus.
            *   `toggleMainWindow()`: Toggles visibility.
            *   `moveWindowLeft()`, `moveWindowRight()`, `moveWindowUp()`, `moveWindowDown()`: Moves the window by a calculated step within screen boundaries.
            *   `getMainWindow()`: Returns the `BrowserWindow` instance.
            *   `isVisible()`: Returns the current visibility state.
    *   **Dependencies:** `electron` (BrowserWindow, screen), `main` (AppState, though imported as "main", likely referring to `./main.ts`), `path`.
*   **`shortcuts.ts`:**
    *   Functionality:
    *   Key Functions:
    *   Dependencies:
*   **`store.ts`:**
    *   Functionality:
    *   Key Functions:
    *   Dependencies:
*   **`autoUpdater.ts`:**
    *   Functionality:
    *   Key Functions:
    *   Dependencies:

### 5.2. Renderer Process UI (`/src`)

*   **`App.tsx`:**
    *   Functionality:
    *   Key Components:
    *   State Management:
*   **Key Components (`/src/components`)**:
    *   [Component Name]: [Description]
*   **Pages (`/src/_pages`)**:
    *   [Page Name]: [Description]

## 6. Performance Notes

*(Observations on application performance, potential bottlenecks, and optimization areas.)*

## 7. Integration Notes

*(Details on how different modules interact, and integration with external services like OpenAI.)*

## 8. Pending Improvements & Future Scope

*(Potential enhancements, refactoring opportunities, or planned features not yet implemented.)*

---
*This report is auto-generated and will be updated as more information is gathered.*
