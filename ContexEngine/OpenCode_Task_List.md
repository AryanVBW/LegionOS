# OpenCode Improvement Task List

> **Complete step-by-step task list for all improvements**  
> **Total Tasks**: 67 | **Estimated Effort**: 109 days

---

## 🔴 CRITICAL PRIORITY (Production Blockers)

### Task Group 1: Telemetry & Observability System

| ID | Task | Description | Effort | Status |
|:---|:---|:---|:---|:---|
| TEL-001 | Create telemetry module structure | Set up `src/telemetry/` directory with index.ts, types.ts | 2 days | ⬜ TODO |
| TEL-002 | Implement structured logger | Create logger.ts with log levels, formatting, context | 1 day | ⬜ TODO |
| TEL-003 | Add OpenTelemetry integration | Integrate @opentelemetry/sdk-node, create otel.ts exporter | 3 days | ⬜ TODO |
| TEL-004 | Create metrics collectors | Implement counters, gauges, histograms in metrics.ts | 2 days | ⬜ TODO |
| TEL-005 | Add file exporter | Create file.ts for persistent log storage | 1 day | ⬜ TODO |
| TEL-006 | Implement activity monitoring | Track user actions, commands, tool usage | 2 days | ⬜ TODO |
| TEL-007 | Add memory monitoring | Track memory usage, garbage collection | 1 day | ⬜ TODO |
| TEL-008 | Create telemetry dashboard | Build simple dashboard for viewing metrics | 3 days | ⬜ TODO |

**Subtotal**: 8 tasks, 15 days

---

### Task Group 2: Execution Sandboxing

| ID | Task | Description | Effort | Status |
|:---|:---|:---|:---|:---|
| SBX-001 | Create sandbox module structure | Set up `src/sandbox/` with types, manager, config | 1 day | ⬜ TODO |
| SBX-002 | Implement Docker sandbox | Docker API client, container lifecycle, volume mounts | 4 days | ⬜ TODO |
| SBX-003 | Implement Podman sandbox | Podman API client, rootless containers | 2 days | ⬜ TODO |
| SBX-004 | Add macOS Seatbelt support | Integrate sandbox-exec, create .sbpl profiles | 3 days | ⬜ TODO |
| SBX-005 | Add Linux Landlock support | Implement Landlock LSM rules for file access | 3 days | ⬜ TODO |
| SBX-006 | Create sandbox configuration | Config file for sandbox selection, resource limits | 1 day | ⬜ TODO |
| SBX-007 | Add sandbox selection logic | Auto-detect available sandbox, fallback logic | 1 day | ⬜ TODO |
| SBX-008 | Implement resource limits | CPU, memory, disk, network limits per sandbox | 2 days | ⬜ TODO |

**Subtotal**: 8 tasks, 17 days

---

### Task Group 3: Headless/Non-interactive Mode

| ID | Task | Description | Effort | Status |
|:---|:---|:---|:---|:---|
| HDL-001 | Create headless module structure | Set up `src/headless/` with runner, output, input dirs | 1 day | ⬜ TODO |
| HDL-002 | Implement headless runner | Core execution without TUI, event loop | 3 days | ⬜ TODO |
| HDL-003 | Add JSON output formatter | Structured JSON output for all events | 2 days | ⬜ TODO |
| HDL-004 | Add streaming JSON output | Real-time event streaming in JSON format | 2 days | ⬜ TODO |
| HDL-005 | Implement STDIN input | Read prompts from STDIN for piping | 1 day | ⬜ TODO |
| HDL-006 | Add CLI flags | --headless, -p, --output-format, --timeout flags | 1 day | ⬜ TODO |
| HDL-007 | Create CI/CD examples | GitHub Actions, GitLab CI, Jenkins examples | 1 day | ⬜ TODO |
| HDL-008 | Add timeout handling | Configurable execution timeout with graceful shutdown | 1 day | ⬜ TODO |

**Subtotal**: 8 tasks, 12 days

---

## 🟡 HIGH PRIORITY (Enterprise Features)

### Task Group 4: Execution Policies

| ID | Task | Description | Effort | Status |
|:---|:---|:---|:---|:---|
| POL-001 | Create policy module structure | Set up `src/policy/` with engine, rules, policies dirs | 1 day | ⬜ TODO |
| POL-002 | Implement policy engine | TOML parser, rule evaluation, policy matching | 3 days | ⬜ TODO |
| POL-003 | Create default policies | read-only.toml, write.toml, interactive.toml, yolo.toml | 2 days | ⬜ TODO |
| POL-004 | Add file access rules | Path-based rules, glob patterns, read/write permissions | 2 days | ⬜ TODO |
| POL-005 | Add command rules | Command allowlist/blocklist, argument validation | 2 days | ⬜ TODO |
| POL-006 | Implement trusted folders | Mark folders as trusted, inherit permissions | 1 day | ⬜ TODO |
| POL-007 | Add policy configuration | CLI flags, config file, environment variables | 1 day | ⬜ TODO |

**Subtotal**: 7 tasks, 12 days

---

### Task Group 5: Conversation Checkpointing

| ID | Task | Description | Effort | Status |
|:---|:---|:---|:---|:---|
| CKP-001 | Create checkpoint module | Set up `src/checkpoint/` with manager, serializer | 1 day | ⬜ TODO |
| CKP-002 | Implement state serializer | Serialize session state, messages, context | 2 days | ⬜ TODO |
| CKP-003 | Add file storage | Save checkpoints to disk, compression | 1 day | ⬜ TODO |
| CKP-004 | Implement checkpoint manager | Create, list, restore, delete checkpoints | 2 days | ⬜ TODO |
| CKP-005 | Add CLI commands | `opencode checkpoint save/restore/list/delete` | 1 day | ⬜ TODO |
| CKP-006 | Implement auto-checkpoint | Automatic checkpoints on long tasks | 1 day | ⬜ TODO |

**Subtotal**: 6 tasks, 8 days

---

### Task Group 6: Ripgrep Integration

| ID | Task | Description | Effort | Status |
|:---|:---|:---|:---|:---|
| RG-001 | Create ripgrep wrapper | Wrapper for ripgrep binary with TypeScript API | 2 days | ⬜ TODO |
| RG-002 | Implement binary download | Auto-download ripgrep binary for platform | 1 day | ⬜ TODO |
| RG-003 | Add search options | Regex, file types, context lines, max matches | 1 day | ⬜ TODO |
| RG-004 | Create output parser | Parse ripgrep JSON output to structured results | 1 day | ⬜ TODO |
| RG-005 | Replace grep tool | Update grep.ts to use ripgrep, maintain API | 1 day | ⬜ TODO |

**Subtotal**: 5 tasks, 6 days

---

## 🟡 MEDIUM PRIORITY (Advanced Features)

### Task Group 7: Token Caching

| ID | Task | Description | Effort | Status |
|:---|:---|:---|:---|:---|
| TCH-001 | Create cache module | Set up `src/cache/` with token-cache, storage | 1 day | ⬜ TODO |
| TCH-002 | Implement token cache | Cache prompt prefixes, track usage | 2 days | ⬜ TODO |
| TCH-003 | Add cache storage | Persistent cache storage, TTL, eviction | 1 day | ⬜ TODO |
| TCH-004 | Add cache metrics | Hit rate, miss rate, cost savings tracking | 1 day | ⬜ TODO |

**Subtotal**: 4 tasks, 5 days

---

### Task Group 8: Memory Tool

| ID | Task | Description | Effort | Status |
|:---|:---|:---|:---|:---|
| MEM-001 | Create memory module | Set up `src/memory/` with store, retrieval | 1 day | ⬜ TODO |
| MEM-002 | Implement memory store | Key-value store for facts, embeddings | 2 days | ⬜ TODO |
| MEM-003 | Add memory retrieval | Semantic search, keyword search | 2 days | ⬜ TODO |
| MEM-004 | Create memory tool | Tool for agents to read/write memory | 1 day | ⬜ TODO |

**Subtotal**: 4 tasks, 6 days

---

### Task Group 9: Safety Checks Module

| ID | Task | Description | Effort | Status |
|:---|:---|:---|:---|:---|
| SAF-001 | Create safety module | Set up `src/safety/` with checker, rules | 1 day | ⬜ TODO |
| SAF-002 | Implement safety checker | Rule runner, validation pipeline | 2 days | ⬜ TODO |
| SAF-003 | Add content rules | Content filtering, PII detection | 2 days | ⬜ TODO |
| SAF-004 | Add command rules | Dangerous command detection, validation | 2 days | ⬜ TODO |
| SAF-005 | Create safety registry | Register custom safety rules | 1 day | ⬜ TODO |

**Subtotal**: 5 tasks, 8 days

---

### Task Group 10: Multimodal Input

| ID | Task | Description | Effort | Status |
|:---|:---|:---|:---|:---|
| MMD-001 | Create multimodal module | Set up `src/multimodal/` with image, pdf | 1 day | ⬜ TODO |
| MMD-002 | Implement image processing | Image loading, resizing, encoding | 2 days | ⬜ TODO |
| MMD-003 | Add PDF processing | PDF text extraction, page rendering | 2 days | ⬜ TODO |
| MMD-004 | Create image tool | Tool for agents to analyze images | 1 day | ⬜ TODO |

**Subtotal**: 4 tasks, 6 days

---

## 🟢 LOW PRIORITY (Nice-to-have)

### Task Group 11: IDE Integration (VS Code Extension)

| ID | Task | Description | Effort | Status |
|:---|:---|:---|:---|:---|
| IDE-001 | Create extension scaffold | Set up VS Code extension project | 1 day | ⬜ TODO |
| IDE-002 | Implement OpenCode client | Connect to OpenCode server from extension | 2 days | ⬜ TODO |
| IDE-003 | Add VS Code commands | Command palette integration | 2 days | ⬜ TODO |
| IDE-004 | Create sidebar view | Custom sidebar for OpenCode chat | 3 days | ⬜ TODO |
| IDE-005 | Add inline suggestions | Code suggestions in editor | 2 days | ⬜ TODO |

**Subtotal**: 5 tasks, 10 days

---

### Task Group 12: GitHub Actions

| ID | Task | Description | Effort | Status |
|:---|:---|:---|:---|:---|
| GHA-001 | Create action scaffold | Set up GitHub Action project structure | 1 day | ⬜ TODO |
| GHA-002 | Implement action logic | Run OpenCode in headless mode | 2 days | ⬜ TODO |
| GHA-003 | Add action documentation | README, examples, marketplace listing | 1 day | ⬜ TODO |

**Subtotal**: 3 tasks, 4 days

---

## Summary by Priority

| Priority | Task Groups | Tasks | Effort |
|:---|:---|:---|:---|
| 🔴 CRITICAL | Telemetry, Sandboxing, Headless | 24 | 44 days |
| 🟡 HIGH | Policies, Checkpointing, Ripgrep | 18 | 26 days |
| 🟡 MEDIUM | Token Cache, Memory, Safety, Multimodal | 17 | 25 days |
| 🟢 LOW | IDE, GitHub Actions | 8 | 14 days |
| **TOTAL** | **12 groups** | **67** | **109 days** |

---

## Implementation Order (Recommended)

### Sprint 1 (Weeks 1-2): Foundation
1. TEL-001: Create telemetry module structure
2. TEL-002: Implement structured logger
3. HDL-001: Create headless module structure
4. HDL-002: Implement headless runner

### Sprint 2 (Weeks 3-4): Core Telemetry & Headless
5. TEL-003: Add OpenTelemetry integration
6. TEL-004: Create metrics collectors
7. HDL-003: Add JSON output formatter
8. HDL-006: Add CLI flags

### Sprint 3 (Weeks 5-6): Sandboxing Foundation
9. SBX-001: Create sandbox module structure
10. SBX-002: Implement Docker sandbox
11. SBX-006: Create sandbox configuration

### Sprint 4 (Weeks 7-8): Sandboxing Complete
12. SBX-003: Implement Podman sandbox
13. SBX-004: Add macOS Seatbelt support
14. SBX-005: Add Linux Landlock support

### Sprint 5 (Weeks 9-10): Policies & Checkpointing
15. POL-001: Create policy module structure
16. POL-002: Implement policy engine
17. CKP-001: Create checkpoint module
18. CKP-002: Implement state serializer

### Sprint 6 (Weeks 11-12): Search & Memory
19. RG-001: Create ripgrep wrapper
20. RG-002: Implement binary download
21. MEM-001: Create memory module
22. MEM-002: Implement memory store

### Sprint 7 (Weeks 13-14): Safety & Multimodal
23. SAF-001: Create safety module
24. SAF-002: Implement safety checker
25. MMD-001: Create multimodal module
26. MMD-002: Implement image processing

### Sprint 8 (Weeks 15-16): Polish & Extensions
27. IDE-001: Create extension scaffold
28. GHA-001: Create action scaffold
29. Remaining tasks from all groups

---

## Task Dependencies Graph

```
TEL-001 ─┬─> TEL-002 ─> TEL-003 ─> TEL-004
         └─> TEL-005 ─> TEL-006 ─> TEL-007 ─> TEL-008

SBX-001 ─┬─> SBX-002 ─┬─> SBX-006 ─> SBX-007
         ├─> SBX-003 ─┤
         ├─> SBX-004 ─┘
         └─> SBX-005 ─> SBX-008

HDL-001 ─> HDL-002 ─┬─> HDL-003 ─> HDL-004
                    ├─> HDL-005
                    └─> HDL-006 ─> HDL-007 ─> HDL-008

POL-001 ─> POL-002 ─> POL-003 ─┬─> POL-004 ─> POL-006
                               └─> POL-005 ─> POL-007

CKP-001 ─> CKP-002 ─> CKP-003 ─> CKP-004 ─> CKP-005 ─> CKP-006

RG-001 ─> RG-002 ─> RG-003 ─> RG-004 ─> RG-005

TCH-001 ─> TCH-002 ─> TCH-003 ─> TCH-004

MEM-001 ─> MEM-002 ─> MEM-003 ─> MEM-004

SAF-001 ─> SAF-002 ─┬─> SAF-003
                    └─> SAF-004 ─> SAF-005

MMD-001 ─> MMD-002 ─> MMD-003 ─> MMD-004

IDE-001 ─> IDE-002 ─> IDE-003 ─> IDE-004 ─> IDE-005

GHA-001 ─> GHA-002 ─> GHA-003
```

---

## Acceptance Criteria per Task Group

### Telemetry
- [ ] All sessions logged with unique ID
- [ ] Metrics exported to OpenTelemetry
- [ ] File logs rotated and compressed
- [ ] Dashboard shows real-time metrics

### Sandboxing
- [ ] Docker sandbox isolates file system
- [ ] Podman works without root
- [ ] macOS Seatbelt restricts system calls
- [ ] Linux Landlock enforces file access

### Headless Mode
- [ ] `opencode run -p "prompt"` works
- [ ] JSON output parseable by jq
- [ ] Streaming events work with pipes
- [ ] CI/CD examples run successfully

### Execution Policies
- [ ] read-only policy blocks writes
- [ ] Policy engine evaluates rules correctly
- [ ] Trusted folders bypass prompts
- [ ] Custom policies loadable

### Checkpointing
- [ ] Checkpoints save complete state
- [ ] Restore recreates exact session
- [ ] Auto-checkpoint triggers on long tasks
- [ ] Export/import works across machines

### Ripgrep
- [ ] 10x faster than current grep
- [ ] Respects .gitignore
- [ ] Regex search works
- [ ] Max matches limit enforced

---

*Task list generated by ContexEngine Analysis System*
