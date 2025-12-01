# Deep Technical Comparison: AI Coding Agents (OpenAI Provider)

> **Scenario**: All three tools configured to use OpenAI as the provider
> 
> **Analysis Focus**: Architecture quality, code understanding depth, system features, and extensibility

---

## 🏗️ Architecture Comparison

### Gemini CLI
- **Language**: TypeScript/Node.js
- **Architecture**: Monorepo with 5 packages (`core`, `cli`, `a2a-server`, `vscode-ide-companion`, `test-utils`)
- **Core Package**: 24 modules (399 files)
- **Tool Count**: 47 tool implementations
- **Key Modules**: 
  - `routing/` - Model router service with multiple strategies
  - `agents/` - Agent orchestration (15 files)
  - `code_assist/` - OAuth and authentication (19 files)
  - `tools/` - Comprehensive tool registry
  - `mcp/` - MCP client/server integration (20 files)
  - `ide/` - IDE integration support (12 files)

### Codex  
- **Language**: Rust + Node.js wrapper
- **Architecture**: Dual-layer (Rust core + TypeScript CLI)
- **Core Package**: `codex-rs/core` (187 files, 51 modules)
- **Tool Count**: 13 Rust tool handlers
- **Key Modules**:
  - `codex.rs` - **118KB main orchestrator** (massive!)
  - `parse_command.rs` - 57KB command parser
  - `tools/` - Orchestrator, router, parallel execution, sandboxing
  - `context_manager/` - Context management (4 files)
  - `git_info.rs` - 39KB git integration
  - `tui/` - **607 files** for Terminal UI
  - `mcp-server/` - MCP server implementation (19 files)

### OpenCode
- **Language**: TypeScript (Bun runtime)
- **Architecture**: Monorepo with 13 packages (Turborepo)
- **Core Package**: `opencode` (268 files, 29 modules)
- **Tool Count**: 38 TypeScript tools
- **Key Modules**:
  - `tool/` - 38 tool files (all TypeScript)
  - **`lsp/`** - **4 files** (client, server, language support - **33KB LSP server**)
  - `cli/` - **96 files** for CLI management
  - `session/` - **26 files** for advanced session management
  - `agent/` - Agent orchestration
  - `provider/` - Multi-provider support (4 files)

---

## 🔍 Code Understanding Systems

| Feature | Gemini CLI | Codex | OpenCode |
|:---|:---|:---|:---|
| **Tree-sitter** | ✅ `tree-sitter-bash`, `web-tree-sitter` | ✅ `tree-sitter`, `tree-sitter-bash`, `tree-sitter-highlight` | ✅ `tree-sitter-bash`, `web-tree-sitter` |
| **LSP Integration** | ❌ No dedicated LSP | ❌ No dedicated LSP | ✅ **Full LSP server/client** (33KB server) |
| **Code Indexing** | `ripgrep`, `fzf`, `glob` | `ripgrep` equivalent, `ignore` crate | `fuzzysort`, `chokidar`, file watchers |
| **Git Integration** | `simple-git` | **39KB dedicated `git_info.rs`** | Basic git support |
| **Context Management** | Memory tool, GEMINI.md | 4-file context manager | Session management (26 files) |
| **Diff Engine** | `diff` library | `diffy`, `similar` crates | **`@pierre/precision-diffs`** (advanced) |

**Winner: OpenCode** - The **dedicated LSP server/client** gives it a massive advantage for code understanding. It can provide hover info, diagnostics, and deep semantic analysis that the others lack.

---

## 🛠️ Tool Systems Analysis

### Gemini CLI Tools (47 files)
**Basic Tools**:
- `read-file.ts`, `read-many-files.ts`, `write-file.ts`
- `ls.ts`, `glob.ts`, `grep.ts`, `ripGrep.ts`
- `edit.ts`, `smart-edit.ts`, `web-fetch.ts`, `web-search.ts`
- `shell.ts`, `memoryTool.ts`, `write-todos.ts`

**Advanced**:
- **`smart-edit.ts`** (34KB) - Advanced editing with contextual awareness
- **MCP tools** - `mcp-client.ts` (44KB), `mcp-client-manager.ts`, `mcp-tool.ts`
- **Tool registry** - Dynamic tool registration and management

### Codex Tools (13 Rust handlers)
**Core Tools**:
- `read_file.rs` (29KB), `apply_patch.rs` (11KB)
- `grep_files.rs`, `list_dir.rs` (14KB)
- `shell.rs` (13KB), `unified_exec.rs`
- `mcp.rs`, `mcp_resource.rs` (24KB)
- `view_image.rs`, `plan.rs`

**Advanced**:
- **`spec.rs`** (77KB!) - Comprehensive tool specification system
- **Parallel execution** - `parallel.rs` for concurrent tool runs
- **Sandboxing** - `sandboxing.rs` for safe execution
- **Router** - Intelligent tool routing

### OpenCode Tools (38 TypeScript files)
**Basic Tools**:
- `read.ts` (7KB), `write.ts`, `ls.ts`
- `glob.ts`, `grep.ts`, `codesearch.ts`
- `edit.ts` (21KB), `multiedit.ts`, `patch.ts` (7KB)
- `bash.ts` (9KB), `batch.ts` (6KB)
- `webfetch.ts` (5KB), `websearch.ts` (4KB)

**Advanced**:
- **`lsp-diagnostics.ts`**, **`lsp-hover.ts`** - LSP-powered tools
- **`task.ts`** (4KB) - Task management system
- **`todo.ts`** - TODO tracking
- **Batch processing** - `batch.ts` for multi-operation workflows

**Winner: Codex (Performance) / OpenCode (Features)** - Codex has the most robust tool system with Rust performance and 77KB spec system. OpenCode has LSP tools that no one else has.

---

## 🔌 MCP (Model Context Protocol) Support

| Feature | Gemini CLI | Codex | OpenCode |
|:---|:---|:---|:---|
| **MCP SDK Version** | `@modelcontextprotocol/sdk@1.11.0` | Native Rust `rmcp@0.8.5` | `@modelcontextprotocol/sdk@1.15.1` |
| **Implementation** | 20 files in `mcp/` | 19 files in `mcp-server/`, dedicated `mcp-types` | Single file integration |
| **Client/Server** | Full client + manager (44KB client) | Full server implementation | Client support |
| **ACP Support** | ❌ No | ❌ No | ✅ `@agentclientprotocol/sdk@0.5.1` |

**Winner: Gemini CLI / Codex (tie)** - Both have comprehensive MCP implementations. OpenCode has the newest SDK + ACP support.

---

## 🧠 Advanced Features

### Session & State Management

| Feature | Gemini CLI | Codex | OpenCode |
|:---|:---|:---|:---|
| **Session Files** | Basic checkpointing | State management (4 files) | **26-file session system** |
| **Conversation** | `conversation_manager.rs` (11KB) | `conversation_manager.rs` (11KB) | Session-based |
| **Checkpointing** | ✅ Built-in | ✅ Built-in | ✅ Built-in |
| **Multi-agent** | Agent routing (15 files) | Agent delegation | Built-in `@general` subagent |

### Security & Sandboxing

| Feature | Gemini CLI | Codex | OpenCode |
|:---|:---|:---|:---|
| **Sandbox** | Docker/Podman support | **Linux sandbox** (9 files), **Landlock**, **Seatbelt** (macOS) | Permission system |
| **Execution Policy** | Policy system (13 files) | **execpolicy** (29 files), **execpolicy2** (11 files) | Permission prompts |
| **Safe Execution** | Trusted folders | Comprehensive sandboxing | Build/plan agent modes |

**Winner: Codex** - The most comprehensive security with Linux sandbox, Landlock, Seatbelt, and dual execution policy systems.

---

## 📊 Performance & Runtime

| Metric | Gemini CLI | Codex | OpenCode |
|:---|:---|:---|:---|
| **Runtime** | Node.js 20+ | **Rust + Node** | **Bun** |
| **Startup** | ~1-2s | **<500ms** (Rust) | **<500ms** (Bun) |
| **Memory** | ~100-200MB | **~50-100MB** | **~80-150MB** |
| **Binary Size** | Bundle (~50MB) | **Optimized** (LTO, stripped) | Bundle (~40MB) |
| **Execution** | Single-threaded | **Multi-threaded** (Rust) | Single-threaded (fast V8) |

**Winner: Codex** - Rust gives it the best performance, lowest memory, and multi-threading capabilities.

---

## 🎯 Provider Flexibility (OpenAI Config)

All three can use OpenAI, but ease varies:

### Gemini CLI
- Set `GEMINI_API_KEY` or use OAuth  
- Model selection via `-m` flag
- Routing strategies for fallback
- **Complexity**: Medium (designed for Gemini)

### Codex
- Set API key in `~/.codex/config.toml`
- Native OpenAI support
- **Complexity**: **Low** (designed for OpenAI)

### OpenCode
- Provider-agnostic config in workspace
- Uses `ai` SDK for multi-provider
- **Complexity**: **Low** (designed to be agnostic)

**Winner: OpenCode / Codex** - Both make OpenAI trivial. OpenCode is the most flexible.

---

## 🏆 Final Verdict (OpenAI Provider)

### **Best Overall: OpenCode**

**Why OpenCode wins when using OpenAI:**

1. **LSP Integration** - The killer feature. Full Language Server Protocol support means:
   - Real-time diagnostics
   - Hover information
   - Symbol navigation
   - Semantic code understanding that Gemini CLI and Codex can't match

2. **Modern Stack** - Bun + TypeScript + SolidJS makes it:
   - Fast startup (~500ms)
   - Easy to extend (TypeScript ecosystem)
   - Beautiful TUI (terminal.shop creators)

3. **Provider Agnostic** - Designed from day one to work with any provider:
   - OpenAI, Anthropic, Google, local models
   - Future-proof as the AI landscape evolves

4. **Session Management** - 26 files dedicated to session management means:
   - Better context tracking
   - More sophisticated conversation flows
   - Easier to resume and checkpoint

5. **Open Source Ethos** - MIT license, community-driven, no vendor lock-in

---

### **Runner-up: Codex (for Performance)**

If you need **maximum performance** and **enterprise-grade security**:
- Rust core = fastest execution
- Comprehensive sandboxing (Linux sandbox, Landlock, Seatbelt)
- Dual execution policy systems
- But: Harder to extend (Rust knowledge required)

---

### **Third: Gemini CLI (Google Ecosystem Only)**

Stick with Gemini CLI if:
- You're already on Google Cloud/Vertex AI
- You need Google Search grounding
- Enterprise Google Cloud integration is critical

When using OpenAI, it's overkill and not optimized for that use case.

---

## 📋 Decision Matrix

| Priority | Choose |
|:---|:---|
| **Best code understanding** | **OpenCode** (LSP integration) |
| **Fastest performance** | **Codex** (Rust) |
| **Most extensible** | **OpenCode** (TypeScript + Bun) |
| **Best security** | **Codex** (Comprehensive sandboxing) |
| **Best for OpenAI** | **OpenCode / Codex** |
| **Best for Google** | **Gemini CLI** |
| **Best UX** | **OpenCode** (TUI focus) |
| **Provider agnostic** | **OpenCode** |

---

## 💡 Recommendation

**For development work with OpenAI provider:**

→ **Use OpenCode**

The LSP integration is a game-changer that makes it fundamentally better at understanding code. Combined with its modern stack, provider flexibility, and rich session management, it's the clear winner for developer productivity when using OpenAI.

**Exception**: If you need maximum performance and security in a production/enterprise environment, consider **Codex** for its Rust core and comprehensive sandboxing.
