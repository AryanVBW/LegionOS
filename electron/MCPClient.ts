/**
 * MCP Client - Handles communication with MCP servers via JSON-RPC over stdio
 * This enables actual tool execution for Browser MCP and other MCP servers
 */

import { ChildProcess } from 'child_process';
import { EventEmitter } from 'events';
import { store, StoredMCPLogEntry } from './store';
import { BrowserWindow } from 'electron';

// Control logging
const LOG_ENABLED = process.type === 'browser';

// Late-bound ConsoleWindowManager (to avoid circular dependencies)
let consoleWindowManager: any = null;
const getConsoleWindowManager = async () => {
  if (!consoleWindowManager) {
    try {
      const module = await import('./ConsoleWindowManager');
      consoleWindowManager = module.consoleWindowManager;
    } catch (e) {
      // ConsoleWindowManager not available yet
    }
  }
  return consoleWindowManager;
};

// JSON-RPC types
interface JsonRpcRequest {
  jsonrpc: '2.0';
  id: number | string;
  method: string;
  params?: any;
}

interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: number | string;
  result?: any;
  error?: {
    code: number;
    message: string;
    data?: any;
  };
}

interface JsonRpcNotification {
  jsonrpc: '2.0';
  method: string;
  params?: any;
}

// MCP Protocol types
export interface MCPTool {
  name: string;
  description?: string;
  inputSchema?: {
    type: 'object';
    properties?: Record<string, any>;
    required?: string[];
  };
}

export interface MCPToolCallResult {
  success: boolean;
  result?: any;
  error?: string;
  toolName: string;
  executionTime: number;
}

export interface MCPServerConnection {
  serverId: string;
  serverName: string;
  process: ChildProcess;
  tools: MCPTool[];
  isInitialized: boolean;
  pendingRequests: Map<number | string, {
    resolve: (value: any) => void;
    reject: (error: Error) => void;
    timeout: NodeJS.Timeout;
  }>;
}

class MCPClient extends EventEmitter {
  private connections: Map<string, MCPServerConnection> = new Map();
  private requestIdCounter: number = 1;
  private currentSessionId: string;
  private logBuffer: string = '';

  constructor() {
    super();
    this.currentSessionId = this.generateSessionId();
  }

  private generateSessionId(): string {
    return `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateLogId(): string {
    return `log-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Add an MCP log entry to persistent storage and forward to PowerHub Console
   */
  public addMCPLog(entry: Omit<StoredMCPLogEntry, 'id' | 'sessionId'>): void {
    const fullEntry: StoredMCPLogEntry = {
      ...entry,
      id: this.generateLogId(),
      sessionId: this.currentSessionId
    };

    const logs = (store as any).get('mcpLogs') as StoredMCPLogEntry[] || [];
    const maxEntries = (store as any).get('mcpLogsMaxEntries') as number || 1000;

    logs.push(fullEntry);

    // Trim old logs if exceeding max
    while (logs.length > maxEntries) {
      logs.shift();
    }

    (store as any).set('mcpLogs', logs);

    // Emit event for real-time UI updates
    this.emit('log', fullEntry);

    // Forward log to PowerHub Console window
    getConsoleWindowManager().then(manager => {
      if (manager) {
        manager.sendMCPLog(fullEntry);
      }
    }).catch(() => { /* ignore if not available */ });

    // Also send via IPC to all renderer windows
    BrowserWindow.getAllWindows().forEach(win => {
      if (!win.isDestroyed()) {
        win.webContents.send('mcp-log', fullEntry);
      }
    });

    if (LOG_ENABLED) {
      console.log(`[MCP Log] ${entry.type}: ${entry.mcpName} - ${entry.message}`);
    }
  }

  /**
   * Get all MCP logs
   */
  public getMCPLogs(): StoredMCPLogEntry[] {
    return (store as any).get('mcpLogs') as StoredMCPLogEntry[] || [];
  }

  /**
   * Get logs for current session
   */
  public getCurrentSessionLogs(): StoredMCPLogEntry[] {
    const logs = this.getMCPLogs();
    return logs.filter(log => log.sessionId === this.currentSessionId);
  }

  /**
   * Clear all MCP logs
   */
  public clearMCPLogs(): void {
    (store as any).set('mcpLogs', []);
  }

  /**
   * Connect to an MCP server process
   */
  public async connectToServer(
    serverId: string,
    serverName: string,
    process: ChildProcess
  ): Promise<boolean> {
    if (this.connections.has(serverId)) {
      if (LOG_ENABLED) console.log(`Already connected to MCP server: ${serverName}`);
      return true;
    }

    const connection: MCPServerConnection = {
      serverId,
      serverName,
      process,
      tools: [],
      isInitialized: false,
      pendingRequests: new Map()
    };

    this.connections.set(serverId, connection);

    // Set up stdio communication
    this.setupProcessCommunication(connection);

    this.addMCPLog({
      timestamp: Date.now(),
      type: 'info',
      mcpName: serverName,
      message: `Connecting to MCP server...`
    });

    try {
      // Initialize the MCP connection
      await this.initializeConnection(connection);

      // List available tools
      await this.listTools(serverId);

      connection.isInitialized = true;

      this.addMCPLog({
        timestamp: Date.now(),
        type: 'success',
        mcpName: serverName,
        message: `Connected successfully. ${connection.tools.length} tools available.`,
        details: connection.tools.map(t => t.name).join(', ')
      });

      return true;
    } catch (error) {
      this.addMCPLog({
        timestamp: Date.now(),
        type: 'error',
        mcpName: serverName,
        message: `Failed to connect: ${error instanceof Error ? error.message : 'Unknown error'}`
      });
      this.connections.delete(serverId);
      return false;
    }
  }

  /**
   * Set up stdio communication with the MCP server process
   */
  private setupProcessCommunication(connection: MCPServerConnection): void {
    const { process, serverName } = connection;

    if (!process.stdout || !process.stderr) {
      throw new Error('Process does not have stdout/stderr');
    }

    // Handle stdout (JSON-RPC responses)
    process.stdout.on('data', (data: Buffer) => {
      this.logBuffer += data.toString();

      // Process complete JSON-RPC messages (newline-delimited)
      const lines = this.logBuffer.split('\n');
      this.logBuffer = lines.pop() || ''; // Keep incomplete line in buffer

      for (const line of lines) {
        if (line.trim()) {
          try {
            const message = JSON.parse(line);
            this.handleMessage(connection, message);
          } catch (e) {
            if (LOG_ENABLED) console.log(`[${serverName}] Non-JSON output:`, line);
          }
        }
      }
    });

    // Handle stderr (logs/errors)
    process.stderr.on('data', (data: Buffer) => {
      const message = data.toString().trim();
      if (message) {
        if (LOG_ENABLED) console.log(`[${serverName}] stderr:`, message);
        this.addMCPLog({
          timestamp: Date.now(),
          type: 'warning',
          mcpName: serverName,
          message: `Server log: ${message.substring(0, 200)}`
        });
      }
    });

    // Handle process exit
    process.on('exit', (code) => {
      if (LOG_ENABLED) console.log(`[${serverName}] Process exited with code ${code}`);
      this.connections.delete(connection.serverId);
      this.addMCPLog({
        timestamp: Date.now(),
        type: code === 0 ? 'info' : 'error',
        mcpName: serverName,
        message: `Server process exited with code ${code}`
      });
    });
  }

  /**
   * Handle incoming JSON-RPC message
   */
  private handleMessage(connection: MCPServerConnection, message: JsonRpcResponse | JsonRpcNotification): void {
    if ('id' in message && message.id !== undefined) {
      // This is a response to a request
      const pending = connection.pendingRequests.get(message.id);
      if (pending) {
        clearTimeout(pending.timeout);
        connection.pendingRequests.delete(message.id);

        if (message.error) {
          pending.reject(new Error(message.error.message));
        } else {
          pending.resolve(message.result);
        }
      }
    } else if ('method' in message) {
      // This is a notification from the server
      this.handleNotification(connection, message as JsonRpcNotification);
    }
  }

  /**
   * Handle server notifications
   */
  private handleNotification(connection: MCPServerConnection, notification: JsonRpcNotification): void {
    if (LOG_ENABLED) {
      console.log(`[${connection.serverName}] Notification:`, notification.method);
    }

    this.addMCPLog({
      timestamp: Date.now(),
      type: 'info',
      mcpName: connection.serverName,
      message: `Notification: ${notification.method}`,
      details: JSON.stringify(notification.params)
    });
  }

  /**
   * Send a JSON-RPC request to an MCP server
   */
  private async sendRequest(connection: MCPServerConnection, method: string, params?: any): Promise<any> {
    return new Promise((resolve, reject) => {
      const id = this.requestIdCounter++;

      const request: JsonRpcRequest = {
        jsonrpc: '2.0',
        id,
        method,
        params
      };

      const timeout = setTimeout(() => {
        connection.pendingRequests.delete(id);
        reject(new Error(`Request timeout: ${method}`));
      }, 30000); // 30 second timeout

      connection.pendingRequests.set(id, { resolve, reject, timeout });

      const requestStr = JSON.stringify(request) + '\n';

      if (connection.process.stdin) {
        connection.process.stdin.write(requestStr);
      } else {
        clearTimeout(timeout);
        connection.pendingRequests.delete(id);
        reject(new Error('Process stdin not available'));
      }
    });
  }

  /**
   * Initialize MCP connection (handshake)
   */
  private async initializeConnection(connection: MCPServerConnection): Promise<void> {
    const result = await this.sendRequest(connection, 'initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {
        tools: {},
        resources: {}
      },
      clientInfo: {
        name: 'Nexus-V',
        version: '1.0.0'
      }
    });

    if (LOG_ENABLED) console.log(`[${connection.serverName}] Initialize result:`, result);

    // Send initialized notification
    const notification: JsonRpcNotification = {
      jsonrpc: '2.0',
      method: 'notifications/initialized'
    };

    if (connection.process.stdin) {
      connection.process.stdin.write(JSON.stringify(notification) + '\n');
    }
  }

  /**
   * List available tools from an MCP server
   */
  public async listTools(serverId: string): Promise<MCPTool[]> {
    const connection = this.connections.get(serverId);
    if (!connection) {
      throw new Error(`Not connected to server: ${serverId}`);
    }

    try {
      const result = await this.sendRequest(connection, 'tools/list', {});
      connection.tools = result.tools || [];
      return connection.tools;
    } catch (error) {
      if (LOG_ENABLED) console.error(`Failed to list tools for ${serverId}:`, error);
      return [];
    }
  }

  /**
   * Call a tool on an MCP server
   */
  public async callTool(
    serverId: string,
    toolName: string,
    args: Record<string, any> = {}
  ): Promise<MCPToolCallResult> {
    const startTime = Date.now();
    const connection = this.connections.get(serverId);

    if (!connection) {
      return {
        success: false,
        error: `Not connected to server: ${serverId}`,
        toolName,
        executionTime: 0
      };
    }

    this.addMCPLog({
      timestamp: Date.now(),
      type: 'tool_call',
      mcpName: connection.serverName,
      message: `Calling tool: ${toolName}`,
      toolName,
      toolArgs: args
    });

    try {
      const result = await this.sendRequest(connection, 'tools/call', {
        name: toolName,
        arguments: args
      });

      const executionTime = Date.now() - startTime;

      this.addMCPLog({
        timestamp: Date.now(),
        type: 'tool_result',
        mcpName: connection.serverName,
        message: `Tool ${toolName} completed successfully`,
        toolName,
        toolResult: result,
        details: `Execution time: ${executionTime}ms`
      });

      return {
        success: true,
        result,
        toolName,
        executionTime
      };
    } catch (error) {
      const executionTime = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';

      this.addMCPLog({
        timestamp: Date.now(),
        type: 'error',
        mcpName: connection.serverName,
        message: `Tool ${toolName} failed: ${errorMessage}`,
        toolName,
        toolArgs: args
      });

      return {
        success: false,
        error: errorMessage,
        toolName,
        executionTime
      };
    }
  }

  /**
   * Get all available tools across all connected servers
   */
  public getAllTools(): Map<string, MCPTool[]> {
    const allTools = new Map<string, MCPTool[]>();
    for (const [serverId, connection] of this.connections) {
      allTools.set(serverId, connection.tools);
    }
    return allTools;
  }

  /**
   * Find which server has a specific tool
   */
  public findToolServer(toolName: string): { serverId: string; serverName: string } | null {
    for (const [serverId, connection] of this.connections) {
      if (connection.tools.some(t => t.name === toolName)) {
        return { serverId, serverName: connection.serverName };
      }
    }
    return null;
  }

  /**
   * Check if a server is connected and initialized
   */
  public isServerConnected(serverId: string): boolean {
    const connection = this.connections.get(serverId);
    return connection?.isInitialized || false;
  }

  /**
   * Get connected server info
   */
  public getConnectedServers(): Array<{ serverId: string; serverName: string; toolCount: number }> {
    return Array.from(this.connections.values()).map(conn => ({
      serverId: conn.serverId,
      serverName: conn.serverName,
      toolCount: conn.tools.length
    }));
  }

  /**
   * Disconnect from an MCP server
   */
  public disconnect(serverId: string): void {
    const connection = this.connections.get(serverId);
    if (connection) {
      // Clear pending requests
      for (const [, pending] of connection.pendingRequests) {
        clearTimeout(pending.timeout);
        pending.reject(new Error('Connection closed'));
      }
      this.connections.delete(serverId);

      this.addMCPLog({
        timestamp: Date.now(),
        type: 'info',
        mcpName: connection.serverName,
        message: 'Disconnected from server'
      });
    }
  }

  /**
   * Disconnect from all servers
   */
  public disconnectAll(): void {
    for (const serverId of this.connections.keys()) {
      this.disconnect(serverId);
    }
  }

  /**
   * Start a new session (for organizing logs)
   */
  public startNewSession(): string {
    this.currentSessionId = this.generateSessionId();
    return this.currentSessionId;
  }

  /**
   * Get current session ID
   */
  public getCurrentSessionId(): string {
    return this.currentSessionId;
  }
}

// Export singleton instance
export const mcpClient = new MCPClient();
export default mcpClient;
