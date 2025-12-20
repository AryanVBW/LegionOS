# Autonomous Agent System

A fully autonomous, intelligent system agent for Nexus-V that matches or exceeds the capabilities of state-of-the-art AI agents like Gemini CLI, Cursor, and Windsurf Cascade.

## Architecture Overview

The Autonomous Agent System is built on a modular architecture with the following core components:

```
┌─────────────────────────────────────────────────────────────────┐
│                    AutonomousAgentCore                          │
│  (Orchestrates reasoning, planning, execution, and learning)    │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │ ReasoningEngine │  │ SystemContext   │  │ ToolOrchestrator│ │
│  │ (AI-powered     │  │ Provider        │  │ (Unified tool   │ │
│  │  chain-of-      │  │ (Deep system    │  │  interface)     │ │
│  │  thought)       │  │  awareness)     │  │                 │ │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘ │
│                                                                 │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │ WorkingMemory   │  │ SafetyGuard     │  │ ActionPlanner   │ │
│  │ (Context &      │  │ (Security &     │  │ (Dynamic plan   │ │
│  │  observations)  │  │  rollback)      │  │  generation)    │ │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘ │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Core Components

### 1. AutonomousAgentCore (`AutonomousAgentCore.ts`)

The brain of the system that orchestrates all operations:

- **Request Processing**: Interprets user intent and generates appropriate actions
- **Task Management**: Creates, executes, and tracks tasks
- **Execution Control**: Pause, resume, cancel operations
- **Approval Flow**: Handles user approval for risky operations
- **Checkpoint & Rollback**: Creates checkpoints and supports rollback

### 2. ReasoningEngine (`ReasoningEngine.ts`)

AI-powered reasoning with chain-of-thought:

- **ReAct Pattern**: Think → Plan → Act → Observe loop
- **Intent Classification**: Categorizes user requests
- **Plan Generation**: Creates step-by-step execution plans
- **Result Analysis**: Interprets action results and decides next steps
- **Multi-Provider Support**: OpenAI, Anthropic, Google, Groq

### 3. SystemContextProvider (`SystemContextProvider.ts`)

Deep system awareness:

- **Hardware Info**: CPU, memory, disk, battery
- **Network Status**: Connection type, IP addresses, WiFi SSID
- **OS Details**: Platform, version, hostname, uptime
- **Running Processes**: Active processes with resource usage
- **Active Applications**: Running apps with window info
- **Environment**: Shell, PATH, important variables
- **Available Tools**: Detected CLI tools with versions
- **Git Status**: Repository state, branch, changes

### 4. ToolOrchestrator (`ToolOrchestrator.ts`)

Unified interface for all tools:

- **Command Execution**: Safe shell command execution
- **File Operations**: Read, write, delete, search files
- **Application Control**: Launch, quit, automate apps
- **System Information**: Get system stats
- **Process Control**: Kill processes
- **Clipboard**: Get/set clipboard content
- **Notifications**: Show system notifications
- **Web Requests**: HTTP requests
- **MCP Integration**: Call MCP tools

## Features

### 🧠 Intelligent Reasoning

The agent uses a ReAct (Reasoning + Acting) pattern:

1. **THOUGHT**: Analyze what the user wants
2. **PLAN**: Break down into actionable steps
3. **ACTION**: Execute the appropriate tool
4. **OBSERVATION**: Process results and decide next steps

### 🔒 Safety & Security

- **Command Analysis**: Blocks dangerous commands (rm -rf /, etc.)
- **Risk Levels**: safe, low, medium, high, critical
- **Approval Flow**: Requires user approval for risky operations
- **Checkpoints**: Creates restore points before destructive actions
- **Rollback**: Can undo file changes and restore state

### 📊 Deep System Awareness

The agent knows:
- What OS you're running and its version
- Available CLI tools and their versions
- Running applications and processes
- Network connectivity status
- Git repository state
- System resource usage

### 🔧 Extensible Tool System

Built-in tools include:
- `execute_command` - Run shell commands
- `read_file` / `write_file` / `delete_file` - File operations
- `search_files` / `grep_search` - Find files and content
- `launch_app` / `quit_app` - Application control
- `get_system_info` / `list_processes` - System information
- `kill_process` - Process management
- `get_clipboard` / `set_clipboard` - Clipboard operations
- `show_notification` - System notifications
- `http_request` - Web requests

Plus MCP tool integration for external services.

## Usage

### React Hook

```tsx
import { useAutonomousAgent } from '@/hooks/useAutonomousAgent';

function MyComponent() {
  const {
    isInitialized,
    isRunning,
    currentTask,
    error,
    initialize,
    processRequest,
    approveAndExecute,
    cancel,
  } = useAutonomousAgent({
    onEvent: (event) => console.log('Agent event:', event),
    onTaskComplete: (task) => console.log('Task completed:', task),
    onError: (error) => console.error('Agent error:', error),
  });

  // Initialize with AI config
  useEffect(() => {
    initialize({
      provider: 'openai',
      apiKey: 'your-api-key',
      model: 'gpt-4o',
    });
  }, []);

  // Process a request
  const handleSubmit = async (message: string) => {
    const result = await processRequest(message);
    
    if (result.requiresApproval) {
      // Show approval UI
      console.log('Pending actions:', result.pendingActions);
    } else {
      console.log('Response:', result.response);
    }
  };

  return (
    <div>
      {isRunning && <div>Agent is working...</div>}
      {currentTask && <div>Current task: {currentTask.description}</div>}
      {error && <div>Error: {error}</div>}
    </div>
  );
}
```

### Direct API Usage

```typescript
// In renderer process
const api = window.autonomousAgentAPI;

// Initialize
await api.initialize({
  provider: 'openai',
  apiKey: 'your-api-key',
  model: 'gpt-4o',
});

// Process a request
const result = await api.processRequest('Show me disk usage');

// If approval needed
if (result.requiresApproval) {
  // User approves
  await api.approveAndExecute(result.task.id);
  // Or reject
  await api.rejectPending(result.task.id);
}

// Control execution
await api.pause();
await api.resume();
await api.cancel();

// Get system context
const snapshot = await api.getSystemSnapshot();
const context = await api.getQuickContext();

// Execute tools directly
const result = await api.executeTool('execute_command', {
  command: 'ls -la',
});

// Analyze command security
const analysis = await api.analyzeCommandSecurity('rm -rf /');
// { blocked: true, reason: '...', riskLevel: 'critical' }
```

## Configuration

```typescript
interface AgentConfig {
  // Mode: autonomous (no approval), supervised (approval for risky), interactive
  mode: 'autonomous' | 'supervised' | 'interactive' | 'background';
  
  // Auto-approve actions at or below this risk level
  autoApproveRiskLevel: 'safe' | 'low' | 'medium' | 'high' | 'critical';
  
  // Execution settings
  maxConcurrentActions: number;  // Default: 3
  defaultTimeout: number;        // Default: 30000ms
  maxRetries: number;            // Default: 2
  
  // Safety settings
  enableRollback: boolean;       // Default: true
  createCheckpoints: boolean;    // Default: true
  blockDangerousCommands: boolean; // Default: true
  requireApprovalForDestructive: boolean; // Default: true
  
  // Memory settings
  maxWorkingMemoryItems: number; // Default: 100
  observationRetentionMs: number; // Default: 30 minutes
  
  // Reasoning settings
  enableChainOfThought: boolean; // Default: true
  maxReasoningSteps: number;     // Default: 10
  
  // Logging
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  persistLogs: boolean;
}
```

## Events

The agent emits events that you can subscribe to:

```typescript
api.onEvent((event) => {
  switch (event.type) {
    case 'task_created':
    case 'task_started':
    case 'task_completed':
    case 'task_failed':
    case 'task_cancelled':
    case 'task_paused':
    case 'task_resumed':
    case 'action_started':
    case 'action_completed':
    case 'action_failed':
    case 'action_approval_required':
    case 'plan_created':
    case 'plan_updated':
    case 'checkpoint_created':
    case 'rollback_started':
    case 'rollback_completed':
    case 'reasoning_step':
    case 'observation':
    case 'error':
    case 'warning':
    case 'info':
      // Handle event
      break;
  }
});
```

## Task Categories

The agent classifies tasks into categories:

- `system_info` - System information queries
- `file_operation` - File read/write/delete operations
- `code_generation` - Generate new code
- `code_modification` - Modify existing code
- `project_setup` - Initialize projects
- `debugging` - Debug issues
- `deployment` - Deploy applications
- `automation` - Automate tasks
- `research` - Search and research
- `communication` - Send messages/notifications
- `general` - General queries

## Risk Levels

Actions are assigned risk levels:

| Level | Description | Auto-Approve | Examples |
|-------|-------------|--------------|----------|
| `safe` | Read-only, no side effects | ✅ | `ls`, `cat`, `pwd` |
| `low` | Minor side effects, easily reversible | ✅ | `touch`, `mkdir` |
| `medium` | Moderate side effects | ⚙️ Configurable | `npm install`, file write |
| `high` | Significant side effects | ❌ | `rm`, `kill`, `chmod` |
| `critical` | Destructive or irreversible | ❌ Always | `rm -rf`, `sudo`, `format` |

## File Structure

```
electron/autonomous-agent/
├── types.ts                    # Type definitions
├── AutonomousAgentCore.ts      # Main orchestrator
├── ReasoningEngine.ts          # AI reasoning
├── SystemContextProvider.ts    # System awareness
├── ToolOrchestrator.ts         # Tool execution
├── autonomousAgentHandlers.ts  # IPC handlers
└── index.ts                    # Exports

src/
├── hooks/
│   └── useAutonomousAgent.ts   # React hook
└── types/
    └── autonomousAgent.ts      # Frontend types
```

## Integration with Existing Systems

The Autonomous Agent integrates with:

- **ChatHelper**: Can be used alongside or replace the existing chat system
- **System Agent**: Leverages existing CommandExecutor, AppAutomationBridge
- **MCP System**: Accesses MCP tools through ToolOrchestrator
- **Terminal Executor**: Uses for command execution

## Best Practices

1. **Always initialize before use**: Call `initialize()` with AI config
2. **Handle approval flows**: Check `requiresApproval` in responses
3. **Subscribe to events**: Monitor agent state changes
4. **Use appropriate risk levels**: Configure `autoApproveRiskLevel` based on use case
5. **Enable checkpoints**: Keep `createCheckpoints: true` for safety
6. **Handle errors gracefully**: Subscribe to error events

## Comparison with Other Agents

| Feature | Nexus-V Agent | Gemini CLI | Cursor | Windsurf |
|---------|---------------|------------|--------|----------|
| ReAct Reasoning | ✅ | ✅ | ✅ | ✅ |
| Multi-Provider AI | ✅ | ❌ | ❌ | ❌ |
| System Awareness | ✅ | ✅ | Partial | ✅ |
| MCP Integration | ✅ | ❌ | ❌ | ❌ |
| App Automation | ✅ | ❌ | ❌ | ❌ |
| Rollback Support | ✅ | ❌ | ❌ | ❌ |
| Approval Flow | ✅ | ✅ | ✅ | ✅ |
| Background Tasks | ✅ | ❌ | ❌ | ❌ |
