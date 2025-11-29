# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Nexus-V is an invisible desktop application designed to help users pass technical interviews. Built with Electron, React, and TypeScript, it provides AI-powered analysis of coding problems captured via screenshots, generates solutions, and offers debugging assistance while remaining undetectable by most screen capture methods.

## Development Commands

### Development Setup
```bash
# Install dependencies
npm install

# Development with hot reload (React + Electron)
npm run app:dev

# Development server only (React)
npm run dev

# Electron development (compile TypeScript then start)
npm run electron:dev
```

### Building and Distribution
```bash
# Build for production
npm run app:build

# Build unsigned version
npm run app:build:unsigned

# Clean build directories
npm run clean

# Watch TypeScript compilation
npm run watch
```

### Testing
The project does not have automated tests configured. Testing is done manually through the application interface.

## Architecture Overview

### Core Architecture Pattern
The application follows a **Singleton-based State Management** pattern with centralized control through `AppState`:

- **AppState Singleton** (`electron/main.ts`): Central state manager coordinating all application components
- **Helper Classes**: Specialized classes for different concerns (WindowHelper, ScreenshotHelper, etc.)
- **IPC Communication**: Bidirectional communication between main and renderer processes
- **React Frontend**: Query-based state management using react-query for UI state

### Key Components

#### Electron Main Process
- **AppState** (`electron/main.ts`): Singleton managing application state and coordinating helper classes
- **WindowHelper** (`electron/WindowHelper.ts`): Handles window creation, visibility, and positioning
- **ScreenshotHelper** (`electron/ScreenshotHelper.ts`): **OPTIMIZED** - Instant screen capture with reduced memory usage
- **ProcessingHelper** (`electron/ProcessingHelper.ts`): **OPTIMIZED** - Real-time processing with smart content detection
- **ChatHelper** (`electron/ChatHelper.ts`): Manages chat functionality with AI
- **ShortcutsHelper** (`electron/shortcuts.ts`): Global keyboard shortcuts management

#### React Frontend
- **App.tsx**: Main application component with view routing and toast management
- **Pages**: Queue (main interface), Settings (AI configuration), Debug (development tools)
- **Components**: Modular UI components for different features (Chat, Queue, Solutions)
- **AI Service** (`src/lib/aiService.ts`): Multi-provider AI integration (OpenAI, Google, Anthropic)

### State Management
- **Main Process**: Centralized state in AppState singleton
- **Renderer Process**: React Query for server state, local state for UI
- **IPC Events**: Custom events for cross-process communication (processing states, view changes)

## Key Features Implementation

### NEW: Optimized Processing System
The application now features an advanced instant processing system:
- **Always-On Screen Sharing**: Treats screen as continuously available
- **Single-Command Workflow**: Ctrl/Cmd + Enter captures and processes instantly
- **Smart Content Detection**: Automatically identifies question types (MCQ, coding, math)
- **Immediate Response**: Provides answers with explanations and confidence levels
- **Reduced Latency**: Optimized capture methods with minimal delays (50ms vs 100ms)
- **Memory Efficiency**: Stores only current screenshot instead of queues
- **Platform Optimization**: macOS screencapture and Windows PowerShell optimizations

### Invisibility System
The application achieves invisibility through:
- Window-level transparency and click-through properties
- Specific window flags to bypass screen capture detection
- Targeted compatibility with different screen recording software

### OPTIMIZED Screenshot Processing Pipeline (NEW)
1. **Instant Capture**: Single command captures current screen without manual screenshots
2. **Real-time Processing**: Immediate AI analysis of captured content
3. **Smart Detection**: Automatic question/problem type identification
4. **Immediate Response**: Instant answers for MCQs, coding problems, and questions
5. **Optimized Performance**: Reduced latency and improved accuracy

### Legacy Screenshot Processing Pipeline (Maintained for Compatibility)
1. **Manual Capture**: Global shortcuts trigger screenshot capture
2. **Queue**: Screenshots stored in memory with preview generation
3. **Processing**: AI analysis extracts problem information
4. **Solution**: AI generates step-by-step solutions
5. **Debug**: Interactive debugging assistance

### Enhanced AI Integration
- **Multi-provider Support**: OpenAI, Google (Gemini), Anthropic (Claude)
- **Context-aware Processing**: Different models for different tasks
- **Advanced Question Detection**: MCQ, True/False, coding problems, math questions
- **Structured Prompts**: Comprehensive system prompts with auto-answer capabilities
- **Confidence Scoring**: AI provides confidence levels for all answers
- **Instant Response System**: Optimized for immediate question answering

## File Structure Understanding

```
electron/                     # Electron main process
├── main.ts                  # Entry point with AppState singleton
├── ipcHandlers.ts           # IPC communication handlers
├── helpers/                 # Specialized functionality classes
├── handlers/                # Event handlers (problemHandler.ts)
└── preload.ts              # Renderer process bridge

src/                         # React frontend
├── App.tsx                  # Main application component
├── _pages/                  # Page components
├── components/              # Reusable UI components
├── lib/                     # Utilities and services
└── types/                   # TypeScript type definitions
```

## Development Workflows

### Adding New Features
1. **Backend**: Add methods to appropriate helper class or create new helper
2. **State Management**: Update AppState to coordinate new functionality
3. **IPC**: Add handlers in `ipcHandlers.ts` and update `global.d.ts`
4. **Frontend**: Create React components and integrate with IPC
5. **Optimization**: Consider instant processing vs. legacy processing workflows
6. **Testing**: Test both optimized and legacy pipelines for compatibility

### AI Integration
- AI settings stored in electron-store
- Provider configurations managed through Settings page
- Model selection per task type (chat, screenshot analysis, general processing)

### Global Shortcuts
Managed in `shortcuts.ts` with platform-specific key combinations:
- Toggle visibility: Ctrl/Cmd + B
- **Instant capture & process: Ctrl/Cmd + Enter** (NEW - primary optimized workflow)
- Take screenshot: Ctrl/Cmd + H (Legacy - maintained for compatibility)
- Move window: Ctrl/Cmd + Arrow keys
- Reset view: Ctrl/Cmd + R
- Toggle chat: Ctrl/Cmd + C
- Toggle settings: Ctrl/Cmd + S
- Quit application: Ctrl/Cmd + Q

## Build Configuration

### Electron Builder
- **Target Platforms**: macOS (DMG/ZIP), Windows (NSIS), Linux (AppImage)
- **Code Signing**: Configured for macOS with entitlements
- **Auto-updater**: Integrated for production builds

### Vite Configuration
- **React Plugin**: Hot reload and TypeScript support
- **Electron Plugin**: Builds main and preload processes
- **Path Aliases**: `@` maps to `src/` directory

## Important Notes

### Security Considerations
- API keys stored securely using electron-store
- No sensitive data in source code
- Proper IPC validation for all cross-process communication

### Platform Compatibility
- macOS: Full compatibility with invisibility features
- Windows: Compatibility with most screen recording software
- Linux: Basic compatibility, may require additional permissions

### Performance Optimization
- Screenshot processing is asynchronous with proper error handling
- React Query provides efficient caching and state management
- Memory management for screenshot buffers

## Debugging and Troubleshooting

### Common Issues
- **Store corruption**: Auto-reset mechanism in `store.ts`
- **Screenshot permissions**: Platform-specific permission requirements
- **API failures**: Comprehensive error handling with user feedback

### Development Tools
- Debug page accessible through settings
- Electron DevTools available in development mode
- Console logging for main process events

## Dependencies Management

### Key Dependencies
- **Electron**: Desktop application framework
- **React + TypeScript**: Frontend framework
- **Vite**: Build tool and development server
- **React Query**: Server state management
- **Radix UI**: Component library
- **Tailwind CSS**: Styling framework
- **Sharp**: Image processing
- **Electron Store**: Persistent storage

### External APIs
- **OpenAI**: GPT models for AI processing
- **Google AI**: Gemini models
- **Anthropic**: Claude models
- **Screenshot Desktop**: Cross-platform screenshot capture