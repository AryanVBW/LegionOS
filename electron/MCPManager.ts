/**
 * MCP Manager - Electron Main Process
 * Handles MCP server installation, configuration, lifecycle, and registry management
 */

import { app, BrowserWindow } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { spawn, ChildProcess, exec } from 'child_process';
import { promisify } from 'util';
import Store from 'electron-store';
import { mcpClient } from './MCPClient';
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

// Event emitter for MCP state changes
type MCPStateChangeCallback = (servers: MCPInstalledServer[]) => void;
const stateChangeListeners: Set<MCPStateChangeCallback> = new Set();

/**
 * Subscribe to MCP state changes
 */
export function onMCPStateChange(callback: MCPStateChangeCallback): () => void {
  stateChangeListeners.add(callback);
  return () => stateChangeListeners.delete(callback);
}

/**
 * Notify all listeners of state change
 */
function notifyStateChange(): void {
  const servers = getInstalledServers();
  stateChangeListeners.forEach(callback => {
    try {
      callback(servers);
    } catch (error) {
      console.error('Error in MCP state change listener:', error);
    }
  });
  
  // Also send to all renderer windows
  BrowserWindow.getAllWindows().forEach(win => {
    if (!win.isDestroyed()) {
      win.webContents.send('mcp-state-changed', servers);
    }
  });
}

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
      { 
        name: 'GITHUB_TOKEN', 
        description: 'GitHub Personal Access Token', 
        isSecret: true, 
        example: 'ghp_xxxxxxxxxxxx',
        tokenUrl: 'https://github.com/settings/tokens/new',
        tokenUrlLabel: 'Create GitHub Token'
      },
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
      { 
        name: 'BRAVE_API_KEY', 
        description: 'Brave Search API Key', 
        isSecret: true,
        tokenUrl: 'https://brave.com/search/api/',
        tokenUrlLabel: 'Get Brave API Key'
      },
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
  // ============================================================================
  // Top Recommended MCP Servers - Popular Developer Tools & Productivity Apps
  // ============================================================================
  {
    id: 'mcp-server-supabase',
    packageName: '@supabase/mcp-server-supabase',
    name: 'Supabase',
    description: 'Create and manage Supabase projects with full database, auth, and storage access',
    longDescription: `The Supabase MCP Server enables AI applications to interact with Supabase's platform, providing access to database management, authentication, storage, and edge functions.

## Features
- Create and manage Supabase projects
- Query and modify PostgreSQL databases
- Manage authentication and users
- Handle file storage operations

## Setup
npx @supabase/mcp-server-supabase --access-token YOUR_TOKEN

## Get Access Token
1. Go to https://supabase.com/dashboard/account/tokens
2. Generate a new access token
3. Add it to the MCP configuration`,
    author: {
      name: 'Supabase',
      url: 'https://supabase.com',
      verified: true,
    },
    version: 'latest',
    versions: [
      { version: 'latest', releaseDate: '2024-11-20', minProtocolVersion: '2024-11-05' },
    ],
    category: 'database',
    tags: ['supabase', 'database', 'postgresql', 'auth', 'storage', 'featured', 'official'],
    repositoryUrl: 'https://github.com/supabase-community/supabase-mcp',
    homepageUrl: 'https://supabase.com',
    documentationUrl: 'https://supabase.com/docs/guides/ai/mcp',
    license: 'MIT',
    installSource: 'npx',
    installCommand: '@supabase/mcp-server-supabase@latest',
    transportType: 'stdio',
    permissions: [
      { type: 'read', scope: 'database', description: 'Read database schema and data', required: true },
      { type: 'write', scope: 'database', description: 'Create and modify database tables', required: false, warning: 'Can modify your database' },
      { type: 'admin', scope: 'project', description: 'Manage project settings', required: false },
    ],
    capabilities: {
      tools: { listChanged: true },
      resources: { listChanged: true },
    },
    tools: [
      { name: 'list_projects', description: 'List all Supabase projects', isReadOnly: true },
      { name: 'get_project', description: 'Get project details', isReadOnly: true },
      { name: 'execute_sql', description: 'Execute SQL queries' },
      { name: 'list_tables', description: 'List database tables', isReadOnly: true },
      { name: 'manage_auth', description: 'Manage authentication settings' },
      { name: 'storage_upload', description: 'Upload files to storage' },
      { name: 'storage_download', description: 'Download files from storage', isReadOnly: true },
    ],
    resources: [
      { name: 'schema', description: 'Database schema information' },
      { name: 'tables', description: 'Table definitions' },
    ],
    prompts: [],
    requiredEnvVars: [
      { 
        name: 'SUPABASE_ACCESS_TOKEN', 
        description: 'Supabase access token from dashboard', 
        isSecret: true,
        tokenUrl: 'https://supabase.com/dashboard/account/tokens',
        tokenUrlLabel: 'Get Supabase Token'
      },
    ],
    optionalEnvVars: [],
    minProtocolVersion: '2024-11-05',
    downloads: 95000,
    rating: 4.9,
    ratingCount: 420,
    reviews: [],
    lastUpdated: '2024-11-20T10:00:00Z',
    createdAt: '2024-10-15T00:00:00Z',
    isVerified: true,
    isFeatured: true,
  },
  {
    id: 'mcp-server-notion',
    packageName: '@notionhq/notion-mcp-server',
    name: 'Notion',
    description: 'All-in-one workspace for notes, docs, and project management with full API access',
    longDescription: `The Notion MCP Server enables AI applications to interact with Notion workspaces, providing access to pages, databases, and content management.

## Features
- Read and create pages
- Query and update databases
- Search across workspace
- Manage blocks and content
- Handle comments and discussions

## Setup
npx @notionhq/notion-mcp-server

## Get API Token
1. Go to https://www.notion.so/my-integrations
2. Create a new integration
3. Copy the Internal Integration Token
4. Share your pages/databases with the integration`,
    author: {
      name: 'Notion',
      url: 'https://notion.so',
      verified: true,
    },
    version: 'latest',
    versions: [
      { version: 'latest', releaseDate: '2024-11-18', minProtocolVersion: '2024-11-05' },
    ],
    category: 'productivity',
    tags: ['notion', 'notes', 'docs', 'productivity', 'workspace', 'featured', 'official'],
    repositoryUrl: 'https://github.com/makenotion/notion-mcp-server',
    homepageUrl: 'https://notion.so',
    documentationUrl: 'https://developers.notion.com/docs/mcp',
    license: 'MIT',
    installSource: 'npx',
    installCommand: '@notionhq/notion-mcp-server@latest',
    transportType: 'stdio',
    permissions: [
      { type: 'read', scope: 'workspace', description: 'Read pages and databases', required: true },
      { type: 'write', scope: 'pages', description: 'Create and edit pages', required: false },
      { type: 'write', scope: 'databases', description: 'Modify database entries', required: false },
    ],
    capabilities: {
      tools: { listChanged: true },
      resources: { listChanged: true },
    },
    tools: [
      { name: 'search', description: 'Search across workspace', isReadOnly: true },
      { name: 'get_page', description: 'Get page content', isReadOnly: true },
      { name: 'create_page', description: 'Create a new page' },
      { name: 'update_page', description: 'Update page content' },
      { name: 'query_database', description: 'Query a database', isReadOnly: true },
      { name: 'create_database_entry', description: 'Add entry to database' },
    ],
    resources: [
      { name: 'page', description: 'Page content', uriPattern: 'notion://page/*' },
      { name: 'database', description: 'Database entries', uriPattern: 'notion://database/*' },
    ],
    prompts: [],
    requiredEnvVars: [
      { 
        name: 'NOTION_API_KEY', 
        description: 'Notion Integration Token from notion.so/my-integrations', 
        isSecret: true,
        tokenUrl: 'https://www.notion.so/my-integrations',
        tokenUrlLabel: 'Create Notion Integration'
      },
    ],
    optionalEnvVars: [],
    minProtocolVersion: '2024-11-05',
    downloads: 120000,
    rating: 4.8,
    ratingCount: 380,
    reviews: [],
    lastUpdated: '2024-11-18T10:00:00Z',
    createdAt: '2024-10-10T00:00:00Z',
    isVerified: true,
    isFeatured: true,
  },
  {
    id: 'mcp-server-figma-desktop',
    packageName: 'figma-desktop-mcp',
    name: 'Figma Desktop (Local MCP)',
    description: 'Connect to Figma desktop app\'s built-in MCP server - selection-based design to code workflow',
    longDescription: `Connect directly to the Figma desktop app's built-in MCP server for the most seamless design-to-code experience.

## Requirements
- Figma desktop app installed and running
- Dev Mode enabled (press Shift+D or toggle in toolbar)

## Features
- **Selection-based workflow**: Select frames in Figma, then prompt your AI
- **Link-based workflow**: Copy Figma frame links and paste in prompts
- Real-time design context extraction
- Code Connect integration for component mapping
- Design system rules generation

## Local Endpoint
The Figma desktop app runs an MCP server at: http://127.0.0.1:3845/mcp

## Tools Available
- get_design_context: Get design information from selection or link
- get_variable_defs: Extract design variables and tokens
- get_code_connect_map: Retrieve Code Connect mappings
- add_code_connect_map: Add new Code Connect mappings
- get_screenshot: Capture screenshots of designs
- create_design_system_rules: Create design system rule files
- get_metadata: Get sparse XML representation of selections
- get_figjam: Convert FigJam diagrams to XML

## Image Settings (in Figma)
- Local server: Serve images from local server
- Download assets: Download images to project
- Placeholders: Use placeholder images`,
    author: {
      name: 'Figma',
      url: 'https://figma.com',
      verified: true,
    },
    version: 'latest',
    versions: [
      { version: 'latest', releaseDate: '2024-12-01', minProtocolVersion: '2024-11-05' },
    ],
    category: 'development',
    tags: ['figma', 'design', 'ui', 'components', 'desktop', 'local', 'dev-mode', 'featured', 'official'],
    repositoryUrl: 'https://github.com/figma/mcp-server-guide',
    homepageUrl: 'https://figma.com',
    documentationUrl: 'https://developers.figma.com/docs/figma-mcp-server/local-server-installation/',
    license: 'Proprietary',
    installSource: 'url',
    installCommand: 'http://127.0.0.1:3845/mcp',
    transportType: 'http',
    permissions: [
      { type: 'read', scope: 'files', description: 'Read design files', required: true },
      { type: 'write', scope: 'mappings', description: 'Add Code Connect mappings', required: false },
    ],
    capabilities: {
      tools: { listChanged: true },
      resources: { listChanged: true },
    },
    tools: [
      { name: 'get_design_context', description: 'Get design information from Figma selection or link', isReadOnly: true },
      { name: 'get_variable_defs', description: 'Get variable definitions and design tokens', isReadOnly: true },
      { name: 'get_code_connect_map', description: 'Get Code Connect mappings', isReadOnly: true },
      { name: 'add_code_connect_map', description: 'Add Code Connect mapping (local only)' },
      { name: 'get_screenshot', description: 'Get screenshots of designs', isReadOnly: true },
      { name: 'create_design_system_rules', description: 'Create design system rules file' },
      { name: 'get_metadata', description: 'Get sparse XML representation of selection', isReadOnly: true },
      { name: 'get_figjam', description: 'Convert FigJam diagrams to XML', isReadOnly: true },
      { name: 'get_strategy_for_mapping', description: 'Detect mapping strategy (alpha)', isReadOnly: true },
      { name: 'send_get_strategy_response', description: 'Send mapping strategy response (alpha)' },
    ],
    resources: [
      { name: 'selection', description: 'Current Figma selection', uriPattern: 'figma://selection' },
      { name: 'file', description: 'Figma file data', uriPattern: 'figma://file/*' },
    ],
    prompts: [],
    requiredEnvVars: [],
    optionalEnvVars: [],
    minProtocolVersion: '2024-11-05',
    downloads: 120000,
    rating: 4.9,
    ratingCount: 450,
    reviews: [],
    lastUpdated: '2024-12-01T00:00:00Z',
    createdAt: '2024-11-01T00:00:00Z',
    isVerified: true,
    isFeatured: true,
  },
  {
    id: 'mcp-server-figma',
    packageName: '@anthropic/figma-mcp-server',
    name: 'Figma (NPX Server)',
    description: 'Standalone Figma MCP server via NPX - requires API key, works without desktop app',
    longDescription: `The standalone Figma MCP Server that runs via NPX. Use this if you don't have the Figma desktop app or prefer API-based access.

## Features
- Generate code from Figma frames via links
- Extract design context (variables, components, layout data)
- Retrieve Make resources for prototype to production
- Keep design system components consistent with Code Connect

## Setup
npx @anthropic/figma-mcp-server --figma-api-key YOUR_API_KEY

## Get Figma API Key
1. Go to Figma Settings > Account > Personal Access Tokens
2. Generate a new token with read access
3. Add it to the MCP configuration

## Note
For the best experience with selection-based workflows, use the Figma Desktop (Local MCP) server instead.

## Tools Available
- get_design_context: Get design information from Figma
- get_variable_defs: Get variable definitions
- get_code_connect_map: Get Code Connect mappings
- get_screenshot: Get screenshots of designs`,
    author: {
      name: 'Figma',
      url: 'https://figma.com',
      verified: true,
    },
    version: 'latest',
    versions: [
      { version: 'latest', releaseDate: '2024-11-22', minProtocolVersion: '2024-11-05' },
    ],
    category: 'development',
    tags: ['figma', 'design', 'ui', 'components', 'collaboration', 'official'],
    repositoryUrl: 'https://github.com/figma/mcp-server-guide',
    homepageUrl: 'https://figma.com',
    documentationUrl: 'https://developers.figma.com/docs/figma-mcp-server/',
    license: 'MIT',
    installSource: 'npx',
    installCommand: '@anthropic/figma-mcp-server@latest',
    transportType: 'stdio',
    permissions: [
      { type: 'read', scope: 'files', description: 'Read design files', required: true },
      { type: 'read', scope: 'components', description: 'Access component libraries', required: true },
    ],
    capabilities: {
      tools: { listChanged: true },
      resources: { listChanged: true },
    },
    tools: [
      { name: 'get_design_context', description: 'Get design information from Figma', isReadOnly: true },
      { name: 'get_variable_defs', description: 'Get variable definitions', isReadOnly: true },
      { name: 'get_code_connect_map', description: 'Get Code Connect mappings', isReadOnly: true },
      { name: 'get_screenshot', description: 'Get screenshots of designs', isReadOnly: true },
      { name: 'create_design_system_rules', description: 'Create design system rules' },
      { name: 'get_metadata', description: 'Get file metadata', isReadOnly: true },
    ],
    resources: [
      { name: 'file', description: 'Figma file data', uriPattern: 'figma://file/*' },
      { name: 'component', description: 'Component definition', uriPattern: 'figma://component/*' },
    ],
    prompts: [],
    requiredEnvVars: [
      {
        name: 'FIGMA_API_KEY',
        description: 'Figma Personal Access Token',
        isSecret: true,
        tokenUrl: 'https://www.figma.com/developers/api#access-tokens',
        tokenUrlLabel: 'Get Figma Token',
        settingTier: 'essential',
      },
    ],
    optionalEnvVars: [],
    minProtocolVersion: '2024-11-05',
    downloads: 85000,
    rating: 4.7,
    ratingCount: 290,
    reviews: [],
    lastUpdated: '2024-11-22T10:00:00Z',
    createdAt: '2024-10-20T00:00:00Z',
    isVerified: true,
    isFeatured: false,
  },
  {
    id: 'mcp-server-browser',
    packageName: '@browsermcp/mcp',
    name: 'Browser MCP',
    description: 'Control and automate browser actions with AI - navigate, click, type, and extract data',
    longDescription: `Browser MCP enables AI applications to control web browsers, providing powerful automation capabilities for web interactions.

## Features
- Navigate to URLs
- Click elements and fill forms
- Extract page content and data
- Take screenshots
- Execute JavaScript
- Handle multiple tabs

## Setup
1. Add MCP server config: { "mcpServers": { "browsermcp": { "command": "npx", "args": ["@browsermcp/mcp@latest"] } } }
2. Install the browser extension from browsermcp.io
3. Connect your AI client

## Prerequisites
- Node.js installed
- Browser extension from browsermcp.io

## Documentation
Visit https://docs.browsermcp.io for detailed setup instructions.`,
    author: {
      name: 'Browser MCP',
      url: 'https://browsermcp.io',
      verified: true,
    },
    version: 'latest',
    versions: [
      { version: 'latest', releaseDate: '2024-11-25', minProtocolVersion: '2024-11-05' },
    ],
    category: 'development',
    tags: ['browser', 'automation', 'web', 'scraping', 'testing', 'featured'],
    repositoryUrl: 'https://github.com/AskYourPDF/browsermcp',
    homepageUrl: 'https://browsermcp.io',
    documentationUrl: 'https://docs.browsermcp.io/setup-server',
    license: 'MIT',
    installSource: 'npx',
    installCommand: '@browsermcp/mcp@latest',
    transportType: 'stdio',
    permissions: [
      { type: 'execute', scope: 'browser', description: 'Control browser automation', required: true, warning: 'Can access websites and execute actions' },
    ],
    capabilities: {
      tools: { listChanged: true },
      resources: { listChanged: true },
    },
    tools: [
      { name: 'navigate', description: 'Navigate to a URL' },
      { name: 'click', description: 'Click an element on the page' },
      { name: 'type', description: 'Type text into an input field' },
      { name: 'screenshot', description: 'Take a screenshot of the page', isReadOnly: true },
      { name: 'get_content', description: 'Extract page content', isReadOnly: true },
      { name: 'execute_script', description: 'Execute JavaScript on the page' },
      { name: 'wait_for', description: 'Wait for an element or condition' },
    ],
    resources: [
      { name: 'page', description: 'Current page content' },
      { name: 'screenshot', description: 'Page screenshot' },
    ],
    prompts: [],
    requiredEnvVars: [],
    optionalEnvVars: [],
    minProtocolVersion: '2024-11-05',
    downloads: 75000,
    rating: 4.6,
    ratingCount: 210,
    reviews: [],
    lastUpdated: '2024-11-25T10:00:00Z',
    createdAt: '2024-11-01T00:00:00Z',
    isVerified: true,
    isFeatured: true,
  },
  {
    id: 'mcp-server-chrome-devtools',
    packageName: 'chrome-devtools-mcp',
    name: 'Chrome DevTools',
    description: 'Chrome DevTools for coding agents - performance insights, debugging, and browser automation',
    longDescription: `Chrome DevTools MCP provides AI coding agents with powerful browser debugging and automation capabilities.

## Key Features
- Get performance insights using Chrome DevTools traces
- Advanced browser debugging (network, console, screenshots)
- Reliable automation using Puppeteer

## Setup
Add to your MCP client config:
{ "mcpServers": { "chrome-devtools": { "command": "npx", "args": ["-y", "chrome-devtools-mcp@latest"] } } }

## Requirements
- Node.js v20.19 or newer
- Chrome current stable version
- npm

## Disclaimers
Exposes browser content to MCP clients. Avoid sharing sensitive information.`,
    author: {
      name: 'Chrome DevTools',
      url: 'https://developer.chrome.com/docs/devtools',
      verified: true,
    },
    version: 'latest',
    versions: [
      { version: 'latest', releaseDate: '2024-11-25', minProtocolVersion: '2024-11-05' },
    ],
    category: 'development',
    tags: ['chrome', 'devtools', 'debugging', 'performance', 'automation', 'featured'],
    repositoryUrl: 'https://github.com/ChromeDevTools/chrome-devtools-mcp',
    homepageUrl: 'https://github.com/ChromeDevTools/chrome-devtools-mcp',
    documentationUrl: 'https://github.com/ChromeDevTools/chrome-devtools-mcp#readme',
    license: 'Apache-2.0',
    installSource: 'npx',
    installCommand: 'chrome-devtools-mcp@latest',
    transportType: 'stdio',
    permissions: [
      { type: 'execute', scope: 'browser', description: 'Control Chrome browser', required: true, warning: 'Can access browser content and DevTools' },
    ],
    capabilities: {
      tools: { listChanged: true },
    },
    tools: [
      { name: 'navigate', description: 'Navigate to a URL' },
      { name: 'screenshot', description: 'Take a screenshot', isReadOnly: true },
      { name: 'get_console_logs', description: 'Get console logs', isReadOnly: true },
      { name: 'get_network_requests', description: 'Get network requests', isReadOnly: true },
      { name: 'run_performance_trace', description: 'Run performance trace', isReadOnly: true },
      { name: 'click', description: 'Click an element' },
      { name: 'type', description: 'Type text' },
      { name: 'evaluate', description: 'Evaluate JavaScript' },
    ],
    resources: [],
    prompts: [],
    requiredEnvVars: [],
    optionalEnvVars: [],
    minProtocolVersion: '2024-11-05',
    downloads: 50000,
    rating: 4.7,
    ratingCount: 180,
    reviews: [],
    lastUpdated: '2024-11-25T10:00:00Z',
    createdAt: '2024-11-01T00:00:00Z',
    isVerified: true,
    isFeatured: true,
  },
  {
    id: 'mcp-server-linear',
    packageName: '@linear/mcp-server',
    name: 'Linear',
    description: 'Project management and issue tracking - manage issues, projects, and workflows',
    longDescription: `The Linear MCP Server enables AI applications to interact with Linear for project management and issue tracking.

## Features
- Create and manage issues
- Update issue status and assignments
- Query projects and cycles
- Manage team workflows
- Access comments and activity`,
    author: {
      name: 'Linear',
      url: 'https://linear.app',
      verified: true,
    },
    version: '1.0.0',
    versions: [
      { version: '1.0.0', releaseDate: '2024-11-15', minProtocolVersion: '2024-11-05' },
    ],
    category: 'productivity',
    tags: ['linear', 'issues', 'project-management', 'productivity', 'official'],
    repositoryUrl: 'https://github.com/linear/mcp-server',
    homepageUrl: 'https://linear.app',
    documentationUrl: 'https://developers.linear.app/docs/mcp',
    license: 'MIT',
    installSource: 'npm',
    installCommand: '@linear/mcp-server',
    transportType: 'stdio',
    permissions: [
      { type: 'read', scope: 'issues', description: 'Read issues and projects', required: true },
      { type: 'write', scope: 'issues', description: 'Create and update issues', required: false },
    ],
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
    requiredEnvVars: [
      { 
        name: 'LINEAR_API_KEY', 
        description: 'Linear API key', 
        isSecret: true,
        tokenUrl: 'https://linear.app/settings/api',
        tokenUrlLabel: 'Get Linear API Key'
      },
    ],
    optionalEnvVars: [],
    minProtocolVersion: '2024-11-05',
    downloads: 62000,
    rating: 4.7,
    ratingCount: 180,
    reviews: [],
    lastUpdated: '2024-11-15T10:00:00Z',
    createdAt: '2024-10-05T00:00:00Z',
    isVerified: true,
    isFeatured: false,
  },
  {
    id: 'mcp-server-playwright',
    packageName: '@playwright/mcp-server',
    name: 'Playwright',
    description: 'End-to-end testing and browser automation with Playwright',
    longDescription: `The Playwright MCP Server enables AI applications to perform browser automation and testing using Playwright.

## Features
- Cross-browser testing (Chrome, Firefox, Safari)
- Headless and headed modes
- Network interception
- Screenshot and video recording
- Mobile device emulation`,
    author: {
      name: 'Microsoft',
      url: 'https://playwright.dev',
      verified: true,
    },
    version: '1.0.0',
    versions: [
      { version: '1.0.0', releaseDate: '2024-11-10', minProtocolVersion: '2024-11-05' },
    ],
    category: 'testing',
    tags: ['playwright', 'testing', 'automation', 'browser', 'e2e'],
    repositoryUrl: 'https://github.com/microsoft/playwright-mcp',
    homepageUrl: 'https://playwright.dev',
    documentationUrl: 'https://playwright.dev/docs/mcp',
    license: 'Apache-2.0',
    installSource: 'npm',
    installCommand: '@playwright/mcp-server',
    transportType: 'stdio',
    permissions: [
      { type: 'execute', scope: 'browser', description: 'Control browser for testing', required: true },
    ],
    capabilities: {
      tools: { listChanged: true },
    },
    tools: [
      { name: 'launch_browser', description: 'Launch a browser instance' },
      { name: 'navigate', description: 'Navigate to URL' },
      { name: 'click', description: 'Click element' },
      { name: 'fill', description: 'Fill form field' },
      { name: 'screenshot', description: 'Take screenshot', isReadOnly: true },
      { name: 'assert', description: 'Assert element state', isReadOnly: true },
    ],
    resources: [],
    prompts: [],
    requiredEnvVars: [],
    optionalEnvVars: [
      { name: 'PLAYWRIGHT_HEADLESS', description: 'Run in headless mode', defaultValue: 'true' },
    ],
    minProtocolVersion: '2024-11-05',
    downloads: 48000,
    rating: 4.5,
    ratingCount: 145,
    reviews: [],
    lastUpdated: '2024-11-10T10:00:00Z',
    createdAt: '2024-09-20T00:00:00Z',
    isVerified: true,
    isFeatured: false,
  },
  {
    id: 'mcp-server-stripe',
    packageName: '@stripe/mcp-server',
    name: 'Stripe',
    description: 'Payment processing - manage customers, subscriptions, and transactions',
    longDescription: `The Stripe MCP Server enables AI applications to interact with Stripe for payment processing.

## Features
- Manage customers and payment methods
- Create and manage subscriptions
- Process payments and refunds
- Access transaction history
- Handle webhooks`,
    author: {
      name: 'Stripe',
      url: 'https://stripe.com',
      verified: true,
    },
    version: '1.0.0',
    versions: [
      { version: '1.0.0', releaseDate: '2024-11-12', minProtocolVersion: '2024-11-05' },
    ],
    category: 'api-integration',
    tags: ['stripe', 'payments', 'billing', 'subscriptions', 'official'],
    repositoryUrl: 'https://github.com/stripe/mcp-server',
    homepageUrl: 'https://stripe.com',
    documentationUrl: 'https://stripe.com/docs/mcp',
    license: 'MIT',
    installSource: 'npm',
    installCommand: '@stripe/mcp-server',
    transportType: 'stdio',
    permissions: [
      { type: 'read', scope: 'payments', description: 'Read payment data', required: true },
      { type: 'write', scope: 'payments', description: 'Process payments', required: false, warning: 'Can process real payments' },
    ],
    capabilities: {
      tools: { listChanged: true },
    },
    tools: [
      { name: 'list_customers', description: 'List customers', isReadOnly: true },
      { name: 'create_customer', description: 'Create a customer' },
      { name: 'create_payment_intent', description: 'Create payment intent' },
      { name: 'list_subscriptions', description: 'List subscriptions', isReadOnly: true },
      { name: 'create_subscription', description: 'Create subscription' },
    ],
    resources: [],
    prompts: [],
    requiredEnvVars: [
      { 
        name: 'STRIPE_SECRET_KEY', 
        description: 'Stripe secret API key', 
        isSecret: true,
        tokenUrl: 'https://dashboard.stripe.com/apikeys',
        tokenUrlLabel: 'Get Stripe API Key'
      },
    ],
    optionalEnvVars: [],
    minProtocolVersion: '2024-11-05',
    downloads: 55000,
    rating: 4.6,
    ratingCount: 165,
    reviews: [],
    lastUpdated: '2024-11-12T10:00:00Z',
    createdAt: '2024-09-25T00:00:00Z',
    isVerified: true,
    isFeatured: false,
  },
  {
    id: 'mcp-server-vercel',
    packageName: '@vercel/mcp-server',
    name: 'Vercel',
    description: 'Deploy and manage Vercel projects, domains, and serverless functions',
    longDescription: `The Vercel MCP Server enables AI applications to interact with Vercel for deployment and project management.

## Features
- Deploy projects
- Manage domains and DNS
- Configure environment variables
- Monitor deployments
- Access logs and analytics`,
    author: {
      name: 'Vercel',
      url: 'https://vercel.com',
      verified: true,
    },
    version: '1.0.0',
    versions: [
      { version: '1.0.0', releaseDate: '2024-11-08', minProtocolVersion: '2024-11-05' },
    ],
    category: 'cloud-services',
    tags: ['vercel', 'deployment', 'serverless', 'hosting', 'official'],
    repositoryUrl: 'https://github.com/vercel/mcp-server',
    homepageUrl: 'https://vercel.com',
    documentationUrl: 'https://vercel.com/docs/mcp',
    license: 'MIT',
    installSource: 'npm',
    installCommand: '@vercel/mcp-server',
    transportType: 'stdio',
    permissions: [
      { type: 'read', scope: 'projects', description: 'Read project data', required: true },
      { type: 'write', scope: 'deployments', description: 'Create deployments', required: false },
    ],
    capabilities: {
      tools: { listChanged: true },
    },
    tools: [
      { name: 'list_projects', description: 'List all projects', isReadOnly: true },
      { name: 'get_project', description: 'Get project details', isReadOnly: true },
      { name: 'create_deployment', description: 'Create a new deployment' },
      { name: 'list_domains', description: 'List domains', isReadOnly: true },
      { name: 'get_logs', description: 'Get deployment logs', isReadOnly: true },
    ],
    resources: [],
    prompts: [],
    requiredEnvVars: [
      { 
        name: 'VERCEL_TOKEN', 
        description: 'Vercel API token', 
        isSecret: true,
        tokenUrl: 'https://vercel.com/account/tokens',
        tokenUrlLabel: 'Get Vercel Token'
      },
    ],
    optionalEnvVars: [],
    minProtocolVersion: '2024-11-05',
    downloads: 42000,
    rating: 4.5,
    ratingCount: 130,
    reviews: [],
    lastUpdated: '2024-11-08T10:00:00Z',
    createdAt: '2024-09-15T00:00:00Z',
    isVerified: true,
    isFeatured: false,
  },
  {
    id: 'mcp-server-sentry',
    packageName: '@sentry/mcp-server',
    name: 'Sentry',
    description: 'Error tracking and performance monitoring - access issues, events, and alerts',
    longDescription: `The Sentry MCP Server enables AI applications to interact with Sentry for error tracking and monitoring.

## Features
- Access error issues and events
- Query performance data
- Manage alerts and notifications
- View release information
- Analyze error trends`,
    author: {
      name: 'Sentry',
      url: 'https://sentry.io',
      verified: true,
    },
    version: '1.0.0',
    versions: [
      { version: '1.0.0', releaseDate: '2024-11-05', minProtocolVersion: '2024-11-05' },
    ],
    category: 'monitoring',
    tags: ['sentry', 'errors', 'monitoring', 'debugging', 'official'],
    repositoryUrl: 'https://github.com/getsentry/mcp-server',
    homepageUrl: 'https://sentry.io',
    documentationUrl: 'https://docs.sentry.io/mcp',
    license: 'MIT',
    installSource: 'npm',
    installCommand: '@sentry/mcp-server',
    transportType: 'stdio',
    permissions: [
      { type: 'read', scope: 'issues', description: 'Read error issues', required: true },
      { type: 'write', scope: 'issues', description: 'Update issue status', required: false },
    ],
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
    requiredEnvVars: [
      { 
        name: 'SENTRY_AUTH_TOKEN', 
        description: 'Sentry auth token', 
        isSecret: true,
        tokenUrl: 'https://sentry.io/settings/account/api/auth-tokens/',
        tokenUrlLabel: 'Get Sentry Token'
      },
      { name: 'SENTRY_ORG', description: 'Sentry organization slug' },
    ],
    optionalEnvVars: [],
    minProtocolVersion: '2024-11-05',
    downloads: 38000,
    rating: 4.4,
    ratingCount: 115,
    reviews: [],
    lastUpdated: '2024-11-05T10:00:00Z',
    createdAt: '2024-09-10T00:00:00Z',
    isVerified: true,
    isFeatured: false,
  },
  {
    id: 'mcp-server-mongodb',
    packageName: '@mongodb/mcp-server',
    name: 'MongoDB',
    description: 'NoSQL database access - query, insert, update, and manage MongoDB collections',
    longDescription: `The MongoDB MCP Server enables AI applications to interact with MongoDB databases.

## Features
- Query collections with aggregation
- Insert, update, and delete documents
- Manage indexes
- Access database statistics
- Handle transactions`,
    author: {
      name: 'MongoDB',
      url: 'https://mongodb.com',
      verified: true,
    },
    version: '1.0.0',
    versions: [
      { version: '1.0.0', releaseDate: '2024-11-03', minProtocolVersion: '2024-11-05' },
    ],
    category: 'database',
    tags: ['mongodb', 'database', 'nosql', 'documents', 'official'],
    repositoryUrl: 'https://github.com/mongodb/mcp-server',
    homepageUrl: 'https://mongodb.com',
    documentationUrl: 'https://www.mongodb.com/docs/mcp',
    license: 'Apache-2.0',
    installSource: 'npm',
    installCommand: '@mongodb/mcp-server',
    transportType: 'stdio',
    permissions: [
      { type: 'read', scope: 'database', description: 'Read database data', required: true },
      { type: 'write', scope: 'database', description: 'Write to database', required: false, warning: 'Can modify database data' },
    ],
    capabilities: {
      tools: { listChanged: true },
      resources: { listChanged: true },
    },
    tools: [
      { name: 'find', description: 'Query documents', isReadOnly: true },
      { name: 'aggregate', description: 'Run aggregation pipeline', isReadOnly: true },
      { name: 'insert_one', description: 'Insert a document' },
      { name: 'update_one', description: 'Update a document' },
      { name: 'delete_one', description: 'Delete a document', isDestructive: true },
      { name: 'list_collections', description: 'List collections', isReadOnly: true },
    ],
    resources: [
      { name: 'collection', description: 'Collection schema' },
    ],
    prompts: [],
    requiredEnvVars: [
      { 
        name: 'MONGODB_URI', 
        description: 'MongoDB connection string', 
        isSecret: true,
        tokenUrl: 'https://cloud.mongodb.com/',
        tokenUrlLabel: 'MongoDB Atlas Dashboard'
      },
    ],
    optionalEnvVars: [
      { name: 'MONGODB_DATABASE', description: 'Default database name' },
    ],
    minProtocolVersion: '2024-11-05',
    downloads: 58000,
    rating: 4.5,
    ratingCount: 175,
    reviews: [],
    lastUpdated: '2024-11-03T10:00:00Z',
    createdAt: '2024-09-05T00:00:00Z',
    isVerified: true,
    isFeatured: false,
  },
  {
    id: 'mcp-server-gitlab',
    packageName: '@gitlab/mcp-server',
    name: 'GitLab',
    description: 'DevOps platform - manage repositories, pipelines, issues, and merge requests',
    longDescription: `The GitLab MCP Server enables AI applications to interact with GitLab for DevOps workflows.

## Features
- Manage repositories and branches
- Create and review merge requests
- Trigger and monitor CI/CD pipelines
- Manage issues and milestones
- Access project analytics`,
    author: {
      name: 'GitLab',
      url: 'https://gitlab.com',
      verified: true,
    },
    version: '1.0.0',
    versions: [
      { version: '1.0.0', releaseDate: '2024-11-01', minProtocolVersion: '2024-11-05' },
    ],
    category: 'version-control',
    tags: ['gitlab', 'git', 'devops', 'ci-cd', 'official'],
    repositoryUrl: 'https://gitlab.com/gitlab-org/mcp-server',
    homepageUrl: 'https://gitlab.com',
    documentationUrl: 'https://docs.gitlab.com/mcp',
    license: 'MIT',
    installSource: 'npm',
    installCommand: '@gitlab/mcp-server',
    transportType: 'stdio',
    permissions: [
      { type: 'read', scope: 'repos', description: 'Read repository data', required: true },
      { type: 'write', scope: 'repos', description: 'Push to repositories', required: false },
      { type: 'execute', scope: 'pipelines', description: 'Trigger pipelines', required: false },
    ],
    capabilities: {
      tools: { listChanged: true },
    },
    tools: [
      { name: 'list_projects', description: 'List projects', isReadOnly: true },
      { name: 'get_file', description: 'Get file contents', isReadOnly: true },
      { name: 'create_merge_request', description: 'Create merge request' },
      { name: 'list_pipelines', description: 'List CI/CD pipelines', isReadOnly: true },
      { name: 'trigger_pipeline', description: 'Trigger a pipeline' },
      { name: 'list_issues', description: 'List issues', isReadOnly: true },
    ],
    resources: [],
    prompts: [],
    requiredEnvVars: [
      { 
        name: 'GITLAB_TOKEN', 
        description: 'GitLab personal access token', 
        isSecret: true,
        tokenUrl: 'https://gitlab.com/-/user_settings/personal_access_tokens',
        tokenUrlLabel: 'Get GitLab Token'
      },
    ],
    optionalEnvVars: [
      { name: 'GITLAB_URL', description: 'GitLab instance URL', defaultValue: 'https://gitlab.com' },
    ],
    minProtocolVersion: '2024-11-05',
    downloads: 35000,
    rating: 4.4,
    ratingCount: 105,
    reviews: [],
    lastUpdated: '2024-11-01T10:00:00Z',
    createdAt: '2024-09-01T00:00:00Z',
    isVerified: true,
    isFeatured: false,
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

/**
 * Clear registry cache and force refresh from built-in sample data
 * This is useful when the cached data has outdated configurations
 */
export function clearRegistryCache(): void {
  mcpStore.set('registryCache', SAMPLE_REGISTRY);
  mcpStore.set('lastRegistrySync', new Date().toISOString());
  console.log('MCP registry cache cleared and refreshed with built-in data');
}

/**
 * Initialize MCP Manager - call this on app startup
 * This ensures the registry cache is up to date with built-in configurations
 */
export function initializeMCPManager(): void {
  // Always refresh the registry cache with built-in data on startup
  // This ensures any code changes to SAMPLE_REGISTRY are reflected
  clearRegistryCache();
  console.log('MCP Manager initialized');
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
 * Install an MCP server based on its install source type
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

    let transport: MCPTransportConfig;

    // Handle different install sources
    switch (registryServer.installSource) {
      case 'npm':
        // Initialize package.json if needed
        const packageJsonPath = path.join(serverDir, 'package.json');
        if (!fs.existsSync(packageJsonPath)) {
          fs.writeFileSync(packageJsonPath, JSON.stringify({
            name: `mcp-${registryServer.id}`,
            version: '1.0.0',
            private: true,
          }, null, 2));
        }

        // Install the package via npm
        const npmCommand = registryServer.version && registryServer.version !== 'latest'
          ? `npm install ${registryServer.installCommand}@${registryServer.version}`
          : `npm install ${registryServer.installCommand}`;
        await execAsync(npmCommand, { cwd: serverDir });

        transport = {
          type: registryServer.transportType,
          command: 'npx',
          args: ['-y', registryServer.packageName],
          cwd: serverDir,
          env: envVars,
        };
        break;

      case 'npx':
        // For npx-based servers, no installation needed - just configure the transport
        // The server will be run directly via npx
        transport = {
          type: registryServer.transportType,
          command: 'npx',
          args: ['-y', registryServer.installCommand],
          env: envVars,
        };
        break;

      case 'url':
        // For URL-based servers (like Figma), configure HTTP transport
        transport = {
          type: registryServer.transportType,
          url: registryServer.installCommand,
          env: envVars,
        };
        break;

      case 'github':
        // Clone from GitHub
        await execAsync(`git clone ${registryServer.installCommand} .`, { cwd: serverDir });
        await execAsync('npm install', { cwd: serverDir });
        transport = {
          type: registryServer.transportType,
          command: 'node',
          args: ['index.js'],
          cwd: serverDir,
          env: envVars,
        };
        break;

      case 'local':
        // Local installation - just configure the path
        transport = {
          type: registryServer.transportType,
          command: registryServer.installCommand,
          args: [],
          env: envVars,
        };
        break;

      default:
        throw new Error(`Unsupported install source: ${registryServer.installSource}`);
    }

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
      transport,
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

    // Handle different transport types
    if (transport.type === 'http' || transport.type === 'streamable-http') {
      // For HTTP-based servers (like Figma Desktop), connect via RemoteMCPClient
      // The server is accessed via URL - no process to spawn
      try {
        const { remoteMCPClient } = await import('./RemoteMCPClient');

        // Connect to the HTTP MCP server
        const connected = await remoteMCPClient.connectToServer({
          id: serverId,
          name: server.name,
          url: transport.url,
          auth: { type: 'none' }, // Local servers typically don't need auth
          connectionTimeout: server.settings.connectionTimeout || 30000,
          requestTimeout: server.settings.requestTimeout || 60000,
        });

        if (connected) {
          server.status = 'running';
          server.lastStarted = new Date().toISOString();
          server.lastError = undefined;

          // Get discovered tools
          const connection = remoteMCPClient.getServerConnection(serverId);
          if (connection) {
            console.log(`MCP Server ${serverId} connected via HTTP at: ${transport.url}, discovered ${connection.tools.length} tools`);
          }
        } else {
          server.status = 'error';
          server.lastError = 'Failed to connect to HTTP MCP server';
          console.error(`Failed to connect to MCP Server ${serverId} at: ${transport.url}`);
        }

        mcpStore.set('installedServers', installedServers);
        notifyStateChange();
        return connected;
      } catch (error) {
        console.error(`Error connecting to HTTP MCP Server ${serverId}:`, error);
        server.status = 'error';
        server.lastError = error instanceof Error ? error.message : 'Connection failed';
        mcpStore.set('installedServers', installedServers);
        notifyStateChange();
        return false;
      }
    }

    if (transport.type !== 'stdio') {
      throw new Error(`Unsupported transport type: ${transport.type}. Only 'stdio' and 'http' are supported.`);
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

    // Connect to MCP Client for tool discovery
    try {
      const connected = await mcpClient.connectToServer(serverId, server.name, childProcess);
      if (connected) {
        console.log(`MCP Client connected to ${server.name}, tools discovered`);
      }
    } catch (mcpError) {
      console.warn(`MCP Client connection warning for ${server.name}:`, mcpError);
      // Don't fail the server start if MCP client connection fails
    }

    // Update status
    server.status = 'running';
    server.lastStarted = new Date().toISOString();
    server.lastError = undefined;
    mcpStore.set('installedServers', installedServers);
    
    // Notify state change
    notifyStateChange();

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

  // Disconnect from MCP Client (stdio)
  mcpClient.disconnect(serverId);

  // Also disconnect from RemoteMCPClient (HTTP) if connected
  try {
    const { remoteMCPClient } = await import('./RemoteMCPClient');
    if (remoteMCPClient.isServerConnected(serverId)) {
      remoteMCPClient.disconnect(serverId);
    }
  } catch (error) {
    // Ignore errors from RemoteMCPClient disconnect
  }

  if (!running) {
    // For HTTP servers, just update status
    updateServerStatus(serverId, 'stopped');
    notifyStateChange();
    return true;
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

    // Notify state change
    notifyStateChange();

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
      // Auto-start when enabled (always start for better UX)
      await startServer(serverId);
    } else {
      await stopServer(serverId);
    }
    // Notify state change
    notifyStateChange();
  }
  
  return success;
}

/**
 * Get all available MCP tools across all connected servers (stdio + HTTP)
 */
export async function getAllMCPTools(): Promise<Map<string, any[]>> {
  // Get tools from stdio-based servers
  const stdioTools = mcpClient.getAllTools();

  // Get tools from HTTP-based servers (local servers using RemoteMCPClient)
  try {
    const { remoteMCPClient } = await import('./RemoteMCPClient');
    const httpTools = remoteMCPClient.getAllTools();

    // Merge both maps
    const allTools = new Map<string, any[]>(stdioTools);
    httpTools.forEach((tools, serverId) => {
      allTools.set(serverId, tools);
    });

    return allTools;
  } catch (error) {
    return stdioTools;
  }
}

/**
 * Get connected MCP servers with their tools (stdio + HTTP)
 */
export async function getConnectedMCPServers(): Promise<Array<{ serverId: string; serverName: string; toolCount: number; tools: any[] }>> {
  // Get stdio-based connected servers
  const stdioServers = mcpClient.getConnectedServers();
  const stdioTools = mcpClient.getAllTools();

  const result = stdioServers.map(server => ({
    ...server,
    tools: stdioTools.get(server.serverId) || []
  }));

  // Get HTTP-based connected servers (local servers using RemoteMCPClient)
  try {
    const { remoteMCPClient } = await import('./RemoteMCPClient');
    const httpServers = remoteMCPClient.getConnectedServers();
    const installedServers = getInstalledServers();

    for (const server of httpServers) {
      // Only include local HTTP servers (not remote ones managed by RemoteMCPManager)
      const isLocalServer = installedServers.some(s => s.id === server.serverId);

      if (isLocalServer) {
        const connection = remoteMCPClient.getServerConnection(server.serverId);
        result.push({
          serverId: server.serverId,
          serverName: server.serverName,
          toolCount: server.toolCount,
          tools: connection?.tools || [],
          resourceCount: server.resourceCount,
          promptCount: 0,
          isHealthy: true
        });
      }
    }
  } catch (error) {
    // Ignore errors from RemoteMCPClient
  }

  return result;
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
