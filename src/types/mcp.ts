/**
 * MCP (Model Context Protocol) Type Definitions
 * Based on the official MCP specification from modelcontextprotocol.io
 * 
 * This file defines the complete type system for the PowerHub Store/Marketplace
 */

// ============================================================================
// Core MCP Protocol Types
// ============================================================================

/** MCP Protocol version */
export type MCPProtocolVersion = '2024-11-05' | '2025-03-26' | '2025-11-25';

/** JSON-RPC message types */
export interface JSONRPCRequest {
  jsonrpc: '2.0';
  id: string | number;
  method: string;
  params?: Record<string, unknown>;
}

export interface JSONRPCResponse {
  jsonrpc: '2.0';
  id: string | number;
  result?: unknown;
  error?: JSONRPCError;
}

export interface JSONRPCError {
  code: number;
  message: string;
  data?: unknown;
}

export interface JSONRPCNotification {
  jsonrpc: '2.0';
  method: string;
  params?: Record<string, unknown>;
}

// ============================================================================
// MCP Server Capabilities
// ============================================================================

export interface MCPServerCapabilities {
  /** Server supports prompt templates */
  prompts?: {
    listChanged?: boolean;
  };
  /** Server provides readable resources */
  resources?: {
    subscribe?: boolean;
    listChanged?: boolean;
  };
  /** Server exposes callable tools */
  tools?: {
    listChanged?: boolean;
  };
  /** Server emits structured log messages */
  logging?: Record<string, unknown>;
  /** Server supports argument autocompletion */
  completions?: Record<string, unknown>;
  /** Server supports task-augmented requests */
  tasks?: {
    list?: Record<string, unknown>;
    cancel?: Record<string, unknown>;
    requests?: {
      tools?: { call?: Record<string, unknown> };
    };
  };
  /** Experimental features */
  experimental?: Record<string, unknown>;
}

export interface MCPClientCapabilities {
  /** Client can provide filesystem roots */
  roots?: {
    listChanged?: boolean;
  };
  /** Client supports LLM sampling requests */
  sampling?: Record<string, unknown>;
  /** Client supports server elicitation requests */
  elicitation?: {
    form?: Record<string, unknown>;
    url?: Record<string, unknown>;
  };
  /** Client supports task-augmented requests */
  tasks?: {
    requests?: {
      elicitation?: { create?: Record<string, unknown> };
      sampling?: { createMessage?: Record<string, unknown> };
    };
  };
  /** Experimental features */
  experimental?: Record<string, unknown>;
}

// ============================================================================
// MCP Tool Definitions
// ============================================================================

export interface MCPToolInputSchema {
  $schema?: string;
  type: 'object';
  properties?: Record<string, object>;
  required?: string[];
}

export interface MCPToolOutputSchema {
  $schema?: string;
  type: 'object';
  properties?: Record<string, object>;
  required?: string[];
}

export interface MCPToolAnnotations {
  /** Human-readable title */
  title?: string;
  /** Tool may perform destructive updates */
  destructiveHint?: boolean;
  /** Calling repeatedly with same args has no additional effect */
  idempotentHint?: boolean;
  /** Tool interacts with external entities */
  openWorldHint?: boolean;
  /** Tool only reads data, doesn't modify */
  readOnlyHint?: boolean;
}

export interface MCPToolExecution {
  /** Timeout in milliseconds */
  timeout?: number;
  /** Whether tool supports cancellation */
  cancellable?: boolean;
}

export interface MCPTool {
  /** Programmatic name */
  name: string;
  /** Human-readable title */
  title?: string;
  /** Description for LLM understanding */
  description?: string;
  /** Input parameter schema */
  inputSchema: MCPToolInputSchema;
  /** Output schema */
  outputSchema?: MCPToolOutputSchema;
  /** Tool annotations/hints */
  annotations?: MCPToolAnnotations;
  /** Execution properties */
  execution?: MCPToolExecution;
  /** Icons for UI display */
  icons?: MCPIcon[];
  /** Metadata */
  _meta?: Record<string, unknown>;
}

// ============================================================================
// MCP Resource Definitions
// ============================================================================

export interface MCPResource {
  /** Unique URI for the resource */
  uri: string;
  /** Human-readable name */
  name: string;
  /** Description */
  description?: string;
  /** MIME type */
  mimeType?: string;
  /** Icons */
  icons?: MCPIcon[];
  /** Metadata */
  _meta?: Record<string, unknown>;
}

export interface MCPResourceTemplate {
  /** URI template with parameters */
  uriTemplate: string;
  /** Programmatic name */
  name: string;
  /** Human-readable title */
  title?: string;
  /** Description */
  description?: string;
  /** Expected MIME type */
  mimeType?: string;
}

// ============================================================================
// MCP Prompt Definitions
// ============================================================================

export interface MCPPromptArgument {
  name: string;
  description?: string;
  required?: boolean;
}

export interface MCPPrompt {
  /** Programmatic name */
  name: string;
  /** Human-readable title */
  title?: string;
  /** Description */
  description?: string;
  /** Arguments */
  arguments?: MCPPromptArgument[];
  /** Icons */
  icons?: MCPIcon[];
  /** Metadata */
  _meta?: Record<string, unknown>;
}

// ============================================================================
// MCP Icon Definition
// ============================================================================

export interface MCPIcon {
  src: string;
  mimeType?: 'image/png' | 'image/jpeg' | 'image/jpg' | 'image/svg+xml' | 'image/webp';
  sizes?: string[];
}

// ============================================================================
// MCP Server Implementation Info
// ============================================================================

export interface MCPImplementation {
  /** Server name */
  name: string;
  /** Display title */
  title?: string;
  /** Version */
  version: string;
  /** Description */
  description?: string;
  /** Icons */
  icons?: MCPIcon[];
  /** Website URL */
  websiteUrl?: string;
}

// ============================================================================
// MCP Store / Marketplace Types
// ============================================================================

/** Categories for MCP servers */
export type MCPCategory = 
  | 'file-system'
  | 'database'
  | 'api-integration'
  | 'development'
  | 'productivity'
  | 'communication'
  | 'ai-ml'
  | 'security'
  | 'monitoring'
  | 'data-processing'
  | 'cloud-services'
  | 'version-control'
  | 'documentation'
  | 'testing'
  | 'other';

/** Installation source type */
export type MCPInstallSource = 'npm' | 'npx' | 'github' | 'local' | 'url';

/** Transport type for MCP communication */
export type MCPTransportType = 'stdio' | 'http' | 'streamable-http';

/** Server location type */
export type MCPServerLocation = 'local' | 'remote';

/** Remote authentication type */
export type MCPRemoteAuthType = 'none' | 'api_key' | 'oauth' | 'bearer';

/** Server status */
export type MCPServerStatus = 'available' | 'installed' | 'running' | 'stopped' | 'error' | 'updating' | 'connecting';

/** Permission level */
export type MCPPermissionLevel = 'read' | 'write' | 'execute' | 'admin';

/** MCP Server registry entry - what's available in the store */
export interface MCPRegistryServer {
  /** Unique identifier */
  id: string;
  /** Package name (e.g., @modelcontextprotocol/server-filesystem) */
  packageName: string;
  /** Display name */
  name: string;
  /** Short description */
  description: string;
  /** Long description / README content */
  longDescription?: string;
  /** Author information */
  author: MCPAuthor;
  /** Version information */
  version: string;
  /** All available versions */
  versions: MCPVersionInfo[];
  /** Category */
  category: MCPCategory;
  /** Tags for search */
  tags: string[];
  /** Icons */
  icons?: MCPIcon[];
  /** Repository URL */
  repositoryUrl?: string;
  /** Homepage URL */
  homepageUrl?: string;
  /** Documentation URL */
  documentationUrl?: string;
  /** License */
  license: string;
  /** Installation source */
  installSource: MCPInstallSource;
  /** Installation command/URL */
  installCommand: string;
  /** Transport type */
  transportType: MCPTransportType;
  /** Required permissions */
  permissions: MCPPermission[];
  /** Server capabilities */
  capabilities: MCPServerCapabilities;
  /** Tools provided */
  tools: MCPToolSummary[];
  /** Resources provided */
  resources: MCPResourceSummary[];
  /** Prompts provided */
  prompts: MCPPromptSummary[];
  /** Environment variables required */
  requiredEnvVars: MCPEnvVarDefinition[];
  /** Optional environment variables */
  optionalEnvVars: MCPEnvVarDefinition[];
  /** Supported AI models */
  supportedModels?: string[];
  /** Minimum protocol version */
  minProtocolVersion: MCPProtocolVersion;
  /** Downloads count */
  downloads: number;
  /** Rating (0-5) */
  rating: number;
  /** Number of ratings */
  ratingCount: number;
  /** Reviews */
  reviews: MCPReview[];
  /** Last updated timestamp */
  lastUpdated: string;
  /** Created timestamp */
  createdAt: string;
  /** Is verified/official */
  isVerified: boolean;
  /** Is featured */
  isFeatured: boolean;
  /** Security warnings */
  securityWarnings?: string[];
  /** Dependencies */
  dependencies?: MCPDependency[];
  /** Screenshots */
  screenshots?: string[];
}

/** Author information */
export interface MCPAuthor {
  name: string;
  email?: string;
  url?: string;
  avatar?: string;
  verified?: boolean;
}

/** Version information */
export interface MCPVersionInfo {
  version: string;
  releaseDate: string;
  changelog?: string;
  isPrerelease?: boolean;
  minProtocolVersion: MCPProtocolVersion;
  deprecated?: boolean;
  deprecationMessage?: string;
}

/** Permission definition */
export interface MCPPermission {
  /** Permission type */
  type: MCPPermissionLevel;
  /** Resource/scope this applies to */
  scope: string;
  /** Description */
  description: string;
  /** Is this required or optional */
  required: boolean;
  /** Security warning */
  warning?: string;
}

/** Tool summary for registry display */
export interface MCPToolSummary {
  name: string;
  title?: string;
  description?: string;
  isDestructive?: boolean;
  isReadOnly?: boolean;
}

/** Resource summary for registry display */
export interface MCPResourceSummary {
  name: string;
  description?: string;
  uriPattern?: string;
}

/** Prompt summary for registry display */
export interface MCPPromptSummary {
  name: string;
  title?: string;
  description?: string;
}

/** Environment variable definition */
export interface MCPEnvVarDefinition {
  /** Variable name */
  name: string;
  /** Description */
  description: string;
  /** Default value */
  defaultValue?: string;
  /** Is this a secret (should be masked) */
  isSecret?: boolean;
  /** Validation pattern */
  pattern?: string;
  /** Example value */
  example?: string;
  /** Direct URL to generate/obtain the token */
  tokenUrl?: string;
  /** Label for the token URL link */
  tokenUrlLabel?: string;
}

/** Review */
export interface MCPReview {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  rating: number;
  title?: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
  helpful: number;
  verified?: boolean;
}

/** Dependency */
export interface MCPDependency {
  packageName: string;
  version: string;
  type: 'runtime' | 'peer' | 'optional';
}

// ============================================================================
// Installed MCP Server Types
// ============================================================================

/** Installed MCP server configuration */
export interface MCPInstalledServer {
  /** Unique installation ID */
  id: string;
  /** Reference to registry server ID */
  registryId: string;
  /** Package name */
  packageName: string;
  /** Display name */
  name: string;
  /** Installed version */
  version: string;
  /** Installation path */
  installPath: string;
  /** Current status */
  status: MCPServerStatus;
  /** Is enabled */
  enabled: boolean;
  /** Transport configuration */
  transport: MCPTransportConfig;
  /** Environment variables (configured values) */
  envVars: Record<string, string>;
  /** Runtime settings */
  settings: MCPServerSettings;
  /** Installation timestamp */
  installedAt: string;
  /** Last started timestamp */
  lastStarted?: string;
  /** Last error */
  lastError?: string;
  /** Update available */
  updateAvailable?: string;
  /** Auto-update enabled */
  autoUpdate: boolean;
}

/** Transport configuration */
export interface MCPTransportConfig {
  type: MCPTransportType;
  /** For stdio: command to run */
  command?: string;
  /** For stdio: command arguments */
  args?: string[];
  /** For http: server URL */
  url?: string;
  /** For http: port */
  port?: number;
  /** Working directory */
  cwd?: string;
  /** Additional environment variables for the process */
  env?: Record<string, string>;
  /** Custom headers for HTTP transport */
  headers?: Record<string, string>;
}

// ============================================================================
// Remote MCP Server Types
// ============================================================================

/** Remote MCP authentication configuration */
export interface MCPRemoteAuthConfig {
  type: MCPRemoteAuthType;
  /** For API key auth */
  apiKey?: string;
  /** Header name for API key (default: 'Authorization') */
  apiKeyHeader?: string;
  /** Prefix for API key (default: 'Bearer') */
  apiKeyPrefix?: string;
  /** For OAuth */
  oauthClientId?: string;
  oauthClientSecret?: string;
  oauthTokenUrl?: string;
  oauthAuthUrl?: string;
  oauthScopes?: string[];
  accessToken?: string;
  refreshToken?: string;
  tokenExpiresAt?: number;
}

/** Remote MCP server registry entry */
export interface MCPRemoteRegistryServer {
  /** Unique identifier */
  id: string;
  /** Display name */
  name: string;
  /** Description */
  description: string;
  /** Long description */
  longDescription?: string;
  /** MCP endpoint URL */
  url: string;
  /** Author information */
  author: MCPAuthor;
  /** Category */
  category: MCPCategory;
  /** Tags for search */
  tags: string[];
  /** Icons */
  icons?: MCPIcon[];
  /** Homepage URL */
  homepageUrl?: string;
  /** Documentation URL */
  documentationUrl?: string;
  /** Required authentication type */
  authType: MCPRemoteAuthType;
  /** Instructions for getting API key/credentials */
  authInstructions?: string;
  /** URL to get API key */
  authUrl?: string;
  /** Required scopes for OAuth */
  requiredScopes?: string[];
  /** Server capabilities */
  capabilities: MCPServerCapabilities;
  /** Tools provided (summary) */
  tools: MCPToolSummary[];
  /** Resources provided (summary) */
  resources: MCPResourceSummary[];
  /** Prompts provided (summary) */
  prompts: MCPPromptSummary[];
  /** Is verified/official */
  isVerified: boolean;
  /** Is featured */
  isFeatured: boolean;
  /** Downloads/connections count */
  downloads: number;
  /** Rating (0-5) */
  rating: number;
  /** Number of ratings */
  ratingCount: number;
  /** Last updated */
  lastUpdated: string;
  /** Created at */
  createdAt: string;
  /** Keywords for AI tool selection */
  keywords: string[];
}

/** Installed remote MCP server configuration */
export interface MCPRemoteInstalledServer {
  /** Unique installation ID */
  id: string;
  /** Reference to registry server ID */
  registryId: string;
  /** Display name */
  name: string;
  /** MCP endpoint URL */
  url: string;
  /** Current status */
  status: MCPServerStatus;
  /** Is enabled */
  enabled: boolean;
  /** Authentication configuration */
  auth: MCPRemoteAuthConfig;
  /** Custom headers */
  headers?: Record<string, string>;
  /** Runtime settings */
  settings: MCPRemoteServerSettings;
  /** Installation timestamp */
  installedAt: string;
  /** Last connected timestamp */
  lastConnected?: string;
  /** Last error */
  lastError?: string;
  /** Session ID from server */
  sessionId?: string;
  /** Cached tools (for offline display) */
  cachedTools?: MCPToolSummary[];
  /** Cached resources */
  cachedResources?: MCPResourceSummary[];
}

/** Remote server runtime settings */
export interface MCPRemoteServerSettings {
  /** Auto-connect on app launch */
  autoConnect: boolean;
  /** Reconnect on disconnect */
  reconnectOnDisconnect: boolean;
  /** Max reconnect attempts */
  maxReconnectAttempts: number;
  /** Reconnect delay (ms) */
  reconnectDelay: number;
  /** Connection timeout (ms) */
  connectionTimeout: number;
  /** Request timeout (ms) */
  requestTimeout: number;
  /** Enable verbose logging */
  verboseLogging: boolean;
  /** Protocol version */
  protocolVersion: string;
}

/** Default remote server settings */
export const DEFAULT_MCP_REMOTE_SERVER_SETTINGS: MCPRemoteServerSettings = {
  autoConnect: false,
  reconnectOnDisconnect: true,
  maxReconnectAttempts: 3,
  reconnectDelay: 3000,
  connectionTimeout: 30000,
  requestTimeout: 60000,
  verboseLogging: false,
  protocolVersion: '2025-03-26',
};

/** Server runtime settings */
export interface MCPServerSettings {
  /** Auto-start on app launch */
  autoStart: boolean;
  /** Restart on crash */
  restartOnCrash: boolean;
  /** Max restart attempts */
  maxRestartAttempts: number;
  /** Restart delay (ms) */
  restartDelay: number;
  /** Connection timeout (ms) */
  connectionTimeout: number;
  /** Request timeout (ms) */
  requestTimeout: number;
  /** Log level */
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  /** Enable detailed logging */
  verboseLogging: boolean;
}

// ============================================================================
// MCP Store State Types
// ============================================================================

/** Filter options for the store */
export interface MCPStoreFilters {
  search: string;
  category: MCPCategory | 'all';
  tags: string[];
  sortBy: 'name' | 'downloads' | 'rating' | 'lastUpdated' | 'createdAt';
  sortOrder: 'asc' | 'desc';
  showInstalled: boolean;
  showVerified: boolean;
  showFeatured: boolean;
  transportType: MCPTransportType | 'all';
  minRating: number;
}

/** Store state */
export interface MCPStoreState {
  /** All available servers from registry */
  registryServers: MCPRegistryServer[];
  /** Installed servers */
  installedServers: MCPInstalledServer[];
  /** Current filters */
  filters: MCPStoreFilters;
  /** Loading state */
  isLoading: boolean;
  /** Error state */
  error: string | null;
  /** Selected server for detail view */
  selectedServerId: string | null;
  /** Last registry sync */
  lastSync: string | null;
}

// ============================================================================
// MCP Configuration File Types (for claude_desktop_config.json compatibility)
// ============================================================================

/** MCP server configuration as stored in config file */
export interface MCPServerConfigEntry {
  command: string;
  args?: string[];
  env?: Record<string, string>;
  cwd?: string;
}

/** Full MCP configuration file structure */
export interface MCPConfigFile {
  mcpServers: Record<string, MCPServerConfigEntry>;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface MCPRegistryResponse {
  servers: MCPRegistryServer[];
  total: number;
  page: number;
  pageSize: number;
  lastUpdated: string;
}

export interface MCPInstallResult {
  success: boolean;
  serverId: string;
  version: string;
  installPath: string;
  error?: string;
}

export interface MCPUpdateResult {
  success: boolean;
  serverId: string;
  previousVersion: string;
  newVersion: string;
  error?: string;
}

export interface MCPServerHealthCheck {
  serverId: string;
  status: MCPServerStatus;
  uptime?: number;
  lastPing?: string;
  capabilities?: MCPServerCapabilities;
  error?: string;
}

// ============================================================================
// Default Values
// ============================================================================

export const DEFAULT_MCP_STORE_FILTERS: MCPStoreFilters = {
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
};

export const DEFAULT_MCP_SERVER_SETTINGS: MCPServerSettings = {
  autoStart: false,
  restartOnCrash: true,
  maxRestartAttempts: 3,
  restartDelay: 1000,
  connectionTimeout: 30000,
  requestTimeout: 60000,
  logLevel: 'info',
  verboseLogging: false,
};

export const MCP_CATEGORIES: { value: MCPCategory; label: string; icon: string }[] = [
  { value: 'file-system', label: 'File System', icon: '📁' },
  { value: 'database', label: 'Database', icon: '🗄️' },
  { value: 'api-integration', label: 'API Integration', icon: '🔌' },
  { value: 'development', label: 'Development', icon: '💻' },
  { value: 'productivity', label: 'Productivity', icon: '⚡' },
  { value: 'communication', label: 'Communication', icon: '💬' },
  { value: 'ai-ml', label: 'AI/ML', icon: '🤖' },
  { value: 'security', label: 'Security', icon: '🔒' },
  { value: 'monitoring', label: 'Monitoring', icon: '📊' },
  { value: 'data-processing', label: 'Data Processing', icon: '🔄' },
  { value: 'cloud-services', label: 'Cloud Services', icon: '☁️' },
  { value: 'version-control', label: 'Version Control', icon: '📝' },
  { value: 'documentation', label: 'Documentation', icon: '📚' },
  { value: 'testing', label: 'Testing', icon: '🧪' },
  { value: 'other', label: 'Other', icon: '📦' },
];
