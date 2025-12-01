# OpenCode Gap Analysis Report

## What's Missing in OpenCode vs Codex & Gemini CLI

> **Analysis Date**: November 20, 2025  
> **Focus**: Identifying critical features present in Codex and Gemini CLI but absent in OpenCode

---

## Executive Summary

While OpenCode excels in **LSP integration** and **provider flexibility**, it lacks several **enterprise-critical** and **production-ready** features that both Codex and Gemini CLI have implemented. This gap analysis reveals **10 major feature categories** where OpenCode falls behind.

### Critical Gaps:
1. ❌ **No Telemetry/Observability System**
2. ❌ **No Execution Sandboxing**
3. ❌ **No Execution Policies**
4. ❌ **No Conversation Checkpointing**
5. ❌ **No Ripgrep Integration**
6. ❌ **No Token Caching**
7. ❌ **No IDE Integration**
8. ❌ **No Memory Management Tools**
9. ❌ **No Advanced Safety Checks**
10. ❌ **No Headless/Non-interactive Mode**

---

## Detailed Gap Analysis

### 1. ❌ Telemetry & Observability

**Gemini CLI**: ✅ **37 telemetry files** (comprehensive!)
- `telemetry/` directory with 37 files including:
  - [loggers.ts](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/gemini-cli/packages/core/src/telemetry/loggers.ts) (19KB), [metrics.ts](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/gemini-cli/packages/core/src/telemetry/metrics.ts) (35KB), [types.ts](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/gemini-cli/packages/core/src/policy/types.ts) (52KB)
  - OpenTelemetry integration (GCP exporters, file exporters)
  - Activity monitoring, memory monitoring
  - Rate limiting, high-water mark tracking
  - Semantic telemetry, UI telemetry
  - Tool call decision tracking

**Codex**: ✅ Telemetry via `otel/` module (5 files)
- OpenTelemetry integration
- Sentry integration for error tracking
- Comprehensive logging

**OpenCode**: ❌ **NO telemetry system**
- No observability
- No metrics collection
- No performance monitoring
- Cannot track usage patterns

**Impact**: 🔴 **CRITICAL for enterprise**
- Cannot monitor performance in production
- No visibility into issues
- No usage analytics
- No debugging capabilities for deployed agents

---

### 2. ❌ Execution Sandboxing

**Codex**: ✅ **Comprehensive multi-platform sandboxing**
- `linux-sandbox/` (9 files) - Linux containerization
- `windows-sandbox-rs/` (14 files) - Windows isolation
- [seatbelt.rs](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/codex/codex-rs/core/src/seatbelt.rs) (13KB) - macOS sandboxing with [.sbpl](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/codex/codex-rs/core/src/seatbelt_base_policy.sbpl) policies
- [landlock.rs](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/codex/codex-rs/core/src/landlock.rs) - Linux Landlock LSM integration
- [sandboxing/assessment.rs](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/codex/codex-rs/core/src/sandboxing/assessment.rs) (8KB) - Risk assessment
- `process-hardening/` - Additional security

**Gemini CLI**: ✅ **Docker/Podman sandboxing**
- Docker sandbox support
- Podman sandbox support
- Configurable sandbox images
- `sandbox:none`, `sandbox:docker`, `sandbox:podman` modes

**OpenCode**: ❌ **NO sandboxing**
- Executes commands directly on host
- No isolation
- No security boundaries

**Impact**: 🔴 **CRITICAL for security**
- Commands run with full user privileges
- Potential security risks
- Cannot safely execute untrusted code
- Not suitable for production environments with security requirements

---

### 3. ❌ Execution Policies

**Codex**: ✅ **Dual policy systems**
- `execpolicy/` (29 files) - Comprehensive policy engine
- `execpolicy2/` (11 files) - Second-generation policies
- Granular permission management

**Gemini CLI**: ✅ **4 execution policies**
- [policy/policies/read-only.toml](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/gemini-cli/packages/core/src/policy/policies/read-only.toml) (1.8KB)
- [policy/policies/write.toml](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/gemini-cli/packages/core/src/policy/policies/write.toml) (2.1KB)
- [policy/policies/yolo.toml](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/gemini-cli/packages/core/src/policy/policies/yolo.toml) (1.4KB)
- [policy/policies/discovered.toml](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/gemini-cli/packages/core/src/policy/policies/discovered.toml)
- Policy engine (6.7KB)
- Trusted folders system

**OpenCode**: ❌ **NO execution policies**
- Only has basic permission prompts
- No granular control
- No policy management
- Agent modes (build/plan) are rudimentary

**Impact**: 🟡 **HIGH for control**
- Cannot enforce different permission levels per project
- No fine-grained control over agent actions
- Limited enterprise policy compliance

---

### 4. ❌ Conversation Checkpointing

**Gemini CLI**: ✅ **Built-in checkpointing**
- Save conversation state
- Resume from checkpoints
- Export/import conversations

**Codex**: ✅ **Built-in checkpointing**
- Conversation state persistence
- Resume capabilities

**OpenCode**: ❌ **NO checkpointing**
- Sessions exist but no explicit checkpoint/resume
- Cannot save and restore agent state easily
- Loses context on restart

**Impact**: 🟡 **MEDIUM for UX**
- Cannot save progress on long tasks
- Must restart conversations from scratch
- Poor experience for complex multi-day projects

---

### 5. ❌ Ripgrep Integration

**Gemini CLI**: ✅ **Dedicated ripgrep tool**
- [ripGrep.ts](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/gemini-cli/packages/core/src/tools/ripGrep.ts) (17KB) - Full ripgrep wrapper
- Auto-downloads ripgrep binary (`@joshua.litt/get-ripgrep`)
- Optimized search (max 20k matches)
- Preferred over shell grep

**Codex**: ✅ **Integrated search**
- Uses Rust [ignore](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/codex/.gitignore) crate (similar to ripgrep)
- `file-search/` crate

**OpenCode**: ❌ **NO ripgrep**
- Only has basic [grep.ts](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/gemini-cli/packages/core/src/tools/grep.ts) (3KB)
- Much slower for large codebases
- No optimized search capabilities

**Impact**: 🟡 **MEDIUM for performance**
- Slower code searches
- Less efficient on large repos
- Misses ripgrep's advanced features (gitignore respect, regex, etc.)

---

### 6. ❌ Token Caching

**Gemini CLI**: ✅ **Token caching system**
- Reduces API costs
- Caches prompt prefixes
- Reuses cached tokens

**Codex**: ✅ **Token management**
- Tokenizer integration (`tiktoken-rs`)
- Efficient token handling

**OpenCode**: ❌ **NO token caching**
- Every request uses full tokens
- Higher API costs
- Cannot optimize for repeated prompts

**Impact**: 🟡 **MEDIUM for cost**
- Higher API bills
- Inefficient for repetitive tasks
- No cost optimization

---

### 7. ❌ IDE Integration

**Gemini CLI**: ✅ **VS Code companion**
- `vscode-ide-companion/` package (20 files)
- IDE integration support (`ide/` - 12 files)
- `a2a-server/` - Agent-to-agent communication (29 files)

**Codex**: ✅ **IDE extensions**
- VS Code extension
- Cursor integration
- Windsurf integration

**OpenCode**: ❌ **NO IDE integration**
- Terminal-only
- No editor plugins
- No in-editor assistance

**Impact**: 🟢 **LOW (by design)**
- OpenCode is designed for terminal use
- However, limits adoption for IDE users

---

### 8. ❌ Memory Management Tool

**Gemini CLI**: ✅ **Memory tool**
- [memoryTool.ts](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/gemini-cli/packages/core/src/tools/memoryTool.ts) (12KB)
- Persistent memory across sessions
- Knowledge management

**Codex**: ✅ **Context management**
- Dedicated context manager (4 files)

**OpenCode**: ❌ **NO memory tool**
- Only session-based context
- No persistent memory
- Cannot remember facts across restarts

**Impact**: 🟡 **MEDIUM for UX**
- Agent forgets learned information
- Must re-teach context repeatedly
- Poor long-term project continuity

---

### 9. ❌ Advanced Safety Checks

**Gemini CLI**: ✅ **Safety module** (9 files)
- `safety/` directory
- [built-in.ts](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/gemini-cli/packages/core/src/safety/built-in.ts) (4.5KB) - Built-in safety checks
- [checker-runner.ts](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/gemini-cli/packages/core/src/safety/checker-runner.ts) (8KB) - Safety validation
- [context-builder.ts](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/gemini-cli/packages/core/src/safety/context-builder.ts) - Safety context
- Safety registry

**Codex**: ✅ **Safety systems**
- [safety.rs](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/codex/codex-rs/core/src/safety.rs) (7KB)
- `command_safety/` (4 files)
- Risk assessment

**OpenCode**: ❌ **NO safety system**
- No content filtering
- No command validation
- No safety checks beyond basic permission prompts

**Impact**: 🟡 **MEDIUM for safety**
- Potential for harmful outputs
- No content moderation
- Limited enterprise safety compliance

---

### 10. ❌ Headless/Non-interactive Mode

**Gemini CLI**: ✅ **Rich headless mode**
- `-p` flag for prompt
- `--output-format json` - Structured output
- `--output-format stream-json` - Streaming events
- Scriptable automation

**Codex**: ✅ **`codex exec` command**
- Non-interactive execution
- Scriptable
- CI/CD integration

**OpenCode**: ❌ **NO headless mode**
- Interactive TUI only
- Cannot script/automate
- No CI/CD integration

**Impact**: 🔴 **CRITICAL for automation**
- Cannot use in scripts
- No CI/CD integration
- Not suitable for automated workflows
- Cannot integrate into other tools

---

## Additional Missing Features

### 11. ❌ Google Search Grounding

**Gemini CLI**: ✅ Google Search integration
**Codex**: ❌ No
**OpenCode**: ❌ No

**Impact**: 🟢 **LOW** - Specific to Google ecosystem

---

### 12. ❌ Image/Multimodal Input

**Gemini CLI**: ✅ Multimodal support (images, PDFs)
**Codex**: ✅ Image support ([view_image.rs](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/codex/codex-rs/core/src/tools/handlers/view_image.rs))
**OpenCode**: ❌ No explicit multimodal tools

**Impact**: 🟡 **MEDIUM** - Limits use cases

---

### 13. ❌ GitHub Actions Integration

**Gemini CLI**: ✅ Dedicated GitHub Action
**Codex**: ✅ GitHub Action (`codex-action`)
**OpenCode**: ❌ No GitHub Action

**Impact**: 🟢 **LOW** - Can be built separately

---

### 14. ❌ Smart Edit

**Gemini CLI**: ✅ [smart-edit.ts](file:///Volumes/DATA_vivek/GITHUB/ContexEngine/gemini-cli/packages/core/src/tools/smart-edit.ts) (34KB) - Context-aware editing
**Codex**: ❌ No equivalent
**OpenCode**: ❌ No equivalent

**Impact**: 🟢 **LOW** - Nice-to-have

---

## Summary Table

| Feature | Gemini CLI | Codex | OpenCode | Gap Severity |
|:---|:---:|:---:|:---:|:---:|
| **Telemetry/Observability** | ✅ (37 files) | ✅ | ❌ | 🔴 CRITICAL |
| **Execution Sandboxing** | ✅ (Docker/Podman) | ✅ (Multi-platform) | ❌ | 🔴 CRITICAL |
| **Headless Mode** | ✅ | ✅ | ❌ | 🔴 CRITICAL |
| **Execution Policies** | ✅ (4 policies) | ✅ (40 files) | ❌ | 🟡 HIGH |
| **Conversation Checkpointing** | ✅ | ✅ | ❌ | 🟡 MEDIUM |
| **Ripgrep Integration** | ✅ | ✅ | ❌ | 🟡 MEDIUM |
| **Token Caching** | ✅ | ✅ | ❌ | 🟡 MEDIUM |
| **Memory Tool** | ✅ | ✅ | ❌ | 🟡 MEDIUM |
| **Safety Checks** | ✅ (9 files) | ✅ | ❌ | 🟡 MEDIUM |
| **Multimodal Input** | ✅ | ✅ | ❌ | 🟡 MEDIUM |
| **IDE Integration** | ✅ | ✅ | ❌ | 🟢 LOW |
| **GitHub Actions** | ✅ | ✅ | ❌ | 🟢 LOW |
| **Smart Edit** | ✅ | ❌ | ❌ | 🟢 LOW |

---

## Impact Assessment

### 🔴 CRITICAL Gaps (Blockers for Production/Enterprise)

1. **No Telemetry** - Cannot monitor production deployments
2. **No Sandboxing** - Security risk, commands run with full privileges
3. **No Headless Mode** - Cannot automate or integrate into CI/CD

**Recommendation**: OpenCode is **NOT production-ready** for enterprise use cases without these features.

---

### 🟡 HIGH/MEDIUM Gaps (Limitations for Advanced Use)

4. **No Execution Policies** - Cannot enforce fine-grained permissions
5. **No Checkpointing** - Poor UX for long-running tasks
6. **No Ripgrep** - Slower code search
7. **No Token Caching** - Higher API costs
8. **No Memory Tool** - Cannot persist knowledge
9. **No Safety Checks** - Potential compliance issues
10. **No Multimodal** - Limits use cases

**Recommendation**: These limit OpenCode's capabilities for power users and specific use cases.

---

### 🟢 LOW Gaps (Nice-to-haves)

11. **No IDE Integration** - By design (terminal-first)
12. **No GitHub Actions** - Can be added separately
13. **No Smart Edit** - Can use regular edit tools

---

## Why OpenCode Still Wins (Despite Gaps)

Despite these gaps, **OpenCode's LSP integration** is such a powerful differentiator that it outweighs many of these missing features **for development workflows**:

✅ **LSP provides**:
- Real-time diagnostics
- Hover information
- Symbol navigation
- Semantic understanding

This is functionality that **Gemini CLI and Codex cannot replicate** without major architecture changes.

**However**, for:
- 🏢 **Enterprise production deployments** → Use **Codex** (sandboxing + telemetry)
- 🔐 **Security-sensitive environments** → Use **Codex** (comprehensive sandboxing)
- 🤖 **Automated workflows/CI/CD** → Use **Gemini CLI** or **Codex** (headless mode)
- ☁️ **Google Cloud environments** → Use **Gemini CLI** (native integration)

---

## Recommendations for OpenCode

### Priority 1 (Critical for Production):
1. ✅ Implement **headless mode** with JSON output
2. ✅ Add **basic telemetry/logging** (even if simple)
3. ✅ Add **container-based sandboxing** (Docker/Podman)

### Priority 2 (Important for Enterprise):
4. ✅ Add **execution policies** (at minimum: read-only, write, interactive)
5. ✅ Add **conversation checkpointing**
6. ✅ Integrate **ripgrep** for faster searches

### Priority 3 (Nice-to-have):
7. ✅ Add **token caching** (reduce costs)
8. ✅ Add **memory persistence** tool
9. ✅ Add **safety checks** module

---

## Conclusion

**OpenCode is the best choice for interactive development** (LSP advantage), but has **significant gaps** that make it unsuitable for:
- Production deployments (no telemetry)
- High-security environments (no sandboxing)
- Automated workflows (no headless mode)
- Enterprise compliance (no policies/safety)

**For these use cases, choose:**
- **Codex** (production + security)
- **Gemini CLI** (Google ecosystem + automation)

**OpenCode's roadmap should prioritize** the Critical (🔴) gaps to become enterprise-ready while maintaining its LSP advantage.
