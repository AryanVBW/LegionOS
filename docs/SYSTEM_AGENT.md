# Nexus-V System Agent

A comprehensive macOS system integration layer that enables the Nexus-V agent to perform system-level operations with proper security, permissions, and user consent.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│  UI Layer (Electron Renderer)                                   │
│  ├── systemAgentAPI (preload.ts)                               │
│  └── Permission Consent Dialogs                                 │
├─────────────────────────────────────────────────────────────────┤
│  Agent Core (Electron Main)                                     │
│  ├── SystemAgentManager (orchestrator)                          │
│  ├── PermissionManager (consent flows)                          │
│  └── SecureStorageManager (keychain)                            │
├─────────────────────────────────────────────────────────────────┤
│  System Integration Layer                                       │
│  ├── CommandExecutor (CLI, network utils)                      │
│  ├── AppAutomationBridge (AppleScript/JXA)                     │
│  ├── FileSystemManager (file operations)                       │
│  └── BackgroundTaskManager (persistent tasks)                  │
└─────────────────────────────────────────────────────────────────┘
```

## Components

### 1. SecureStorageManager
**File:** `electron/system-agent/SecureStorageManager.ts`

Provides encrypted storage using Electron's `safeStorage` (macOS Keychain integration).

**Features:**
- Encrypted key-value storage
- Credential management (service/account/password)
- Audit logging with automatic rotation
- Storage statistics and export

**Usage:**
```typescript
import { getSecureStorage } from './system-agent';

const storage = getSecureStorage();
await storage.set('myKey', { data: 'value' });
const data = await storage.get('myKey');

// Store credentials securely
await storage.storeCredential('github', 'username', 'token');
const token = await storage.getCredential('github', 'username');
```

### 2. PermissionManager
**File:** `electron/system-agent/PermissionManager.ts`

Manages permissions with user consent flows and macOS system permission checks.

**Permission Categories:**
- `file-read`, `file-write`, `file-delete`
- `command-execute`, `command-elevated`
- `network-access`
- `app-automation`
- `system-settings`
- `accessibility`, `screen-capture`
- `microphone`, `camera`

**Permission Scopes:**
- `once` - Single use
- `session` - Until app restart (24h max)
- `persistent` - Saved permanently

**Usage:**
```typescript
import { getPermissionManager } from './system-agent';

const permissions = getPermissionManager();

// Check and request permission
const result = await permissions.checkAndRequest({
  category: 'file-write',
  resource: '/path/to/file',
  reason: 'Save user preferences'
});

if (result.granted) {
  // Proceed with operation
}

// Check macOS system permissions
const status = await permissions.getMacOSPermissionStatus();
// { accessibility: true, screenCapture: 'granted', ... }
```

### 3. CommandExecutor
**File:** `electron/system-agent/CommandExecutor.ts`

Safe command execution with security checks, timeouts, and sandboxing.

**Security Features:**
- Blocked commands list (e.g., `rm -rf /`)
- Dangerous pattern detection
- Permission checks before execution
- Timeout and abort support
- Output size limits

**Usage:**
```typescript
import { getCommandExecutor } from './system-agent';

const executor = getCommandExecutor();

// Execute a command
const result = await executor.execute('ls', ['-la', '/tmp'], {
  timeout: 10000,
  cwd: '/home/user'
});

// Execute AppleScript
const asResult = await executor.executeAppleScript(`
  tell application "Finder" to activate
`);

// Execute JXA (JavaScript for Automation)
const jxaResult = await executor.executeJXA(`
  const app = Application('System Events');
  return app.processes().map(p => p.name());
`);

// Analyze command risk
const analysis = executor.analyzeCommand('sudo rm -rf /tmp/*');
// { riskLevel: 'dangerous', reasons: [...], requiresConfirmation: true }
```

### 4. AppAutomationBridge
**File:** `electron/system-agent/AppAutomationBridge.ts`

macOS application automation via AppleScript and JXA.

**Capabilities:**
- Application management (launch, quit, activate, hide)
- Window management (move, resize, minimize, close)
- Keyboard/mouse input simulation
- Clipboard operations
- System notifications and dialogs
- Finder integration
- System volume control
- Text-to-speech

**Usage:**
```typescript
import { getAppAutomation } from './system-agent';

const automation = getAppAutomation();

// Get running apps
const apps = await automation.getRunningApps();

// Launch an app
await automation.launchApp('Safari');

// Type text
await automation.typeText('Hello, World!');

// Press keyboard shortcut
await automation.pressKey('c', ['command']); // Cmd+C

// Show notification
await automation.showNotification({
  title: 'Task Complete',
  message: 'Your file has been processed'
});

// Control volume
await automation.setVolume(50);

// Text-to-speech
await automation.say('Hello from Nexus-V');
```

### 5. FileSystemManager
**File:** `electron/system-agent/FileSystemManager.ts`

Safe file operations with protected path enforcement.

**Protected Paths (cannot be modified):**
- `/System`, `/usr`, `/bin`, `/sbin`
- `/private/var`, `/private/etc`
- `/Library/System`

**Features:**
- Read/write/append files
- Copy, move, delete (with Trash support)
- Directory listing and creation
- File search with filters
- File hashing (MD5, SHA1, SHA256)
- File watching
- Disk space queries

**Usage:**
```typescript
import { getFileSystemManager } from './system-agent';

const fs = getFileSystemManager();

// Read file
const content = await fs.readFile('~/Documents/notes.txt');

// Write file with backup
await fs.writeFile('~/Documents/output.txt', 'Hello', { backup: true });

// List directory
const contents = await fs.listDirectory('~/Downloads', { showHidden: true });

// Search files
const results = await fs.search('~/Projects', {
  pattern: '*.ts',
  maxDepth: 3,
  extensions: ['ts', 'tsx']
});

// Delete to Trash
await fs.deleteFile('~/temp.txt', { trash: true });

// Get file hash
const hash = await fs.getFileHash('~/file.zip', 'sha256');
```

### 6. BackgroundTaskManager
**File:** `electron/system-agent/BackgroundTaskManager.ts`

Manages background tasks with power management integration.

**Task Types:**
- `interval` - Run every X milliseconds
- `schedule` - Cron-like scheduling
- `watch` - File/directory change triggers
- `event` - System event triggers
- `once` - Single execution

**Power Management:**
- Pauses on system sleep
- Resumes on wake
- Battery-aware execution
- Idle-time execution

**Usage:**
```typescript
import { getBackgroundTaskManager } from './system-agent';

const tasks = getBackgroundTaskManager();
await tasks.initialize();

// Register an interval task
const taskId = tasks.registerTask({
  name: 'Sync Data',
  type: 'interval',
  config: { intervalMs: 60000 }, // Every minute
  handler: async () => {
    console.log('Syncing...');
  },
  runOnBattery: false // Pause when on battery
});

// Register a scheduled task
tasks.registerTask({
  name: 'Daily Backup',
  type: 'schedule',
  config: {
    schedule: { type: 'daily', value: '02:00' }
  },
  handler: async () => {
    console.log('Running backup...');
  }
});

// Control tasks
tasks.pauseTask(taskId);
tasks.resumeTask(taskId);
tasks.stopTask(taskId);
```

### 7. SystemAgentManager
**File:** `electron/system-agent/SystemAgentManager.ts`

Main orchestrator that coordinates all subsystems.

**Usage:**
```typescript
import { initializeSystemAgent, getSystemAgent } from './system-agent';

// Initialize (call once at app startup)
await initializeSystemAgent(mainWindow);

// Get agent instance
const agent = getSystemAgent();

// Execute a task
const result = await agent.executeTask({
  id: 'task-1',
  type: 'command',
  action: 'run',
  params: {
    command: 'echo',
    args: ['Hello']
  }
});

// Get agent status
const status = await agent.getStatus();
// { initialized: true, capabilities: {...}, runningTasks: 0, ... }

// Convenience methods
await agent.runCommand('ls', ['-la']);
await agent.launchApp('Safari');
await agent.notify('Title', 'Message');
```

## Renderer API

Access the System Agent from the renderer process via `window.systemAgentAPI`:

```typescript
// Get agent status
const status = await window.systemAgentAPI.getStatus();

// Run a command
const result = await window.systemAgentAPI.runCommand('ls', ['-la']);

// Launch an app
await window.systemAgentAPI.launchApp('Safari');

// Read a file
const content = await window.systemAgentAPI.fsRead('~/notes.txt');

// Check permissions
const perms = await window.systemAgentAPI.getMacOSPermissions();

// Listen for events
const unsubscribe = window.systemAgentAPI.onDangerousCommand((data) => {
  console.log('Dangerous command detected:', data);
});
```

## Security Considerations

### Blocked Commands
The following commands are always blocked:
- `rm -rf /`, `rm -rf ~`
- Fork bombs
- Device file writes
- SIP disable attempts

### Dangerous Patterns (require confirmation)
- `sudo` commands
- Recursive permission changes
- Piping remote scripts to shell
- System shutdown/reboot

### Protected Paths
System paths cannot be modified:
- `/System`, `/usr`, `/bin`, `/sbin`
- `/private/var`, `/private/etc`

### Permission Flow
1. Check if permission already granted
2. Check macOS system permissions
3. Show user consent dialog
4. Log the decision
5. Execute or deny

## Entitlements

The following entitlements are required in `build/entitlements.mac.plist`:

```xml
<!-- Automation -->
<key>com.apple.security.automation.apple-events</key>
<true/>

<!-- File Access -->
<key>com.apple.security.files.user-selected.read-write</key>
<true/>
<key>com.apple.security.files.downloads.read-write</key>
<true/>

<!-- Network -->
<key>com.apple.security.network.client</key>
<true/>
<key>com.apple.security.network.server</key>
<true/>

<!-- Device Access -->
<key>com.apple.security.device.microphone</key>
<true/>
<key>com.apple.security.device.camera</key>
<true/>
```

## Audit Logging

All operations are logged for audit purposes:

```typescript
const logs = await storage.getAuditLogs({
  days: 7,
  type: 'command',
  limit: 100
});
```

Log entries include:
- Task ID
- Action type
- Timestamp
- Success/failure
- Duration
- Error details (if any)

Logs are automatically rotated after 30 days.

## Error Handling

All operations return structured results:

```typescript
interface TaskResult {
  taskId: string;
  success: boolean;
  data?: unknown;
  error?: string;
  duration: number;
  timestamp: Date;
}
```

## Best Practices

1. **Always check permissions** before sensitive operations
2. **Use Trash** for deletions when possible
3. **Set timeouts** for long-running commands
4. **Handle errors** gracefully
5. **Log operations** for debugging
6. **Respect user consent** - never bypass permission dialogs
