# OpenCode Comprehensive Improvement Report

> **Generated**: November 28, 2025  
> **Based on**: Gap Analysis vs Codex & Gemini CLI  
> **Purpose**: Complete roadmap for making OpenCode enterprise-ready

---

## Executive Summary

OpenCode is a powerful AI coding agent with unique LSP integration, but lacks **10 critical features** that prevent it from being production/enterprise-ready. This report provides a detailed implementation roadmap for each missing feature.

### Current State Assessment

| Category | OpenCode Status | Gap Severity |
|:---|:---|:---|
| **Telemetry/Observability** | ❌ Missing | 🔴 CRITICAL |
| **Execution Sandboxing** | ❌ Missing | 🔴 CRITICAL |
| **Headless/Non-interactive Mode** | ❌ Missing | 🔴 CRITICAL |
| **Execution Policies** | ❌ Missing | 🟡 HIGH |
| **Conversation Checkpointing** | ❌ Missing | 🟡 MEDIUM |
| **Ripgrep Integration** | ❌ Missing | 🟡 MEDIUM |
| **Token Caching** | ❌ Missing | 🟡 MEDIUM |
| **Memory Tool** | ❌ Missing | 🟡 MEDIUM |
| **Safety Checks** | ❌ Missing | 🟡 MEDIUM |
| **Multimodal Input** | ❌ Missing | 🟡 MEDIUM |
| **IDE Integration** | ❌ Missing | 🟢 LOW |
| **GitHub Actions** | ❌ Missing | 🟢 LOW |

---

## Part 1: Critical Gaps (Production Blockers)

### 1.1 Telemetry & Observability System

**Current State**: No telemetry, no metrics, no performance monitoring

**Required Implementation**:

#### 1.1.1 Core Telemetry Module
```
packages/opencode/src/telemetry/
├── index.ts           # Main telemetry exports
├── logger.ts          # Structured logging system
├── metrics.ts         # Metrics collection (counters, gauges, histograms)
├── types.ts           # TypeScript types for telemetry data
├── exporters/
│   ├── console.ts     # Console exporter for dev
│   ├── file.ts        # File-based logging
│   └── otel.ts        # OpenTelemetry exporter
├── monitors/
│   ├── activity.ts    # User activity monitoring
│   ├── memory.ts      # Memory usage tracking
│   ├── performance.ts # Performance metrics
│   └── rate-limit.ts  # Rate limiting tracker
└── config.ts          # Telemetry configuration
```

#### 1.1.2 Key Metrics to Track
- **Session Metrics**: Session duration, messages per session, tool calls per session
- **Tool Metrics**: Tool execution time, success/failure rates, error types
- **Provider Metrics**: API latency, token usage, cost tracking
- **Performance Metrics**: Memory usage, CPU usage, startup time
- **User Metrics**: Commands used, features accessed, error encounters

#### 1.1.3 Implementation Tasks
| Task | Priority | Effort | Dependencies |
|:---|:---|:---|:---|
| Create telemetry module structure | P0 | 2 days | None |
| Implement structured logger | P0 | 1 day | Module structure |
| Add OpenTelemetry integration | P0 | 3 days | Logger |
| Create metrics collectors | P1 | 2 days | Logger |
| Add file exporter | P1 | 1 day | Logger |
| Implement activity monitoring | P2 | 2 days | Metrics |
| Add memory monitoring | P2 | 1 day | Metrics |
| Create telemetry dashboard | P3 | 3 days | All exporters |

---

### 1.2 Execution Sandboxing

**Current State**: Commands execute directly on host with full user privileges

**Required Implementation**:

#### 1.2.1 Sandbox Module Structure
```
packages/opencode/src/sandbox/
├── index.ts           # Main sandbox exports
├── types.ts           # Sandbox types and interfaces
├── manager.ts         # Sandbox lifecycle management
├── docker/
│   ├── client.ts      # Docker API client
│   ├── container.ts   # Container management
│   └── image.ts       # Image management
├── podman/
│   ├── client.ts      # Podman API client
│   └── container.ts   # Container management
├── native/
│   ├── macos.ts       # macOS Seatbelt integration
│   ├── linux.ts       # Linux Landlock/seccomp
│   └── windows.ts     # Windows sandbox
└── config.ts          # Sandbox configuration
```

#### 1.2.2 Sandbox Modes
| Mode | Description | Security Level |
|:---|:---|:---|
| `none` | No sandboxing (current behavior) | ⚠️ Low |
| `docker` | Docker container isolation | ✅ High |
| `podman` | Podman container isolation | ✅ High |
| `native` | OS-native sandboxing | ✅ Medium-High |

#### 1.2.3 Implementation Tasks
| Task | Priority | Effort | Dependencies |
|:---|:---|:---|:---|
| Create sandbox module structure | P0 | 1 day | None |
| Implement Docker sandbox | P0 | 4 days | Module structure |
| Implement Podman sandbox | P1 | 2 days | Docker sandbox |
| Add macOS Seatbelt support | P1 | 3 days | Module structure |
| Add Linux Landlock support | P1 | 3 days | Module structure |
| Create sandbox configuration | P1 | 1 day | All sandboxes |
| Add sandbox selection logic | P2 | 1 day | Configuration |
| Implement resource limits | P2 | 2 days | Sandbox manager |

---

### 1.3 Headless/Non-interactive Mode

**Current State**: Interactive TUI only, cannot be scripted or automated

**Required Implementation**:

#### 1.3.1 Headless Module Structure
```
packages/opencode/src/headless/
├── index.ts           # Main headless exports
├── runner.ts          # Headless execution runner
├── output/
│   ├── json.ts        # JSON output formatter
│   ├── stream-json.ts # Streaming JSON events
│   └── text.ts        # Plain text output
├── input/
│   ├── stdin.ts       # STDIN input handler
│   ├── file.ts        # File-based input
│   └── args.ts        # Command-line arguments
└── config.ts          # Headless configuration
```

#### 1.3.2 CLI Flags to Add
```bash
opencode run --headless              # Enable headless mode
opencode run -p "prompt"             # Direct prompt input
opencode run --output-format json    # JSON output
opencode run --output-format stream  # Streaming events
opencode run --input-file prompt.txt # File-based input
opencode run --timeout 300           # Execution timeout
opencode run --no-confirm            # Skip confirmations
```

#### 1.3.3 Implementation Tasks
| Task | Priority | Effort | Dependencies |
|:---|:---|:---|:---|
| Create headless module structure | P0 | 1 day | None |
| Implement headless runner | P0 | 3 days | Module structure |
| Add JSON output formatter | P0 | 2 days | Runner |
| Add streaming JSON output | P1 | 2 days | JSON formatter |
| Implement STDIN input | P1 | 1 day | Runner |
| Add CLI flags | P1 | 1 day | All formatters |
| Create CI/CD examples | P2 | 1 day | CLI flags |
| Add timeout handling | P2 | 1 day | Runner |

---

## Part 2: High Priority Gaps

### 2.1 Execution Policies

**Current State**: Only basic permission prompts, no granular control

**Required Implementation**:

#### 2.1.1 Policy Module Structure
```
packages/opencode/src/policy/
├── index.ts           # Main policy exports
├── engine.ts          # Policy evaluation engine
├── types.ts           # Policy types
├── policies/
│   ├── read-only.toml # Read-only policy
│   ├── write.toml     # Write-enabled policy
│   ├── interactive.toml # Full interactive
│   └── custom.toml    # Custom template
├── rules/
│   ├── file.ts        # File access rules
│   ├── command.ts     # Command execution rules
│   ├── network.ts     # Network access rules
│   └── tool.ts        # Tool-specific rules
└── trusted/
    ├── folders.ts     # Trusted folder management
    └── commands.ts    # Trusted command list
```

#### 2.1.2 Policy Levels
| Policy | File Access | Commands | Network | Tools |
|:---|:---|:---|:---|:---|
| `read-only` | Read only | None | None | Read tools only |
| `write` | Read/Write | Safe only | None | All except bash |
| `interactive` | Full | With prompt | With prompt | All |
| `yolo` | Full | All | All | All |

#### 2.1.3 Implementation Tasks
| Task | Priority | Effort | Dependencies |
|:---|:---|:---|:---|
| Create policy module structure | P0 | 1 day | None |
| Implement policy engine | P0 | 3 days | Module structure |
| Create default policies | P1 | 2 days | Engine |
| Add file access rules | P1 | 2 days | Engine |
| Add command rules | P1 | 2 days | Engine |
| Implement trusted folders | P2 | 1 day | File rules |
| Add policy configuration | P2 | 1 day | All rules |

---

### 2.2 Conversation Checkpointing

**Current State**: Sessions exist but no explicit checkpoint/resume

**Required Implementation**:

#### 2.2.1 Checkpoint Module Structure
```
packages/opencode/src/checkpoint/
├── index.ts           # Main checkpoint exports
├── manager.ts         # Checkpoint management
├── serializer.ts      # State serialization
├── storage/
│   ├── file.ts        # File-based storage
│   └── db.ts          # Database storage
└── types.ts           # Checkpoint types
```

#### 2.2.2 Checkpoint Features
- Save conversation state at any point
- Resume from any checkpoint
- Export/import checkpoints
- Auto-checkpoint on long tasks
- Checkpoint branching (fork conversations)

#### 2.2.3 Implementation Tasks
| Task | Priority | Effort | Dependencies |
|:---|:---|:---|:---|
| Create checkpoint module | P0 | 1 day | None |
| Implement state serializer | P0 | 2 days | Module |
| Add file storage | P1 | 1 day | Serializer |
| Implement checkpoint manager | P1 | 2 days | Storage |
| Add CLI commands | P2 | 1 day | Manager |
| Implement auto-checkpoint | P2 | 1 day | Manager |

---

### 2.3 Ripgrep Integration

**Current State**: Basic grep.ts (3KB), slow for large codebases

**Required Implementation**:

#### 2.3.1 Ripgrep Tool Structure
```
packages/opencode/src/tool/ripgrep.ts  # Main ripgrep tool (17KB+)
packages/opencode/src/util/ripgrep/
├── index.ts           # Ripgrep wrapper
├── binary.ts          # Binary management/download
├── options.ts         # Search options
└── parser.ts          # Output parser
```

#### 2.3.2 Features to Implement
- Auto-download ripgrep binary
- Respect .gitignore
- Max match limits (20k default)
- Regex support
- File type filtering
- Context lines
- JSON output parsing

#### 2.3.3 Implementation Tasks
| Task | Priority | Effort | Dependencies |
|:---|:---|:---|:---|
| Create ripgrep wrapper | P0 | 2 days | None |
| Implement binary download | P0 | 1 day | Wrapper |
| Add search options | P1 | 1 day | Wrapper |
| Create output parser | P1 | 1 day | Wrapper |
| Replace grep tool | P2 | 1 day | All above |

---

## Part 3: Medium Priority Gaps

### 3.1 Token Caching

**Required Implementation**:
```
packages/opencode/src/cache/
├── index.ts           # Cache exports
├── token-cache.ts     # Token caching logic
├── prompt-cache.ts    # Prompt prefix caching
└── storage.ts         # Cache storage
```

**Key Features**:
- Cache prompt prefixes
- Reuse cached tokens
- Track cache hit rates
- Automatic cache invalidation

---

### 3.2 Memory Tool

**Required Implementation**:
```
packages/opencode/src/tool/memory.ts   # Memory tool (12KB+)
packages/opencode/src/memory/
├── index.ts           # Memory exports
├── store.ts           # Memory storage
├── retrieval.ts       # Memory retrieval
└── types.ts           # Memory types
```

**Key Features**:
- Persistent memory across sessions
- Knowledge management
- Fact storage and retrieval
- Memory search

---

### 3.3 Safety Checks Module

**Required Implementation**:
```
packages/opencode/src/safety/
├── index.ts           # Safety exports
├── checker.ts         # Safety checker runner
├── rules/
│   ├── content.ts     # Content filtering
│   ├── command.ts     # Command validation
│   └── output.ts      # Output validation
├── registry.ts        # Safety rule registry
└── types.ts           # Safety types
```

**Key Features**:
- Content filtering
- Command validation
- Output moderation
- Risk assessment

---

### 3.4 Multimodal Input

**Required Implementation**:
```
packages/opencode/src/tool/image.ts    # Image input tool
packages/opencode/src/multimodal/
├── index.ts           # Multimodal exports
├── image.ts           # Image processing
├── pdf.ts             # PDF processing
└── types.ts           # Multimodal types
```

**Key Features**:
- Image input support
- PDF processing
- Screenshot analysis
- Diagram understanding

---

## Part 4: Low Priority Gaps

### 4.1 IDE Integration (VS Code Extension)

**Required Implementation**:
```
packages/vscode-extension/
├── src/
│   ├── extension.ts   # Extension entry
│   ├── commands.ts    # VS Code commands
│   ├── views.ts       # Custom views
│   └── client.ts      # OpenCode client
├── package.json
└── README.md
```

### 4.2 GitHub Actions

**Required Implementation**:
```
.github/
├── actions/
│   └── opencode-action/
│       ├── action.yml
│       ├── index.js
│       └── README.md
└── workflows/
    └── opencode-ci.yml
```

---

## Part 5: Implementation Roadmap

### Phase 1: Critical (Weeks 1-4)
| Week | Focus | Deliverables |
|:---|:---|:---|
| 1 | Telemetry Foundation | Logger, basic metrics |
| 2 | Telemetry Complete | OpenTelemetry, exporters |
| 3 | Headless Mode | Runner, JSON output |
| 4 | Sandboxing Start | Docker sandbox |

### Phase 2: High Priority (Weeks 5-8)
| Week | Focus | Deliverables |
|:---|:---|:---|
| 5 | Sandboxing Complete | Podman, native |
| 6 | Execution Policies | Policy engine, defaults |
| 7 | Checkpointing | Checkpoint manager |
| 8 | Ripgrep | Full ripgrep integration |

### Phase 3: Medium Priority (Weeks 9-12)
| Week | Focus | Deliverables |
|:---|:---|:---|
| 9 | Token Caching | Cache system |
| 10 | Memory Tool | Persistent memory |
| 11 | Safety Checks | Safety module |
| 12 | Multimodal | Image support |

### Phase 4: Low Priority (Weeks 13-16)
| Week | Focus | Deliverables |
|:---|:---|:---|
| 13-14 | VS Code Extension | Basic extension |
| 15-16 | GitHub Actions | CI/CD integration |

---

## Part 6: Effort Estimation Summary

| Category | Tasks | Total Effort |
|:---|:---|:---|
| **Telemetry** | 8 tasks | ~15 days |
| **Sandboxing** | 8 tasks | ~17 days |
| **Headless Mode** | 8 tasks | ~12 days |
| **Execution Policies** | 7 tasks | ~12 days |
| **Checkpointing** | 6 tasks | ~8 days |
| **Ripgrep** | 5 tasks | ~6 days |
| **Token Caching** | 4 tasks | ~5 days |
| **Memory Tool** | 4 tasks | ~6 days |
| **Safety Checks** | 5 tasks | ~8 days |
| **Multimodal** | 4 tasks | ~6 days |
| **IDE Integration** | 5 tasks | ~10 days |
| **GitHub Actions** | 3 tasks | ~4 days |
| **TOTAL** | 67 tasks | ~109 days |

---

## Part 7: Success Metrics

### Production Readiness Criteria
- [ ] Telemetry captures 100% of sessions
- [ ] Sandboxing available on all platforms
- [ ] Headless mode supports CI/CD workflows
- [ ] Execution policies enforced consistently
- [ ] Checkpoints save/restore correctly
- [ ] Ripgrep 10x faster than current grep
- [ ] Token caching reduces costs by 30%+
- [ ] Memory persists across restarts
- [ ] Safety checks catch 95%+ of issues
- [ ] Multimodal processes images correctly

### Enterprise Readiness Criteria
- [ ] SOC 2 compliance requirements met
- [ ] Audit logging complete
- [ ] Role-based access control
- [ ] Data retention policies
- [ ] Encryption at rest and in transit

---

## Conclusion

OpenCode has a strong foundation with its unique LSP integration, but requires significant work to become enterprise-ready. The 67 tasks identified in this report, estimated at ~109 days of effort, will transform OpenCode into a production-grade AI coding agent that can compete with Codex and Gemini CLI in enterprise environments.

**Recommended Team Size**: 2-3 developers
**Estimated Timeline**: 16 weeks (4 months)
**Priority Focus**: Telemetry → Sandboxing → Headless Mode

---

*Report generated by ContexEngine Analysis System*
