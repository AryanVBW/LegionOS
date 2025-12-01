# Codebase Comparison Report: Gemini CLI vs Codex vs OpenCode

This report compares three AI coding agent codebases: `gemini-cli`, `codex`, and `opencode`.

## 1. Overview

| Feature | Gemini CLI | Codex | OpenCode |
| :--- | :--- | :--- | :--- |
| **Primary Provider** | Google (Gemini) | OpenAI (ChatGPT) | Agnostic (Anthropic recommended) |
| **Language/Runtime** | Node.js (npm) | Node.js (pnpm) + Rust | TypeScript (Bun) |
| **Architecture** | Monorepo (npm workspaces) | Monorepo (pnpm) | Monorepo (Turborepo) |
| **License** | Apache 2.0 | Apache 2.0 | MIT |
| **Key Focus** | Google Ecosystem, Vertex AI | ChatGPT Integration, Local | Open Source, TUI, Agnostic |

## 2. Deep Dive

### 💎 Gemini CLI (`@google/gemini-cli`)

**Tech Stack:**
- **Runtime:** Node.js (>=20.0.0)
- **Package Manager:** npm (workspaces)
- **Key Libraries:** `ink` (CLI UI), `simple-git`, `esbuild`, `vitest`.
- **Structure:** Monorepo with `packages/*` and `bundle/`.

**Pros:**
- **Strong Google Integration:** Native support for Vertex AI, Google Search grounding, and Google Cloud authentication.
- **Free Tier:** Generous free tier for personal Google accounts (60 req/min).
- **Enterprise Ready:** Explicit "Enterprise" features and Vertex AI support.
- **Multimodal:** Highlights image/sketch generation capabilities.
- **GitHub Actions:** Dedicated GitHub Action for automation.

**Cons:**
- **Ecosystem Lock-in:** Heavily tied to Google's ecosystem and models.
- **Complexity:** Large dependency tree and "nightly/preview" release complexity might be overkill for simple use.

### 🧠 Codex (`@openai/codex`)

**Tech Stack:**
- **Runtime:** Node.js (>=22) + Rust components (`codex-rs`)
- **Package Manager:** pnpm
- **Key Libraries:** `prettier`, `codex-rs` (likely for performance-critical tasks).
- **Structure:** Monorepo with `codex-cli` and `codex-rs`.

**Pros:**
- **ChatGPT Integration:** Seamlessly works with ChatGPT Plus/Team/Enterprise plans.
- **Performance:** Rust components likely offer performance benefits for specific tasks.
- **Brand Power:** Official OpenAI tool, likely to have first-party access to latest GPT capabilities.
- **IDE Integration:** Mentions IDE extensions (VS Code, Cursor, Windsurf).

**Cons:**
- **Opaque "Rust" usage:** The mix of Node and Rust might make contribution harder for pure JS devs.
- **Provider Lock-in:** Primarily designed for OpenAI's models.

### 🔓 OpenCode (`opencode`)

**Tech Stack:**
- **Runtime:** Bun
- **Package Manager:** Bun
- **Key Libraries:** `hono`, `solid-js` (for web/TUI?), `tailwindcss`, `sst`, `turbo`.
- **Structure:** Monorepo (Turborepo) with `packages/*`.

**Pros:**
- **True Open Source:** MIT license, explicitly "provider agnostic" (works with OpenAI, Google, Anthropic, Local).
- **Modern Stack:** Uses Bun, Hono, SolidJS - very modern and likely fast development experience.
- **TUI Focus:** Strong emphasis on a rich Terminal User Interface (built by `terminal.shop` creators).
- **Client/Server:** Architecture allows for remote driving (e.g., mobile app controlling local agent).
- **LSP Support:** Out-of-the-box Language Server Protocol support.

**Cons:**
- **Newer/Less Mature:** "Remove versions older than 0.1.x" suggests it's in very active/early development.
- **Bun Dependency:** Requires Bun, which might not be standard in all environments yet.

## 3. Comparison Matrix

| Feature | Gemini CLI | Codex | OpenCode |
| :--- | :--- | :--- | :--- |
| **Model Flexibility** | Low (Gemini focused) | Low (OpenAI focused) | **High** (Agnostic) |
| **UI/UX** | Standard CLI (Ink) | Standard CLI | **Rich TUI** |
| **Performance** | Good (Node) | **Excellent** (Rust parts) | **Excellent** (Bun) |
| **Enterprise** | **High** (Vertex AI) | **High** (ChatGPT Ent) | Medium (Self-hosted?) |
| **Extensibility** | MCP Support | MCP Support | MCP Support |

## 4. Verdict

**🏆 Overall Best for Flexibility & Experience: OpenCode**
If you want a modern, fast, and beautiful CLI that isn't tied to a single big tech provider, **OpenCode** is the winner. Its use of Bun and focus on TUI/UX makes it stand out as a "developer's tool".

**🏢 Best for Enterprise/Google Shops: Gemini CLI**
If your company is already on Google Cloud or uses Workspace, **Gemini CLI** is the no-brainer. The integration with Vertex AI and free tier for personal use is unbeatable for that ecosystem.

**🤖 Best for ChatGPT Power Users: Codex**
If you already pay for ChatGPT Plus/Team and want that experience in your terminal, **Codex** is the logical choice. It extends your existing subscription into your workflow.
