/**
 * Remote MCP Client - Handles communication with remote MCP servers via Streamable HTTP
 * Implements the MCP Streamable HTTP transport specification (2025-03-26)
 * 
 * Key features:
 * - HTTP POST for sending JSON-RPC messages
 * - Server-Sent Events (SSE) for receiving server messages
 * - Session management with MCP-Session-Id header
 * - OAuth/API key authentication support
 * - Automatic reconnection and resumability
 */

import { EventEmitter } from 'events';
import { store, StoredMCPLogEntry } from './store';

// Control logging
const LOG_ENABLED = process.type === 'browser';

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

// Remote server authentication types
export type RemoteAuthType = 'none' | 'api_key' | 'oauth' | 'bearer';

export interface RemoteAuthConfig {
  type: RemoteAuthType;
  // For API key auth
  apiKey?: string;
  apiKeyHeader?: string; // Default: 'Authorization'
  apiKeyPrefix?: string; // Default: 'Bearer'
  // For OAuth
  oauthClientId?: string;
  oauthClientSecret?: string;
  oauthTokenUrl?: string;
  oauthScopes?: string[];
  accessToken?: string;
  refreshToken?: string;
  tokenExpiresAt?: number;
}

export interface RemoteMCPServerConfig {
  /** Unique identifier */
  id: string;
  /** Display name */
  name: string;
  /** MCP endpoint URL (e.g., https://mcp.figma.com/mcp) */
  url: string;
  /** Authentication configuration */
  auth: RemoteAuthConfig;
  /** Custom headers to send with requests */
  headers?: Record<string, string>;
  /** Protocol version to use */
  protocolVersion?: string;
  /** Connection timeout in ms */
  connectionTimeout?: number;
  /** Request timeout in ms */
  requestTimeout?: number;
  /** Enable verbose logging */
  verboseLogging?: boolean;
}

export interface RemoteMCPServerConnection {
  serverId: string;
  serverName: string;
  url: string;
  sessionId?: string;
  tools: MCPTool[];
  resources: any[];
  prompts: any[];
  isInitialized: boolean;
  isConnecting: boolean;
  lastEventId?: string;
  serverCapabilities?: any;
  protocolVersion: string;
  pendingRequests: Map<number | string, {
    resolve: (value: any) => void;
    reject: (error: Error) => void;
    timeout: NodeJS.Timeout;
  }>;
  sseController?: AbortController;
}

class RemoteMCPClient extends EventEmitter {
  private connections: Map<string, RemoteMCPServerConnection> = new Map();
  private requestIdCounter: number = 1;
  private currentSessionId: string;
  private configs: Map<string, RemoteMCPServerConfig> = new Map();

  constructor() {
    super();
    this.currentSessionId = this.generateSessionId();
  }

  private generateSessionId(): string {
    return `remote-session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateLogId(): string {
    return `remote-log-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Add an MCP log entry to persistent storage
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
    
    if (LOG_ENABLED) {
      console.log(`[Remote MCP Log] ${entry.type}: ${entry.mcpName} - ${entry.message}`);
    }
  }

  /**
   * Build authorization headers based on auth config
   */
  private buildAuthHeaders(auth: RemoteAuthConfig): Record<string, string> {
    const headers: Record<string, string> = {};

    switch (auth.type) {
      case 'api_key':
        if (auth.apiKey) {
          const headerName = auth.apiKeyHeader || 'Authorization';
          const prefix = auth.apiKeyPrefix !== undefined ? auth.apiKeyPrefix : 'Bearer';
          headers[headerName] = prefix ? `${prefix} ${auth.apiKey}` : auth.apiKey;
        }
        break;

      case 'bearer':
        if (auth.accessToken) {
          headers['Authorization'] = `Bearer ${auth.accessToken}`;
        }
        break;

      case 'oauth':
        if (auth.accessToken) {
          headers['Authorization'] = `Bearer ${auth.accessToken}`;
        }
        break;

      case 'none':
      default:
        break;
    }

    return headers;
  }

  /**
   * Refresh OAuth token if expired
   */
  private async refreshOAuthToken(config: RemoteMCPServerConfig): Promise<boolean> {
    const auth = config.auth;
    
    if (auth.type !== 'oauth' || !auth.refreshToken || !auth.oauthTokenUrl) {
      return false;
    }

    // Check if token is expired
    if (auth.tokenExpiresAt && Date.now() < auth.tokenExpiresAt - 60000) {
      return true; // Token still valid
    }

    try {
      const response = await fetch(auth.oauthTokenUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: auth.refreshToken,
          client_id: auth.oauthClientId || '',
          client_secret: auth.oauthClientSecret || '',
        }),
      });

      if (!response.ok) {
        throw new Error(`Token refresh failed: ${response.status}`);
      }

      const data = await response.json();
      auth.accessToken = data.access_token;
      auth.refreshToken = data.refresh_token || auth.refreshToken;
      auth.tokenExpiresAt = Date.now() + (data.expires_in * 1000);

      // Update stored config
      this.configs.set(config.id, config);

      return true;
    } catch (error) {
      if (LOG_ENABLED) console.error('Failed to refresh OAuth token:', error);
      return false;
    }
  }

  /**
   * Connect to a remote MCP server
   */
  public async connectToServer(config: RemoteMCPServerConfig): Promise<boolean> {
    if (this.connections.has(config.id)) {
      const existing = this.connections.get(config.id)!;
      if (existing.isInitialized) {
        if (LOG_ENABLED) console.log(`Already connected to remote MCP server: ${config.name}`);
        return true;
      }
    }

    // Store config for later use
    this.configs.set(config.id, config);

    const connection: RemoteMCPServerConnection = {
      serverId: config.id,
      serverName: config.name,
      url: config.url,
      tools: [],
      resources: [],
      prompts: [],
      isInitialized: false,
      isConnecting: true,
      protocolVersion: config.protocolVersion || '2025-03-26',
      pendingRequests: new Map()
    };

    this.connections.set(config.id, connection);

    this.addMCPLog({
      timestamp: Date.now(),
      type: 'info',
      mcpName: config.name,
      message: `Connecting to remote MCP server at ${config.url}...`
    });

    try {
      // Refresh OAuth token if needed
      if (config.auth.type === 'oauth') {
        await this.refreshOAuthToken(config);
      }

      // Initialize the MCP connection
      await this.initializeConnection(config, connection);
      
      // List available tools, resources, and prompts
      await Promise.all([
        this.listTools(config.id),
        this.listResources(config.id),
        this.listPrompts(config.id)
      ]);

      connection.isInitialized = true;
      connection.isConnecting = false;

      this.addMCPLog({
        timestamp: Date.now(),
        type: 'success',
        mcpName: config.name,
        message: `Connected successfully. ${connection.tools.length} tools, ${connection.resources.length} resources available.`,
        details: connection.tools.map(t => t.name).join(', ')
      });

      // Start SSE listener for server-initiated messages
      this.startSSEListener(config, connection);

      return true;
    } catch (error) {
      connection.isConnecting = false;
      this.addMCPLog({
        timestamp: Date.now(),
        type: 'error',
        mcpName: config.name,
        message: `Failed to connect: ${error instanceof Error ? error.message : 'Unknown error'}`
      });
      this.connections.delete(config.id);
      return false;
    }
  }

  /**
   * Initialize MCP connection via HTTP POST
   */
  private async initializeConnection(
    config: RemoteMCPServerConfig,
    connection: RemoteMCPServerConnection
  ): Promise<void> {
    const initRequest: JsonRpcRequest = {
      jsonrpc: '2.0',
      id: this.requestIdCounter++,
      method: 'initialize',
      params: {
        protocolVersion: connection.protocolVersion,
        capabilities: {
          tools: {},
          resources: { subscribe: true },
          prompts: {},
          sampling: {}
        },
        clientInfo: {
          name: 'Nexus-V',
          version: '1.0.0'
        }
      }
    };

    const response = await this.sendHttpRequest(config, connection, initRequest);

    if (response.error) {
      throw new Error(response.error.message);
    }

    // Store server capabilities and session ID
    connection.serverCapabilities = response.result?.capabilities;
    
    // Check for session ID in response headers (handled in sendHttpRequest)
    if (LOG_ENABLED) {
      console.log(`[${config.name}] Initialize result:`, response.result);
    }

    // Send initialized notification
    const notification: JsonRpcNotification = {
      jsonrpc: '2.0',
      method: 'notifications/initialized'
    };

    await this.sendHttpNotification(config, connection, notification);
  }

  /**
   * Send HTTP POST request to MCP endpoint
   */
  private async sendHttpRequest(
    config: RemoteMCPServerConfig,
    connection: RemoteMCPServerConnection,
    request: JsonRpcRequest
  ): Promise<JsonRpcResponse> {
    const timeout = config.requestTimeout || 30000;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/event-stream',
        'MCP-Protocol-Version': connection.protocolVersion,
        ...this.buildAuthHeaders(config.auth),
        ...config.headers
      };

      // Include session ID if we have one
      if (connection.sessionId) {
        headers['MCP-Session-Id'] = connection.sessionId;
      }

      const response = await fetch(config.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(request),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      // Check for session ID in response headers
      const sessionId = response.headers.get('MCP-Session-Id');
      if (sessionId) {
        connection.sessionId = sessionId;
      }

      // Handle different response types
      const contentType = response.headers.get('Content-Type') || '';

      if (contentType.includes('text/event-stream')) {
        // SSE response - parse events until we get the response
        return await this.parseSSEResponse(response, connection, request.id);
      } else if (contentType.includes('application/json')) {
        // Direct JSON response
        const data = await response.json();
        return data as JsonRpcResponse;
      } else {
        throw new Error(`Unexpected content type: ${contentType}`);
      }
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(`Request timeout after ${timeout}ms`);
      }
      throw error;
    }
  }

  /**
   * Parse SSE response stream
   */
  private async parseSSEResponse(
    response: Response,
    connection: RemoteMCPServerConnection,
    expectedId: number | string
  ): Promise<JsonRpcResponse> {
    return new Promise(async (resolve, reject) => {
      const reader = response.body?.getReader();
      if (!reader) {
        reject(new Error('No response body'));
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          
          if (done) {
            reject(new Error('SSE stream ended without response'));
            return;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('id:')) {
              connection.lastEventId = line.slice(3).trim();
            } else if (line.startsWith('data:')) {
              const data = line.slice(5).trim();
              if (data) {
                try {
                  const message = JSON.parse(data);
                  
                  // Check if this is our response
                  if ('id' in message && message.id === expectedId) {
                    reader.cancel();
                    resolve(message as JsonRpcResponse);
                    return;
                  }
                  
                  // Handle notifications/requests from server
                  this.handleServerMessage(connection, message);
                } catch (e) {
                  if (LOG_ENABLED) console.warn('Failed to parse SSE data:', data);
                }
              }
            } else if (line.startsWith('retry:')) {
              // Store retry interval for reconnection
              const retryMs = parseInt(line.slice(6).trim(), 10);
              if (!isNaN(retryMs)) {
                (connection as any).retryInterval = retryMs;
              }
            }
          }
        }
      } catch (error) {
        reader.cancel();
        reject(error);
      }
    });
  }

  /**
   * Send HTTP notification (no response expected)
   */
  private async sendHttpNotification(
    config: RemoteMCPServerConfig,
    connection: RemoteMCPServerConnection,
    notification: JsonRpcNotification
  ): Promise<void> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json, text/event-stream',
      'MCP-Protocol-Version': connection.protocolVersion,
      ...this.buildAuthHeaders(config.auth),
      ...config.headers
    };

    if (connection.sessionId) {
      headers['MCP-Session-Id'] = connection.sessionId;
    }

    const response = await fetch(config.url, {
      method: 'POST',
      headers,
      body: JSON.stringify(notification)
    });

    if (response.status !== 202 && !response.ok) {
      throw new Error(`Notification failed: ${response.status}`);
    }
  }

  /**
   * Start SSE listener for server-initiated messages
   */
  private startSSEListener(
    config: RemoteMCPServerConfig,
    connection: RemoteMCPServerConnection
  ): void {
    // Abort any existing SSE connection
    if (connection.sseController) {
      connection.sseController.abort();
    }

    connection.sseController = new AbortController();

    const startListener = async () => {
      try {
        const headers: Record<string, string> = {
          'Accept': 'text/event-stream',
          'MCP-Protocol-Version': connection.protocolVersion,
          ...this.buildAuthHeaders(config.auth),
          ...config.headers
        };

        if (connection.sessionId) {
          headers['MCP-Session-Id'] = connection.sessionId;
        }

        if (connection.lastEventId) {
          headers['Last-Event-ID'] = connection.lastEventId;
        }

        const response = await fetch(config.url, {
          method: 'GET',
          headers,
          signal: connection.sseController?.signal
        });

        if (response.status === 405) {
          // Server doesn't support GET SSE - that's okay
          if (LOG_ENABLED) console.log(`[${config.name}] Server doesn't support SSE GET endpoint`);
          return;
        }

        if (!response.ok) {
          throw new Error(`SSE connection failed: ${response.status}`);
        }

        const reader = response.body?.getReader();
        if (!reader) return;

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          
          if (done) {
            // Connection closed - attempt reconnect
            const retryInterval = (connection as any).retryInterval || 3000;
            setTimeout(() => {
              if (connection.isInitialized && !connection.sseController?.signal.aborted) {
                startListener();
              }
            }, retryInterval);
            return;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('id:')) {
              connection.lastEventId = line.slice(3).trim();
            } else if (line.startsWith('data:')) {
              const data = line.slice(5).trim();
              if (data) {
                try {
                  const message = JSON.parse(data);
                  this.handleServerMessage(connection, message);
                } catch (e) {
                  // Ignore parse errors
                }
              }
            }
          }
        }
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          return; // Intentional disconnect
        }
        if (LOG_ENABLED) console.error(`[${config.name}] SSE error:`, error);
        
        // Attempt reconnect after delay
        const retryInterval = (connection as any).retryInterval || 5000;
        setTimeout(() => {
          if (connection.isInitialized && !connection.sseController?.signal.aborted) {
            startListener();
          }
        }, retryInterval);
      }
    };

    startListener();
  }

  /**
   * Handle server-initiated messages
   */
  private handleServerMessage(
    connection: RemoteMCPServerConnection,
    message: JsonRpcRequest | JsonRpcNotification | JsonRpcResponse
  ): void {
    if ('method' in message) {
      // Notification or request from server
      if (LOG_ENABLED) {
        console.log(`[${connection.serverName}] Server message:`, message.method);
      }

      this.addMCPLog({
        timestamp: Date.now(),
        type: 'info',
        mcpName: connection.serverName,
        message: `Server notification: ${message.method}`,
        details: JSON.stringify(message.params)
      });

      // Emit event for handling
      this.emit('server-message', {
        serverId: connection.serverId,
        message
      });

      // Handle specific notifications
      if (message.method === 'notifications/tools/list_changed') {
        this.listTools(connection.serverId).catch(console.error);
      } else if (message.method === 'notifications/resources/list_changed') {
        this.listResources(connection.serverId).catch(console.error);
      }
    }
  }

  /**
   * List available tools from a remote MCP server
   */
  public async listTools(serverId: string): Promise<MCPTool[]> {
    const connection = this.connections.get(serverId);
    const config = this.configs.get(serverId);
    
    if (!connection || !config) {
      throw new Error(`Not connected to server: ${serverId}`);
    }

    try {
      const request: JsonRpcRequest = {
        jsonrpc: '2.0',
        id: this.requestIdCounter++,
        method: 'tools/list',
        params: {}
      };

      const response = await this.sendHttpRequest(config, connection, request);
      
      if (response.error) {
        throw new Error(response.error.message);
      }

      connection.tools = response.result?.tools || [];
      return connection.tools;
    } catch (error) {
      if (LOG_ENABLED) console.error(`Failed to list tools for ${serverId}:`, error);
      return [];
    }
  }

  /**
   * List available resources from a remote MCP server
   */
  public async listResources(serverId: string): Promise<any[]> {
    const connection = this.connections.get(serverId);
    const config = this.configs.get(serverId);
    
    if (!connection || !config) {
      throw new Error(`Not connected to server: ${serverId}`);
    }

    try {
      const request: JsonRpcRequest = {
        jsonrpc: '2.0',
        id: this.requestIdCounter++,
        method: 'resources/list',
        params: {}
      };

      const response = await this.sendHttpRequest(config, connection, request);
      
      if (response.error) {
        // Resources might not be supported
        return [];
      }

      connection.resources = response.result?.resources || [];
      return connection.resources;
    } catch (error) {
      if (LOG_ENABLED) console.error(`Failed to list resources for ${serverId}:`, error);
      return [];
    }
  }

  /**
   * List available prompts from a remote MCP server
   */
  public async listPrompts(serverId: string): Promise<any[]> {
    const connection = this.connections.get(serverId);
    const config = this.configs.get(serverId);
    
    if (!connection || !config) {
      throw new Error(`Not connected to server: ${serverId}`);
    }

    try {
      const request: JsonRpcRequest = {
        jsonrpc: '2.0',
        id: this.requestIdCounter++,
        method: 'prompts/list',
        params: {}
      };

      const response = await this.sendHttpRequest(config, connection, request);
      
      if (response.error) {
        // Prompts might not be supported
        return [];
      }

      connection.prompts = response.result?.prompts || [];
      return connection.prompts;
    } catch (error) {
      if (LOG_ENABLED) console.error(`Failed to list prompts for ${serverId}:`, error);
      return [];
    }
  }

  /**
   * Call a tool on a remote MCP server
   */
  public async callTool(
    serverId: string,
    toolName: string,
    args: Record<string, any> = {}
  ): Promise<MCPToolCallResult> {
    const startTime = Date.now();
    const connection = this.connections.get(serverId);
    const config = this.configs.get(serverId);
    
    if (!connection || !config) {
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
      message: `Calling remote tool: ${toolName}`,
      toolName,
      toolArgs: args
    });

    try {
      // Refresh OAuth token if needed
      if (config.auth.type === 'oauth') {
        await this.refreshOAuthToken(config);
      }

      const request: JsonRpcRequest = {
        jsonrpc: '2.0',
        id: this.requestIdCounter++,
        method: 'tools/call',
        params: {
          name: toolName,
          arguments: args
        }
      };

      const response = await this.sendHttpRequest(config, connection, request);
      const executionTime = Date.now() - startTime;

      if (response.error) {
        this.addMCPLog({
          timestamp: Date.now(),
          type: 'error',
          mcpName: connection.serverName,
          message: `Remote tool ${toolName} failed: ${response.error.message}`,
          toolName,
          toolArgs: args
        });

        return {
          success: false,
          error: response.error.message,
          toolName,
          executionTime
        };
      }

      this.addMCPLog({
        timestamp: Date.now(),
        type: 'tool_result',
        mcpName: connection.serverName,
        message: `Remote tool ${toolName} completed successfully`,
        toolName,
        toolResult: response.result,
        details: `Execution time: ${executionTime}ms`
      });

      return {
        success: true,
        result: response.result,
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
        message: `Remote tool ${toolName} failed: ${errorMessage}`,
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
   * Read a resource from a remote MCP server
   */
  public async readResource(serverId: string, uri: string): Promise<any> {
    const connection = this.connections.get(serverId);
    const config = this.configs.get(serverId);
    
    if (!connection || !config) {
      throw new Error(`Not connected to server: ${serverId}`);
    }

    const request: JsonRpcRequest = {
      jsonrpc: '2.0',
      id: this.requestIdCounter++,
      method: 'resources/read',
      params: { uri }
    };

    const response = await this.sendHttpRequest(config, connection, request);
    
    if (response.error) {
      throw new Error(response.error.message);
    }

    return response.result;
  }

  /**
   * Get a prompt from a remote MCP server
   */
  public async getPrompt(
    serverId: string,
    promptName: string,
    args?: Record<string, any>
  ): Promise<any> {
    const connection = this.connections.get(serverId);
    const config = this.configs.get(serverId);
    
    if (!connection || !config) {
      throw new Error(`Not connected to server: ${serverId}`);
    }

    const request: JsonRpcRequest = {
      jsonrpc: '2.0',
      id: this.requestIdCounter++,
      method: 'prompts/get',
      params: {
        name: promptName,
        arguments: args
      }
    };

    const response = await this.sendHttpRequest(config, connection, request);
    
    if (response.error) {
      throw new Error(response.error.message);
    }

    return response.result;
  }

  /**
   * Get all available tools across all connected remote servers
   */
  public getAllTools(): Map<string, MCPTool[]> {
    const allTools = new Map<string, MCPTool[]>();
    for (const [serverId, connection] of this.connections) {
      if (connection.isInitialized) {
        allTools.set(serverId, connection.tools);
      }
    }
    return allTools;
  }

  /**
   * Find which remote server has a specific tool
   */
  public findToolServer(toolName: string): { serverId: string; serverName: string } | null {
    for (const [serverId, connection] of this.connections) {
      if (connection.isInitialized && connection.tools.some(t => t.name === toolName)) {
        return { serverId, serverName: connection.serverName };
      }
    }
    return null;
  }

  /**
   * Check if a remote server is connected and initialized
   */
  public isServerConnected(serverId: string): boolean {
    const connection = this.connections.get(serverId);
    return connection?.isInitialized || false;
  }

  /**
   * Get connected remote server info
   */
  public getConnectedServers(): Array<{
    serverId: string;
    serverName: string;
    url: string;
    toolCount: number;
    resourceCount: number;
    isRemote: true;
  }> {
    return Array.from(this.connections.values())
      .filter(conn => conn.isInitialized)
      .map(conn => ({
        serverId: conn.serverId,
        serverName: conn.serverName,
        url: conn.url,
        toolCount: conn.tools.length,
        resourceCount: conn.resources.length,
        isRemote: true as const
      }));
  }

  /**
   * Get server connection details
   */
  public getServerConnection(serverId: string): RemoteMCPServerConnection | undefined {
    return this.connections.get(serverId);
  }

  /**
   * Disconnect from a remote MCP server
   */
  public disconnect(serverId: string): void {
    const connection = this.connections.get(serverId);
    if (connection) {
      // Abort SSE connection
      if (connection.sseController) {
        connection.sseController.abort();
      }

      // Clear pending requests
      for (const [, pending] of connection.pendingRequests) {
        clearTimeout(pending.timeout);
        pending.reject(new Error('Connection closed'));
      }

      this.connections.delete(serverId);
      this.configs.delete(serverId);

      this.addMCPLog({
        timestamp: Date.now(),
        type: 'info',
        mcpName: connection.serverName,
        message: 'Disconnected from remote server'
      });
    }
  }

  /**
   * Disconnect from all remote servers
   */
  public disconnectAll(): void {
    for (const serverId of this.connections.keys()) {
      this.disconnect(serverId);
    }
  }

  /**
   * Test connection to a remote MCP server
   */
  public async testConnection(config: RemoteMCPServerConfig): Promise<{
    success: boolean;
    serverInfo?: any;
    error?: string;
  }> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/event-stream',
        'MCP-Protocol-Version': config.protocolVersion || '2025-03-26',
        ...this.buildAuthHeaders(config.auth),
        ...config.headers
      };

      const initRequest: JsonRpcRequest = {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: config.protocolVersion || '2025-03-26',
          capabilities: {
            tools: {},
            resources: {},
            prompts: {}
          },
          clientInfo: {
            name: 'Nexus-V',
            version: '1.0.0'
          }
        }
      };

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), config.connectionTimeout || 10000);

      const response = await fetch(config.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(initRequest),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return {
          success: false,
          error: `HTTP ${response.status}: ${response.statusText}`
        };
      }

      const contentType = response.headers.get('Content-Type') || '';
      let data: any;

      if (contentType.includes('application/json')) {
        data = await response.json();
      } else {
        return {
          success: false,
          error: `Unexpected content type: ${contentType}`
        };
      }

      if (data.error) {
        return {
          success: false,
          error: data.error.message
        };
      }

      return {
        success: true,
        serverInfo: data.result
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Start a new session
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
export const remoteMCPClient = new RemoteMCPClient();
export default remoteMCPClient;
