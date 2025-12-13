/**
 * MCP (Model Context Protocol) Type Definitions
 * Based on the official MCP specification from modelcontextprotocol.io
 * 
 * This file defines the complete type system for the PowerHub Store/Marketplace
 */

// ============================================================================
// Core MCP Protocol Types
// ============================================================================

/** MCP Protocol version - 2025-06-18 is the latest with enhanced Streamable HTTP */
export type MCPProtocolVersion = '2024-11-05' | '2025-03-26' | '2025-06-18' | '2025-11-25';

/** Latest protocol version constant */
export const MCP_LATEST_PROTOCOL_VERSION: MCPProtocolVersion = '2025-06-18';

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
// Desktop Application Types
// ============================================================================

/** Platform type for desktop apps */
export type DesktopAppPlatform = 'darwin' | 'win32' | 'linux';

/** Desktop app status */
export type DesktopAppStatus = 'not_installed' | 'installed' | 'running' | 'update_available' | 'unknown';

/** Desktop application registry entry */
export interface DesktopAppRegistryEntry {
  /** Unique identifier */
  id: string;
  /** Display name */
  name: string;
  /** Short description */
  description: string;
  /** Long description */
  longDescription?: string;
  /** Icon path or URL */
  icon?: string;
  /** Author/Publisher */
  author: MCPAuthor;
  /** Homepage URL */
  homepageUrl: string;
  /** Download URL (platform-specific) */
  downloadUrls: Partial<Record<DesktopAppPlatform, string>>;
  /** Documentation URL */
  documentationUrl?: string;
  /** Category */
  category: 'design' | 'development' | 'productivity' | 'communication' | 'other';
  /** Tags for search */
  tags: string[];
  /** Is verified/official */
  isVerified: boolean;
  /** Is featured */
  isFeatured: boolean;
  /** Related MCP servers (IDs) */
  relatedMCPServers?: string[];
  /** MCP server configuration when app is running */
  mcpServerConfig?: {
    /** Local MCP endpoint URL when app is running */
    localEndpoint: string;
    /** Transport type */
    transportType: MCPTransportType;
    /** Required features in the app */
    requiredFeatures?: string[];
    /** Instructions for enabling MCP in the app */
    enableInstructions?: string;
  };
  /** App detection configuration */
  detection?: {
    /** Process name to detect if running */
    processName?: string;
    /** Bundle identifier (macOS) */
    bundleId?: string;
    /** Executable path patterns */
    executablePaths?: Partial<Record<DesktopAppPlatform, string[]>>;
  };
}

/** Desktop app installed state */
export interface DesktopAppInstalledState {
  /** App ID */
  appId: string;
  /** Current status */
  status: DesktopAppStatus;
  /** Installed version (if detectable) */
  version?: string;
  /** Installation path */
  installPath?: string;
  /** Last checked timestamp */
  lastChecked: string;
  /** MCP server enabled in app */
  mcpEnabled?: boolean;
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
  /** OAuth configuration for servers that support OAuth */
  oauthConfig?: MCPOAuthConfig;
}

/** OAuth configuration for MCP servers */
export interface MCPOAuthConfig {
  /** OAuth authorization URL */
  authorizationUrl: string;
  /** OAuth token exchange URL */
  tokenUrl: string;
  /** OAuth token refresh URL */
  refreshUrl?: string;
  /** Required OAuth scopes */
  scopes: string[];
  /** Redirect URI for OAuth callback */
  redirectUri: string;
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

/** Setting tier - determines visibility in UI */
export type MCPSettingTier = 'essential' | 'advanced';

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
  /** Setting tier - essential (shown by default) or advanced (hidden by default) */
  settingTier?: MCPSettingTier;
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
  /** OAuth configuration for servers that support OAuth */
  oauthConfig?: MCPOAuthConfig;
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
  protocolVersion: '2025-06-18',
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

/** Setting tier metadata for UI display */
export interface MCPSettingTierMetadata {
  /** Setting key */
  key: string;
  /** Display label */
  label: string;
  /** Description */
  description: string;
  /** Setting tier */
  tier: MCPSettingTier;
}

/** Essential settings for local MCP servers */
export const LOCAL_SERVER_ESSENTIAL_SETTINGS: string[] = [
  'autoStart',
];

/** Essential settings for remote MCP servers */
export const REMOTE_SERVER_ESSENTIAL_SETTINGS: string[] = [
  'autoConnect',
];

/** All local server settings with tier metadata */
export const LOCAL_SERVER_SETTINGS_METADATA: MCPSettingTierMetadata[] = [
  { key: 'autoStart', label: 'Auto-start', description: 'Start server when app launches', tier: 'essential' },
  { key: 'restartOnCrash', label: 'Restart on crash', description: 'Automatically restart if server crashes', tier: 'advanced' },
  { key: 'maxRestartAttempts', label: 'Max restart attempts', description: 'Maximum number of restart attempts', tier: 'advanced' },
  { key: 'restartDelay', label: 'Restart delay (ms)', description: 'Delay between restart attempts', tier: 'advanced' },
  { key: 'connectionTimeout', label: 'Connection timeout (ms)', description: 'Timeout for initial connection', tier: 'advanced' },
  { key: 'requestTimeout', label: 'Request timeout (ms)', description: 'Timeout for tool requests', tier: 'advanced' },
  { key: 'logLevel', label: 'Log level', description: 'Logging verbosity level', tier: 'advanced' },
  { key: 'verboseLogging', label: 'Verbose logging', description: 'Enable detailed debug logging', tier: 'advanced' },
];

/** All remote server settings with tier metadata */
export const REMOTE_SERVER_SETTINGS_METADATA: MCPSettingTierMetadata[] = [
  { key: 'autoConnect', label: 'Auto-connect', description: 'Connect to server when app launches', tier: 'essential' },
  { key: 'reconnectOnDisconnect', label: 'Reconnect on disconnect', description: 'Automatically reconnect if connection drops', tier: 'advanced' },
  { key: 'maxReconnectAttempts', label: 'Max reconnect attempts', description: 'Maximum number of reconnect attempts', tier: 'advanced' },
  { key: 'reconnectDelay', label: 'Reconnect delay (ms)', description: 'Delay between reconnect attempts', tier: 'advanced' },
  { key: 'connectionTimeout', label: 'Connection timeout (ms)', description: 'Timeout for initial connection', tier: 'advanced' },
  { key: 'requestTimeout', label: 'Request timeout (ms)', description: 'Timeout for tool requests', tier: 'advanced' },
  { key: 'verboseLogging', label: 'Verbose logging', description: 'Enable detailed debug logging', tier: 'advanced' },
  { key: 'protocolVersion', label: 'Protocol version', description: 'MCP protocol version to use', tier: 'advanced' },
];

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
// Health Monitoring Types
// ============================================================================

/** MCP Log levels as defined in the specification */
export type MCPLogLevel = 'debug' | 'info' | 'notice' | 'warning' | 'error' | 'critical' | 'alert' | 'emergency';

/** MCP logging message from server */
export interface MCPLoggingMessage {
  /** Log level */
  level: MCPLogLevel;
  /** Logger name (e.g., 'mcp.server.filesystem') */
  logger?: string;
  /** Log message */
  data: unknown;
}

/** Progress notification for long-running operations */
export interface MCPProgressNotification {
  /** Progress token from original request */
  progressToken: string | number;
  /** Progress value (0-100 or custom scale) */
  progress: number;
  /** Total expected value */
  total?: number;
  /** Human-readable description of current state */
  message?: string;
}

/** Server health metrics */
export interface MCPServerHealthMetrics {
  /** Server ID */
  serverId: string;
  /** Server name */
  serverName: string;
  /** Is server currently healthy */
  isHealthy: boolean;
  /** Last health check timestamp */
  lastHealthCheck: number;
  /** Last successful health check timestamp */
  lastSuccessfulCheck?: number;
  /** Consecutive failed health checks */
  consecutiveFailures: number;
  /** Connection uptime in milliseconds */
  uptime: number;
  /** Connection downtime in milliseconds */
  downtime: number;
  /** Total tool calls */
  totalToolCalls: number;
  /** Successful tool calls */
  successfulToolCalls: number;
  /** Failed tool calls */
  failedToolCalls: number;
  /** Tool call success rate (0-1) */
  successRate: number;
  /** Average response time in milliseconds */
  avgResponseTime: number;
  /** Min response time in milliseconds */
  minResponseTime: number;
  /** Max response time in milliseconds */
  maxResponseTime: number;
  /** Error count */
  errorCount: number;
  /** Last error message */
  lastError?: string;
  /** Last error timestamp */
  lastErrorTimestamp?: number;
  /** Reconnection attempts */
  reconnectAttempts: number;
}

/** Exponential backoff configuration */
export interface MCPExponentialBackoffConfig {
  /** Initial delay in milliseconds */
  initialDelay: number;
  /** Maximum delay in milliseconds */
  maxDelay: number;
  /** Backoff multiplier */
  multiplier: number;
  /** Maximum number of retries (-1 for infinite) */
  maxRetries: number;
  /** Jitter factor (0-1) for randomization */
  jitterFactor: number;
}

/** Default exponential backoff configuration */
export const DEFAULT_EXPONENTIAL_BACKOFF_CONFIG: MCPExponentialBackoffConfig = {
  initialDelay: 1000,
  maxDelay: 30000,
  multiplier: 2,
  maxRetries: 10,
  jitterFactor: 0.1,
};

// ============================================================================
// MCP Sampling Types (AI-to-AI communication)
// ============================================================================

/** Role for sampling messages */
export type MCPSamplingRole = 'user' | 'assistant';

/** Content type for sampling */
export interface MCPSamplingTextContent {
  type: 'text';
  text: string;
}

export interface MCPSamplingImageContent {
  type: 'image';
  data: string;
  mimeType: string;
}

export type MCPSamplingContent = MCPSamplingTextContent | MCPSamplingImageContent;

/** Message for sampling request */
export interface MCPSamplingMessage {
  role: MCPSamplingRole;
  content: MCPSamplingContent;
}

/** Model preferences for sampling */
export interface MCPSamplingModelPreferences {
  /** Hints for model selection */
  hints?: Array<{ name?: string }>;
  /** Cost priority (0-1) */
  costPriority?: number;
  /** Speed priority (0-1) */
  speedPriority?: number;
  /** Intelligence priority (0-1) */
  intelligencePriority?: number;
}

/** Sampling request from MCP server */
export interface MCPSamplingRequest {
  /** Messages to include in sampling */
  messages: MCPSamplingMessage[];
  /** Maximum tokens to generate */
  maxTokens: number;
  /** System prompt */
  systemPrompt?: string;
  /** Include context (none, thisServer, allServers) */
  includeContext?: 'none' | 'thisServer' | 'allServers';
  /** Temperature for sampling */
  temperature?: number;
  /** Stop sequences */
  stopSequences?: string[];
  /** Model preferences */
  modelPreferences?: MCPSamplingModelPreferences;
  /** Optional metadata */
  metadata?: Record<string, unknown>;
}

/** Sampling response */
export interface MCPSamplingResponse {
  /** Model used */
  model: string;
  /** Stop reason */
  stopReason?: 'endTurn' | 'stopSequence' | 'maxTokens' | string;
  /** Generated content */
  content: MCPSamplingContent;
  /** Role of the response */
  role: MCPSamplingRole;
}

// ============================================================================
// MCP Resource Types (Extended)
// ============================================================================

/** Resource contents returned from read */
export interface MCPResourceContents {
  /** Resource URI */
  uri: string;
  /** MIME type */
  mimeType?: string;
  /** Text content (for text resources) */
  text?: string;
  /** Base64-encoded blob content (for binary resources) */
  blob?: string;
}

/** Resource subscription */
export interface MCPResourceSubscription {
  /** Resource URI */
  uri: string;
  /** Subscription active */
  active: boolean;
  /** Last update timestamp */
  lastUpdate?: number;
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

// ============================================================================
// Desktop App Registry
// ============================================================================

/** Registry of desktop applications that integrate with MCP */
export const DESKTOP_APP_REGISTRY: DesktopAppRegistryEntry[] = [
  {
    id: 'figma-desktop',
    name: 'Figma',
    description: 'Design and prototyping tool with built-in MCP server for AI-powered code generation',
    longDescription: `Figma is a collaborative design tool that includes a built-in MCP server for AI-powered workflows.

## MCP Server Features
When Dev Mode is enabled, Figma runs a local MCP server at http://127.0.0.1:3845/mcp that provides:

- **get_design_context**: Get design information from selected frames or links
- **get_variable_defs**: Extract design variables and tokens
- **get_code_connect_map**: Retrieve Code Connect mappings
- **add_code_connect_map**: Add new Code Connect mappings (local only)
- **get_screenshot**: Capture screenshots of designs
- **create_design_system_rules**: Create design system rule files
- **get_metadata**: Get sparse XML representation of selections
- **get_figjam**: Convert FigJam diagrams to XML

## Setup Instructions
1. Download and install Figma desktop app
2. Open Figma and enable Dev Mode (Shift+D)
3. The MCP server will be available at http://127.0.0.1:3845/mcp

## Workflow Modes
- **Selection-based**: Select frames in Figma, then prompt your AI client
- **Link-based**: Copy Figma frame links and paste them in prompts`,
    icon: '/mcp-icons/figma.svg',
    author: {
      name: 'Figma',
      url: 'https://figma.com',
      verified: true,
    },
    homepageUrl: 'https://www.figma.com',
    downloadUrls: {
      darwin: 'https://www.figma.com/downloads/',
      win32: 'https://www.figma.com/downloads/',
      linux: 'https://www.figma.com/downloads/',
    },
    documentationUrl: 'https://developers.figma.com/docs/figma-mcp-server/local-server-installation/',
    category: 'design',
    tags: ['figma', 'design', 'ui', 'prototyping', 'collaboration', 'mcp', 'dev-mode'],
    isVerified: true,
    isFeatured: true,
    relatedMCPServers: ['mcp-server-figma', 'remote-figma-mcp'],
    mcpServerConfig: {
      localEndpoint: 'http://127.0.0.1:3845/mcp',
      transportType: 'http',
      requiredFeatures: ['Dev Mode'],
      enableInstructions: 'Enable Dev Mode in Figma by pressing Shift+D or clicking the Dev Mode toggle in the toolbar.',
    },
    detection: {
      processName: 'Figma',
      bundleId: 'com.figma.Desktop',
      executablePaths: {
        darwin: ['/Applications/Figma.app'],
        win32: ['C:\\Users\\*\\AppData\\Local\\Figma\\Figma.exe'],
        linux: ['/opt/figma-linux/figma-linux', '/usr/bin/figma-linux'],
      },
    },
  },
];

// ============================================================================
// Remote Figma MCP Server Configuration
// ============================================================================

/**
 * Configuration for Figma's remote MCP server
 * Based on official documentation: https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/
 */
export const REMOTE_FIGMA_MCP_CONFIG = {
  id: 'remote-figma-mcp',
  name: 'Figma (Remote)',
  description: 'Connect to Figma designs via remote MCP server - no desktop app required',
  url: 'https://mcp.figma.com/mcp',
  transportType: 'http' as MCPTransportType,
  authType: 'oauth' as MCPRemoteAuthType,
  oauthConfig: {
    authorizationUrl: 'https://www.figma.com/oauth',
    tokenUrl: 'https://api.figma.com/v1/oauth/token',
    refreshUrl: 'https://api.figma.com/v1/oauth/refresh',
    scopes: ['file_content:read', 'file_variables:read', 'file_dev_resources:read'],
    redirectUri: 'nexus-v://oauth/figma/callback',
  },
  tools: [
    { name: 'get_file', description: 'Get design data from a Figma file' },
    { name: 'get_file_nodes', description: 'Get specific nodes from a Figma file' },
    { name: 'get_images', description: 'Export images from a Figma file' },
    { name: 'get_image_fills', description: 'Get image fill URLs' },
    { name: 'get_comments', description: 'Get comments on a file' },
    { name: 'get_team_projects', description: 'Get projects in a team' },
    { name: 'get_project_files', description: 'Get files in a project' },
  ],
  documentationUrl: 'https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/',
};

/**
 * Configuration for Figma's desktop/local MCP server
 * Based on official documentation: https://developers.figma.com/docs/figma-mcp-server/local-server-installation/
 */
export const LOCAL_FIGMA_MCP_CONFIG = {
  id: 'local-figma-mcp',
  name: 'Figma (Desktop)',
  description: 'Connect to Figma via the desktop app MCP server with Dev Mode features',
  url: 'http://127.0.0.1:3845/mcp',
  transportType: 'http' as MCPTransportType,
  requiresApp: true,
  appId: 'figma-desktop',
  tools: [
    { name: 'get_design_context', description: 'Get design information from selected frames or links' },
    { name: 'get_variable_defs', description: 'Extract design variables and tokens' },
    { name: 'get_code_connect_map', description: 'Retrieve Code Connect mappings' },
    { name: 'add_code_connect_map', description: 'Add new Code Connect mappings (desktop only)' },
    { name: 'get_screenshot', description: 'Capture screenshots of designs' },
    { name: 'create_design_system_rules', description: 'Create design system rule files' },
    { name: 'get_metadata', description: 'Get sparse XML representation of selections' },
    { name: 'get_figjam', description: 'Convert FigJam diagrams to XML' },
  ],
  settings: {
    imageMode: 'local_server' as 'local_server' | 'download_assets' | 'placeholders',
    codeConnectEnabled: false,
  },
  documentationUrl: 'https://developers.figma.com/docs/figma-mcp-server/local-server-installation/',
};
