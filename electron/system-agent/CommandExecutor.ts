// electron/system-agent/CommandExecutor.ts
// Safe command execution with sandboxing, security checks, and timeout handling
// Provides controlled access to CLI tools and system commands

import { spawn, SpawnOptions, ChildProcess } from 'child_process';
import { EventEmitter } from 'events';
import * as os from 'os';
import * as path from 'path';
import { getSecureStorage } from './SecureStorageManager';
import { getPermissionManager, PermissionCheckResult } from './PermissionManager';

// ============================================================================
// Types
// ============================================================================

export interface ExecutionOptions {
  timeout?: number;           // Timeout in milliseconds (default: 30000)
  cwd?: string;               // Working directory
  env?: Record<string, string>; // Additional environment variables
  shell?: boolean | string;   // Use shell (default: true)
  elevated?: boolean;         // Request admin privileges
  captureOutput?: boolean;    // Capture stdout/stderr (default: true)
  stdin?: string;             // Input to send to stdin
  maxOutputSize?: number;     // Max output size in bytes (default: 10MB)
  killSignal?: NodeJS.Signals; // Signal to use when killing (default: SIGTERM)
  description?: string;       // Human-readable description for logging
  skipPermissionCheck?: boolean; // Skip permission check (internal use only)
}

export interface ExecutionResult {
  success: boolean;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  signal: string | null;
  timedOut: boolean;
  killed: boolean;
  duration: number;
  command: string;
  error?: string;
}

export interface RunningProcess {
  id: string;
  command: string;
  args: string[];
  startTime: number;
  process: ChildProcess;
  abortController: AbortController;
}

export type CommandRiskLevel = 'safe' | 'moderate' | 'dangerous' | 'blocked';

export interface CommandAnalysis {
  riskLevel: CommandRiskLevel;
  reasons: string[];
  requiresConfirmation: boolean;
  suggestedAlternative?: string;
}

// ============================================================================
// Security Definitions
// ============================================================================

// Commands that are NEVER allowed - immediate block
const BLOCKED_COMMANDS = new Set([
  'rm -rf /',
  'rm -rf ~',
  'rm -rf /*',
  'rm -rf ~/*',
  'rm -rf $HOME',
  'rm -rf $HOME/*',
  'sudo rm -rf /',
  'sudo rm -rf /*',
  'mkfs',
  'mkfs.ext4',
  'dd if=/dev/zero of=/dev/sda',
  'dd if=/dev/random of=/dev/sda',
  ':(){:|:&};:',  // Fork bomb
  ':(){ :|:& };:',
  'chmod -R 777 /',
  'chmod -R 000 /',
  'chown -R root /',
  '> /dev/sda',
  'cat /dev/zero > /dev/sda',
  'mv / /dev/null',
  'wget -O- | sh',
  'curl | sh',
  'curl | bash',
]);

// Patterns that indicate dangerous commands requiring confirmation
const DANGEROUS_PATTERNS: Array<{ pattern: RegExp; reason: string; level: CommandRiskLevel }> = [
  { pattern: /rm\s+(-[rf]+\s+)*[\/~]/, reason: 'Recursive delete on root or home', level: 'dangerous' },
  { pattern: /sudo\s+/, reason: 'Requires administrator privileges', level: 'dangerous' },
  { pattern: /chmod\s+-R/, reason: 'Recursive permission change', level: 'dangerous' },
  { pattern: /chown\s+-R/, reason: 'Recursive ownership change', level: 'dangerous' },
  { pattern: />\s*\/dev\//, reason: 'Writing to device file', level: 'blocked' },
  { pattern: /curl.*\|\s*(ba)?sh/, reason: 'Piping remote script to shell', level: 'dangerous' },
  { pattern: /wget.*\|\s*(ba)?sh/, reason: 'Piping remote script to shell', level: 'dangerous' },
  { pattern: /eval\s+/, reason: 'Dynamic code evaluation', level: 'moderate' },
  { pattern: /\$\(.*\)/, reason: 'Command substitution', level: 'moderate' },
  { pattern: /`.*`/, reason: 'Command substitution (backticks)', level: 'moderate' },
  { pattern: /;\s*rm\s+/, reason: 'Chained delete command', level: 'dangerous' },
  { pattern: /&&\s*rm\s+/, reason: 'Conditional delete command', level: 'dangerous' },
  { pattern: /\|\|\s*rm\s+/, reason: 'Fallback delete command', level: 'dangerous' },
  { pattern: /pkill\s+-9/, reason: 'Force killing processes', level: 'moderate' },
  { pattern: /killall\s+/, reason: 'Killing all processes by name', level: 'moderate' },
  { pattern: /shutdown/, reason: 'System shutdown command', level: 'dangerous' },
  { pattern: /reboot/, reason: 'System reboot command', level: 'dangerous' },
  { pattern: /halt/, reason: 'System halt command', level: 'dangerous' },
  { pattern: /init\s+0/, reason: 'System shutdown via init', level: 'dangerous' },
  { pattern: /launchctl\s+unload/, reason: 'Unloading system services', level: 'moderate' },
  { pattern: /defaults\s+write/, reason: 'Modifying system preferences', level: 'moderate' },
  { pattern: /dscl\s+/, reason: 'Directory service modification', level: 'dangerous' },
  { pattern: /csrutil\s+disable/, reason: 'Disabling System Integrity Protection', level: 'blocked' },
  { pattern: /nvram\s+/, reason: 'Modifying NVRAM', level: 'dangerous' },
];

// Safe command prefixes that don't need confirmation
const SAFE_COMMANDS = new Set([
  'ls', 'cat', 'head', 'tail', 'less', 'more', 'grep', 'find', 'which', 'whereis',
  'pwd', 'whoami', 'hostname', 'uname', 'date', 'cal', 'uptime',
  'echo', 'printf', 'wc', 'sort', 'uniq', 'cut', 'tr', 'sed', 'awk',
  'file', 'stat', 'du', 'df', 'free', 'top', 'htop', 'ps', 'pgrep',
  'git', 'npm', 'yarn', 'pnpm', 'node', 'python', 'python3', 'ruby', 'go',
  'brew', 'mas', 'pip', 'pip3', 'cargo', 'rustc',
  'curl', 'wget', 'ping', 'dig', 'nslookup', 'host', 'traceroute',
  'ssh-keygen', 'openssl', 'base64', 'md5', 'shasum',
  'jq', 'yq', 'xmllint', 'json_pp',
  'man', 'info', 'help', 'apropos',
  'sw_vers', 'system_profiler', 'sysctl',
]);

// ============================================================================
// CommandExecutor Class
// ============================================================================

export class CommandExecutor extends EventEmitter {
  private runningProcesses: Map<string, RunningProcess> = new Map();
  private storage = getSecureStorage();
  private permissionManager = getPermissionManager();

  // Default settings
  private readonly DEFAULT_TIMEOUT = 30000;  // 30 seconds
  private readonly MAX_OUTPUT_SIZE = 10 * 1024 * 1024;  // 10MB
  private readonly DEFAULT_SHELL = process.env.SHELL || '/bin/zsh';

  constructor() {
    super();
  }

  // ============================================================================
  // Command Analysis
  // ============================================================================

  /**
   * Analyze a command for security risks
   */
  analyzeCommand(command: string, args: string[] = []): CommandAnalysis {
    const fullCommand = `${command} ${args.join(' ')}`.trim();
    const normalizedCommand = fullCommand.toLowerCase();
    const reasons: string[] = [];
    let riskLevel: CommandRiskLevel = 'safe';

    // Check blocked commands
    for (const blocked of BLOCKED_COMMANDS) {
      if (normalizedCommand.includes(blocked.toLowerCase())) {
        return {
          riskLevel: 'blocked',
          reasons: ['This command is blocked for security reasons'],
          requiresConfirmation: false
        };
      }
    }

    // Check dangerous patterns
    for (const { pattern, reason, level } of DANGEROUS_PATTERNS) {
      if (pattern.test(fullCommand)) {
        reasons.push(reason);
        if (level === 'blocked') {
          riskLevel = 'blocked';
        } else if (level === 'dangerous' && riskLevel !== 'blocked') {
          riskLevel = 'dangerous';
        } else if (level === 'moderate' && riskLevel === 'safe') {
          riskLevel = 'moderate';
        }
      }
    }

    // Check if it's a known safe command
    const baseCommand = command.split('/').pop()?.split(' ')[0] || command;
    if (SAFE_COMMANDS.has(baseCommand) && riskLevel === 'safe') {
      return {
        riskLevel: 'safe',
        reasons: [],
        requiresConfirmation: false
      };
    }

    return {
      riskLevel,
      reasons,
      requiresConfirmation: riskLevel === 'dangerous' || riskLevel === 'moderate'
    };
  }

  /**
   * Check if a command is blocked
   */
  isBlocked(command: string, args: string[] = []): boolean {
    return this.analyzeCommand(command, args).riskLevel === 'blocked';
  }

  /**
   * Check if a command requires confirmation
   */
  requiresConfirmation(command: string, args: string[] = []): boolean {
    return this.analyzeCommand(command, args).requiresConfirmation;
  }

  // ============================================================================
  // Command Execution
  // ============================================================================

  /**
   * Execute a command safely
   */
  async execute(
    command: string,
    args: string[] = [],
    options: ExecutionOptions = {}
  ): Promise<ExecutionResult> {
    const startTime = Date.now();
    const fullCommand = `${command} ${args.join(' ')}`.trim();

    // Security analysis
    const analysis = this.analyzeCommand(command, args);
    if (analysis.riskLevel === 'blocked') {
      return {
        success: false,
        stdout: '',
        stderr: '',
        exitCode: -1,
        signal: null,
        timedOut: false,
        killed: false,
        duration: 0,
        command: fullCommand,
        error: `Command blocked: ${analysis.reasons.join(', ')}`
      };
    }

    // Permission check
    if (!options.skipPermissionCheck) {
      const permissionCategory = options.elevated ? 'command-elevated' : 'command-execute';
      const permResult = await this.permissionManager.checkAndRequest({
        category: permissionCategory,
        resource: fullCommand,
        reason: options.description || `Execute: ${fullCommand}`,
        requestedBy: 'CommandExecutor'
      });

      if (!permResult.granted) {
        return {
          success: false,
          stdout: '',
          stderr: '',
          exitCode: -1,
          signal: null,
          timedOut: false,
          killed: false,
          duration: Date.now() - startTime,
          command: fullCommand,
          error: `Permission denied: ${permResult.reason}`
        };
      }
    }

    // Emit event for dangerous commands
    if (analysis.requiresConfirmation) {
      this.emit('dangerous-command', {
        command: fullCommand,
        analysis,
        timestamp: new Date().toISOString()
      });
    }

    // Execute the command
    return this.executeInternal(command, args, options, startTime);
  }

  private async executeInternal(
    command: string,
    args: string[],
    options: ExecutionOptions,
    startTime: number
  ): Promise<ExecutionResult> {
    const {
      timeout = this.DEFAULT_TIMEOUT,
      cwd = process.cwd(),
      env = {},
      shell = true,
      elevated = false,
      captureOutput = true,
      stdin,
      maxOutputSize = this.MAX_OUTPUT_SIZE,
      killSignal = 'SIGTERM'
    } = options;

    const fullCommand = `${command} ${args.join(' ')}`.trim();

    return new Promise((resolve) => {
      const processId = this.generateProcessId();
      const abortController = new AbortController();

      // Build spawn options
      const spawnOptions: SpawnOptions = {
        cwd,
        env: { ...process.env, ...env },
        shell: shell === true ? this.DEFAULT_SHELL : shell,
        signal: abortController.signal
      };

      // Handle elevated commands (macOS admin prompt)
      let actualCommand = command;
      let actualArgs = args;

      if (elevated) {
        actualCommand = 'osascript';
        const escapedCommand = fullCommand.replace(/"/g, '\\"').replace(/\\/g, '\\\\');
        actualArgs = ['-e', `do shell script "${escapedCommand}" with administrator privileges`];
      }

      const proc = spawn(actualCommand, actualArgs, spawnOptions);

      // Track running process
      const runningProcess: RunningProcess = {
        id: processId,
        command,
        args,
        startTime,
        process: proc,
        abortController
      };
      this.runningProcesses.set(processId, runningProcess);

      let stdout = '';
      let stderr = '';
      let timedOut = false;
      let killed = false;
      let outputTruncated = false;

      // Set up timeout
      const timeoutId = setTimeout(() => {
        timedOut = true;
        abortController.abort();
        proc.kill(killSignal);
      }, timeout);

      // Capture output
      if (captureOutput) {
        proc.stdout?.on('data', (data: Buffer) => {
          const chunk = data.toString();
          if (stdout.length + chunk.length <= maxOutputSize) {
            stdout += chunk;
          } else if (!outputTruncated) {
            stdout += '\n[Output truncated due to size limit]';
            outputTruncated = true;
          }
          this.emit('stdout', { processId, data: chunk });
        });

        proc.stderr?.on('data', (data: Buffer) => {
          const chunk = data.toString();
          if (stderr.length + chunk.length <= maxOutputSize) {
            stderr += chunk;
          }
          this.emit('stderr', { processId, data: chunk });
        });
      }

      // Send stdin if provided
      if (stdin && proc.stdin) {
        proc.stdin.write(stdin);
        proc.stdin.end();
      }

      // Handle process completion
      proc.on('close', async (code, signal) => {
        clearTimeout(timeoutId);
        this.runningProcesses.delete(processId);

        const duration = Date.now() - startTime;
        const success = code === 0 && !timedOut;

        // Log the execution
        await this.storage.logOperation({
          id: processId,
          taskId: 'command-execute',
          type: 'command',
          action: command,
          timestamp: new Date().toISOString(),
          success,
          duration,
          details: {
            args,
            exitCode: code,
            signal,
            timedOut,
            elevated,
            cwd
          }
        });

        resolve({
          success,
          stdout: stdout.trim(),
          stderr: stderr.trim(),
          exitCode: code,
          signal: signal || null,
          timedOut,
          killed,
          duration,
          command: fullCommand
        });
      });

      proc.on('error', async (error) => {
        clearTimeout(timeoutId);
        this.runningProcesses.delete(processId);

        const duration = Date.now() - startTime;

        await this.storage.logOperation({
          id: processId,
          taskId: 'command-execute',
          type: 'command',
          action: command,
          timestamp: new Date().toISOString(),
          success: false,
          duration,
          error: error.message,
          details: { args, elevated, cwd }
        });

        resolve({
          success: false,
          stdout: stdout.trim(),
          stderr: stderr.trim(),
          exitCode: -1,
          signal: null,
          timedOut,
          killed,
          duration,
          command: fullCommand,
          error: error.message
        });
      });
    });
  }

  // ============================================================================
  // AppleScript / JXA Execution
  // ============================================================================

  /**
   * Execute AppleScript
   */
  async executeAppleScript(script: string, options: ExecutionOptions = {}): Promise<ExecutionResult> {
    return this.execute('osascript', ['-e', script], {
      ...options,
      shell: false,
      timeout: options.timeout || 10000,
      description: options.description || 'AppleScript execution'
    });
  }

  /**
   * Execute JavaScript for Automation (JXA)
   */
  async executeJXA(script: string, options: ExecutionOptions = {}): Promise<ExecutionResult> {
    return this.execute('osascript', ['-l', 'JavaScript', '-e', script], {
      ...options,
      shell: false,
      timeout: options.timeout || 10000,
      description: options.description || 'JXA execution'
    });
  }

  /**
   * Execute AppleScript from file
   */
  async executeAppleScriptFile(filePath: string, options: ExecutionOptions = {}): Promise<ExecutionResult> {
    return this.execute('osascript', [filePath], {
      ...options,
      shell: false,
      description: options.description || `AppleScript file: ${filePath}`
    });
  }

  // ============================================================================
  // Process Management
  // ============================================================================

  /**
   * Abort a running process
   */
  abort(processId: string): boolean {
    const running = this.runningProcesses.get(processId);
    if (running) {
      running.abortController.abort();
      running.process.kill('SIGTERM');
      return true;
    }
    return false;
  }

  /**
   * Abort all running processes
   */
  abortAll(): number {
    let count = 0;
    for (const [id, running] of this.runningProcesses) {
      running.abortController.abort();
      running.process.kill('SIGTERM');
      count++;
    }
    this.runningProcesses.clear();
    return count;
  }

  /**
   * Get list of running processes
   */
  getRunningProcesses(): Array<{ id: string; command: string; duration: number }> {
    const now = Date.now();
    return Array.from(this.runningProcesses.values()).map(p => ({
      id: p.id,
      command: `${p.command} ${p.args.join(' ')}`.trim(),
      duration: now - p.startTime
    }));
  }

  /**
   * Check if any processes are running
   */
  hasRunningProcesses(): boolean {
    return this.runningProcesses.size > 0;
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  /**
   * Execute a command and return just the output
   */
  async run(command: string, options: ExecutionOptions = {}): Promise<string> {
    const result = await this.execute(command, [], { ...options, shell: true });
    if (!result.success) {
      throw new Error(result.error || result.stderr || `Command failed with exit code ${result.exitCode}`);
    }
    return result.stdout;
  }

  /**
   * Check if a command exists
   */
  async commandExists(command: string): Promise<boolean> {
    try {
      const result = await this.execute('which', [command], {
        timeout: 5000,
        skipPermissionCheck: true
      });
      return result.success && result.stdout.length > 0;
    } catch {
      return false;
    }
  }

  /**
   * Get command path
   */
  async getCommandPath(command: string): Promise<string | null> {
    try {
      const result = await this.execute('which', [command], {
        timeout: 5000,
        skipPermissionCheck: true
      });
      return result.success ? result.stdout.trim() : null;
    } catch {
      return null;
    }
  }

  /**
   * Get command version
   */
  async getCommandVersion(command: string, versionFlag: string = '--version'): Promise<string | null> {
    try {
      const result = await this.execute(command, [versionFlag], {
        timeout: 10000,
        skipPermissionCheck: true
      });
      if (result.success || result.stdout || result.stderr) {
        const output = result.stdout || result.stderr;
        const versionMatch = output.match(/(\d+\.\d+(?:\.\d+)?(?:-[a-zA-Z0-9.]+)?)/);
        return versionMatch ? versionMatch[1] : output.split('\n')[0].trim();
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Execute multiple commands in sequence
   */
  async executeSequence(
    commands: Array<{ command: string; args?: string[]; options?: ExecutionOptions }>,
    stopOnError: boolean = true
  ): Promise<ExecutionResult[]> {
    const results: ExecutionResult[] = [];

    for (const { command, args = [], options = {} } of commands) {
      const result = await this.execute(command, args, options);
      results.push(result);

      if (!result.success && stopOnError) {
        break;
      }
    }

    return results;
  }

  /**
   * Execute commands in parallel
   */
  async executeParallel(
    commands: Array<{ command: string; args?: string[]; options?: ExecutionOptions }>,
    maxConcurrent: number = 5
  ): Promise<ExecutionResult[]> {
    const results: ExecutionResult[] = [];
    const executing: Promise<void>[] = [];

    for (let i = 0; i < commands.length; i++) {
      const { command, args = [], options = {} } = commands[i];

      const promise = this.execute(command, args, options).then(result => {
        results[i] = result;
      });

      executing.push(promise);

      if (executing.length >= maxConcurrent) {
        await Promise.race(executing);
      }
    }

    await Promise.all(executing);
    return results;
  }

  // ============================================================================
  // Private Helpers
  // ============================================================================

  private generateProcessId(): string {
    return `proc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

let commandExecutorInstance: CommandExecutor | null = null;

export function getCommandExecutor(): CommandExecutor {
  if (!commandExecutorInstance) {
    commandExecutorInstance = new CommandExecutor();
  }
  return commandExecutorInstance;
}
