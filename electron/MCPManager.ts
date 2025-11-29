/**
 * MCP Manager - Electron Main Process
 * Handles MCP server installation, configuration, lifecycle, and registry management
 */

import { app } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { spawn, ChildProcess, exec } from 'child_process';
import { promisify } from 'util';
import Store from 'electron-store';
import {
  MCPRegistryServer,
  MCPInstalledServer,
  MCPServerStatus,
  MCPTransportConfig,
  MCPServerSettings,
  MCPConfigFile,
  MCPServerConfigEntry,
  MCPInstallResult,
  MCPUpdateResult,
  MCPServerHealthCheck,
  MCPStoreFilters,
  DEFAULT_MCP_SERVER_SETTINGS,
} from '../src/types/mcp';

const execAsync = promisify(exec);

// ============================================================================
// Store Configuration
// ============================================================================

interface MCPStoreSchema {
  installedServers: MCPInstalledServer[];
  registryCache: MCPRegistryServer[];
  lastRegistrySync: string | null;
  storeFilters: MCPStoreFilters;
}

// Create store with explicit typing
const mcpStoreInstance = new Store<MCPStoreSchema>({
  name: 'mcp-store',
  defaults: {
    installedServers: [],
    registryCache: [],
    lastRegistrySync: null,
    storeFilters: {
      search: '',
      category: 'all',
      tags: [],
      sortBy: 'downloads',
      sortOrder: 'desc',
      showInstalled: false,
      showVerified: false,
      showFeatured: false,
      transportType: 'all',
      minRating: 0,
    },
  },
});

// Type-safe wrapper for the store
const mcpStore = {
  get: <K extends keyof MCPStoreSchema>(key: K): MCPStoreSchema[K] => {
    return mcpStoreInstance.get(key) as MCPStoreSchema[K];
  },
  set: <K extends keyof MCPStoreSchema>(key: K, value: MCPStoreSchema[K]): void => {
    mcpStoreInstance.set(key, value);
  },
};

// ============================================================================
// Running Server Processes
// ============================================================================

const runningServers: Map<string, {
  process: ChildProcess;
  startTime: Date;
  restartCount: number;
}> = new Map();

// ============================================================================
// Registry Management
// ============================================================================

/** Official MCP Registry URL */
const MCP_REGISTRY_URL = 'https://registry.modelcontextprotocol.io/api/servers';

/** Fallback/sample registry data for development */
const SAMPLE_REGISTRY: MCPRegistryServer[] = [
  {
    id: 'mcp-server-filesystem',
    packageName: '@modelcontextprotocol/server-filesystem',
    name: 'Filesystem Server',
    description: 'Provides secure access to local filesystem with configurable permissions',
    longDescription: `The Filesystem MCP Server provides AI applications with secure, controlled access to the local filesystem. It supports reading, writing, and managing files within specified directories while maintaining strict security boundaries.

## Features
- Read and write files within allowed directories
- List directory contents
- Create and delete files/directories
- Search files by name or content
- Watch for file changes

## Security
The server only allows access to explicitly configured directories, preventing unauthorized access to sensitive system files.`,
    author: {
      name: 'Anthropic',
      url: 'https://anthropic.com',
      verified: true,
    },
    version: '0.6.2',
    versions: [
      { version: '0.6.2', releaseDate: '2024-11-15', minProtocolVersion: '2024-11-05' },
      { version: '0.6.1', releaseDate: '2024-11-01', minProtocolVersion: '2024-11-05' },
      { version: '0.6.0', releaseDate: '2024-10-15', minProtocolVersion: '2024-11-05' },
    ],
    category: 'file-system',
    tags: ['filesystem', 'files', 'storage', 'official'],
    repositoryUrl: 'https://github.com/modelcontextprotocol/servers',
    homepageUrl: 'https://modelcontextprotocol.io',
    documentationUrl: 'https://modelcontextprotocol.io/docs/servers/filesystem',
    license: 'MIT',
    installSource: 'npm',
    installCommand: '@modelcontextprotocol/server-filesystem',
    transportType: 'stdio',
    permissions: [
      { type: 'read', scope: 'filesystem', description: 'Read files from allowed directories', required: true },
      { type: 'write', scope: 'filesystem', description: 'Write files to allowed directories', required: false, warning: 'Can modify files on your system' },
    ],
    capabilities: {
      resources: { subscribe: true, listChanged: true },
      tools: { listChanged: true },
    },
    tools: [
      { name: 'read_file', description: 'Read contents of a file', isReadOnly: true },
      { name: 'write_file', description: 'Write contents to a file', isDestructive: true },
      { name: 'list_directory', description: 'List contents of a directory', isReadOnly: true },
      { name: 'create_directory', description: 'Create a new directory' },
      { name: 'delete_file', description: 'Delete a file', isDestructive: true },
      { name: 'move_file', description: 'Move or rename a file' },
      { name: 'search_files', description: 'Search for files by name or content', isReadOnly: true },
    ],
    resources: [
      { name: 'file', description: 'File contents', uriPattern: 'file:///*' },
    ],
    prompts: [],
    requiredEnvVars: [],
    optionalEnvVars: [],
    supportedModels: ['claude-3-opus', 'claude-3-sonnet', 'claude-3-haiku', 'gpt-4', 'gpt-4-turbo'],
    minProtocolVersion: '2024-11-05',
    downloads: 125000,
    rating: 4.8,
    ratingCount: 342,
    reviews: [],
    lastUpdated: '2024-11-15T10:00:00Z',
    createdAt: '2024-10-01T00:00:00Z',
    isVerified: true,
    isFeatured: true,
  },
  {
    id: 'mcp-server-github',
    packageName: '@modelcontextprotocol/server-github',
    name: 'GitHub Server',
    description: 'Interact with GitHub repositories, issues, pull requests, and more',
    longDescription: `The GitHub MCP Server enables AI applications to interact with GitHub's API, providing access to repositories, issues, pull requests, and other GitHub features.

## Features
- Browse and search repositories
- Read and create issues
- Review and comment on pull requests
- Access file contents from repositories
- Manage branches and commits`,
    author: {
      name: 'Anthropic',
      url: 'https://anthropic.com',
      verified: true,
    },
    version: '0.6.2',
    versions: [
      { version: '0.6.2', releaseDate: '2024-11-15', minProtocolVersion: '2024-11-05' },
    ],
    category: 'version-control',
    tags: ['github', 'git', 'version-control', 'official', 'api'],
    repositoryUrl: 'https://github.com/modelcontextprotocol/servers',
    license: 'MIT',
    installSource: 'npm',
    installCommand: '@modelcontextprotocol/server-github',
    transportType: 'stdio',
    permissions: [
      { type: 'read', scope: 'github-repos', description: 'Read repository data', required: true },
      { type: 'write', scope: 'github-issues', description: 'Create and modify issues', required: false },
    ],
    capabilities: {
      tools: { listChanged: true },
      resources: { listChanged: true },
    },
    tools: [
      { name: 'search_repositories', description: 'Search GitHub repositories', isReadOnly: true },
      { name: 'get_file_contents', description: 'Get file contents from a repository', isReadOnly: true },
      { name: 'create_issue', description: 'Create a new issue' },
      { name: 'list_issues', description: 'List issues in a repository', isReadOnly: true },
      { name: 'create_pull_request', description: 'Create a pull request' },
    ],
    resources: [],
    prompts: [],
    requiredEnvVars: [
      { name: 'GITHUB_TOKEN', description: 'GitHub Personal Access Token', isSecret: true, example: 'ghp_xxxxxxxxxxxx' },
    ],
    optionalEnvVars: [],
    minProtocolVersion: '2024-11-05',
    downloads: 89000,
    rating: 4.7,
    ratingCount: 256,
    reviews: [],
    lastUpdated: '2024-11-15T10:00:00Z',
    createdAt: '2024-10-01T00:00:00Z',
    isVerified: true,
    isFeatured: true,
  },
  {
    id: 'mcp-server-postgres',
    packageName: '@modelcontextprotocol/server-postgres',
    name: 'PostgreSQL Server',
    description: 'Query and manage PostgreSQL databases with read-only or full access',
    author: {
      name: 'Anthropic',
      verified: true,
    },
    version: '0.6.2',
    versions: [
      { version: '0.6.2', releaseDate: '2024-11-15', minProtocolVersion: '2024-11-05' },
    ],
    category: 'database',
    tags: ['database', 'postgresql', 'sql', 'official'],
    license: 'MIT',
    installSource: 'npm',
    installCommand: '@modelcontextprotocol/server-postgres',
    transportType: 'stdio',
    permissions: [
      { type: 'read', scope: 'database', description: 'Read database schema and data', required: true },
      { type: 'write', scope: 'database', description: 'Execute write queries', required: false, warning: 'Can modify database data' },
    ],
    capabilities: {
      tools: { listChanged: true },
      resources: { listChanged: true },
    },
    tools: [
      { name: 'query', description: 'Execute SQL query', isReadOnly: true },
      { name: 'list_tables', description: 'List database tables', isReadOnly: true },
      { name: 'describe_table', description: 'Get table schema', isReadOnly: true },
    ],
    resources: [
      { name: 'schema', description: 'Database schema information' },
    ],
    prompts: [],
    requiredEnvVars: [
      { name: 'POSTGRES_CONNECTION_STRING', description: 'PostgreSQL connection string', isSecret: true, example: 'postgresql://user:pass@localhost:5432/db' },
    ],
    optionalEnvVars: [],
    minProtocolVersion: '2024-11-05',
    downloads: 67000,
    rating: 4.6,
    ratingCount: 189,
    reviews: [],
    lastUpdated: '2024-11-15T10:00:00Z',
    createdAt: '2024-10-01T00:00:00Z',
    isVerified: true,
    isFeatured: false,
  },
  {
    id: 'mcp-server-slack',
    packageName: '@modelcontextprotocol/server-slack',
    name: 'Slack Server',
    description: 'Send messages, read channels, and interact with Slack workspaces',
    author: {
      name: 'Anthropic',
      verified: true,
    },
    version: '0.6.2',
    versions: [
      { version: '0.6.2', releaseDate: '2024-11-15', minProtocolVersion: '2024-11-05' },
    ],
    category: 'communication',
    tags: ['slack', 'messaging', 'communication', 'official'],
    license: 'MIT',
    installSource: 'npm',
    installCommand: '@modelcontextprotocol/server-slack',
    transportType: 'stdio',
    permissions: [
      { type: 'read', scope: 'slack-channels', description: 'Read channel messages', required: true },
      { type: 'write', scope: 'slack-messages', description: 'Send messages', required: false },
    ],
    capabilities: {
      tools: { listChanged: true },
    },
    tools: [
      { name: 'send_message', description: 'Send a message to a channel' },
      { name: 'list_channels', description: 'List available channels', isReadOnly: true },
      { name: 'read_channel', description: 'Read messages from a channel', isReadOnly: true },
    ],
    resources: [],
    prompts: [],
    requiredEnvVars: [
      { name: 'SLACK_BOT_TOKEN', description: 'Slack Bot OAuth Token', isSecret: true, example: 'xoxb-xxxx' },
    ],
    optionalEnvVars: [
      { name: 'SLACK_TEAM_ID', description: 'Slack Team/Workspace ID', example: 'T0123456789' },
    ],
    minProtocolVersion: '2024-11-05',
    downloads: 45000,
    rating: 4.5,
    ratingCount: 134,
    reviews: [],
    lastUpdated: '2024-11-15T10:00:00Z',
    createdAt: '2024-10-01T00:00:00Z',
    isVerified: true,
    isFeatured: false,
  },
  {
    id: 'mcp-server-puppeteer',
    packageName: '@modelcontextprotocol/server-puppeteer',
    name: 'Puppeteer Server',
    description: 'Browser automation and web scraping with Puppeteer',
    author: {
      name: 'Anthropic',
      verified: true,
    },
    version: '0.6.2',
    versions: [
      { version: '0.6.2', releaseDate: '2024-11-15', minProtocolVersion: '2024-11-05' },
    ],
    category: 'development',
    tags: ['browser', 'automation', 'scraping', 'puppeteer', 'official'],
    license: 'MIT',
    installSource: 'npm',
    installCommand: '@modelcontextprotocol/server-puppeteer',
    transportType: 'stdio',
    permissions: [
      { type: 'execute', scope: 'browser', description: 'Control browser automation', required: true, warning: 'Can access websites and execute JavaScript' },
    ],
    capabilities: {
      tools: { listChanged: true },
      resources: { listChanged: true },
    },
    tools: [
      { name: 'navigate', description: 'Navigate to a URL' },
      { name: 'screenshot', description: 'Take a screenshot', isReadOnly: true },
      { name: 'click', description: 'Click an element' },
      { name: 'type', description: 'Type text into an input' },
      { name: 'evaluate', description: 'Execute JavaScript in page context' },
    ],
    resources: [
      { name: 'screenshot', description: 'Current page screenshot' },
      { name: 'console', description: 'Browser console logs' },
    ],
    prompts: [],
    requiredEnvVars: [],
    optionalEnvVars: [
      { name: 'PUPPETEER_HEADLESS', description: 'Run in headless mode', defaultValue: 'true' },
    ],
    minProtocolVersion: '2024-11-05',
    downloads: 38000,
    rating: 4.4,
    ratingCount: 98,
    reviews: [],
    lastUpdated: '2024-11-15T10:00:00Z',
    createdAt: '2024-10-01T00:00:00Z',
    isVerified: true,
    isFeatured: false,
  },
  {
    id: 'mcp-server-brave-search',
    packageName: '@modelcontextprotocol/server-brave-search',
    name: 'Brave Search Server',
    description: 'Web search using Brave Search API',
    author: {
      name: 'Anthropic',
      verified: true,
    },
    version: '0.6.2',
    versions: [
      { version: '0.6.2', releaseDate: '2024-11-15', minProtocolVersion: '2024-11-05' },
    ],
    category: 'api-integration',
    tags: ['search', 'web', 'brave', 'official'],
    license: 'MIT',
    installSource: 'npm',
    installCommand: '@modelcontextprotocol/server-brave-search',
    transportType: 'stdio',
    permissions: [
      { type: 'read', scope: 'web-search', description: 'Perform web searches', required: true },
    ],
    capabilities: {
      tools: { listChanged: true },
    },
    tools: [
      { name: 'brave_web_search', description: 'Search the web using Brave Search', isReadOnly: true },
      { name: 'brave_local_search', description: 'Search for local businesses', isReadOnly: true },
    ],
    resources: [],
    prompts: [],
    requiredEnvVars: [
      { name: 'BRAVE_API_KEY', description: 'Brave Search API Key', isSecret: true },
    ],
    optionalEnvVars: [],
    minProtocolVersion: '2024-11-05',
    downloads: 52000,
    rating: 4.6,
    ratingCount: 156,
    reviews: [],
    lastUpdated: '2024-11-15T10:00:00Z',
    createdAt: '2024-10-01T00:00:00Z',
    isVerified: true,
    isFeatured: true,
  },
];

/**
 * Fetch servers from the MCP registry
 */
export async function fetchRegistry(): Promise<MCPRegistryServer[]> {
  try {
    // Try to fetch from official registry
    const response = await fetch(MCP_REGISTRY_URL);
    if (response.ok) {
      const data = await response.json();
      const servers = data.servers || data;
      mcpStore.set('registryCache', servers);
      mcpStore.set('lastRegistrySync', new Date().toISOString());
      return servers;
    }
  } catch (error) {
    console.warn('Failed to fetch from MCP registry, using cached/sample data:', error);
  }

  // Return cached data or sample data
  const cached = mcpStore.get('registryCache');
  if (cached && cached.length > 0) {
    return cached;
  }

  // Use sample data for development
  mcpStore.set('registryCache', SAMPLE_REGISTRY);
  mcpStore.set('lastRegistrySync', new Date().toISOString());
  return SAMPLE_REGISTRY;
}

/**
 * Get cached registry servers
 */
export function getRegistryServers(): MCPRegistryServer[] {
  return mcpStore.get('registryCache') || SAMPLE_REGISTRY;
}

/**
 * Get last registry sync time
 */
export function getLastRegistrySync(): string | null {
  return mcpStore.get('lastRegistrySync');
}

// ============================================================================
// Installation Management
// ============================================================================

/**
 * Get the MCP servers installation directory
 */
function getMCPInstallDir(): string {
  const userDataPath = app.getPath('userData');
  const mcpDir = path.join(userDataPath, 'mcp-servers');
  if (!fs.existsSync(mcpDir)) {
    fs.mkdirSync(mcpDir, { recursive: true });
  }
  return mcpDir;
}

/**
 * Install an MCP server from npm
 */
export async function installServer(
  registryServer: MCPRegistryServer,
  envVars: Record<string, string> = {}
): Promise<MCPInstallResult> {
  const installDir = getMCPInstallDir();
  const serverDir = path.join(installDir, registryServer.id);

  try {
    // Create server directory
    if (!fs.existsSync(serverDir)) {
      fs.mkdirSync(serverDir, { recursive: true });
    }

    // Initialize package.json if needed
    const packageJsonPath = path.join(serverDir, 'package.json');
    if (!fs.existsSync(packageJsonPath)) {
      fs.writeFileSync(packageJsonPath, JSON.stringify({
        name: `mcp-${registryServer.id}`,
        version: '1.0.0',
        private: true,
      }, null, 2));
    }

    // Install the package
    const installCommand = registryServer.installSource === 'npm'
      ? `npm install ${registryServer.installCommand}@${registryServer.version}`
      : `npm install ${registryServer.installCommand}`;

    await execAsync(installCommand, { cwd: serverDir });

    // Create installed server entry
    const installedServer: MCPInstalledServer = {
      id: `installed-${registryServer.id}-${Date.now()}`,
      registryId: registryServer.id,
      packageName: registryServer.packageName,
      name: registryServer.name,
      version: registryServer.version,
      installPath: serverDir,
      status: 'stopped',
      enabled: true,
      transport: {
        type: registryServer.transportType,
        command: 'npx',
        args: ['-y', registryServer.packageName],
        cwd: serverDir,
        env: envVars,
      },
      envVars,
      settings: { ...DEFAULT_MCP_SERVER_SETTINGS },
      installedAt: new Date().toISOString(),
      autoUpdate: true,
    };

    // Save to store
    const installedServers = mcpStore.get('installedServers') || [];
    installedServers.push(installedServer);
    mcpStore.set('installedServers', installedServers);

    // Update MCP config file
    await updateMCPConfigFile();

    return {
      success: true,
      serverId: installedServer.id,
      version: registryServer.version,
      installPath: serverDir,
    };
  } catch (error) {
    console.error('Failed to install MCP server:', error);
    return {
      success: false,
      serverId: registryServer.id,
      version: registryServer.version,
      installPath: serverDir,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Uninstall an MCP server
 */
export async function uninstallServer(serverId: string): Promise<boolean> {
  try {
    // Stop the server if running
    await stopServer(serverId);

    const installedServers = mcpStore.get('installedServers') || [];
    const serverIndex = installedServers.findIndex(s => s.id === serverId);
    
    if (serverIndex === -1) {
      return false;
    }

    const server = installedServers[serverIndex];

    // Remove installation directory
    if (fs.existsSync(server.installPath)) {
      fs.rmSync(server.installPath, { recursive: true, force: true });
    }

    // Remove from store
    installedServers.splice(serverIndex, 1);
    mcpStore.set('installedServers', installedServers);

    // Update MCP config file
    await updateMCPConfigFile();

    return true;
  } catch (error) {
    console.error('Failed to uninstall MCP server:', error);
    return false;
  }
}

/**
 * Update an MCP server to a new version
 */
export async function updateServer(
  serverId: string,
  targetVersion?: string
): Promise<MCPUpdateResult> {
  const installedServers = mcpStore.get('installedServers') || [];
  const server = installedServers.find(s => s.id === serverId);

  if (!server) {
    return {
      success: false,
      serverId,
      previousVersion: '',
      newVersion: '',
      error: 'Server not found',
    };
  }

  const previousVersion = server.version;
  const registryServers = getRegistryServers();
  const registryServer = registryServers.find(s => s.id === server.registryId);

  if (!registryServer) {
    return {
      success: false,
      serverId,
      previousVersion,
      newVersion: '',
      error: 'Server not found in registry',
    };
  }

  const newVersion = targetVersion || registryServer.version;

  try {
    // Stop the server if running
    await stopServer(serverId);

    // Update the package
    const updateCommand = `npm install ${server.packageName}@${newVersion}`;
    await execAsync(updateCommand, { cwd: server.installPath });

    // Update server entry
    server.version = newVersion;
    server.updateAvailable = undefined;
    mcpStore.set('installedServers', installedServers);

    // Update MCP config file
    await updateMCPConfigFile();

    return {
      success: true,
      serverId,
      previousVersion,
      newVersion,
    };
  } catch (error) {
    console.error('Failed to update MCP server:', error);
    return {
      success: false,
      serverId,
      previousVersion,
      newVersion,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

// ============================================================================
// Server Lifecycle Management
// ============================================================================

/**
 * Start an MCP server
 */
export async function startServer(serverId: string): Promise<boolean> {
  const installedServers = mcpStore.get('installedServers') || [];
  const serverIndex = installedServers.findIndex(s => s.id === serverId);

  if (serverIndex === -1) {
    return false;
  }

  const server = installedServers[serverIndex];

  if (runningServers.has(serverId)) {
    return true; // Already running
  }

  try {
    const { transport, envVars } = server;

    if (transport.type !== 'stdio') {
      throw new Error('Only stdio transport is currently supported');
    }

    const command = transport.command || 'npx';
    const args = transport.args || ['-y', server.packageName];
    const cwd = transport.cwd || server.installPath;

    // Merge environment variables
    const env = {
      ...process.env,
      ...transport.env,
      ...envVars,
    };

    const childProcess = spawn(command, args, {
      cwd,
      env,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    childProcess.on('error', (error) => {
      console.error(`MCP Server ${serverId} error:`, error);
      handleServerCrash(serverId);
    });

    childProcess.on('exit', (code) => {
      console.log(`MCP Server ${serverId} exited with code ${code}`);
      runningServers.delete(serverId);
      updateServerStatus(serverId, code === 0 ? 'stopped' : 'error');
    });

    runningServers.set(serverId, {
      process: childProcess,
      startTime: new Date(),
      restartCount: 0,
    });

    // Update status
    server.status = 'running';
    server.lastStarted = new Date().toISOString();
    server.lastError = undefined;
    mcpStore.set('installedServers', installedServers);

    return true;
  } catch (error) {
    console.error('Failed to start MCP server:', error);
    server.status = 'error';
    server.lastError = error instanceof Error ? error.message : 'Unknown error';
    mcpStore.set('installedServers', installedServers);
    return false;
  }
}

/**
 * Stop an MCP server
 */
export async function stopServer(serverId: string): Promise<boolean> {
  const running = runningServers.get(serverId);
  
  if (!running) {
    return true; // Already stopped
  }

  try {
    running.process.kill('SIGTERM');
    
    // Wait for graceful shutdown
    await new Promise<void>((resolve) => {
      const timeout = setTimeout(() => {
        running.process.kill('SIGKILL');
        resolve();
      }, 5000);

      running.process.on('exit', () => {
        clearTimeout(timeout);
        resolve();
      });
    });

    runningServers.delete(serverId);
    updateServerStatus(serverId, 'stopped');
    return true;
  } catch (error) {
    console.error('Failed to stop MCP server:', error);
    return false;
  }
}

/**
 * Restart an MCP server
 */
export async function restartServer(serverId: string): Promise<boolean> {
  await stopServer(serverId);
  return startServer(serverId);
}

/**
 * Handle server crash with auto-restart logic
 */
async function handleServerCrash(serverId: string): Promise<void> {
  const installedServers = mcpStore.get('installedServers') || [];
  const server = installedServers.find(s => s.id === serverId);
  
  if (!server || !server.settings.restartOnCrash) {
    return;
  }

  const running = runningServers.get(serverId);
  if (!running) {
    return;
  }

  if (running.restartCount >= server.settings.maxRestartAttempts) {
    console.error(`MCP Server ${serverId} exceeded max restart attempts`);
    updateServerStatus(serverId, 'error', 'Exceeded maximum restart attempts');
    return;
  }

  running.restartCount++;
  
  setTimeout(async () => {
    console.log(`Restarting MCP Server ${serverId} (attempt ${running.restartCount})`);
    await startServer(serverId);
  }, server.settings.restartDelay);
}

/**
 * Update server status in store
 */
function updateServerStatus(
  serverId: string,
  status: MCPServerStatus,
  error?: string
): void {
  const installedServers = mcpStore.get('installedServers') || [];
  const server = installedServers.find(s => s.id === serverId);
  
  if (server) {
    server.status = status;
    if (error) {
      server.lastError = error;
    }
    mcpStore.set('installedServers', installedServers);
  }
}

// ============================================================================
// Configuration Management
// ============================================================================

/**
 * Get installed servers
 */
export function getInstalledServers(): MCPInstalledServer[] {
  return mcpStore.get('installedServers') || [];
}

/**
 * Update server configuration
 */
export function updateServerConfig(
  serverId: string,
  updates: Partial<Pick<MCPInstalledServer, 'enabled' | 'envVars' | 'settings' | 'transport'>>
): boolean {
  const installedServers = mcpStore.get('installedServers') || [];
  const serverIndex = installedServers.findIndex(s => s.id === serverId);

  if (serverIndex === -1) {
    return false;
  }

  const server = installedServers[serverIndex];
  
  if (updates.enabled !== undefined) {
    server.enabled = updates.enabled;
  }
  if (updates.envVars) {
    server.envVars = { ...server.envVars, ...updates.envVars };
  }
  if (updates.settings) {
    server.settings = { ...server.settings, ...updates.settings };
  }
  if (updates.transport) {
    server.transport = { ...server.transport, ...updates.transport };
  }

  mcpStore.set('installedServers', installedServers);
  updateMCPConfigFile();
  
  return true;
}

/**
 * Enable/disable a server
 */
export async function toggleServer(serverId: string, enabled: boolean): Promise<boolean> {
  const success = updateServerConfig(serverId, { enabled });
  
  if (success) {
    if (enabled) {
      const installedServers = mcpStore.get('installedServers') || [];
      const server = installedServers.find(s => s.id === serverId);
      if (server?.settings.autoStart) {
        await startServer(serverId);
      }
    } else {
      await stopServer(serverId);
    }
  }
  
  return success;
}

/**
 * Update the MCP configuration file (claude_desktop_config.json format)
 */
async function updateMCPConfigFile(): Promise<void> {
  const configPath = getMCPConfigPath();
  const installedServers = getInstalledServers();
  
  const mcpConfig: MCPConfigFile = {
    mcpServers: {},
  };

  for (const server of installedServers) {
    if (!server.enabled) continue;

    const configEntry: MCPServerConfigEntry = {
      command: server.transport.command || 'npx',
      args: server.transport.args,
      env: { ...server.transport.env, ...server.envVars },
      cwd: server.transport.cwd,
    };

    // Use a sanitized name as the key
    const serverKey = server.name.toLowerCase().replace(/[^a-z0-9]/g, '-');
    mcpConfig.mcpServers[serverKey] = configEntry;
  }

  // Ensure directory exists
  const configDir = path.dirname(configPath);
  if (!fs.existsSync(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
  }

  fs.writeFileSync(configPath, JSON.stringify(mcpConfig, null, 2));
}

/**
 * Get the MCP config file path
 */
function getMCPConfigPath(): string {
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, 'mcp_config.json');
}

/**
 * Load MCP config from file
 */
export function loadMCPConfig(): MCPConfigFile {
  const configPath = getMCPConfigPath();
  
  if (fs.existsSync(configPath)) {
    try {
      const content = fs.readFileSync(configPath, 'utf-8');
      return JSON.parse(content);
    } catch (error) {
      console.error('Failed to load MCP config:', error);
    }
  }
  
  return { mcpServers: {} };
}

// ============================================================================
// Health Check & Monitoring
// ============================================================================

/**
 * Check server health
 */
export function checkServerHealth(serverId: string): MCPServerHealthCheck {
  const installedServers = getInstalledServers();
  const server = installedServers.find(s => s.id === serverId);

  if (!server) {
    return {
      serverId,
      status: 'error',
      error: 'Server not found',
    };
  }

  const running = runningServers.get(serverId);

  if (running) {
    const uptime = Date.now() - running.startTime.getTime();
    return {
      serverId,
      status: 'running',
      uptime,
      lastPing: new Date().toISOString(),
    };
  }

  return {
    serverId,
    status: server.status,
    error: server.lastError,
  };
}

/**
 * Check for updates for all installed servers
 */
export async function checkForUpdates(): Promise<Map<string, string>> {
  const updates = new Map<string, string>();
  const installedServers = getInstalledServers();
  const registryServers = getRegistryServers();

  for (const installed of installedServers) {
    const registry = registryServers.find(s => s.id === installed.registryId);
    if (registry && registry.version !== installed.version) {
      updates.set(installed.id, registry.version);
      
      // Update the server entry
      const allServers = mcpStore.get('installedServers') || [];
      const server = allServers.find(s => s.id === installed.id);
      if (server) {
        server.updateAvailable = registry.version;
        mcpStore.set('installedServers', allServers);
      }
    }
  }

  return updates;
}

// ============================================================================
// Cleanup
// ============================================================================

/**
 * Stop all running servers (call on app quit)
 */
export async function stopAllServers(): Promise<void> {
  const promises: Promise<boolean>[] = [];
  
  for (const serverId of runningServers.keys()) {
    promises.push(stopServer(serverId));
  }
  
  await Promise.all(promises);
}

/**
 * Start auto-start servers (call on app ready)
 */
export async function startAutoStartServers(): Promise<void> {
  const installedServers = getInstalledServers();
  
  for (const server of installedServers) {
    if (server.enabled && server.settings.autoStart) {
      await startServer(server.id);
    }
  }
}
