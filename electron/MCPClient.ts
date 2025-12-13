/**
 * MCP Client - Handles communication with MCP servers via JSON-RPC over stdio
 * This enables actual tool execution for Browser MCP and other MCP servers
 *
 * Protocol Version: 2025-06-18 (latest with enhanced Streamable HTTP)
 */

import { ChildProcess } from 'child_process';
import { EventEmitter } from 'events';
import { store, StoredMCPLogEntry } from './store';
import { BrowserWindow } from 'electron';

// Control logging
const LOG_ENABLED = process.type === 'browser';

// Protocol version - updated to latest 2025-06-18 specification
const MCP_PROTOCOL_VERSION = '2025-06-18';

// MCP Log levels as defined in the specification
type MCPLogLevel = 'debug' | 'info' | 'notice' | 'warning' | 'error' | 'critical' | 'alert' | 'emergency';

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

/** MCP Resource type */
export interface MCPResource {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

/** MCP Prompt type */
export interface MCPPrompt {
  name: string;
  title?: string;
  description?: string;
  arguments?: Array<{
    name: string;
    description?: string;
    required?: boolean;
  }>;
}

/** Progress notification data */
export interface MCPProgressNotification {
  progressToken: string | number;
  progress: number;
  total?: number;
  message?: string;
}

/** Health metrics for a server */
export interface MCPServerHealthMetrics {
  serverId: string;
  serverName: string;
  isHealthy: boolean;
  lastHealthCheck: number;
  lastSuccessfulCheck?: number;
  consecutiveFailures: number;
  uptime: number;
  downtime: number;
  totalToolCalls: number;
  successfulToolCalls: number;
  failedToolCalls: number;
  successRate: number;
  avgResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  errorCount: number;
  lastError?: string;
  lastErrorTimestamp?: number;
  reconnectAttempts: number;
}

/** Sampling request from MCP server */
export interface MCPSamplingRequest {
  messages: Array<{
    role: 'user' | 'assistant';
    content: { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string };
  }>;
  maxTokens: number;
  systemPrompt?: string;
  includeContext?: 'none' | 'thisServer' | 'allServers';
  temperature?: number;
  stopSequences?: string[];
  modelPreferences?: {
    hints?: Array<{ name?: string }>;
    costPriority?: number;
    speedPriority?: number;
    intelligencePriority?: number;
  };
  metadata?: Record<string, unknown>;
}

/** Exponential backoff config */
interface ExponentialBackoffConfig {
  initialDelay: number;
  maxDelay: number;
  multiplier: number;
  maxRetries: number;
  jitterFactor: number;
}

const DEFAULT_BACKOFF_CONFIG: ExponentialBackoffConfig = {
  initialDelay: 1000,
  maxDelay: 30000,
  multiplier: 2,
  maxRetries: 10,
  jitterFactor: 0.1,
};

export interface MCPServerConnection {
  serverId: string;
  serverName: string;
  process: ChildProcess;
  tools: MCPTool[];
  resources: MCPResource[];
  prompts: MCPPrompt[];
  isInitialized: boolean;
  serverCapabilities?: any;
  pendingRequests: Map<number | string, {
    resolve: (value: any) => void;
    reject: (error: Error) => void;
    timeout: NodeJS.Timeout;
  }>;
  // Health monitoring
  healthMetrics: MCPServerHealthMetrics;
  healthCheckInterval?: NodeJS.Timeout;
  connectedAt?: number;
  // Reconnection state
  reconnectAttempt: number;
  isReconnecting: boolean;
  backoffConfig: ExponentialBackoffConfig;
  // Resource subscriptions
  resourceSubscriptions: Set<string>;
}

class MCPClient extends EventEmitter {
  private connections: Map<string, MCPServerConnection> = new Map();
  private requestIdCounter: number = 1;
  private currentSessionId: string;
  private logBuffer: string = '';
  private healthCheckIntervalMs: number = 30000; // 30 seconds
  private samplingHandler?: (request: MCPSamplingRequest) => Promise<any>;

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
   * Calculate exponential backoff delay with jitter
   */
  private calculateBackoffDelay(attempt: number, config: ExponentialBackoffConfig): number {
    const delay = Math.min(
      config.initialDelay * Math.pow(config.multiplier, attempt),
      config.maxDelay
    );
    const jitter = delay * config.jitterFactor * (Math.random() * 2 - 1);
    return Math.max(0, delay + jitter);
  }

  /**
   * Create initial health metrics for a server
   */
  private createInitialHealthMetrics(serverId: string, serverName: string): MCPServerHealthMetrics {
    return {
      serverId,
      serverName,
      isHealthy: false,
      lastHealthCheck: 0,
      consecutiveFailures: 0,
      uptime: 0,
      downtime: 0,
      totalToolCalls: 0,
      successfulToolCalls: 0,
      failedToolCalls: 0,
      successRate: 0,
      avgResponseTime: 0,
      minResponseTime: Infinity,
      maxResponseTime: 0,
      errorCount: 0,
      reconnectAttempts: 0,
    };
  }

  /**
   * Update health metrics after a tool call
   */
  private updateToolCallMetrics(metrics: MCPServerHealthMetrics, success: boolean, responseTime: number): void {
    metrics.totalToolCalls++;
    if (success) {
      metrics.successfulToolCalls++;
    } else {
      metrics.failedToolCalls++;
    }
    metrics.successRate = metrics.successfulToolCalls / metrics.totalToolCalls;

    // Update response time stats
    if (responseTime > 0) {
      metrics.maxResponseTime = Math.max(metrics.maxResponseTime, responseTime);
      metrics.minResponseTime = Math.min(metrics.minResponseTime, responseTime);
      // Running average
      metrics.avgResponseTime = (metrics.avgResponseTime * (metrics.totalToolCalls - 1) + responseTime) / metrics.totalToolCalls;
    }
  }

  /**
   * Set the sampling handler for AI-to-AI communication
   */
  public setSamplingHandler(handler: (request: MCPSamplingRequest) => Promise<any>): void {
    this.samplingHandler = handler;
  }

  /**
   * Set health check interval in milliseconds
   */
  public setHealthCheckInterval(intervalMs: number): void {
    this.healthCheckIntervalMs = intervalMs;
    // Restart health checks for all connections
    for (const connection of this.connections.values()) {
      if (connection.healthCheckInterval) {
        clearInterval(connection.healthCheckInterval);
      }
      this.startHealthChecks(connection);
    }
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
      resources: [],
      prompts: [],
      isInitialized: false,
      pendingRequests: new Map(),
      healthMetrics: this.createInitialHealthMetrics(serverId, serverName),
      connectedAt: Date.now(),
      reconnectAttempt: 0,
      isReconnecting: false,
      backoffConfig: { ...DEFAULT_BACKOFF_CONFIG },
      resourceSubscriptions: new Set(),
    };

    this.connections.set(serverId, connection);

    // Set up stdio communication
    this.setupProcessCommunication(connection);

    this.addMCPLog({
      timestamp: Date.now(),
      type: 'info',
      mcpName: serverName,
      message: `Connecting to MCP server (protocol version ${MCP_PROTOCOL_VERSION})...`
    });

    try {
      // Initialize the MCP connection
      await this.initializeConnection(connection);

      // List available tools, resources, and prompts in parallel
      await Promise.all([
        this.listTools(serverId),
        this.listResources(serverId),
        this.listPrompts(serverId),
      ]);

      connection.isInitialized = true;
      connection.healthMetrics.isHealthy = true;
      connection.healthMetrics.lastHealthCheck = Date.now();
      connection.healthMetrics.lastSuccessfulCheck = Date.now();

      // Start periodic health checks
      this.startHealthChecks(connection);

      this.addMCPLog({
        timestamp: Date.now(),
        type: 'success',
        mcpName: serverName,
        message: `Connected successfully. ${connection.tools.length} tools, ${connection.resources.length} resources, ${connection.prompts.length} prompts available.`,
        details: connection.tools.map(t => t.name).join(', ')
      });

      // Emit connection event
      this.emit('connected', { serverId, serverName });

      return true;
    } catch (error) {
      connection.healthMetrics.isHealthy = false;
      connection.healthMetrics.consecutiveFailures++;
      connection.healthMetrics.lastError = error instanceof Error ? error.message : 'Unknown error';
      connection.healthMetrics.lastErrorTimestamp = Date.now();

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
   * Start periodic health checks for a connection
   */
  private startHealthChecks(connection: MCPServerConnection): void {
    if (connection.healthCheckInterval) {
      clearInterval(connection.healthCheckInterval);
    }

    connection.healthCheckInterval = setInterval(async () => {
      await this.performHealthCheck(connection);
    }, this.healthCheckIntervalMs);
  }

  /**
   * Perform a health check on a connection
   */
  public async performHealthCheck(connectionOrId: MCPServerConnection | string): Promise<boolean> {
    const connection = typeof connectionOrId === 'string'
      ? this.connections.get(connectionOrId)
      : connectionOrId;

    if (!connection) {
      return false;
    }

    const startTime = Date.now();
    connection.healthMetrics.lastHealthCheck = startTime;

    try {
      // Send a ping request using tools/list as a health check
      await this.sendRequest(connection, 'ping', {});

      connection.healthMetrics.isHealthy = true;
      connection.healthMetrics.lastSuccessfulCheck = Date.now();
      connection.healthMetrics.consecutiveFailures = 0;

      // Update uptime
      if (connection.connectedAt) {
        connection.healthMetrics.uptime = Date.now() - connection.connectedAt;
      }

      this.emit('health-check', {
        serverId: connection.serverId,
        isHealthy: true,
        responseTime: Date.now() - startTime,
      });

      return true;
    } catch (error) {
      connection.healthMetrics.isHealthy = false;
      connection.healthMetrics.consecutiveFailures++;
      connection.healthMetrics.errorCount++;
      connection.healthMetrics.lastError = error instanceof Error ? error.message : 'Unknown error';
      connection.healthMetrics.lastErrorTimestamp = Date.now();

      this.emit('health-check', {
        serverId: connection.serverId,
        isHealthy: false,
        error: connection.healthMetrics.lastError,
      });

      // Attempt reconnection if too many failures
      if (connection.healthMetrics.consecutiveFailures >= 3) {
        this.emit('connection-degraded', { serverId: connection.serverId });
      }

      return false;
    }
  }

  /**
   * Get health metrics for a server
   */
  public getHealthMetrics(serverId: string): MCPServerHealthMetrics | undefined {
    return this.connections.get(serverId)?.healthMetrics;
  }

  /**
   * Get health metrics for all servers
   */
  public getAllHealthMetrics(): MCPServerHealthMetrics[] {
    return Array.from(this.connections.values()).map(conn => conn.healthMetrics);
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

    const { method, params } = notification;

    // Handle specific notification types
    switch (method) {
      case 'notifications/message':
        // MCP logging protocol
        this.handleLoggingMessage(connection, params as any);
        break;

      case 'notifications/progress':
        // Progress notification for long-running operations
        this.handleProgressNotification(connection, params as MCPProgressNotification);
        break;

      case 'notifications/tools/list_changed':
        // Tools list has changed, refresh
        this.listTools(connection.serverId).catch(err => {
          if (LOG_ENABLED) console.error(`Failed to refresh tools: ${err}`);
        });
        break;

      case 'notifications/resources/list_changed':
        // Resources list has changed, refresh
        this.listResources(connection.serverId).catch(err => {
          if (LOG_ENABLED) console.error(`Failed to refresh resources: ${err}`);
        });
        break;

      case 'notifications/resources/updated':
        // A subscribed resource was updated
        this.handleResourceUpdated(connection, params as any);
        break;

      case 'notifications/prompts/list_changed':
        // Prompts list has changed, refresh
        this.listPrompts(connection.serverId).catch(err => {
          if (LOG_ENABLED) console.error(`Failed to refresh prompts: ${err}`);
        });
        break;

      default:
        this.addMCPLog({
          timestamp: Date.now(),
          type: 'info',
          mcpName: connection.serverName,
          message: `Notification: ${method}`,
          details: JSON.stringify(params)
        });
    }
  }

  /**
   * Handle MCP logging messages from server
   */
  private handleLoggingMessage(connection: MCPServerConnection, params: { level: MCPLogLevel; logger?: string; data: unknown }): void {
    const { level, logger, data } = params;

    // Map MCP log levels to our log types
    const logTypeMap: Record<MCPLogLevel, 'info' | 'warning' | 'error'> = {
      debug: 'info',
      info: 'info',
      notice: 'info',
      warning: 'warning',
      error: 'error',
      critical: 'error',
      alert: 'error',
      emergency: 'error',
    };

    const logType = logTypeMap[level] || 'info';
    const loggerPrefix = logger ? `[${logger}] ` : '';
    const dataStr = typeof data === 'string' ? data : JSON.stringify(data);

    this.addMCPLog({
      timestamp: Date.now(),
      type: logType,
      mcpName: connection.serverName,
      message: `${loggerPrefix}${dataStr}`,
      details: JSON.stringify({ level, logger, data })
    });

    // Emit logging event for UI updates
    this.emit('logging', {
      serverId: connection.serverId,
      level,
      logger,
      data,
    });
  }

  /**
   * Handle progress notifications for long-running operations
   */
  private handleProgressNotification(connection: MCPServerConnection, params: MCPProgressNotification): void {
    const { progressToken, progress, total, message } = params;

    this.addMCPLog({
      timestamp: Date.now(),
      type: 'info',
      mcpName: connection.serverName,
      message: `Progress: ${message || 'Operation in progress'}`,
      details: `${progress}${total ? ` / ${total}` : ''}`
    });

    // Emit progress event for UI updates
    this.emit('progress', {
      serverId: connection.serverId,
      progressToken,
      progress,
      total,
      message,
    });
  }

  /**
   * Handle resource updated notification
   */
  private handleResourceUpdated(connection: MCPServerConnection, params: { uri: string }): void {
    const { uri } = params;

    this.addMCPLog({
      timestamp: Date.now(),
      type: 'info',
      mcpName: connection.serverName,
      message: `Resource updated: ${uri}`
    });

    // Emit resource updated event
    this.emit('resource-updated', {
      serverId: connection.serverId,
      uri,
    });
  }

  /**
   * Handle server request (for sampling)
   */
  private async handleServerRequest(connection: MCPServerConnection, request: JsonRpcRequest): Promise<void> {
    const { id, method, params } = request;

    if (method === 'sampling/createMessage') {
      // AI-to-AI sampling request
      if (this.samplingHandler) {
        try {
          const result = await this.samplingHandler(params as MCPSamplingRequest);
          this.sendResponse(connection, id, result);
        } catch (error) {
          this.sendErrorResponse(connection, id, -32000, error instanceof Error ? error.message : 'Sampling failed');
        }
      } else {
        this.sendErrorResponse(connection, id, -32601, 'Sampling not supported');
      }
    } else {
      this.sendErrorResponse(connection, id, -32601, `Method not found: ${method}`);
    }
  }

  /**
   * Send a JSON-RPC response
   */
  private sendResponse(connection: MCPServerConnection, id: number | string, result: any): void {
    const response = {
      jsonrpc: '2.0',
      id,
      result
    };

    if (connection.process.stdin) {
      connection.process.stdin.write(JSON.stringify(response) + '\n');
    }
  }

  /**
   * Send a JSON-RPC error response
   */
  private sendErrorResponse(connection: MCPServerConnection, id: number | string, code: number, message: string): void {
    const response = {
      jsonrpc: '2.0',
      id,
      error: { code, message }
    };

    if (connection.process.stdin) {
      connection.process.stdin.write(JSON.stringify(response) + '\n');
    }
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
   * Initialize MCP connection (handshake) with protocol version 2025-06-18
   */
  private async initializeConnection(connection: MCPServerConnection): Promise<void> {
    const result = await this.sendRequest(connection, 'initialize', {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: {
        // Tool capabilities
        tools: {},
        // Resource capabilities with subscription support
        resources: {
          subscribe: true,
          listChanged: true,
        },
        // Prompt capabilities
        prompts: {
          listChanged: true,
        },
        // Logging capability
        logging: {},
        // Sampling capability for AI-to-AI communication
        sampling: {},
        // Roots capability
        roots: {
          listChanged: true,
        },
      },
      clientInfo: {
        name: 'Nexus-V',
        version: '1.0.0'
      }
    });

    if (LOG_ENABLED) console.log(`[${connection.serverName}] Initialize result:`, result);

    // Store server capabilities
    connection.serverCapabilities = result?.capabilities;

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
   * List available resources from an MCP server
   */
  public async listResources(serverId: string): Promise<MCPResource[]> {
    const connection = this.connections.get(serverId);
    if (!connection) {
      throw new Error(`Not connected to server: ${serverId}`);
    }

    try {
      const result = await this.sendRequest(connection, 'resources/list', {});
      connection.resources = result.resources || [];
      return connection.resources;
    } catch (error) {
      if (LOG_ENABLED) console.error(`Failed to list resources for ${serverId}:`, error);
      return [];
    }
  }

  /**
   * Read a resource from an MCP server
   */
  public async readResource(serverId: string, uri: string): Promise<any> {
    const connection = this.connections.get(serverId);
    if (!connection) {
      throw new Error(`Not connected to server: ${serverId}`);
    }

    const result = await this.sendRequest(connection, 'resources/read', { uri });
    return result;
  }

  /**
   * Subscribe to resource updates
   */
  public async subscribeResource(serverId: string, uri: string): Promise<boolean> {
    const connection = this.connections.get(serverId);
    if (!connection) {
      throw new Error(`Not connected to server: ${serverId}`);
    }

    try {
      await this.sendRequest(connection, 'resources/subscribe', { uri });
      connection.resourceSubscriptions.add(uri);
      return true;
    } catch (error) {
      if (LOG_ENABLED) console.error(`Failed to subscribe to resource ${uri}:`, error);
      return false;
    }
  }

  /**
   * Unsubscribe from resource updates
   */
  public async unsubscribeResource(serverId: string, uri: string): Promise<boolean> {
    const connection = this.connections.get(serverId);
    if (!connection) {
      throw new Error(`Not connected to server: ${serverId}`);
    }

    try {
      await this.sendRequest(connection, 'resources/unsubscribe', { uri });
      connection.resourceSubscriptions.delete(uri);
      return true;
    } catch (error) {
      if (LOG_ENABLED) console.error(`Failed to unsubscribe from resource ${uri}:`, error);
      return false;
    }
  }

  /**
   * List available prompts from an MCP server
   */
  public async listPrompts(serverId: string): Promise<MCPPrompt[]> {
    const connection = this.connections.get(serverId);
    if (!connection) {
      throw new Error(`Not connected to server: ${serverId}`);
    }

    try {
      const result = await this.sendRequest(connection, 'prompts/list', {});
      connection.prompts = result.prompts || [];
      return connection.prompts;
    } catch (error) {
      if (LOG_ENABLED) console.error(`Failed to list prompts for ${serverId}:`, error);
      return [];
    }
  }

  /**
   * Get a prompt from an MCP server
   */
  public async getPrompt(serverId: string, promptName: string, args?: Record<string, any>): Promise<any> {
    const connection = this.connections.get(serverId);
    if (!connection) {
      throw new Error(`Not connected to server: ${serverId}`);
    }

    const result = await this.sendRequest(connection, 'prompts/get', {
      name: promptName,
      arguments: args
    });
    return result;
  }

  /**
   * Set the logging level for an MCP server
   */
  public async setLoggingLevel(serverId: string, level: MCPLogLevel): Promise<void> {
    const connection = this.connections.get(serverId);
    if (!connection) {
      throw new Error(`Not connected to server: ${serverId}`);
    }

    await this.sendRequest(connection, 'logging/setLevel', { level });
  }

  /**
   * Call a tool on an MCP server with health metrics tracking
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

      // Update health metrics
      this.updateToolCallMetrics(connection.healthMetrics, true, executionTime);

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

      // Update health metrics
      this.updateToolCallMetrics(connection.healthMetrics, false, executionTime);
      connection.healthMetrics.errorCount++;
      connection.healthMetrics.lastError = errorMessage;
      connection.healthMetrics.lastErrorTimestamp = Date.now();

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
  public getConnectedServers(): Array<{
    serverId: string;
    serverName: string;
    toolCount: number;
    resourceCount: number;
    promptCount: number;
    isHealthy: boolean;
  }> {
    return Array.from(this.connections.values()).map(conn => ({
      serverId: conn.serverId,
      serverName: conn.serverName,
      toolCount: conn.tools.length,
      resourceCount: conn.resources.length,
      promptCount: conn.prompts.length,
      isHealthy: conn.healthMetrics.isHealthy,
    }));
  }

  /**
   * Get resources for a server
   */
  public getResources(serverId: string): MCPResource[] {
    return this.connections.get(serverId)?.resources || [];
  }

  /**
   * Get prompts for a server
   */
  public getPrompts(serverId: string): MCPPrompt[] {
    return this.connections.get(serverId)?.prompts || [];
  }

  /**
   * Disconnect from an MCP server
   */
  public disconnect(serverId: string): void {
    const connection = this.connections.get(serverId);
    if (connection) {
      // Clear health check interval
      if (connection.healthCheckInterval) {
        clearInterval(connection.healthCheckInterval);
      }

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

      // Emit disconnect event
      this.emit('disconnected', { serverId, serverName: connection.serverName });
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
   * Attempt reconnection with exponential backoff
   */
  public async attemptReconnection(
    serverId: string,
    serverName: string,
    processFactory: () => ChildProcess
  ): Promise<boolean> {
    const existingConnection = this.connections.get(serverId);
    const backoffConfig = existingConnection?.backoffConfig || DEFAULT_BACKOFF_CONFIG;
    let attempt = existingConnection?.reconnectAttempt || 0;

    while (attempt < backoffConfig.maxRetries || backoffConfig.maxRetries === -1) {
      attempt++;

      const delay = this.calculateBackoffDelay(attempt - 1, backoffConfig);

      this.addMCPLog({
        timestamp: Date.now(),
        type: 'info',
        mcpName: serverName,
        message: `Reconnection attempt ${attempt}/${backoffConfig.maxRetries === -1 ? '∞' : backoffConfig.maxRetries} in ${Math.round(delay)}ms`
      });

      await new Promise(resolve => setTimeout(resolve, delay));

      try {
        const newProcess = processFactory();
        const success = await this.connectToServer(serverId, serverName, newProcess);

        if (success) {
          this.addMCPLog({
            timestamp: Date.now(),
            type: 'success',
            mcpName: serverName,
            message: `Reconnected successfully after ${attempt} attempts`
          });
          return true;
        }
      } catch (error) {
        if (LOG_ENABLED) console.error(`Reconnection attempt ${attempt} failed:`, error);
      }
    }

    this.addMCPLog({
      timestamp: Date.now(),
      type: 'error',
      mcpName: serverName,
      message: `Failed to reconnect after ${attempt} attempts`
    });

    return false;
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
