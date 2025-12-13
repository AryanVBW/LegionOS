/**
 * Remote MCP Manager - Handles remote MCP server registry, installation, and lifecycle
 * 
 * This module manages:
 * - Remote MCP server registry (known remote endpoints)
 * - Installation/configuration of remote servers
 * - Connection lifecycle management
 * - Integration with the RemoteMCPClient for actual communication
 */

import { app, BrowserWindow } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import Store from 'electron-store';
import { remoteMCPClient, RemoteMCPServerConfig, RemoteAuthConfig } from './RemoteMCPClient';
import {
  MCPRemoteRegistryServer,
  MCPRemoteInstalledServer,
  MCPRemoteAuthConfig,
  MCPRemoteServerSettings,
  MCPServerStatus,
  DEFAULT_MCP_REMOTE_SERVER_SETTINGS,
} from '../src/types/mcp';

// ============================================================================
// Store Configuration
// ============================================================================

interface RemoteMCPStoreSchema {
  installedRemoteServers: MCPRemoteInstalledServer[];
  remoteRegistryCache: MCPRemoteRegistryServer[];
  lastRemoteRegistrySync: string | null;
}

// Create store with explicit typing
const remoteMCPStoreInstance = new Store<RemoteMCPStoreSchema>({
  name: 'remote-mcp-store',
  defaults: {
    installedRemoteServers: [],
    remoteRegistryCache: [],
    lastRemoteRegistrySync: null,
  },
});

// Type-safe wrapper for the store
const remoteMCPStore = {
  get: <K extends keyof RemoteMCPStoreSchema>(key: K): RemoteMCPStoreSchema[K] => {
    return remoteMCPStoreInstance.get(key) as RemoteMCPStoreSchema[K];
  },
  set: <K extends keyof RemoteMCPStoreSchema>(key: K, value: RemoteMCPStoreSchema[K]): void => {
    remoteMCPStoreInstance.set(key, value);
  },
};

// Event emitter for state changes
type RemoteMCPStateChangeCallback = (servers: MCPRemoteInstalledServer[]) => void;
const stateChangeListeners: Set<RemoteMCPStateChangeCallback> = new Set();

/**
 * Subscribe to remote MCP state changes
 */
export function onRemoteMCPStateChange(callback: RemoteMCPStateChangeCallback): () => void {
  stateChangeListeners.add(callback);
  return () => stateChangeListeners.delete(callback);
}

/**
 * Notify all listeners of state change
 */
function notifyStateChange(): void {
  const servers = getInstalledRemoteServers();
  stateChangeListeners.forEach(callback => {
    try {
      callback(servers);
    } catch (error) {
      console.error('Error in remote MCP state change listener:', error);
    }
  });
  
  // Also send to all renderer windows
  BrowserWindow.getAllWindows().forEach(win => {
    if (!win.isDestroyed()) {
      win.webContents.send('remote-mcp-state-changed', servers);
    }
  });
}

// ============================================================================
// Remote MCP Server Registry - Known Remote Endpoints
// ============================================================================

/**
 * Sample registry of known remote MCP servers
 * These are official remote MCP endpoints from various providers
 */
const REMOTE_MCP_REGISTRY: MCPRemoteRegistryServer[] = [
  {
    id: 'remote-figma-mcp',
    name: 'Figma (Remote)',
    description: 'Official Figma remote MCP server - link-based design to code workflow via OAuth',
    longDescription: `Connect directly to Figma's hosted remote MCP endpoint for link-based design-to-code workflows.

## Features
- **Link-based workflow**: Copy Figma frame links and paste in prompts
- Get design context from frame links
- Extract design variables and tokens
- Access Code Connect mappings
- Get screenshots of designs
- Get current user info (whoami)

## Authentication
Uses OAuth for secure authentication:
1. Click "Connect with Figma" to sign in
2. Authorize access to your Figma files
3. Start using Figma links in your prompts

## Remote Endpoint
This connects to Figma's official MCP endpoint at https://mcp.figma.com/mcp

## Note
For selection-based workflows (select in Figma, then prompt), use the Figma Desktop (Local MCP) server instead.

## Tools Available
- get_design_context: Get design information from Figma links
- get_variable_defs: Get variable definitions and tokens
- get_code_connect_map: Get Code Connect mappings
- get_screenshot: Get screenshots of designs
- create_design_system_rules: Create design system rules
- get_metadata: Get sparse XML representation
- whoami: Get current authenticated user info`,
    url: 'https://mcp.figma.com/mcp',
    author: {
      name: 'Figma',
      url: 'https://figma.com',
      verified: true,
    },
    category: 'development',
    tags: ['figma', 'design', 'ui', 'components', 'remote', 'official', 'oauth', 'featured'],
    homepageUrl: 'https://figma.com',
    documentationUrl: 'https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/',
    authType: 'oauth',
    authInstructions: 'Connect with your Figma account using OAuth. Click the button below to sign in securely.',
    authUrl: 'https://www.figma.com/oauth',
    oauthConfig: {
      authorizationUrl: 'https://www.figma.com/oauth',
      tokenUrl: 'https://api.figma.com/v1/oauth/token',
      refreshUrl: 'https://api.figma.com/v1/oauth/refresh',
      scopes: ['file_content:read', 'file_variables:read', 'file_dev_resources:read'],
      redirectUri: 'nexus-v://oauth/figma/callback',
    },
    capabilities: {
      tools: { listChanged: true },
      resources: { listChanged: true },
    },
    tools: [
      { name: 'get_design_context', description: 'Get design information from Figma links', isReadOnly: true },
      { name: 'get_variable_defs', description: 'Get variable definitions and tokens', isReadOnly: true },
      { name: 'get_code_connect_map', description: 'Get Code Connect mappings', isReadOnly: true },
      { name: 'get_screenshot', description: 'Get screenshots of designs', isReadOnly: true },
      { name: 'create_design_system_rules', description: 'Create design system rules file' },
      { name: 'get_metadata', description: 'Get sparse XML representation', isReadOnly: true },
      { name: 'whoami', description: 'Get current authenticated user info', isReadOnly: true },
    ],
    resources: [
      { name: 'file', description: 'Figma file data', uriPattern: 'figma://file/*' },
    ],
    prompts: [],
    isVerified: true,
    isFeatured: true,
    downloads: 75000,
    rating: 4.8,
    ratingCount: 320,
    lastUpdated: '2024-12-01T00:00:00Z',
    createdAt: '2024-10-01T00:00:00Z',
    keywords: ['figma', 'design', 'ui design', 'mockup', 'prototype', 'wireframe', 'design file', 'component library', 'design system', 'design tokens', 'oauth'],
  },
  {
    id: 'remote-sentry-mcp',
    name: 'Sentry (Remote)',
    description: 'Official Sentry remote MCP server - access error tracking, performance monitoring, and alerts',
    longDescription: `Connect to Sentry's remote MCP endpoint for real-time access to error tracking and performance data.

## Features
- Access error issues and events
- Query performance data
- Manage alerts and notifications
- View release information
- Analyze error trends

## Authentication
Requires a Sentry Auth Token:
1. Go to Sentry Settings > Auth Tokens
2. Create a new token with appropriate scopes
3. Add it when configuring this server`,
    url: 'https://mcp.sentry.dev/sse',
    author: {
      name: 'Sentry',
      url: 'https://sentry.io',
      verified: true,
    },
    category: 'monitoring',
    tags: ['sentry', 'errors', 'monitoring', 'debugging', 'remote', 'official'],
    homepageUrl: 'https://sentry.io',
    documentationUrl: 'https://docs.sentry.io/product/integrations/mcp/',
    authType: 'bearer',
    authInstructions: 'Get your Auth Token from Sentry Settings > Auth Tokens',
    authUrl: 'https://sentry.io/settings/auth-tokens/',
    requiredScopes: ['project:read', 'event:read', 'issue:read'],
    capabilities: {
      tools: { listChanged: true },
    },
    tools: [
      { name: 'list_issues', description: 'List error issues', isReadOnly: true },
      { name: 'get_issue', description: 'Get issue details', isReadOnly: true },
      { name: 'resolve_issue', description: 'Resolve an issue' },
      { name: 'list_events', description: 'List error events', isReadOnly: true },
      { name: 'get_performance', description: 'Get performance metrics', isReadOnly: true },
    ],
    resources: [],
    prompts: [],
    isVerified: true,
    isFeatured: true,
    downloads: 35000,
    rating: 4.7,
    ratingCount: 180,
    lastUpdated: '2024-11-15T00:00:00Z',
    createdAt: '2024-09-01T00:00:00Z',
    keywords: ['sentry', 'errors', 'monitoring', 'debugging', 'performance', 'alerts', 'issues', 'crash reporting'],
  },
  {
    id: 'remote-cloudflare-mcp',
    name: 'Cloudflare Workers (Remote)',
    description: 'Deploy and manage Cloudflare Workers, KV, D1, and other Cloudflare services via remote MCP',
    longDescription: `Connect to Cloudflare's remote MCP endpoint to manage your Cloudflare infrastructure.

## Features
- Deploy and manage Workers
- Access KV namespaces
- Query D1 databases
- Manage R2 storage
- Configure DNS and routing

## Authentication
Requires a Cloudflare API Token:
1. Go to Cloudflare Dashboard > My Profile > API Tokens
2. Create a token with appropriate permissions
3. Add it when configuring this server`,
    url: 'https://mcp.cloudflare.com/sse',
    author: {
      name: 'Cloudflare',
      url: 'https://cloudflare.com',
      verified: true,
    },
    category: 'cloud-services',
    tags: ['cloudflare', 'workers', 'serverless', 'edge', 'remote', 'official'],
    homepageUrl: 'https://cloudflare.com',
    documentationUrl: 'https://developers.cloudflare.com/agents/model-context-protocol/',
    authType: 'bearer',
    authInstructions: 'Get your API Token from Cloudflare Dashboard > My Profile > API Tokens',
    authUrl: 'https://dash.cloudflare.com/profile/api-tokens',
    capabilities: {
      tools: { listChanged: true },
      resources: { listChanged: true },
    },
    tools: [
      { name: 'list_workers', description: 'List Workers scripts', isReadOnly: true },
      { name: 'deploy_worker', description: 'Deploy a Worker script' },
      { name: 'kv_get', description: 'Get value from KV', isReadOnly: true },
      { name: 'kv_put', description: 'Put value to KV' },
      { name: 'd1_query', description: 'Query D1 database', isReadOnly: true },
    ],
    resources: [],
    prompts: [],
    isVerified: true,
    isFeatured: true,
    downloads: 28000,
    rating: 4.6,
    ratingCount: 150,
    lastUpdated: '2024-11-20T00:00:00Z',
    createdAt: '2024-10-15T00:00:00Z',
    keywords: ['cloudflare', 'workers', 'serverless', 'edge computing', 'kv', 'd1', 'r2', 'dns'],
  },
  {
    id: 'remote-linear-mcp',
    name: 'Linear (Remote)',
    description: 'Connect to Linear\'s remote MCP server for issue tracking and project management',
    longDescription: `Access Linear's project management features through their remote MCP endpoint.

## Features
- Create and manage issues
- Update issue status and assignments
- Query projects and cycles
- Manage team workflows
- Access comments and activity

## Authentication
Requires a Linear API Key:
1. Go to Linear Settings > API
2. Create a new Personal API Key
3. Add it when configuring this server`,
    url: 'https://mcp.linear.app/sse',
    author: {
      name: 'Linear',
      url: 'https://linear.app',
      verified: true,
    },
    category: 'productivity',
    tags: ['linear', 'issues', 'project-management', 'productivity', 'remote', 'official'],
    homepageUrl: 'https://linear.app',
    documentationUrl: 'https://developers.linear.app/docs/mcp',
    authType: 'api_key',
    authInstructions: 'Get your API Key from Linear Settings > API',
    authUrl: 'https://linear.app/settings/api',
    capabilities: {
      tools: { listChanged: true },
    },
    tools: [
      { name: 'list_issues', description: 'List issues with filters', isReadOnly: true },
      { name: 'get_issue', description: 'Get issue details', isReadOnly: true },
      { name: 'create_issue', description: 'Create a new issue' },
      { name: 'update_issue', description: 'Update an existing issue' },
      { name: 'list_projects', description: 'List all projects', isReadOnly: true },
    ],
    resources: [],
    prompts: [],
    isVerified: true,
    isFeatured: false,
    downloads: 22000,
    rating: 4.5,
    ratingCount: 120,
    lastUpdated: '2024-11-10T00:00:00Z',
    createdAt: '2024-09-15T00:00:00Z',
    keywords: ['linear', 'issues', 'tasks', 'project management', 'sprint', 'backlog', 'tickets'],
  },
  {
    id: 'remote-asana-mcp',
    name: 'Asana (Remote)',
    description: 'Connect to Asana\'s remote MCP server for task and project management',
    longDescription: `Access Asana's work management features through their remote MCP endpoint.

## Features
- Create and manage tasks
- Organize projects and portfolios
- Track goals and milestones
- Manage team workloads
- Access timeline views

## Authentication
Requires an Asana Personal Access Token:
1. Go to Asana Developer Console
2. Create a Personal Access Token
3. Add it when configuring this server`,
    url: 'https://mcp.asana.com/sse',
    author: {
      name: 'Asana',
      url: 'https://asana.com',
      verified: true,
    },
    category: 'productivity',
    tags: ['asana', 'tasks', 'project-management', 'productivity', 'remote'],
    homepageUrl: 'https://asana.com',
    documentationUrl: 'https://developers.asana.com/docs/mcp',
    authType: 'bearer',
    authInstructions: 'Get your Personal Access Token from Asana Developer Console',
    authUrl: 'https://app.asana.com/0/developer-console',
    capabilities: {
      tools: { listChanged: true },
    },
    tools: [
      { name: 'list_tasks', description: 'List tasks', isReadOnly: true },
      { name: 'create_task', description: 'Create a task' },
      { name: 'update_task', description: 'Update a task' },
      { name: 'list_projects', description: 'List projects', isReadOnly: true },
      { name: 'get_workspace', description: 'Get workspace info', isReadOnly: true },
    ],
    resources: [],
    prompts: [],
    isVerified: true,
    isFeatured: false,
    downloads: 18000,
    rating: 4.4,
    ratingCount: 95,
    lastUpdated: '2024-11-05T00:00:00Z',
    createdAt: '2024-09-20T00:00:00Z',
    keywords: ['asana', 'tasks', 'project management', 'productivity', 'workflow', 'team'],
  },
  {
    id: 'remote-intercom-mcp',
    name: 'Intercom (Remote)',
    description: 'Connect to Intercom\'s remote MCP server for customer messaging and support',
    longDescription: `Access Intercom's customer communication platform through their remote MCP endpoint.

## Features
- Manage conversations
- Access customer data
- Send messages
- Manage help articles
- Track customer events

## Authentication
Requires an Intercom Access Token:
1. Go to Intercom Developer Hub
2. Create an app and get Access Token
3. Add it when configuring this server`,
    url: 'https://mcp.intercom.com/sse',
    author: {
      name: 'Intercom',
      url: 'https://intercom.com',
      verified: true,
    },
    category: 'communication',
    tags: ['intercom', 'customer-support', 'messaging', 'chat', 'remote'],
    homepageUrl: 'https://intercom.com',
    documentationUrl: 'https://developers.intercom.com/docs/mcp',
    authType: 'bearer',
    authInstructions: 'Get your Access Token from Intercom Developer Hub',
    authUrl: 'https://app.intercom.com/a/developer-signup',
    capabilities: {
      tools: { listChanged: true },
    },
    tools: [
      { name: 'list_conversations', description: 'List conversations', isReadOnly: true },
      { name: 'get_conversation', description: 'Get conversation details', isReadOnly: true },
      { name: 'reply_conversation', description: 'Reply to a conversation' },
      { name: 'search_contacts', description: 'Search contacts', isReadOnly: true },
      { name: 'list_articles', description: 'List help articles', isReadOnly: true },
    ],
    resources: [],
    prompts: [],
    isVerified: true,
    isFeatured: false,
    downloads: 15000,
    rating: 4.3,
    ratingCount: 80,
    lastUpdated: '2024-10-25T00:00:00Z',
    createdAt: '2024-09-10T00:00:00Z',
    keywords: ['intercom', 'customer support', 'messaging', 'chat', 'help desk', 'customer service'],
  },
  {
    id: 'remote-zapier-mcp',
    name: 'Zapier (Remote)',
    description: 'Connect to Zapier\'s remote MCP server to trigger automations and access connected apps',
    longDescription: `Access Zapier's automation platform through their remote MCP endpoint.

## Features
- Trigger Zaps
- Access connected apps
- Run automation workflows
- Query Zap history
- Manage app connections

## Authentication
Requires a Zapier API Key:
1. Go to Zapier Developer Platform
2. Create an API Key
3. Add it when configuring this server`,
    url: 'https://mcp.zapier.com/sse',
    author: {
      name: 'Zapier',
      url: 'https://zapier.com',
      verified: true,
    },
    category: 'productivity',
    tags: ['zapier', 'automation', 'integration', 'workflow', 'remote'],
    homepageUrl: 'https://zapier.com',
    documentationUrl: 'https://platform.zapier.com/docs/mcp',
    authType: 'api_key',
    authInstructions: 'Get your API Key from Zapier Developer Platform',
    authUrl: 'https://zapier.com/developer/api-key',
    capabilities: {
      tools: { listChanged: true },
    },
    tools: [
      { name: 'trigger_zap', description: 'Trigger a Zap' },
      { name: 'list_zaps', description: 'List your Zaps', isReadOnly: true },
      { name: 'get_zap_history', description: 'Get Zap run history', isReadOnly: true },
      { name: 'list_apps', description: 'List connected apps', isReadOnly: true },
    ],
    resources: [],
    prompts: [],
    isVerified: true,
    isFeatured: false,
    downloads: 25000,
    rating: 4.5,
    ratingCount: 140,
    lastUpdated: '2024-11-01T00:00:00Z',
    createdAt: '2024-08-15T00:00:00Z',
    keywords: ['zapier', 'automation', 'integration', 'workflow', 'no-code', 'apps'],
  },
];

// ============================================================================
// Registry Management
// ============================================================================

/**
 * Get remote MCP server registry
 */
export function getRemoteRegistry(): MCPRemoteRegistryServer[] {
  const cached = remoteMCPStore.get('remoteRegistryCache');
  if (cached && cached.length > 0) {
    return cached;
  }
  
  // Return built-in registry
  remoteMCPStore.set('remoteRegistryCache', REMOTE_MCP_REGISTRY);
  remoteMCPStore.set('lastRemoteRegistrySync', new Date().toISOString());
  return REMOTE_MCP_REGISTRY;
}

/**
 * Refresh remote registry (could fetch from a central registry in the future)
 */
export async function refreshRemoteRegistry(): Promise<MCPRemoteRegistryServer[]> {
  // For now, just return the built-in registry
  // In the future, this could fetch from a central MCP registry
  remoteMCPStore.set('remoteRegistryCache', REMOTE_MCP_REGISTRY);
  remoteMCPStore.set('lastRemoteRegistrySync', new Date().toISOString());
  return REMOTE_MCP_REGISTRY;
}

/**
 * Get last remote registry sync time
 */
export function getLastRemoteRegistrySync(): string | null {
  return remoteMCPStore.get('lastRemoteRegistrySync');
}

/**
 * Add a custom remote server to the registry
 */
export function addCustomRemoteServer(server: MCPRemoteRegistryServer): void {
  const registry = getRemoteRegistry();
  const existingIndex = registry.findIndex(s => s.id === server.id);
  
  if (existingIndex >= 0) {
    registry[existingIndex] = server;
  } else {
    registry.push(server);
  }
  
  remoteMCPStore.set('remoteRegistryCache', registry);
}

// ============================================================================
// Installation Management
// ============================================================================

/**
 * Get installed remote servers
 */
export function getInstalledRemoteServers(): MCPRemoteInstalledServer[] {
  return remoteMCPStore.get('installedRemoteServers') || [];
}

/**
 * Install/configure a remote MCP server
 */
export async function installRemoteServer(
  registryServer: MCPRemoteRegistryServer,
  auth: MCPRemoteAuthConfig,
  customHeaders?: Record<string, string>
): Promise<{ success: boolean; serverId?: string; error?: string }> {
  try {
    const installedServer: MCPRemoteInstalledServer = {
      id: `remote-installed-${registryServer.id}-${Date.now()}`,
      registryId: registryServer.id,
      name: registryServer.name,
      url: registryServer.url,
      status: 'stopped',
      enabled: true,
      auth,
      headers: customHeaders,
      settings: { ...DEFAULT_MCP_REMOTE_SERVER_SETTINGS },
      installedAt: new Date().toISOString(),
      cachedTools: registryServer.tools,
      cachedResources: registryServer.resources,
    };

    // Test connection before saving
    const testResult = await testRemoteConnection(installedServer);
    if (!testResult.success) {
      return {
        success: false,
        error: testResult.error || 'Connection test failed'
      };
    }

    // Save to store
    const installedServers = getInstalledRemoteServers();
    installedServers.push(installedServer);
    remoteMCPStore.set('installedRemoteServers', installedServers);

    notifyStateChange();

    return {
      success: true,
      serverId: installedServer.id
    };
  } catch (error) {
    console.error('Failed to install remote MCP server:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

/**
 * Install a custom remote server by URL
 */
export async function installCustomRemoteServer(
  name: string,
  url: string,
  auth: MCPRemoteAuthConfig,
  customHeaders?: Record<string, string>
): Promise<{ success: boolean; serverId?: string; error?: string }> {
  try {
    const installedServer: MCPRemoteInstalledServer = {
      id: `remote-custom-${Date.now()}`,
      registryId: 'custom',
      name,
      url,
      status: 'stopped',
      enabled: true,
      auth,
      headers: customHeaders,
      settings: { ...DEFAULT_MCP_REMOTE_SERVER_SETTINGS },
      installedAt: new Date().toISOString(),
    };

    // Test connection before saving
    const testResult = await testRemoteConnection(installedServer);
    if (!testResult.success) {
      return {
        success: false,
        error: testResult.error || 'Connection test failed'
      };
    }

    // Save to store
    const installedServers = getInstalledRemoteServers();
    installedServers.push(installedServer);
    remoteMCPStore.set('installedRemoteServers', installedServers);

    notifyStateChange();

    return {
      success: true,
      serverId: installedServer.id
    };
  } catch (error) {
    console.error('Failed to install custom remote MCP server:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

/**
 * Uninstall a remote MCP server
 */
export async function uninstallRemoteServer(serverId: string): Promise<boolean> {
  try {
    // Disconnect if connected
    await disconnectRemoteServer(serverId);

    const installedServers = getInstalledRemoteServers();
    const serverIndex = installedServers.findIndex(s => s.id === serverId);
    
    if (serverIndex === -1) {
      return false;
    }

    installedServers.splice(serverIndex, 1);
    remoteMCPStore.set('installedRemoteServers', installedServers);

    notifyStateChange();
    return true;
  } catch (error) {
    console.error('Failed to uninstall remote MCP server:', error);
    return false;
  }
}

/**
 * Update remote server configuration
 */
export function updateRemoteServerConfig(
  serverId: string,
  updates: Partial<Pick<MCPRemoteInstalledServer, 'enabled' | 'auth' | 'headers' | 'settings'>>
): boolean {
  const installedServers = getInstalledRemoteServers();
  const serverIndex = installedServers.findIndex(s => s.id === serverId);

  if (serverIndex === -1) {
    return false;
  }

  const server = installedServers[serverIndex];
  
  if (updates.enabled !== undefined) {
    server.enabled = updates.enabled;
  }
  if (updates.auth) {
    server.auth = { ...server.auth, ...updates.auth };
  }
  if (updates.headers) {
    server.headers = { ...server.headers, ...updates.headers };
  }
  if (updates.settings) {
    server.settings = { ...server.settings, ...updates.settings };
  }

  remoteMCPStore.set('installedRemoteServers', installedServers);
  notifyStateChange();
  
  return true;
}

// ============================================================================
// Connection Management
// ============================================================================

/**
 * Test connection to a remote MCP server
 */
export async function testRemoteConnection(
  server: MCPRemoteInstalledServer
): Promise<{ success: boolean; serverInfo?: any; error?: string }> {
  const config: RemoteMCPServerConfig = {
    id: server.id,
    name: server.name,
    url: server.url,
    auth: {
      type: server.auth.type as any,
      apiKey: server.auth.apiKey,
      apiKeyHeader: server.auth.apiKeyHeader,
      apiKeyPrefix: server.auth.apiKeyPrefix,
      accessToken: server.auth.accessToken,
      refreshToken: server.auth.refreshToken,
      oauthClientId: server.auth.oauthClientId,
      oauthClientSecret: server.auth.oauthClientSecret,
      oauthTokenUrl: server.auth.oauthTokenUrl,
      oauthScopes: server.auth.oauthScopes,
      tokenExpiresAt: server.auth.tokenExpiresAt,
    },
    headers: server.headers,
    connectionTimeout: server.settings.connectionTimeout,
    requestTimeout: server.settings.requestTimeout,
    protocolVersion: server.settings.protocolVersion,
    verboseLogging: server.settings.verboseLogging,
  };

  return remoteMCPClient.testConnection(config);
}

/**
 * Connect to a remote MCP server
 */
export async function connectRemoteServer(serverId: string): Promise<boolean> {
  const installedServers = getInstalledRemoteServers();
  const serverIndex = installedServers.findIndex(s => s.id === serverId);

  if (serverIndex === -1) {
    return false;
  }

  const server = installedServers[serverIndex];

  // Update status to connecting
  server.status = 'connecting';
  remoteMCPStore.set('installedRemoteServers', installedServers);
  notifyStateChange();

  try {
    const config: RemoteMCPServerConfig = {
      id: server.id,
      name: server.name,
      url: server.url,
      auth: {
        type: server.auth.type as any,
        apiKey: server.auth.apiKey,
        apiKeyHeader: server.auth.apiKeyHeader,
        apiKeyPrefix: server.auth.apiKeyPrefix,
        accessToken: server.auth.accessToken,
        refreshToken: server.auth.refreshToken,
        oauthClientId: server.auth.oauthClientId,
        oauthClientSecret: server.auth.oauthClientSecret,
        oauthTokenUrl: server.auth.oauthTokenUrl,
        oauthScopes: server.auth.oauthScopes,
        tokenExpiresAt: server.auth.tokenExpiresAt,
      },
      headers: server.headers,
      connectionTimeout: server.settings.connectionTimeout,
      requestTimeout: server.settings.requestTimeout,
      protocolVersion: server.settings.protocolVersion,
      verboseLogging: server.settings.verboseLogging,
    };

    const connected = await remoteMCPClient.connectToServer(config);

    if (connected) {
      server.status = 'running';
      server.lastConnected = new Date().toISOString();
      server.lastError = undefined;

      // Update cached tools
      const connection = remoteMCPClient.getServerConnection(serverId);
      if (connection) {
        server.cachedTools = connection.tools.map(t => ({
          name: t.name,
          description: t.description,
          isReadOnly: (t as any).annotations?.readOnlyHint,
        }));
        server.sessionId = connection.sessionId;
      }
    } else {
      server.status = 'error';
      server.lastError = 'Connection failed';
    }

    remoteMCPStore.set('installedRemoteServers', installedServers);
    notifyStateChange();

    return connected;
  } catch (error) {
    server.status = 'error';
    server.lastError = error instanceof Error ? error.message : 'Unknown error';
    remoteMCPStore.set('installedRemoteServers', installedServers);
    notifyStateChange();
    return false;
  }
}

/**
 * Disconnect from a remote MCP server
 */
export async function disconnectRemoteServer(serverId: string): Promise<boolean> {
  remoteMCPClient.disconnect(serverId);

  const installedServers = getInstalledRemoteServers();
  const server = installedServers.find(s => s.id === serverId);
  
  if (server) {
    server.status = 'stopped';
    server.sessionId = undefined;
    remoteMCPStore.set('installedRemoteServers', installedServers);
    notifyStateChange();
  }

  return true;
}

/**
 * Toggle remote server enabled state
 */
export async function toggleRemoteServer(serverId: string, enabled: boolean): Promise<boolean> {
  const success = updateRemoteServerConfig(serverId, { enabled });
  
  if (success) {
    if (enabled) {
      await connectRemoteServer(serverId);
    } else {
      await disconnectRemoteServer(serverId);
    }
  }
  
  return success;
}

/**
 * Reconnect to a remote server
 */
export async function reconnectRemoteServer(serverId: string): Promise<boolean> {
  await disconnectRemoteServer(serverId);
  return connectRemoteServer(serverId);
}

// ============================================================================
// Tool Access
// ============================================================================

/**
 * Get all tools from connected remote servers
 */
export function getAllRemoteTools(): Map<string, any[]> {
  return remoteMCPClient.getAllTools();
}

/**
 * Get connected remote servers with their tools
 */
export function getConnectedRemoteServers(): Array<{
  serverId: string;
  serverName: string;
  url: string;
  toolCount: number;
  tools: any[];
  isRemote: true;
}> {
  const connectedServers = remoteMCPClient.getConnectedServers();
  const allTools = remoteMCPClient.getAllTools();
  
  return connectedServers.map(server => ({
    ...server,
    tools: allTools.get(server.serverId) || [],
    isRemote: true as const
  }));
}

/**
 * Call a tool on a remote MCP server
 */
export async function callRemoteTool(
  serverId: string,
  toolName: string,
  args: Record<string, any> = {}
): Promise<any> {
  return remoteMCPClient.callTool(serverId, toolName, args);
}

/**
 * Find which remote server has a specific tool
 */
export function findRemoteToolServer(toolName: string): { serverId: string; serverName: string } | null {
  return remoteMCPClient.findToolServer(toolName);
}

// ============================================================================
// Startup & Cleanup
// ============================================================================

/**
 * Connect to auto-connect remote servers on startup
 */
export async function startAutoConnectServers(): Promise<void> {
  const installedServers = getInstalledRemoteServers();

  for (const server of installedServers) {
    if (server.enabled && server.settings.autoConnect) {
      await connectRemoteServer(server.id);
    }
  }
}

/**
 * Connect to Figma Remote MCP server using stored OAuth tokens
 * This is called after successful Figma OAuth authentication
 */
export async function connectToFigmaRemoteMCP(): Promise<{ success: boolean; error?: string }> {
  try {
    // Get Figma OAuth tokens
    const { getFigmaOAuthState, getFigmaAccessToken, getFigmaOAuthCredentials } = await import('./FigmaOAuthManager');
    const oauthState = getFigmaOAuthState();

    if (!oauthState.isAuthenticated) {
      return { success: false, error: 'Figma OAuth not authenticated' };
    }

    // Get current access token (refreshes if needed)
    const tokenResult = await getFigmaAccessToken();
    if (!tokenResult.token) {
      return { success: false, error: tokenResult.error || 'Failed to get Figma access token' };
    }

    // Get OAuth credentials for token refresh
    const credentials = getFigmaOAuthCredentials();

    const figmaRegistryId = 'remote-figma-mcp';
    const installedServers = getInstalledRemoteServers();
    // Find by registryId since installRemoteServer generates a unique ID
    let figmaServer = installedServers.find(s => s.registryId === figmaRegistryId);

    // Get registry server for OAuth config
    const registryServer = REMOTE_MCP_REGISTRY.find(s => s.id === figmaRegistryId);
    if (!registryServer) {
      return { success: false, error: 'Figma remote MCP not found in registry' };
    }

    // Build auth config with all required OAuth fields for token refresh
    const authConfig: MCPRemoteAuthConfig = {
      type: 'oauth',
      accessToken: tokenResult.token,
      refreshToken: oauthState.tokens?.refreshToken,
      tokenExpiresAt: oauthState.tokens?.tokenExpiresAt,
      oauthClientId: credentials?.clientId,
      oauthClientSecret: credentials?.clientSecret,
      oauthTokenUrl: registryServer.oauthConfig?.refreshUrl || registryServer.oauthConfig?.tokenUrl,
      oauthScopes: registryServer.oauthConfig?.scopes,
    };

    // If not installed, install it
    if (!figmaServer) {
      const installResult = await installRemoteServer(registryServer, authConfig);

      if (!installResult.success) {
        return { success: false, error: installResult.error };
      }

      // Refresh server list and find by the new ID
      const updatedServers = getInstalledRemoteServers();
      figmaServer = updatedServers.find(s => s.registryId === figmaRegistryId);
    } else {
      // Update the OAuth tokens
      updateRemoteServerConfig(figmaServer.id, {
        auth: authConfig,
        enabled: true,
      });

      // Refresh server list
      figmaServer = getInstalledRemoteServers().find(s => s.registryId === figmaRegistryId);
    }

    if (!figmaServer) {
      return { success: false, error: 'Failed to configure Figma remote MCP server' };
    }

    // Connect to the server
    const connected = await connectRemoteServer(figmaServer.id);

    if (connected) {
      console.log('[RemoteMCPManager] Successfully connected to Figma Remote MCP');
      return { success: true };
    } else {
      return { success: false, error: 'Failed to connect to Figma Remote MCP server' };
    }
  } catch (error: any) {
    console.error('[RemoteMCPManager] Error connecting to Figma Remote MCP:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Disconnect from all remote servers
 */
export async function disconnectAllRemoteServers(): Promise<void> {
  remoteMCPClient.disconnectAll();
  
  const installedServers = getInstalledRemoteServers();
  for (const server of installedServers) {
    server.status = 'stopped';
    server.sessionId = undefined;
  }
  remoteMCPStore.set('installedRemoteServers', installedServers);
}

/**
 * Get remote server health check
 */
export function checkRemoteServerHealth(serverId: string): {
  serverId: string;
  status: MCPServerStatus;
  isConnected: boolean;
  error?: string;
} {
  const installedServers = getInstalledRemoteServers();
  const server = installedServers.find(s => s.id === serverId);

  if (!server) {
    return {
      serverId,
      status: 'error',
      isConnected: false,
      error: 'Server not found'
    };
  }

  const isConnected = remoteMCPClient.isServerConnected(serverId);

  return {
    serverId,
    status: server.status,
    isConnected,
    error: server.lastError
  };
}

// ============================================================================
// Keyword Mappings for AI Tool Selection
// ============================================================================

/**
 * Get keyword mappings for remote MCP servers
 * Used by ChatHelper to detect when to use remote MCP tools
 */
export function getRemoteMCPKeywordMappings(): Record<string, string[]> {
  const mappings: Record<string, string[]> = {};
  const registry = getRemoteRegistry();
  
  for (const server of registry) {
    mappings[server.id] = server.keywords;
  }
  
  return mappings;
}

/**
 * Detect relevant remote MCPs based on user message
 */
export function detectRelevantRemoteMCPs(message: string): string[] {
  const lowerMessage = message.toLowerCase();
  const relevantMCPs: string[] = [];
  const mappings = getRemoteMCPKeywordMappings();
  
  for (const [mcpId, keywords] of Object.entries(mappings)) {
    if (keywords.some(keyword => lowerMessage.includes(keyword.toLowerCase()))) {
      relevantMCPs.push(mcpId);
    }
  }
  
  return relevantMCPs;
}

/**
 * Get available remote MCP tools info for system prompt
 */
export function getAvailableRemoteMCPToolsInfo(): string {
  const connectedServers = getConnectedRemoteServers();
  
  if (connectedServers.length === 0) {
    return '';
  }
  
  let toolsInfo = '\n\n## Available Remote MCP Tools\nYou have access to the following remote MCP (Model Context Protocol) tools:\n\n';
  
  for (const server of connectedServers) {
    toolsInfo += `### ${server.serverName} (🌐 Remote)\n`;
    toolsInfo += `URL: ${server.url}\n`;
    toolsInfo += `Tools: ${server.tools.map(t => t.name).join(', ')}\n\n`;
  }
  
  toolsInfo += `\n**Important**: Use these remote tools when the user's request relates to the connected services.\n`;
  
  return toolsInfo;
}
