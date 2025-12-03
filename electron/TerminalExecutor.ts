// electron/TerminalExecutor.ts
// AI-Driven Terminal Execution Service with Full macOS CLI Integration
// The LLM decides what commands to execute based on user intent
// This service provides the execution layer for AI-generated commands
// Integrates with SystemEnvironmentManager for robust CLI tool detection

import { spawn, ChildProcess, exec } from 'child_process';
import { EventEmitter } from 'events';
import * as os from 'os';
import * as path from 'path';
import fs from 'fs';
import { systemEnvironmentManager, SystemEnvironment, CLITool } from './SystemEnvironmentManager';

export interface TerminalCommand {
  id: string;
  command: string;
  description?: string;
  workingDir?: string;
  timestamp: number;
  status: 'pending' | 'running' | 'completed' | 'error' | 'cancelled';
  output: string;
  error?: string;
  exitCode?: number | null;
  signal?: string | null;
  executionTime?: number;
  pid?: number;
}

export interface TerminalLogEntry {
  id: string;
  timestamp: number;
  type: 'command' | 'output' | 'error' | 'info' | 'success' | 'warning';
  command?: string;
  message: string;
  details?: string;
  commandId?: string;
}

export interface ExecutionResult {
  success: boolean;
  output: string;
  error?: string;
  exitCode: number | null;
  signal: string | null;
  executionTime: number;
  pid?: number;
}

// OS-specific command mappings for common operations
const OS_COMMAND_MAPPINGS: Record<string, Record<string, string>> = {
  darwin: {
    // Storage/Disk
    'check storage': 'df -h',
    'disk space': 'df -h',
    'disk usage': 'du -sh *',
    'free space': 'df -h /',
    
    // System Info
    'system info': 'system_profiler SPSoftwareDataType SPHardwareDataType',
    'cpu info': 'sysctl -n machdep.cpu.brand_string && sysctl -n hw.ncpu',
    'memory info': 'vm_stat && sysctl hw.memsize',
    'ram usage': 'top -l 1 -s 0 | head -n 10',
    'battery': 'pmset -g batt',
    'uptime': 'uptime',
    
    // Network
    'network info': 'ifconfig | grep -E "^[a-z]|inet "',
    'ip address': 'ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1',
    'wifi status': '/System/Library/PrivateFrameworks/Apple80211.framework/Versions/Current/Resources/airport -I',
    'open ports': 'lsof -i -P | grep LISTEN',
    
    // Processes
    'running processes': 'ps aux | head -20',
    'top processes': 'top -l 1 -o cpu -n 10 | tail -11',
    'kill process': 'kill -9',
    
    // Files
    'list files': 'ls -la',
    'find file': 'find . -name',
    'file size': 'du -sh',
    'current directory': 'pwd',
    'home directory': 'echo $HOME && ls -la ~',
    
    // Apps
    'running apps': 'osascript -e \'tell application "System Events" to get name of every process whose background only is false\'',
    'installed apps': 'ls /Applications',
    'open app': 'open -a',
    'close app': 'osascript -e \'quit app',
    
    // Clipboard
    'clipboard': 'pbpaste',
    'copy to clipboard': 'pbcopy',
    
    // Date/Time
    'current time': 'date',
    'calendar': 'cal',
    
    // User
    'current user': 'whoami',
    'user info': 'id',
  },
  linux: {
    'check storage': 'df -h',
    'disk space': 'df -h',
    'disk usage': 'du -sh *',
    'free space': 'df -h /',
    'system info': 'uname -a && cat /etc/os-release',
    'cpu info': 'lscpu | head -20',
    'memory info': 'free -h',
    'ram usage': 'free -h && top -bn1 | head -10',
    'battery': 'upower -i /org/freedesktop/UPower/devices/battery_BAT0 2>/dev/null || echo "No battery found"',
    'uptime': 'uptime',
    'network info': 'ip addr show',
    'ip address': 'hostname -I',
    'open ports': 'ss -tuln',
    'running processes': 'ps aux | head -20',
    'top processes': 'top -bn1 | head -20',
    'list files': 'ls -la',
    'current directory': 'pwd',
    'home directory': 'echo $HOME && ls -la ~',
    'current time': 'date',
    'current user': 'whoami',
  },
  win32: {
    'check storage': 'wmic logicaldisk get size,freespace,caption',
    'disk space': 'wmic logicaldisk get size,freespace,caption',
    'system info': 'systeminfo',
    'cpu info': 'wmic cpu get name,numberofcores,maxclockspeed',
    'memory info': 'wmic memorychip get capacity',
    'ram usage': 'wmic OS get FreePhysicalMemory,TotalVisibleMemorySize',
    'battery': 'wmic path Win32_Battery get EstimatedChargeRemaining',
    'uptime': 'net statistics workstation | find "Statistics since"',
    'network info': 'ipconfig /all',
    'ip address': 'ipconfig | findstr IPv4',
    'open ports': 'netstat -an | findstr LISTENING',
    'running processes': 'tasklist',
    'top processes': 'tasklist /fo table | more',
    'list files': 'dir',
    'current directory': 'cd',
    'home directory': 'echo %USERPROFILE% && dir %USERPROFILE%',
    'current time': 'date /t && time /t',
    'current user': 'whoami',
  }
};

// Intent patterns for natural language command detection
const INTENT_PATTERNS: Array<{ pattern: RegExp; intent: string; requiresArg?: boolean }> = [
  // Storage
  { pattern: /(?:check|show|get|what(?:'s| is))\s*(?:my\s+)?(?:storage|disk\s*space|free\s*space|available\s*space)/i, intent: 'check storage' },
  { pattern: /how\s+much\s+(?:storage|space|disk)/i, intent: 'check storage' },
  { pattern: /disk\s*usage/i, intent: 'disk usage' },
  
  // System
  { pattern: /(?:system|computer|machine)\s*(?:info|information|details|specs)/i, intent: 'system info' },
  { pattern: /(?:cpu|processor)\s*(?:info|details|usage)/i, intent: 'cpu info' },
  { pattern: /(?:memory|ram)\s*(?:info|usage|status)/i, intent: 'memory info' },
  { pattern: /battery\s*(?:status|level|percentage)?/i, intent: 'battery' },
  { pattern: /uptime/i, intent: 'uptime' },
  
  // Network
  { pattern: /(?:network|internet|connection)\s*(?:info|status|details)/i, intent: 'network info' },
  { pattern: /(?:my\s+)?ip\s*(?:address)?/i, intent: 'ip address' },
  { pattern: /wifi\s*(?:status|connection)?/i, intent: 'wifi status' },
  { pattern: /(?:open|listening)\s*ports/i, intent: 'open ports' },
  
  // Processes
  { pattern: /(?:running|active)\s*(?:processes|programs|apps)/i, intent: 'running processes' },
  { pattern: /top\s*(?:processes|cpu)/i, intent: 'top processes' },
  { pattern: /(?:kill|stop|terminate)\s+(?:process|app|program)\s+(.+)/i, intent: 'kill process', requiresArg: true },
  
  // Files
  { pattern: /(?:list|show|get)\s*(?:files|directory|folder)/i, intent: 'list files' },
  { pattern: /(?:find|search|locate)\s+(?:file|files)\s+(.+)/i, intent: 'find file', requiresArg: true },
  { pattern: /(?:current|working)\s*(?:directory|folder|path)/i, intent: 'current directory' },
  { pattern: /home\s*(?:directory|folder)?/i, intent: 'home directory' },
  
  // Apps
  { pattern: /(?:running|open)\s*(?:apps|applications)/i, intent: 'running apps' },
  { pattern: /installed\s*(?:apps|applications|programs)/i, intent: 'installed apps' },
  { pattern: /open\s+(?:app\s+)?(.+)/i, intent: 'open app', requiresArg: true },
  
  // Clipboard
  { pattern: /(?:clipboard|paste|copied)/i, intent: 'clipboard' },
  
  // Time
  { pattern: /(?:current|what(?:'s| is))\s*(?:the\s+)?(?:time|date)/i, intent: 'current time' },
  { pattern: /calendar/i, intent: 'calendar' },
  
  // User
  { pattern: /(?:current|logged\s*in)\s*user/i, intent: 'current user' },
  { pattern: /who\s*am\s*i/i, intent: 'current user' },
];

export class TerminalExecutor extends EventEmitter {
  private commands: Map<string, TerminalCommand> = new Map();
  private logs: TerminalLogEntry[] = [];
  private activeProcesses: Map<string, ChildProcess> = new Map();
  private platform: NodeJS.Platform;
  private maxLogEntries: number = 1000;
  private maxOutputSize: number = 1024 * 1024; // 1MB max output
  private systemEnvInitialized: boolean = false;
  private cachedShell: string | null = null;
  private cachedShellArgs: string[] | null = null;

  constructor() {
    super();
    this.platform = os.platform();
    // Initialize system environment in background
    this.initializeSystemEnvironment();
  }

  /**
   * Initialize system environment detection in background
   */
  private async initializeSystemEnvironment(): Promise<void> {
    try {
      const env = await systemEnvironmentManager.getEnvironment();
      this.systemEnvInitialized = true;
      
      // Cache the preferred shell
      this.detectPreferredShell(env);
      
      this.addLog({
        type: 'info',
        message: `System environment initialized: ${env.cliTools.filter(t => t.available).length} CLI tools available`,
        details: `Platform: ${env.platform} (${env.arch}), Shell: ${env.defaultShell}`
      });
      
      this.emit('systemEnvReady', env);
    } catch (error) {
      console.error('[TerminalExecutor] Failed to initialize system environment:', error);
    }
  }

  /**
   * Detect and cache the preferred shell for command execution
   */
  private detectPreferredShell(env: SystemEnvironment): void {
    if (this.platform === 'win32') {
      this.cachedShell = 'powershell.exe';
      this.cachedShellArgs = ['-NoProfile', '-Command'];
      return;
    }

    // For macOS/Linux, prefer zsh if available, then bash
    const zsh = env.shells.find(s => s.name === 'zsh' && s.isAvailable);
    const bash = env.shells.find(s => s.name === 'bash' && s.isAvailable);
    
    if (zsh) {
      this.cachedShell = zsh.path;
      this.cachedShellArgs = ['-c'];
    } else if (bash) {
      this.cachedShell = bash.path;
      this.cachedShellArgs = ['-c'];
    } else {
      // Fallback
      this.cachedShell = '/bin/sh';
      this.cachedShellArgs = ['-c'];
    }
  }

  /**
   * Get the system environment (triggers scan if not initialized)
   */
  public async getSystemEnvironment(): Promise<SystemEnvironment> {
    return systemEnvironmentManager.getEnvironment();
  }

  /**
   * Check if a specific CLI tool is available
   */
  public async isToolAvailable(toolName: string): Promise<boolean> {
    return systemEnvironmentManager.isCommandAvailable(toolName);
  }

  /**
   * Get available CLI tools by category
   */
  public getToolsByCategory(category: string): CLITool[] {
    return systemEnvironmentManager.getToolsByCategory(category as any);
  }

  /**
   * Get all available CLI tools
   */
  public getAvailableTools(): CLITool[] {
    return systemEnvironmentManager.getAvailableTools();
  }

  /**
   * Get missing essential tools with install commands
   */
  public getMissingEssentialTools(): CLITool[] {
    return systemEnvironmentManager.getMissingEssentialTools();
  }

  /**
   * Get installation command for a tool
   */
  public getInstallCommand(toolName: string): string | null {
    return systemEnvironmentManager.getInstallCommand(toolName);
  }

  /**
   * Refresh system environment cache
   */
  public async refreshSystemEnvironment(): Promise<SystemEnvironment> {
    systemEnvironmentManager.clearCache();
    const env = await systemEnvironmentManager.getEnvironment(true);
    this.detectPreferredShell(env);
    return env;
  }

  /**
   * Generate a unique command ID
   */
  private generateId(): string {
    return `cmd-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Add a log entry
   */
  private addLog(entry: Omit<TerminalLogEntry, 'id' | 'timestamp'>): TerminalLogEntry {
    const log: TerminalLogEntry = {
      ...entry,
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now()
    };
    
    this.logs.push(log);
    
    // Trim logs if exceeding max
    if (this.logs.length > this.maxLogEntries) {
      this.logs = this.logs.slice(-this.maxLogEntries);
    }
    
    this.emit('log', log);
    return log;
  }

  /**
   * Detect user intent from natural language and map to OS command
   */
  public detectIntent(userMessage: string): { intent: string; command: string; arg?: string } | null {
    const lowerMessage = userMessage.toLowerCase();
    
    for (const { pattern, intent, requiresArg } of INTENT_PATTERNS) {
      const match = lowerMessage.match(pattern);
      if (match) {
        const platformCommands = OS_COMMAND_MAPPINGS[this.platform] || OS_COMMAND_MAPPINGS['linux'];
        let command = platformCommands[intent];
        
        if (!command) continue;
        
        let arg: string | undefined;
        if (requiresArg && match[1]) {
          arg = match[1].trim();
          // Append argument to command if needed
          if (intent === 'kill process') {
            // Get PID from process name
            command = this.platform === 'win32' 
              ? `taskkill /IM "${arg}" /F`
              : `pkill -f "${arg}"`;
          } else if (intent === 'find file') {
            command = `${command} "*${arg}*"`;
          } else if (intent === 'open app') {
            command = this.platform === 'darwin'
              ? `open -a "${arg}"`
              : this.platform === 'win32'
              ? `start "" "${arg}"`
              : `xdg-open "${arg}"`;
          }
        }
        
        return { intent, command, arg };
      }
    }
    
    return null;
  }

  /**
   * Check if a message contains terminal-related intent
   */
  public hasTerminalIntent(message: string): boolean {
    return this.detectIntent(message) !== null;
  }

  /**
   * Execute a shell command with streaming output
   */
  public async executeCommand(
    command: string,
    options: {
      description?: string;
      workingDir?: string;
      timeout?: number;
      onOutput?: (output: string) => void;
    } = {}
  ): Promise<ExecutionResult> {
    const commandId = this.generateId();
    const startTime = Date.now();
    
    const cmdEntry: TerminalCommand = {
      id: commandId,
      command,
      description: options.description,
      workingDir: options.workingDir || process.cwd(),
      timestamp: startTime,
      status: 'pending',
      output: ''
    };
    
    this.commands.set(commandId, cmdEntry);
    
    this.addLog({
      type: 'command',
      command,
      message: `Executing: ${command}`,
      details: options.description,
      commandId
    });

    return new Promise((resolve) => {
      const isWindows = this.platform === 'win32';
      // Use cached shell if available, otherwise use defaults
      const shell = this.cachedShell || (isWindows ? 'powershell.exe' : '/bin/zsh');
      const baseArgs = this.cachedShellArgs || (isWindows ? ['-NoProfile', '-Command'] : ['-c']);
      const shellArgs = [...baseArgs, command];
      
      const cwd = options.workingDir || process.cwd();
      
      // Validate working directory exists
      if (!fs.existsSync(cwd)) {
        const error = `Working directory does not exist: ${cwd}`;
        cmdEntry.status = 'error';
        cmdEntry.error = error;
        cmdEntry.executionTime = Date.now() - startTime;
        
        this.addLog({
          type: 'error',
          message: error,
          commandId
        });
        
        resolve({
          success: false,
          output: '',
          error,
          exitCode: 1,
          signal: null,
          executionTime: cmdEntry.executionTime
        });
        return;
      }

      cmdEntry.status = 'running';
      this.emit('commandStart', cmdEntry);

      const child = spawn(shell, shellArgs, {
        cwd,
        env: {
          ...process.env,
          TERM: 'xterm-256color',
          PAGER: 'cat',
          GIT_PAGER: 'cat',
          LANG: 'en_US.UTF-8'
        },
        stdio: ['ignore', 'pipe', 'pipe'],
        shell: false,
        detached: !isWindows
      });

      cmdEntry.pid = child.pid;
      this.activeProcesses.set(commandId, child);

      let stdout = '';
      let stderr = '';
      let outputSize = 0;
      let truncated = false;

      const handleData = (data: Buffer, isError: boolean) => {
        const chunk = data.toString();
        outputSize += chunk.length;
        
        if (outputSize > this.maxOutputSize && !truncated) {
          truncated = true;
          this.addLog({
            type: 'warning',
            message: 'Output truncated due to size limit',
            commandId
          });
        }
        
        if (!truncated) {
          if (isError) {
            stderr += chunk;
          } else {
            stdout += chunk;
          }
          cmdEntry.output = stdout + (stderr ? `\n[stderr]\n${stderr}` : '');
          
          if (options.onOutput) {
            options.onOutput(chunk);
          }
          
          this.emit('commandOutput', { commandId, output: chunk, isError });
        }
      };

      child.stdout?.on('data', (data) => handleData(data, false));
      child.stderr?.on('data', (data) => handleData(data, true));

      // Timeout handling
      let timeoutId: NodeJS.Timeout | undefined;
      if (options.timeout) {
        timeoutId = setTimeout(() => {
          if (child.pid && !child.killed) {
            this.cancelCommand(commandId);
          }
        }, options.timeout);
      }

      child.on('error', (err) => {
        if (timeoutId) clearTimeout(timeoutId);
        
        cmdEntry.status = 'error';
        cmdEntry.error = err.message;
        cmdEntry.executionTime = Date.now() - startTime;
        
        this.activeProcesses.delete(commandId);
        
        this.addLog({
          type: 'error',
          message: `Command failed: ${err.message}`,
          commandId
        });
        
        this.emit('commandEnd', cmdEntry);
        
        resolve({
          success: false,
          output: stdout,
          error: err.message,
          exitCode: 1,
          signal: null,
          executionTime: cmdEntry.executionTime,
          pid: child.pid
        });
      });

      child.on('exit', (code, signal) => {
        if (timeoutId) clearTimeout(timeoutId);
        
        cmdEntry.exitCode = code;
        cmdEntry.signal = signal;
        cmdEntry.executionTime = Date.now() - startTime;
        cmdEntry.status = code === 0 ? 'completed' : 'error';
        
        if (stderr && code !== 0) {
          cmdEntry.error = stderr;
        }
        
        this.activeProcesses.delete(commandId);
        
        const logType = code === 0 ? 'success' : 'error';
        this.addLog({
          type: logType,
          message: code === 0 
            ? `Command completed successfully (${cmdEntry.executionTime}ms)`
            : `Command failed with exit code ${code}`,
          details: truncated ? 'Output was truncated' : undefined,
          commandId
        });
        
        this.emit('commandEnd', cmdEntry);
        
        resolve({
          success: code === 0,
          output: stdout.trim(),
          error: stderr || undefined,
          exitCode: code,
          signal,
          executionTime: cmdEntry.executionTime,
          pid: child.pid
        });
      });
    });
  }

  /**
   * Execute a command based on natural language intent
   */
  public async executeFromIntent(
    userMessage: string,
    options: {
      onOutput?: (output: string) => void;
    } = {}
  ): Promise<{ detected: boolean; intent?: string; result?: ExecutionResult; command?: string }> {
    const detection = this.detectIntent(userMessage);
    
    if (!detection) {
      return { detected: false };
    }
    
    this.addLog({
      type: 'info',
      message: `Detected intent: "${detection.intent}"`,
      details: `Mapped to command: ${detection.command}`
    });
    
    const result = await this.executeCommand(detection.command, {
      description: `Auto-detected: ${detection.intent}`,
      onOutput: options.onOutput
    });
    
    return {
      detected: true,
      intent: detection.intent,
      command: detection.command,
      result
    };
  }

  /**
   * Cancel a running command
   */
  public cancelCommand(commandId: string): boolean {
    const process = this.activeProcesses.get(commandId);
    const command = this.commands.get(commandId);
    
    if (!process || !command) {
      return false;
    }
    
    try {
      if (this.platform === 'win32') {
        // Windows: use taskkill
        spawn('taskkill', ['/pid', process.pid!.toString(), '/f', '/t']);
      } else {
        // Unix: kill process group
        process.kill('SIGTERM');
        setTimeout(() => {
          if (!process.killed) {
            process.kill('SIGKILL');
          }
        }, 200);
      }
      
      command.status = 'cancelled';
      this.activeProcesses.delete(commandId);
      
      this.addLog({
        type: 'warning',
        message: 'Command cancelled by user',
        commandId
      });
      
      this.emit('commandCancelled', command);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get all logs
   */
  public getLogs(): TerminalLogEntry[] {
    return [...this.logs];
  }

  /**
   * Get recent logs
   */
  public getRecentLogs(count: number = 50): TerminalLogEntry[] {
    return this.logs.slice(-count);
  }

  /**
   * Clear all logs
   */
  public clearLogs(): void {
    this.logs = [];
    this.emit('logsCleared');
  }

  /**
   * Get command history
   */
  public getCommandHistory(): TerminalCommand[] {
    return Array.from(this.commands.values());
  }

  /**
   * Get a specific command
   */
  public getCommand(commandId: string): TerminalCommand | undefined {
    return this.commands.get(commandId);
  }

  /**
   * Get system information summary (enhanced with SystemEnvironmentManager)
   */
  public async getSystemInfo(): Promise<Record<string, string>> {
    try {
      const env = await systemEnvironmentManager.getEnvironment();
      
      const info: Record<string, string> = {
        platform: env.platform,
        arch: env.arch,
        hostname: env.hostname,
        username: env.username,
        homeDir: env.homeDir,
        tmpDir: env.tempDir,
        shell: env.defaultShell,
        cpus: env.cpuCores.toString(),
        cpuModel: env.cpuModel,
        totalMemory: `${env.totalMemoryGB} GB`,
        freeMemory: `${env.freeMemoryGB} GB`,
        uptime: `${Math.round(os.uptime() / 3600)} hours`,
        // macOS specific
        macOSVersion: env.macOSVersion || 'N/A',
        macOSBuild: env.macOSBuild || 'N/A',
        xcodeCLT: env.xcodeCLTInstalled ? 'Installed' : 'Not installed',
        // CLI tools summary
        availableTools: `${env.cliTools.filter(t => t.available).length}/${env.cliTools.length}`,
        brewAvailable: env.packageManagers.some(pm => pm.name === 'Homebrew' && pm.available) ? 'Yes' : 'No',
      };
      
      return info;
    } catch (error) {
      // Fallback to basic info if SystemEnvironmentManager fails
      return {
        platform: os.platform(),
        arch: os.arch(),
        hostname: os.hostname(),
        username: os.userInfo().username,
        homeDir: os.homedir(),
        tmpDir: os.tmpdir(),
        cpus: os.cpus().length.toString(),
        totalMemory: `${Math.round(os.totalmem() / (1024 * 1024 * 1024))} GB`,
        freeMemory: `${Math.round(os.freemem() / (1024 * 1024 * 1024))} GB`,
        uptime: `${Math.round(os.uptime() / 3600)} hours`
      };
    }
  }

  /**
   * Get detailed system environment report
   */
  public async getDetailedSystemReport(): Promise<{
    environment: SystemEnvironment | null;
    summary: string;
    missingTools: CLITool[];
    availablePackageManagers: string[];
  }> {
    try {
      const env = await systemEnvironmentManager.getEnvironment();
      return {
        environment: env,
        summary: systemEnvironmentManager.getSummary(),
        missingTools: systemEnvironmentManager.getMissingEssentialTools(),
        availablePackageManagers: env.packageManagers
          .filter(pm => pm.available)
          .map(pm => `${pm.name} (${pm.version})`),
      };
    } catch (error) {
      return {
        environment: null,
        summary: 'Failed to gather system environment',
        missingTools: [],
        availablePackageManagers: [],
      };
    }
  }

  /**
   * Execute a command with automatic tool availability check
   */
  public async executeWithToolCheck(
    command: string,
    options: {
      description?: string;
      workingDir?: string;
      timeout?: number;
      onOutput?: (output: string) => void;
    } = {}
  ): Promise<ExecutionResult & { toolAvailable: boolean; installHint?: string }> {
    // Extract the base command (first word)
    const baseCommand = command.split(/\s+/)[0];
    
    // Check if the tool is available
    const isAvailable = await systemEnvironmentManager.isCommandAvailable(baseCommand);
    
    if (!isAvailable) {
      const installCommand = systemEnvironmentManager.getInstallCommand(baseCommand);
      return {
        success: false,
        output: '',
        error: `Command '${baseCommand}' is not available on this system`,
        exitCode: 127, // Command not found
        signal: null,
        executionTime: 0,
        toolAvailable: false,
        installHint: installCommand || undefined,
      };
    }
    
    const result = await this.executeCommand(command, options);
    return {
      ...result,
      toolAvailable: true,
    };
  }

  /**
   * Execute a raw command (for advanced users)
   */
  public async executeRaw(
    command: string,
    workingDir?: string
  ): Promise<ExecutionResult> {
    return this.executeCommand(command, { workingDir });
  }

  /**
   * Get available intents for the current platform
   */
  public getAvailableIntents(): string[] {
    const platformCommands = OS_COMMAND_MAPPINGS[this.platform] || OS_COMMAND_MAPPINGS['linux'];
    return Object.keys(platformCommands);
  }
}

// Singleton instance
export const terminalExecutor = new TerminalExecutor();
