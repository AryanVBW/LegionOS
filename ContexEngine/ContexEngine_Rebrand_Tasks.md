# ContexEngine Rebrand - Complete Task List

> **Goal**: Fully rebrand OpenCode into ContexEngine with modernized UI, MCP Marketplace, and feature parity with Gemini CLI and Codex.

---

## 📊 Project Overview

| Metric | Value |
|:---|:---|
| **Total Tasks** | 45+ |
| **Sprints** | 6 (2 weeks each) |
| **Timeline** | 12 weeks |
| **Priority Levels** | P0 (Critical), P1 (High), P2 (Medium), P3 (Low) |
| **Effort Sizes** | XS (<2h), S (2-4h), M (1-2d), L (3-5d), XL (1w+) |

---

## SECTION 1: CORE REBRANDING (Sprint 1)

### 1.1 CLI Entry Point Rebrand [P0] [XS]
**TASK**: Rename the CLI command from `opencode` to `contexengine`. Update the script name in yargs configuration. Change environment variable from `OPENCODE` to `CONTEXENGINE`. Update all log references to use the new name.

### 1.2 Logo Redesign [P0] [S]
**TASK**: Redesign the ASCII art logo to display "CONTEX ENGINE" instead of "OPEN CODE". Create a modern, clean block-character logo. Update both the CLI logo utility and the TUI logo component to use the new branding.

### 1.3 Package Rename [P0] [M]
**TASK**: Rename all packages from `opencode` to `contexengine`. Change npm scope from `@opencode-ai` to `@contexengine`. Update package.json name fields, all import paths, and SDK package references throughout the codebase.

### 1.4 Config Directory Rebrand [P0] [S]
**TASK**: Change the user config directory from `.opencode` to `.contexengine`. Update all references to the config path including theme scanning, cache storage, and state files.

### 1.5 Theme Rebrand [P1] [S]
**TASK**: Rename the default "opencode" theme to "contexengine". Create a new brand color scheme for the theme. Update the default theme selection logic to use the new theme name.

### 1.6 MCP Client Name Update [P1] [XS]
**TASK**: Update the MCP client identity from "opencode" to "contexengine" when connecting to MCP servers. This ensures servers see the correct client name.

---

## SECTION 2: UI REDESIGN & MODERNIZATION (Sprint 1-2)

### 2.1 Home Screen Redesign [P0] [L]
**TASK**: Redesign the home screen to be modern and welcoming. Add:
1. Prominent ContexEngine logo with tagline
2. Quick action cards for "New Session", "Recent Sessions", "MCP Marketplace"
3. System status indicators for MCP servers and model status
4. Keyboard shortcut hints in a clean grid layout
5. "Getting Started" section for new users

### 2.2 Session View Modernization [P0] [L]
**TASK**: Modernize the session/chat view. Implement:
1. Cleaner message thread with better visual hierarchy
2. Collapsible tool call results with syntax highlighting
3. Progress indicators for ongoing operations
4. Floating action bar for copy, retry, branch actions
5. Improved code blocks with line numbers and copy button
6. Message timestamps and token count display

### 2.3 Sidebar Enhancement [P1] [M]
**TASK**: Enhance the session sidebar. Add:
1. Session tree view with folders/tags
2. Search/filter for sessions
3. Session metadata preview on hover
4. Quick actions (rename, delete, export)
5. Pinned sessions section
6. Session grouping by date (Today, Yesterday, This Week, Older)

### 2.4 Header Redesign [P1] [S]
**TASK**: Redesign the session header. Include:
1. Breadcrumb navigation showing current context
2. Model selector dropdown with model info
3. Agent selector with capability indicators
4. Session title with inline edit
5. Status indicators (MCP connections, token usage)
6. Settings gear icon for quick access

### 2.5 Prompt Input Enhancement [P0] [M]
**TASK**: Enhance the prompt input component. Add:
1. Multi-line input with syntax highlighting
2. File attachment preview with drag-drop support
3. @ mentions for files and symbols with autocomplete
4. Slash commands menu (/) for quick actions
5. Input history navigation with search
6. Character/token count indicator
7. Send button with keyboard shortcut hint

### 2.6 Dialog System Modernization [P1] [M]
**TASK**: Modernize all dialog components with consistent styling:
1. Rounded borders with subtle shadows
2. Smooth transitions
3. Keyboard navigation indicators
4. Focus trapping
5. Escape to close
6. Backdrop blur effect where supported

### 2.7 Toast & Notification System [P2] [S]
**TASK**: Enhance the toast notification system. Implement:
1. Multiple toast stacking
2. Different toast types (success, error, warning, info)
3. Progress bar for timed toasts
4. Action buttons within toasts
5. Dismiss animation
6. Position configuration (top-right, bottom-right, etc.)

### 2.8 New Theme System [P1] [L]
**TASK**: Create a new "contexengine" brand theme with:
1. Primary brand color (deep blue #1a56db)
2. Accent color for highlights
3. Semantic colors for success/error/warning
4. Both dark and light mode variants
5. High contrast accessibility option

---

## SECTION 3: MCP MARKETPLACE (Sprint 2-3)

### 3.1 MCP Registry Data Model [P0] [M]
**TASK**: Create the MCP marketplace data model. Define:
1. `MCPServerEntry` interface with: id, name, description, author, version, repository, installCommand, configTemplate, categories, tags, downloads, rating, verified
2. `MCPCategory` enum (AI, Database, DevTools, Cloud, Productivity, etc.)
3. `MCPRegistry` class to fetch and cache server listings

### 3.2 Marketplace Data Source [P0] [L]
**TASK**: Implement the marketplace data fetching. Build:
1. Fetch MCP server list from official MCP registry
2. Parse and normalize server entries
3. Cache results locally with 24h TTL
4. Fallback to cached data if network fails
5. Manual refresh capability

### 3.3 Marketplace TUI Route [P0] [L]
**TASK**: Build a browsable marketplace UI with:
1. Grid/list view toggle for server cards
2. Category filter sidebar
3. Search bar with fuzzy matching
4. Server cards showing name, description, author, rating, install status
5. Pagination or infinite scroll
6. Keyboard navigation (j/k to navigate, Enter to select)

### 3.4 Server Detail View [P0] [M]
**TASK**: Create the server detail view. Display:
1. Full server description with markdown rendering
2. Installation instructions
3. Configuration template preview
4. Available tools list with descriptions
5. Author info and repository link
6. Install/Uninstall button
7. Version history
8. User reviews/ratings if available

### 3.5 One-Click MCP Installation [P0] [L]
**TASK**: Implement one-click MCP server installation:
1. Parse server's installCommand (npm, npx, docker, etc.)
2. Execute installation with progress feedback
3. Auto-generate config entry under 'mcp' key
4. Validate installation by attempting connection
5. Rollback on failure
6. Support environment variable prompts during install

### 3.6 Marketplace CLI Command [P1] [M]
**TASK**: Add marketplace CLI commands:
1. `contexengine marketplace list` - list available servers
2. `contexengine marketplace search <query>` - search servers
3. `contexengine marketplace install <server-id>` - install a server
4. `contexengine marketplace uninstall <server-id>` - remove a server
5. `contexengine marketplace info <server-id>` - show server details

### 3.7 Installed Servers Management [P1] [M]
**TASK**: Build installed servers management UI. Show:
1. List of installed MCP servers with status (connected/disconnected/error)
2. Enable/disable toggle for each server
3. Configuration edit button
4. Uninstall option
5. Server logs viewer
6. Restart server action
7. Update available indicator

---

## SECTION 4: MCP INTEGRATION & DX OPTIMIZATION (Sprint 2-3)

### 4.1 Enhanced MCP Status Dialog [P0] [M]
**TASK**: Enhance the MCP status dialog. Add:
1. Real-time connection status with latency indicator
2. List of available tools per server with descriptions
3. Server resource usage (if available)
4. Quick actions (reconnect, disable, configure)
5. Error details with troubleshooting hints
6. Copy server logs button

### 4.2 MCP Tool Discovery UI [P0] [M]
**TASK**: Create an MCP tools discovery dialog. Display:
1. Grouped list of all available MCP tools by server
2. Tool name, description, and parameter schema
3. Search/filter functionality
4. "Try it" button to test tools with sample inputs
5. Favorite/pin frequently used tools
6. Tool usage statistics

### 4.3 MCP Connection Resilience [P1] [M]
**TASK**: Improve MCP connection handling. Add:
1. Automatic reconnection with exponential backoff
2. Connection health monitoring with periodic pings
3. Graceful degradation when servers disconnect
4. Connection pooling for remote servers
5. Timeout configuration per server
6. Event emitter for connection state changes

### 4.4 MCP Configuration Wizard [P1] [L]
**TASK**: Build an MCP configuration wizard:
1. Server type selection (local/remote)
2. For local: command input with validation
3. For remote: URL input with connection test
4. Environment variables configuration
5. Advanced options (timeout, enabled)
6. Test connection before saving
7. Save to config

---

## SECTION 5: GAP CLOSURE - CRITICAL FEATURES (Sprint 3-4)

### 5.1 Telemetry System [P0] [XL]
**TASK**: Build a comprehensive telemetry system:
1. Structured JSON logger with levels (debug, info, warn, error)
2. Metrics collector for token usage, latency, tool calls
3. OpenTelemetry integration for distributed tracing
4. File and console exporters
5. Telemetry configuration schema
6. Integrate with existing logging utility

### 5.2 Execution Sandboxing [P0] [XL]
**TASK**: Implement execution sandboxing:
1. Sandbox manager to coordinate different backends
2. Docker container sandbox support
3. macOS Seatbelt sandbox profiles
4. Linux Landlock sandbox support
5. Resource limits configuration (CPU, memory, network, filesystem)
6. Route bash commands through sandbox when enabled

### 5.3 Headless Mode [P0] [L]
**TASK**: Implement headless/non-interactive mode:
1. Non-interactive execution engine
2. JSON output formatter
3. Streaming JSON events (NDJSON) output
4. STDIN input handler
5. CLI flags: `--headless`, `--output-format`, `--no-confirm`, `--timeout`
6. Enable CI/CD integration

### 5.4 Execution Policies [P1] [L]
**TASK**: Implement execution policy system:
1. Policy evaluation engine
2. Rule definitions (file patterns, command patterns, network rules)
3. Sensible default policies
4. Policy configuration schema
5. Integrate with permission system to auto-approve/deny based on policies

### 5.5 Conversation Checkpointing [P1] [L]
**TASK**: Implement conversation checkpointing:
1. Checkpoint creation and restoration manager
2. Session state serialization
3. Checkpoint file storage
4. CLI commands: `checkpoint save`, `checkpoint restore`, `checkpoint list`
5. Auto-checkpoint on session close

### 5.6 Ripgrep Integration [P1] [M]
**TASK**: Implement Ripgrep tool:
1. Check for 'rg' binary availability
2. Fallback to bundled ripgrep or existing grep
3. Support options: pattern, path, file types, context lines, case sensitivity
4. Parse JSON output from ripgrep
5. Return structured results with file, line, match
6. Register in tool registry

---

## SECTION 6: GAP CLOSURE - MEDIUM PRIORITY (Sprint 4-5)

### 6.1 Token Caching [P2] [M]
**TASK**: Implement token/response caching:
1. Hash-based cache key from prompt + model
2. SQLite storage for cache entries
3. TTL-based expiration
4. Cache hit/miss metrics
5. Provider-specific cache strategies (Anthropic prompt caching)
6. Integrate with provider layer to check cache before API calls

### 6.2 Memory Tool [P2] [L]
**TASK**: Implement a persistent memory tool:
1. "remember" action - store key-value pairs
2. "recall" action - retrieve by key or semantic search
3. "forget" action - delete entries
4. "list" action - show all memories
5. Add vector embeddings for semantic search

### 6.3 Safety Checks [P2] [M]
**TASK**: Implement safety scanning:
1. Scanner for dangerous patterns (rm -rf, sudo, credentials)
2. Validator for file paths within project
3. Safety violation reporter
4. Pre-execution hooks for bash and write tools

### 6.4 Multimodal Input [P2] [L]
**TASK**: Implement image/multimodal input:
1. Accept image file paths or URLs
2. Convert to base64 for vision-capable models
3. Support clipboard paste in TUI
4. Add `--image` flag to CLI
5. Update prompt handling for image parts

---

## SECTION 7: DEVELOPER EXPERIENCE (Sprint 5-6)

### 7.1 Onboarding Flow [P1] [M]
**TASK**: Build first-run onboarding experience:
1. Welcome screen with ContexEngine branding
2. API key configuration for providers
3. Default model selection
4. MCP server recommendations
5. Theme selection
6. Quick tutorial with sample prompts
7. Store onboarding completion state

### 7.2 Settings Panel [P1] [L]
**TASK**: Build comprehensive settings UI:
1. Provider configuration (API keys, endpoints)
2. Model preferences (default model, temperature)
3. Theme customization
4. Keybind configuration
5. MCP server management
6. Privacy settings (telemetry opt-out)
7. Export/import configuration

### 7.3 Help System [P2] [M]
**TASK**: Enhance the help system:
1. Searchable command reference
2. Context-sensitive help based on current view
3. Keyboard shortcut cheatsheet
4. Link to online documentation
5. "What's New" section for updates
6. Troubleshooting tips for common issues

### 7.4 Error Handling UX [P1] [M]
**TASK**: Improve error handling UX:
1. User-friendly error messages for common failures
2. Suggested actions for each error type
3. "Copy Error" button for bug reports
4. Retry mechanism for transient failures
5. Error history panel

### 7.5 Performance Optimization [P2] [L]
**TASK**: Optimize TUI performance:
1. Virtual scrolling for long message lists
2. Lazy loading for session history
3. Optimize re-renders using SolidJS best practices
4. Loading skeletons for async operations
5. Profile and optimize memory usage
6. Performance metrics in telemetry

---

## Sprint Planning Summary

| Sprint | Focus | Key Deliverables |
|:---|:---|:---|
| **Sprint 1** | Core Rebrand + UI Foundation | CLI rename, logo, package rename, home screen |
| **Sprint 2** | UI Modernization + MCP Marketplace Start | Session view, sidebar, marketplace data model |
| **Sprint 3** | MCP Marketplace Complete + MCP DX | Marketplace UI, installer, MCP status |
| **Sprint 4** | Critical Gap Closure | Telemetry, sandboxing, headless mode |
| **Sprint 5** | Medium Priority Gaps | Policies, checkpointing, ripgrep, token cache |
| **Sprint 6** | DX Polish | Onboarding, settings, help, performance |

---

*Generated for ContexEngine Rebrand Project*
