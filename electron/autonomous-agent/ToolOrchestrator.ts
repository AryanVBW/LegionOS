// electron/autonomous-agent/ToolOrchestrator.ts
// Unified Tool Interface - Orchestrates all available tools (CLI, MCP, automation, files)
// Provides a single interface for the AI agent to interact with any tool

import { EventEmitter } from 'events';
import { exec, spawn, ChildProcess } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import {
  AgentAction,
  ActionResult,
  ActionType,
  RiskLevel,
  ToolInfo,
  SideEffect,
  Artifact,
} from './types';

const execAsync = promisify(exec);

// ============================================================================
// Tool Definitions
// ============================================================================

export interface ToolDefinition {
  name: string;
  type: ActionType;
  description: string;
  parameters: ToolParameter[];
  riskLevel: RiskLevel;
  requiresApproval: boolean;
  reversible: boolean;
  examples?: string[];
}

export interface ToolParameter {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'array' | 'object';
  description: string;
  required: boolean;
  default?: unknown;
  enum?: unknown[];
}

export interface ToolExecutionContext {
  workingDirectory: string;
  environment: Record<string, string>;
  timeout: number;
  dryRun: boolean;
  captureOutput: boolean;
}

// ============================================================================
// Built-in Tool Definitions
// ============================================================================

const BUILTIN_TOOLS: ToolDefinition[] = [
  // Command execution
  {
    name: 'execute_command',
    type: 'command',
    description: 'Execute a shell command in the terminal',
    parameters: [
      { name: 'command', type: 'string', description: 'The command to execute', required: true },
      { name: 'cwd', type: 'string', description: 'Working directory', required: false },
      { name: 'timeout', type: 'number', description: 'Timeout in milliseconds', required: false, default: 30000 },
      { name: 'elevated', type: 'boolean', description: 'Run with admin privileges', required: false, default: false },
    ],
    riskLevel: 'medium',
    requiresApproval: false,
    reversible: false,
    examples: ['ls -la', 'git status', 'npm install'],
  },
  
  // File operations
  {
    name: 'read_file',
    type: 'file_read',
    description: 'Read the contents of a file',
    parameters: [
      { name: 'path', type: 'string', description: 'Path to the file', required: true },
      { name: 'encoding', type: 'string', description: 'File encoding', required: false, default: 'utf-8' },
      { name: 'lines', type: 'object', description: 'Line range {start, end}', required: false },
    ],
    riskLevel: 'safe',
    requiresApproval: false,
    reversible: true,
  },
  {
    name: 'write_file',
    type: 'file_write',
    description: 'Write content to a file (creates or overwrites)',
    parameters: [
      { name: 'path', type: 'string', description: 'Path to the file', required: true },
      { name: 'content', type: 'string', description: 'Content to write', required: true },
      { name: 'encoding', type: 'string', description: 'File encoding', required: false, default: 'utf-8' },
      { name: 'append', type: 'boolean', description: 'Append instead of overwrite', required: false, default: false },
    ],
    riskLevel: 'medium',
    requiresApproval: false,
    reversible: true,
  },
  {
    name: 'delete_file',
    type: 'file_delete',
    description: 'Delete a file or directory',
    parameters: [
      { name: 'path', type: 'string', description: 'Path to delete', required: true },
      { name: 'recursive', type: 'boolean', description: 'Delete recursively', required: false, default: false },
      { name: 'trash', type: 'boolean', description: 'Move to trash instead of permanent delete', required: false, default: true },
    ],
    riskLevel: 'high',
    requiresApproval: true,
    reversible: true,
  },
  {
    name: 'search_files',
    type: 'file_search',
    description: 'Search for files matching a pattern',
    parameters: [
      { name: 'directory', type: 'string', description: 'Directory to search in', required: true },
      { name: 'pattern', type: 'string', description: 'Search pattern (glob or regex)', required: true },
      { name: 'type', type: 'string', description: 'File type filter (file, directory, any)', required: false, default: 'any' },
      { name: 'maxResults', type: 'number', description: 'Maximum results', required: false, default: 100 },
    ],
    riskLevel: 'safe',
    requiresApproval: false,
    reversible: true,
  },
  {
    name: 'grep_search',
    type: 'file_search',
    description: 'Search for text content in files',
    parameters: [
      { name: 'pattern', type: 'string', description: 'Search pattern', required: true },
      { name: 'directory', type: 'string', description: 'Directory to search', required: true },
      { name: 'filePattern', type: 'string', description: 'File pattern to include', required: false },
      { name: 'caseSensitive', type: 'boolean', description: 'Case sensitive search', required: false, default: false },
    ],
    riskLevel: 'safe',
    requiresApproval: false,
    reversible: true,
  },
  
  // Application control
  {
    name: 'launch_app',
    type: 'app_launch',
    description: 'Launch an application',
    parameters: [
      { name: 'appName', type: 'string', description: 'Application name or path', required: true },
      { name: 'args', type: 'array', description: 'Arguments to pass', required: false },
      { name: 'hidden', type: 'boolean', description: 'Launch hidden', required: false, default: false },
    ],
    riskLevel: 'low',
    requiresApproval: false,
    reversible: true,
  },
  {
    name: 'quit_app',
    type: 'app_control',
    description: 'Quit an application',
    parameters: [
      { name: 'appName', type: 'string', description: 'Application name', required: true },
      { name: 'force', type: 'boolean', description: 'Force quit', required: false, default: false },
    ],
    riskLevel: 'medium',
    requiresApproval: false,
    reversible: false,
  },
  {
    name: 'run_applescript',
    type: 'app_control',
    description: 'Execute AppleScript code',
    parameters: [
      { name: 'script', type: 'string', description: 'AppleScript code', required: true },
    ],
    riskLevel: 'medium',
    requiresApproval: false,
    reversible: false,
  },
  
  // System information
  {
    name: 'get_system_info',
    type: 'system_info',
    description: 'Get system information',
    parameters: [
      { name: 'category', type: 'string', description: 'Info category (cpu, memory, disk, network, all)', required: false, default: 'all' },
    ],
    riskLevel: 'safe',
    requiresApproval: false,
    reversible: true,
  },
  {
    name: 'list_processes',
    type: 'system_info',
    description: 'List running processes',
    parameters: [
      { name: 'filter', type: 'string', description: 'Filter by name', required: false },
      { name: 'sortBy', type: 'string', description: 'Sort by (cpu, memory, name)', required: false, default: 'cpu' },
      { name: 'limit', type: 'number', description: 'Max results', required: false, default: 20 },
    ],
    riskLevel: 'safe',
    requiresApproval: false,
    reversible: true,
  },
  
  // Process control
  {
    name: 'kill_process',
    type: 'process_control',
    description: 'Kill a process',
    parameters: [
      { name: 'pid', type: 'number', description: 'Process ID', required: false },
      { name: 'name', type: 'string', description: 'Process name', required: false },
      { name: 'signal', type: 'string', description: 'Signal to send', required: false, default: 'SIGTERM' },
    ],
    riskLevel: 'high',
    requiresApproval: true,
    reversible: false,
  },
  
  // Clipboard
  {
    name: 'get_clipboard',
    type: 'clipboard',
    description: 'Get clipboard contents',
    parameters: [],
    riskLevel: 'safe',
    requiresApproval: false,
    reversible: true,
  },
  {
    name: 'set_clipboard',
    type: 'clipboard',
    description: 'Set clipboard contents',
    parameters: [
      { name: 'content', type: 'string', description: 'Content to copy', required: true },
    ],
    riskLevel: 'low',
    requiresApproval: false,
    reversible: true,
  },
  
  // Notifications
  {
    name: 'show_notification',
    type: 'notification',
    description: 'Show a system notification',
    parameters: [
      { name: 'title', type: 'string', description: 'Notification title', required: true },
      { name: 'message', type: 'string', description: 'Notification message', required: true },
      { name: 'sound', type: 'boolean', description: 'Play sound', required: false, default: true },
    ],
    riskLevel: 'safe',
    requiresApproval: false,
    reversible: false,
  },
  
  // Web requests
  {
    name: 'http_request',
    type: 'web_request',
    description: 'Make an HTTP request',
    parameters: [
      { name: 'url', type: 'string', description: 'Request URL', required: true },
      { name: 'method', type: 'string', description: 'HTTP method', required: false, default: 'GET' },
      { name: 'headers', type: 'object', description: 'Request headers', required: false },
      { name: 'body', type: 'string', description: 'Request body', required: false },
      { name: 'timeout', type: 'number', description: 'Timeout in ms', required: false, default: 30000 },
    ],
    riskLevel: 'low',
    requiresApproval: false,
    reversible: true,
  },
];

// ============================================================================
// Dangerous Command Patterns
// ============================================================================

const BLOCKED_COMMANDS = new Set([
  'rm -rf /',
  'rm -rf ~',
  'rm -rf /*',
  'sudo rm -rf /',
  'mkfs',
  ':(){:|:&};:',
  'dd if=/dev/zero of=/dev/sda',
  'chmod -R 777 /',
  '> /dev/sda',
]);

const DANGEROUS_PATTERNS: Array<{ pattern: RegExp; reason: string; level: RiskLevel }> = [
  { pattern: /rm\s+(-[rf]+\s+)*[\/~]/, reason: 'Recursive delete on root or home', level: 'critical' },
  { pattern: /sudo\s+/, reason: 'Requires administrator privileges', level: 'high' },
  { pattern: /chmod\s+-R/, reason: 'Recursive permission change', level: 'high' },
  { pattern: /chown\s+-R/, reason: 'Recursive ownership change', level: 'high' },
  { pattern: />\s*\/dev\//, reason: 'Writing to device file', level: 'critical' },
  { pattern: /curl.*\|\s*(ba)?sh/, reason: 'Piping remote script to shell', level: 'high' },
  { pattern: /eval\s+/, reason: 'Dynamic code evaluation', level: 'medium' },
  { pattern: /shutdown|reboot|halt/, reason: 'System power command', level: 'critical' },
  { pattern: /pkill\s+-9/, reason: 'Force killing processes', level: 'medium' },
  { pattern: /killall\s+/, reason: 'Killing all processes by name', level: 'medium' },
];

// ============================================================================
// ToolOrchestrator Class
// ============================================================================

export class ToolOrchestrator extends EventEmitter {
  private tools: Map<string, ToolDefinition> = new Map();
  private runningProcesses: Map<string, ChildProcess> = new Map();
  private mcpClient: any = null;
  private fileBackups: Map<string, string> = new Map(); // path -> backup content

  constructor() {
    super();
    this.registerBuiltinTools();
  }

  // ============================================================================
  // Tool Registration
  // ============================================================================

  private registerBuiltinTools(): void {
    for (const tool of BUILTIN_TOOLS) {
      this.tools.set(tool.name, tool);
    }
  }

  registerTool(tool: ToolDefinition): void {
    this.tools.set(tool.name, tool);
    this.emit('tool-registered', tool);
  }

  unregisterTool(name: string): boolean {
    const removed = this.tools.delete(name);
    if (removed) {
      this.emit('tool-unregistered', name);
    }
    return removed;
  }

  getTool(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  getAllTools(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  getToolsByType(type: ActionType): ToolDefinition[] {
    return Array.from(this.tools.values()).filter(t => t.type === type);
  }

  // ============================================================================
  // MCP Integration
  // ============================================================================

  setMCPClient(client: any): void {
    this.mcpClient = client;
  }

  async getMCPTools(): Promise<ToolDefinition[]> {
    if (!this.mcpClient) return [];

    try {
      const connectedServers = this.mcpClient.getConnectedServers?.() || [];
      const allTools = this.mcpClient.getAllTools?.() || new Map();
      const mcpTools: ToolDefinition[] = [];

      for (const server of connectedServers) {
        const tools = allTools.get(server.serverId) || [];
        for (const tool of tools) {
          mcpTools.push({
            name: `mcp:${server.serverId}:${tool.name}`,
            type: 'mcp_tool',
            description: tool.description || `MCP tool: ${tool.name}`,
            parameters: this.convertMCPSchema(tool.inputSchema),
            riskLevel: 'medium',
            requiresApproval: false,
            reversible: false,
          });
        }
      }

      return mcpTools;
    } catch (error) {
      console.error('[ToolOrchestrator] Error getting MCP tools:', error);
      return [];
    }
  }

  private convertMCPSchema(schema: any): ToolParameter[] {
    if (!schema?.properties) return [];

    const params: ToolParameter[] = [];
    const required = schema.required || [];

    for (const [name, prop] of Object.entries(schema.properties) as [string, any][]) {
      params.push({
        name,
        type: prop.type || 'string',
        description: prop.description || '',
        required: required.includes(name),
        default: prop.default,
        enum: prop.enum,
      });
    }

    return params;
  }

  // ============================================================================
  // Tool Execution
  // ============================================================================

  async executeTool(
    toolName: string,
    params: Record<string, unknown>,
    context: Partial<ToolExecutionContext> = {}
  ): Promise<ActionResult> {
    const startTime = Date.now();
    const fullContext: ToolExecutionContext = {
      workingDirectory: context.workingDirectory || process.cwd(),
      environment: context.environment || {},
      timeout: context.timeout || 30000,
      dryRun: context.dryRun || false,
      captureOutput: context.captureOutput !== false,
    };

    // Check if it's an MCP tool
    if (toolName.startsWith('mcp:')) {
      return this.executeMCPTool(toolName, params, fullContext);
    }

    const tool = this.tools.get(toolName);
    if (!tool) {
      return {
        success: false,
        error: `Unknown tool: ${toolName}`,
      };
    }

    // Validate parameters
    const validationError = this.validateParams(tool, params);
    if (validationError) {
      return {
        success: false,
        error: validationError,
      };
    }

    // Dry run mode
    if (fullContext.dryRun) {
      return {
        success: true,
        output: `[DRY RUN] Would execute: ${toolName} with params: ${JSON.stringify(params)}`,
      };
    }

    this.emit('tool-execution-start', { toolName, params });

    try {
      let result: ActionResult;

      switch (tool.type) {
        case 'command':
          result = await this.executeCommand(params, fullContext);
          break;
        case 'file_read':
          result = await this.executeFileRead(params);
          break;
        case 'file_write':
          result = await this.executeFileWrite(params);
          break;
        case 'file_delete':
          result = await this.executeFileDelete(params);
          break;
        case 'file_search':
          result = await this.executeFileSearch(toolName, params, fullContext);
          break;
        case 'app_launch':
          result = await this.executeAppLaunch(params);
          break;
        case 'app_control':
          result = await this.executeAppControl(toolName, params);
          break;
        case 'system_info':
          result = await this.executeSystemInfo(toolName, params);
          break;
        case 'process_control':
          result = await this.executeProcessControl(params);
          break;
        case 'clipboard':
          result = await this.executeClipboard(toolName, params);
          break;
        case 'notification':
          result = await this.executeNotification(params);
          break;
        case 'web_request':
          result = await this.executeWebRequest(params, fullContext);
          break;
        default:
          result = { success: false, error: `Unsupported tool type: ${tool.type}` };
      }

      this.emit('tool-execution-complete', { toolName, params, result, duration: Date.now() - startTime });
      return result;

    } catch (error) {
      const errorResult: ActionResult = {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
      this.emit('tool-execution-error', { toolName, params, error: errorResult.error });
      return errorResult;
    }
  }

  // ============================================================================
  // Command Execution
  // ============================================================================

  async executeCommand(
    params: Record<string, unknown>,
    context: ToolExecutionContext
  ): Promise<ActionResult> {
    const command = params.command as string;
    const cwd = (params.cwd as string) || context.workingDirectory;
    const timeout = (params.timeout as number) || context.timeout;
    const elevated = params.elevated as boolean;

    // Security check
    const securityCheck = this.analyzeCommandSecurity(command);
    if (securityCheck.blocked) {
      return {
        success: false,
        error: `Command blocked: ${securityCheck.reason}`,
      };
    }

    try {
      let actualCommand = command;
      let useShell: string | boolean = process.env.SHELL || '/bin/zsh';

      if (elevated && process.platform === 'darwin') {
        const escapedCommand = command.replace(/"/g, '\\"');
        actualCommand = `osascript -e 'do shell script "${escapedCommand}" with administrator privileges'`;
        useShell = false;
      }

      const execOptions: { cwd: string; timeout: number; env: NodeJS.ProcessEnv; maxBuffer: number; shell?: string } = {
        cwd,
        timeout,
        env: { ...process.env, ...context.environment },
        maxBuffer: 10 * 1024 * 1024, // 10MB
      };
      
      if (typeof useShell === 'string') {
        execOptions.shell = useShell;
      }

      const { stdout, stderr } = await execAsync(actualCommand, execOptions);

      return {
        success: true,
        output: String(stdout).trim(),
        data: { stderr: String(stderr).trim() },
        exitCode: 0,
      };

    } catch (error: any) {
      return {
        success: error.code === 0,
        output: error.stdout?.trim() || '',
        error: error.stderr?.trim() || error.message,
        exitCode: error.code || 1,
      };
    }
  }

  analyzeCommandSecurity(command: string): { blocked: boolean; reason?: string; riskLevel: RiskLevel } {
    const normalizedCommand = command.toLowerCase().trim();

    // Check blocked commands
    for (const blocked of BLOCKED_COMMANDS) {
      if (normalizedCommand.includes(blocked.toLowerCase())) {
        return { blocked: true, reason: 'This command is blocked for security reasons', riskLevel: 'critical' };
      }
    }

    // Check dangerous patterns
    for (const { pattern, reason, level } of DANGEROUS_PATTERNS) {
      if (pattern.test(command)) {
        if (level === 'critical') {
          return { blocked: true, reason, riskLevel: level };
        }
        return { blocked: false, reason, riskLevel: level };
      }
    }

    return { blocked: false, riskLevel: 'safe' };
  }

  // ============================================================================
  // File Operations
  // ============================================================================

  private async executeFileRead(params: Record<string, unknown>): Promise<ActionResult> {
    const filePath = params.path as string;
    const encoding = (params.encoding as BufferEncoding) || 'utf-8';
    const lines = params.lines as { start?: number; end?: number } | undefined;

    try {
      const absolutePath = path.resolve(filePath);
      
      if (!fs.existsSync(absolutePath)) {
        return { success: false, error: `File not found: ${filePath}` };
      }

      let content = await fs.promises.readFile(absolutePath, encoding);

      if (lines) {
        const allLines = content.split('\n');
        const start = (lines.start || 1) - 1;
        const end = lines.end || allLines.length;
        content = allLines.slice(start, end).join('\n');
      }

      return {
        success: true,
        output: content,
        data: {
          path: absolutePath,
          size: Buffer.byteLength(content, encoding),
          lineCount: content.split('\n').length,
        },
      };

    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  private async executeFileWrite(params: Record<string, unknown>): Promise<ActionResult> {
    const filePath = params.path as string;
    const content = params.content as string;
    const encoding = (params.encoding as BufferEncoding) || 'utf-8';
    const append = params.append as boolean;

    try {
      const absolutePath = path.resolve(filePath);
      const dir = path.dirname(absolutePath);

      // Create directory if needed
      if (!fs.existsSync(dir)) {
        await fs.promises.mkdir(dir, { recursive: true });
      }

      // Backup existing file
      const sideEffects: SideEffect[] = [];
      if (fs.existsSync(absolutePath)) {
        const existingContent = await fs.promises.readFile(absolutePath, encoding);
        this.fileBackups.set(absolutePath, existingContent);
        sideEffects.push({
          type: 'file_modified',
          target: absolutePath,
          previousState: existingContent.substring(0, 1000),
          reversible: true,
        });
      } else {
        sideEffects.push({
          type: 'file_created',
          target: absolutePath,
          reversible: true,
        });
      }

      if (append) {
        await fs.promises.appendFile(absolutePath, content, encoding);
      } else {
        await fs.promises.writeFile(absolutePath, content, encoding);
      }

      return {
        success: true,
        output: `File ${append ? 'appended' : 'written'}: ${absolutePath}`,
        data: {
          path: absolutePath,
          size: Buffer.byteLength(content, encoding),
        },
        sideEffects,
      };

    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  private async executeFileDelete(params: Record<string, unknown>): Promise<ActionResult> {
    const filePath = params.path as string;
    const recursive = params.recursive as boolean;
    const trash = params.trash !== false;

    try {
      const absolutePath = path.resolve(filePath);

      if (!fs.existsSync(absolutePath)) {
        return { success: false, error: `Path not found: ${filePath}` };
      }

      const stats = await fs.promises.stat(absolutePath);
      const sideEffects: SideEffect[] = [];

      if (trash && process.platform === 'darwin') {
        // Move to trash on macOS
        await execAsync(`osascript -e 'tell application "Finder" to delete POSIX file "${absolutePath}"'`);
        sideEffects.push({
          type: 'file_deleted',
          target: absolutePath,
          previousState: stats.isDirectory() ? 'directory' : 'file',
          reversible: true,
        });
      } else {
        // Backup file content before deletion
        if (stats.isFile()) {
          const content = await fs.promises.readFile(absolutePath, 'utf-8');
          this.fileBackups.set(absolutePath, content);
        }

        if (stats.isDirectory() && recursive) {
          await fs.promises.rm(absolutePath, { recursive: true });
        } else {
          await fs.promises.unlink(absolutePath);
        }

        sideEffects.push({
          type: 'file_deleted',
          target: absolutePath,
          reversible: !!this.fileBackups.get(absolutePath),
        });
      }

      return {
        success: true,
        output: `Deleted: ${absolutePath}`,
        sideEffects,
      };

    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  private async executeFileSearch(
    toolName: string,
    params: Record<string, unknown>,
    context: ToolExecutionContext
  ): Promise<ActionResult> {
    if (toolName === 'grep_search') {
      return this.executeGrepSearch(params, context);
    }

    const directory = (params.directory as string) || context.workingDirectory;
    const pattern = params.pattern as string;
    const type = (params.type as string) || 'any';
    const maxResults = (params.maxResults as number) || 100;

    try {
      let command: string;
      
      if (process.platform === 'darwin' || process.platform === 'linux') {
        const typeFlag = type === 'file' ? '-type f' : type === 'directory' ? '-type d' : '';
        command = `find "${directory}" -name "${pattern}" ${typeFlag} 2>/dev/null | head -${maxResults}`;
      } else {
        command = `dir /s /b "${directory}\\${pattern}" 2>nul`;
      }

      const { stdout } = await execAsync(command, { timeout: context.timeout });
      const files = stdout.trim().split('\n').filter(Boolean);

      return {
        success: true,
        output: files.join('\n'),
        data: { count: files.length, files },
      };

    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  private async executeGrepSearch(
    params: Record<string, unknown>,
    context: ToolExecutionContext
  ): Promise<ActionResult> {
    const pattern = params.pattern as string;
    const directory = (params.directory as string) || context.workingDirectory;
    const filePattern = params.filePattern as string | undefined;
    const caseSensitive = params.caseSensitive as boolean;

    try {
      const flags = caseSensitive ? '' : '-i';
      const includeFlag = filePattern ? `--include="${filePattern}"` : '';
      
      const command = `grep -rn ${flags} ${includeFlag} "${pattern}" "${directory}" 2>/dev/null | head -100`;
      const { stdout } = await execAsync(command, { timeout: context.timeout });

      const matches = stdout.trim().split('\n').filter(Boolean);

      return {
        success: true,
        output: stdout.trim(),
        data: { count: matches.length, matches },
      };

    } catch (error: any) {
      // grep returns exit code 1 when no matches found
      if (error.code === 1 && !error.stderr) {
        return { success: true, output: 'No matches found', data: { count: 0, matches: [] } };
      }
      return { success: false, error: error.message };
    }
  }

  // ============================================================================
  // Application Control
  // ============================================================================

  private async executeAppLaunch(params: Record<string, unknown>): Promise<ActionResult> {
    const appName = params.appName as string;
    const args = (params.args as string[]) || [];
    const hidden = params.hidden as boolean;

    try {
      if (process.platform === 'darwin') {
        const hiddenFlag = hidden ? '-g' : '';
        const argsStr = args.length > 0 ? `--args ${args.join(' ')}` : '';
        await execAsync(`open ${hiddenFlag} -a "${appName}" ${argsStr}`);
      } else if (process.platform === 'win32') {
        await execAsync(`start "" "${appName}" ${args.join(' ')}`);
      } else {
        await execAsync(`${appName} ${args.join(' ')} &`);
      }

      return {
        success: true,
        output: `Launched: ${appName}`,
        sideEffects: [{
          type: 'process_started',
          target: appName,
          reversible: true,
        }],
      };

    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  private async executeAppControl(
    toolName: string,
    params: Record<string, unknown>
  ): Promise<ActionResult> {
    if (toolName === 'quit_app') {
      const appName = params.appName as string;
      const force = params.force as boolean;

      try {
        if (process.platform === 'darwin') {
          if (force) {
            await execAsync(`pkill -9 -f "${appName}"`);
          } else {
            await execAsync(`osascript -e 'tell application "${appName}" to quit'`);
          }
        } else {
          await execAsync(`taskkill ${force ? '/F' : ''} /IM "${appName}"`);
        }

        return { success: true, output: `Quit: ${appName}` };
      } catch (error: any) {
        return { success: false, error: error.message };
      }
    }

    if (toolName === 'run_applescript') {
      const script = params.script as string;

      try {
        const { stdout } = await execAsync(`osascript -e '${script.replace(/'/g, "'\"'\"'")}'`);
        return { success: true, output: stdout.trim() };
      } catch (error: any) {
        return { success: false, error: error.message };
      }
    }

    return { success: false, error: `Unknown app control tool: ${toolName}` };
  }

  // ============================================================================
  // System Information
  // ============================================================================

  private async executeSystemInfo(
    toolName: string,
    params: Record<string, unknown>
  ): Promise<ActionResult> {
    if (toolName === 'list_processes') {
      return this.listProcesses(params);
    }

    const category = (params.category as string) || 'all';

    try {
      const info: Record<string, unknown> = {};

      if (category === 'all' || category === 'cpu') {
        const cpus = os.cpus();
        info.cpu = {
          model: cpus[0]?.model,
          cores: cpus.length,
          arch: os.arch(),
        };
      }

      if (category === 'all' || category === 'memory') {
        info.memory = {
          total: os.totalmem(),
          free: os.freemem(),
          used: os.totalmem() - os.freemem(),
        };
      }

      if (category === 'all' || category === 'disk') {
        const { stdout } = await execAsync('df -h / | tail -1');
        info.disk = stdout.trim();
      }

      if (category === 'all' || category === 'network') {
        const interfaces = os.networkInterfaces();
        info.network = Object.fromEntries(
          Object.entries(interfaces).map(([name, addrs]) => [
            name,
            addrs?.filter(a => a.family === 'IPv4').map(a => a.address),
          ])
        );
      }

      return {
        success: true,
        output: JSON.stringify(info, null, 2),
        data: info,
      };

    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  private async listProcesses(params: Record<string, unknown>): Promise<ActionResult> {
    const filter = params.filter as string | undefined;
    const sortBy = (params.sortBy as string) || 'cpu';
    const limit = (params.limit as number) || 20;

    try {
      const sortFlag = sortBy === 'memory' ? '-%mem' : sortBy === 'name' ? 'comm' : '-%cpu';
      let command = `ps aux --sort=${sortFlag} | head -${limit + 1}`;
      
      if (filter) {
        command = `ps aux | grep -i "${filter}" | grep -v grep | head -${limit}`;
      }

      const { stdout } = await execAsync(command);
      
      return {
        success: true,
        output: stdout.trim(),
      };

    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  // ============================================================================
  // Process Control
  // ============================================================================

  private async executeProcessControl(params: Record<string, unknown>): Promise<ActionResult> {
    const pid = params.pid as number | undefined;
    const name = params.name as string | undefined;
    const signal = (params.signal as string) || 'SIGTERM';

    if (!pid && !name) {
      return { success: false, error: 'Either pid or name is required' };
    }

    try {
      if (pid) {
        process.kill(pid, signal as NodeJS.Signals);
      } else if (name) {
        await execAsync(`pkill ${signal === 'SIGKILL' ? '-9' : ''} -f "${name}"`);
      }

      return {
        success: true,
        output: `Sent ${signal} to ${pid || name}`,
        sideEffects: [{
          type: 'process_killed',
          target: String(pid || name),
          reversible: false,
        }],
      };

    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  // ============================================================================
  // Clipboard Operations
  // ============================================================================

  private async executeClipboard(
    toolName: string,
    params: Record<string, unknown>
  ): Promise<ActionResult> {
    try {
      if (toolName === 'get_clipboard') {
        if (process.platform === 'darwin') {
          const { stdout } = await execAsync('pbpaste');
          return { success: true, output: stdout };
        } else {
          return { success: false, error: 'Clipboard not supported on this platform' };
        }
      }

      if (toolName === 'set_clipboard') {
        const content = params.content as string;
        if (process.platform === 'darwin') {
          await execAsync(`echo "${content.replace(/"/g, '\\"')}" | pbcopy`);
          return { success: true, output: 'Content copied to clipboard' };
        } else {
          return { success: false, error: 'Clipboard not supported on this platform' };
        }
      }

      return { success: false, error: `Unknown clipboard tool: ${toolName}` };

    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  // ============================================================================
  // Notifications
  // ============================================================================

  private async executeNotification(params: Record<string, unknown>): Promise<ActionResult> {
    const title = params.title as string;
    const message = params.message as string;
    const sound = params.sound !== false;

    try {
      if (process.platform === 'darwin') {
        const soundStr = sound ? 'sound name "default"' : '';
        await execAsync(
          `osascript -e 'display notification "${message}" with title "${title}" ${soundStr}'`
        );
        return { success: true, output: 'Notification shown' };
      } else {
        return { success: false, error: 'Notifications not supported on this platform' };
      }

    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  // ============================================================================
  // Web Requests
  // ============================================================================

  private async executeWebRequest(
    params: Record<string, unknown>,
    context: ToolExecutionContext
  ): Promise<ActionResult> {
    const url = params.url as string;
    const method = (params.method as string) || 'GET';
    const headers = params.headers as Record<string, string> | undefined;
    const body = params.body as string | undefined;
    const timeout = (params.timeout as number) || context.timeout;

    try {
      let curlCmd = `curl -s -X ${method} --max-time ${Math.floor(timeout / 1000)}`;
      
      if (headers) {
        for (const [key, value] of Object.entries(headers)) {
          curlCmd += ` -H "${key}: ${value}"`;
        }
      }
      
      if (body) {
        curlCmd += ` -d '${body.replace(/'/g, "'\"'\"'")}'`;
      }
      
      curlCmd += ` "${url}"`;

      const { stdout } = await execAsync(curlCmd, { timeout });

      return {
        success: true,
        output: stdout,
        data: { url, method },
      };

    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  // ============================================================================
  // MCP Tool Execution
  // ============================================================================

  private async executeMCPTool(
    toolName: string,
    params: Record<string, unknown>,
    context: ToolExecutionContext
  ): Promise<ActionResult> {
    if (!this.mcpClient) {
      return { success: false, error: 'MCP client not available' };
    }

    try {
      // Parse tool name: mcp:serverId:toolName
      const parts = toolName.split(':');
      if (parts.length < 3) {
        return { success: false, error: `Invalid MCP tool name: ${toolName}` };
      }

      const serverId = parts[1];
      const mcpToolName = parts.slice(2).join(':');

      const result = await this.mcpClient.callTool(serverId, mcpToolName, params);

      return {
        success: result.success,
        output: typeof result.result === 'string' ? result.result : JSON.stringify(result.result, null, 2),
        data: result.result,
        error: result.error,
      };

    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  // ============================================================================
  // Validation
  // ============================================================================

  private validateParams(tool: ToolDefinition, params: Record<string, unknown>): string | null {
    for (const param of tool.parameters) {
      if (param.required && !(param.name in params)) {
        return `Missing required parameter: ${param.name}`;
      }

      if (param.name in params) {
        const value = params[param.name];
        
        // Type checking
        if (param.type === 'string' && typeof value !== 'string') {
          return `Parameter ${param.name} must be a string`;
        }
        if (param.type === 'number' && typeof value !== 'number') {
          return `Parameter ${param.name} must be a number`;
        }
        if (param.type === 'boolean' && typeof value !== 'boolean') {
          return `Parameter ${param.name} must be a boolean`;
        }
        if (param.type === 'array' && !Array.isArray(value)) {
          return `Parameter ${param.name} must be an array`;
        }

        // Enum validation
        if (param.enum && !param.enum.includes(value)) {
          return `Parameter ${param.name} must be one of: ${param.enum.join(', ')}`;
        }
      }
    }

    return null;
  }

  // ============================================================================
  // Rollback Support
  // ============================================================================

  async rollbackFileChange(filePath: string): Promise<boolean> {
    const backup = this.fileBackups.get(filePath);
    if (!backup) {
      return false;
    }

    try {
      await fs.promises.writeFile(filePath, backup, 'utf-8');
      this.fileBackups.delete(filePath);
      return true;
    } catch {
      return false;
    }
  }

  clearBackups(): void {
    this.fileBackups.clear();
  }

  // ============================================================================
  // Tool Discovery for AI
  // ============================================================================

  getToolsForAI(): string {
    let toolsDoc = '## Available Tools\n\n';

    for (const tool of this.tools.values()) {
      toolsDoc += `### ${tool.name}\n`;
      toolsDoc += `${tool.description}\n`;
      toolsDoc += `Risk Level: ${tool.riskLevel}\n`;
      
      if (tool.parameters.length > 0) {
        toolsDoc += 'Parameters:\n';
        for (const param of tool.parameters) {
          const reqStr = param.required ? '(required)' : '(optional)';
          toolsDoc += `- \`${param.name}\` (${param.type}) ${reqStr}: ${param.description}\n`;
        }
      }
      
      if (tool.examples) {
        toolsDoc += `Examples: ${tool.examples.join(', ')}\n`;
      }
      
      toolsDoc += '\n';
    }

    return toolsDoc;
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

let toolOrchestratorInstance: ToolOrchestrator | null = null;

export function getToolOrchestrator(): ToolOrchestrator {
  if (!toolOrchestratorInstance) {
    toolOrchestratorInstance = new ToolOrchestrator();
  }
  return toolOrchestratorInstance;
}
