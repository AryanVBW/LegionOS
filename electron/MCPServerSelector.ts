/**
 * MCP Server Selector - Intelligent routing system for MCP servers
 * 
 * This module analyzes user prompts and automatically determines which MCP server(s)
 * would be most appropriate to handle the request. It uses keyword matching,
 * capability analysis, and optional LLM-based intent classification.
 * 
 * Protocol Version: 2025-06-18
 */

import { MCPRegistryServer, MCPInstalledServer } from '../src/types/mcp';

// ============================================================================
// Types and Interfaces
// ============================================================================

/** Intent categories that map to MCP server capabilities */
export type IntentCategory = 
  | 'file-system'
  | 'database'
  | 'version-control'
  | 'browser-automation'
  | 'web-search'
  | 'communication'
  | 'api-integration'
  | 'development'
  | 'design'
  | 'project-management'
  | 'cloud-services'
  | 'monitoring'
  | 'unknown';

/** Result of intent analysis */
export interface IntentAnalysisResult {
  /** Primary detected intent category */
  primaryIntent: IntentCategory;
  /** Confidence score (0-1) */
  confidence: number;
  /** Secondary intents that may also apply */
  secondaryIntents: Array<{ intent: IntentCategory; confidence: number }>;
  /** Extracted entities from the prompt */
  entities: ExtractedEntities;
  /** Keywords that triggered the classification */
  matchedKeywords: string[];
  /** Raw analysis details for debugging */
  analysisDetails?: string;
}

/** Entities extracted from user prompt */
export interface ExtractedEntities {
  /** URLs mentioned */
  urls: string[];
  /** File paths mentioned */
  filePaths: string[];
  /** Database names/tables mentioned */
  databaseEntities: string[];
  /** Repository names mentioned */
  repositories: string[];
  /** Channel/user names for communication */
  communicationTargets: string[];
  /** API endpoints mentioned */
  apiEndpoints: string[];
  /** Generic identifiers */
  identifiers: string[];
}

/** Server selection result */
export interface ServerSelectionResult {
  /** Recommended servers in priority order */
  recommendedServers: Array<{
    server: MCPRegistryServer | MCPInstalledServer;
    score: number;
    reason: string;
    matchedTools: string[];
    isInstalled: boolean;
  }>;
  /** The analyzed intent */
  intent: IntentAnalysisResult;
  /** Suggested tools to use */
  suggestedTools: Array<{
    serverId: string;
    toolName: string;
    description: string;
    suggestedArgs?: Record<string, unknown>;
  }>;
  /** Whether user action is needed (e.g., install server) */
  requiresUserAction: boolean;
  /** Action message if user action is needed */
  actionMessage?: string;
}

/** Tool selection result for a specific task */
export interface ToolSelectionResult {
  /** Selected tool */
  tool: {
    serverId: string;
    toolName: string;
    description: string;
  };
  /** Confidence in selection */
  confidence: number;
  /** Suggested arguments based on context */
  suggestedArgs: Record<string, unknown>;
  /** Alternative tools that could work */
  alternatives: Array<{
    serverId: string;
    toolName: string;
    reason: string;
  }>;
}

// ============================================================================
// Keyword Mappings for Intent Classification
// ============================================================================

/** Keywords that indicate specific intent categories */
const INTENT_KEYWORDS: Record<IntentCategory, string[]> = {
  'file-system': [
    'file', 'files', 'folder', 'directory', 'read', 'write', 'save', 'create file',
    'delete file', 'move file', 'copy file', 'rename', 'filesystem', 'path',
    'document', 'txt', 'json', 'yaml', 'config', 'list files', 'search files',
    'file contents', 'open file', 'edit file', 'modify file'
  ],
  'database': [
    'database', 'sql', 'query', 'table', 'postgresql', 'postgres', 'mysql',
    'mongodb', 'supabase', 'select', 'insert', 'update', 'delete from',
    'schema', 'migration', 'records', 'rows', 'columns', 'join', 'where',
    'database query', 'run query', 'execute sql', 'list tables', 'describe table'
  ],
  'version-control': [
    'github', 'gitlab', 'git', 'repository', 'repo', 'commit', 'branch',
    'pull request', 'pr', 'issue', 'merge', 'clone', 'push', 'fork',
    'code review', 'diff', 'blame', 'history', 'create issue', 'list issues',
    'search repositories', 'get file contents'
  ],
  'browser-automation': [
    'browser', 'webpage', 'website', 'navigate', 'click', 'type', 'screenshot',
    'scrape', 'puppeteer', 'playwright', 'chrome', 'devtools', 'dom',
    'element', 'selector', 'automation', 'web page', 'open url', 'visit',
    'browse to', 'go to', 'take screenshot', 'fill form', 'submit'
  ],
  'web-search': [
    'search', 'google', 'brave', 'find online', 'look up', 'search the web',
    'search for', 'find information', 'research', 'web search', 'internet search'
  ],
  'communication': [
    'slack', 'message', 'send message', 'channel', 'dm', 'direct message',
    'notify', 'notification', 'chat', 'post', 'reply', 'mention',
    'list channels', 'read messages', 'send to'
  ],
  'api-integration': [
    'api', 'endpoint', 'rest', 'graphql', 'webhook', 'integration',
    'stripe', 'payment', 'vercel', 'deploy', 'sentry', 'error tracking',
    'third-party', 'external service'
  ],
  'development': [
    'code', 'debug', 'test', 'build', 'compile', 'lint', 'format',
    'refactor', 'optimize', 'performance', 'memory', 'cpu', 'profiling'
  ],
  'design': [
    'figma', 'design', 'ui', 'ux', 'mockup', 'prototype', 'component',
    'style', 'layout', 'wireframe', 'design system', 'colors', 'typography'
  ],
  'project-management': [
    'linear', 'jira', 'task', 'ticket', 'sprint', 'backlog', 'epic',
    'story', 'bug', 'feature', 'roadmap', 'milestone', 'project',
    'create task', 'assign', 'priority', 'status', 'workflow'
  ],
  'cloud-services': [
    'aws', 'azure', 'gcp', 'cloud', 'lambda', 'function', 's3', 'bucket',
    'container', 'docker', 'kubernetes', 'k8s', 'serverless', 'cdn'
  ],
  'monitoring': [
    'monitor', 'logs', 'metrics', 'alert', 'dashboard', 'trace',
    'observability', 'apm', 'uptime', 'health check', 'status'
  ],
  'unknown': []
};

/** Map server IDs to their primary intent categories */
const SERVER_INTENT_MAP: Record<string, IntentCategory[]> = {
  'mcp-server-filesystem': ['file-system'],
  'mcp-server-github': ['version-control'],
  'mcp-server-gitlab': ['version-control'],
  'mcp-server-postgres': ['database'],
  'mcp-server-supabase': ['database', 'api-integration'],
  'mcp-server-mongodb': ['database'],
  'mcp-server-slack': ['communication'],
  'mcp-server-puppeteer': ['browser-automation'],
  'mcp-server-playwright': ['browser-automation'],
  'mcp-server-browser': ['browser-automation'],
  'mcp-server-chrome-devtools': ['browser-automation', 'development'],
  'mcp-server-brave-search': ['web-search'],
  'mcp-server-notion': ['project-management', 'file-system'],
  'mcp-server-linear': ['project-management'],
  'mcp-server-figma': ['design'],
  'mcp-server-stripe': ['api-integration'],
  'mcp-server-vercel': ['cloud-services', 'api-integration'],
  'mcp-server-sentry': ['monitoring', 'api-integration'],
};

// ============================================================================
// Entity Extraction Patterns
// ============================================================================

const ENTITY_PATTERNS = {
  url: /https?:\/\/[^\s<>"{}|\\^`\[\]]+/gi,
  filePath: /(?:\/[\w.-]+)+\/?|(?:[A-Za-z]:\\[\w\\.-]+)/g,
  repository: /(?:[\w-]+\/[\w.-]+)|(?:github\.com\/[\w-]+\/[\w.-]+)/gi,
  databaseTable: /(?:table\s+|from\s+|into\s+|update\s+)["'`]?([\w_]+)["'`]?/gi,
  slackChannel: /#[\w-]+|@[\w.-]+/g,
  apiEndpoint: /\/api\/[\w/.-]+/gi,
};

// ============================================================================
// MCPServerSelector Class
// ============================================================================

export class MCPServerSelector {
  private registryServers: MCPRegistryServer[] = [];
  private installedServers: MCPInstalledServer[] = [];
  private toolIndex: Map<string, { serverId: string; tool: any }[]> = new Map();

  constructor() {
    this.buildToolIndex();
  }

  /**
   * Update the available servers
   */
  public updateServers(
    registry: MCPRegistryServer[],
    installed: MCPInstalledServer[]
  ): void {
    this.registryServers = registry;
    this.installedServers = installed;
    this.buildToolIndex();
  }

  /**
   * Build an index of tools for fast lookup
   */
  private buildToolIndex(): void {
    this.toolIndex.clear();

    const allServers = [...this.registryServers];
    for (const server of allServers) {
      if (server.tools) {
        for (const tool of server.tools) {
          const toolName = tool.name.toLowerCase();
          if (!this.toolIndex.has(toolName)) {
            this.toolIndex.set(toolName, []);
          }
          this.toolIndex.get(toolName)!.push({
            serverId: server.id,
            tool
          });

          // Also index by keywords in tool name
          const keywords = toolName.split(/[_-]/);
          for (const keyword of keywords) {
            if (keyword.length > 2) {
              if (!this.toolIndex.has(keyword)) {
                this.toolIndex.set(keyword, []);
              }
              this.toolIndex.get(keyword)!.push({
                serverId: server.id,
                tool
              });
            }
          }
        }
      }
    }
  }

  /**
   * Analyze user prompt to determine intent
   */
  public analyzeIntent(prompt: string): IntentAnalysisResult {
    const lowerPrompt = prompt.toLowerCase();
    const intentScores: Map<IntentCategory, number> = new Map();
    const matchedKeywords: string[] = [];

    // Score each intent category based on keyword matches
    for (const [intent, keywords] of Object.entries(INTENT_KEYWORDS)) {
      let score = 0;
      for (const keyword of keywords) {
        if (lowerPrompt.includes(keyword.toLowerCase())) {
          // Longer keywords get higher scores
          score += keyword.length / 5;
          matchedKeywords.push(keyword);
        }
      }
      if (score > 0) {
        intentScores.set(intent as IntentCategory, score);
      }
    }

    // Extract entities
    const entities = this.extractEntities(prompt);

    // Boost scores based on extracted entities
    if (entities.urls.length > 0) {
      this.boostScore(intentScores, 'browser-automation', 2);
      this.boostScore(intentScores, 'web-search', 1);
    }
    if (entities.filePaths.length > 0) {
      this.boostScore(intentScores, 'file-system', 3);
    }
    if (entities.repositories.length > 0) {
      this.boostScore(intentScores, 'version-control', 3);
    }
    if (entities.databaseEntities.length > 0) {
      this.boostScore(intentScores, 'database', 3);
    }
    if (entities.communicationTargets.length > 0) {
      this.boostScore(intentScores, 'communication', 3);
    }

    // Sort intents by score
    const sortedIntents = Array.from(intentScores.entries())
      .sort((a, b) => b[1] - a[1]);

    // Calculate confidence based on score distribution
    const totalScore = sortedIntents.reduce((sum, [, score]) => sum + score, 0);
    const primaryIntent = sortedIntents[0]?.[0] || 'unknown';
    const primaryScore = sortedIntents[0]?.[1] || 0;
    const confidence = totalScore > 0 ? Math.min(primaryScore / totalScore + 0.3, 1) : 0;

    // Get secondary intents
    const secondaryIntents = sortedIntents.slice(1, 4).map(([intent, score]) => ({
      intent,
      confidence: totalScore > 0 ? score / totalScore : 0
    }));

    return {
      primaryIntent,
      confidence,
      secondaryIntents,
      entities,
      matchedKeywords: [...new Set(matchedKeywords)],
    };
  }

  private boostScore(scores: Map<IntentCategory, number>, intent: IntentCategory, boost: number): void {
    const current = scores.get(intent) || 0;
    scores.set(intent, current + boost);
  }

  /**
   * Extract entities from the prompt
   */
  private extractEntities(prompt: string): ExtractedEntities {
    const entities: ExtractedEntities = {
      urls: [],
      filePaths: [],
      databaseEntities: [],
      repositories: [],
      communicationTargets: [],
      apiEndpoints: [],
      identifiers: [],
    };

    // Extract URLs
    const urlMatches = prompt.match(ENTITY_PATTERNS.url);
    if (urlMatches) {
      entities.urls = [...new Set(urlMatches)];
    }

    // Extract file paths
    const pathMatches = prompt.match(ENTITY_PATTERNS.filePath);
    if (pathMatches) {
      entities.filePaths = [...new Set(pathMatches.filter(p => p.length > 3))];
    }

    // Extract repositories
    const repoMatches = prompt.match(ENTITY_PATTERNS.repository);
    if (repoMatches) {
      entities.repositories = [...new Set(repoMatches)];
    }

    // Extract database entities
    let tableMatch;
    while ((tableMatch = ENTITY_PATTERNS.databaseTable.exec(prompt)) !== null) {
      entities.databaseEntities.push(tableMatch[1]);
    }
    entities.databaseEntities = [...new Set(entities.databaseEntities)];

    // Extract Slack channels/users
    const slackMatches = prompt.match(ENTITY_PATTERNS.slackChannel);
    if (slackMatches) {
      entities.communicationTargets = [...new Set(slackMatches)];
    }

    // Extract API endpoints
    const apiMatches = prompt.match(ENTITY_PATTERNS.apiEndpoint);
    if (apiMatches) {
      entities.apiEndpoints = [...new Set(apiMatches)];
    }

    return entities;
  }

  /**
   * Select the best MCP servers for a given prompt
   */
  public selectServers(prompt: string): ServerSelectionResult {
    const intent = this.analyzeIntent(prompt);
    const serverScores: Map<string, { score: number; reasons: string[]; matchedTools: string[] }> = new Map();

    // Score servers based on intent match
    for (const server of this.registryServers) {
      const serverIntents = SERVER_INTENT_MAP[server.id] || [];
      let score = 0;
      const reasons: string[] = [];
      const matchedTools: string[] = [];

      // Primary intent match
      if (serverIntents.includes(intent.primaryIntent)) {
        score += 10 * intent.confidence;
        reasons.push(`Matches primary intent: ${intent.primaryIntent}`);
      }

      // Secondary intent matches
      for (const secondary of intent.secondaryIntents) {
        if (serverIntents.includes(secondary.intent)) {
          score += 5 * secondary.confidence;
          reasons.push(`Matches secondary intent: ${secondary.intent}`);
        }
      }

      // Category match
      if (server.category === intent.primaryIntent) {
        score += 3;
        reasons.push(`Category match: ${server.category}`);
      }

      // Tag matches
      const lowerPrompt = prompt.toLowerCase();
      for (const tag of server.tags || []) {
        if (lowerPrompt.includes(tag.toLowerCase())) {
          score += 1;
          reasons.push(`Tag match: ${tag}`);
        }
      }

      // Tool name matches
      for (const tool of server.tools || []) {
        const toolNameLower = tool.name.toLowerCase();
        const toolWords = toolNameLower.split(/[_-]/);

        for (const word of toolWords) {
          if (word.length > 2 && lowerPrompt.includes(word)) {
            score += 2;
            matchedTools.push(tool.name);
            reasons.push(`Tool keyword match: ${word} in ${tool.name}`);
            break;
          }
        }

        // Check tool description
        if (tool.description && lowerPrompt.includes(tool.description.toLowerCase().slice(0, 20))) {
          score += 1;
          if (!matchedTools.includes(tool.name)) {
            matchedTools.push(tool.name);
          }
        }
      }

      if (score > 0) {
        serverScores.set(server.id, { score, reasons, matchedTools: [...new Set(matchedTools)] });
      }
    }

    // Sort servers by score
    const sortedServers = Array.from(serverScores.entries())
      .sort((a, b) => b[1].score - a[1].score)
      .slice(0, 5);

    // Build recommended servers list
    const recommendedServers = sortedServers.map(([serverId, { score, reasons, matchedTools }]) => {
      const server = this.registryServers.find(s => s.id === serverId)!;
      const isInstalled = this.installedServers.some(s => s.id === serverId);

      return {
        server,
        score,
        reason: reasons.slice(0, 3).join('; '),
        matchedTools,
        isInstalled,
      };
    });

    // Generate suggested tools
    const suggestedTools = this.suggestTools(prompt, intent, recommendedServers);

    // Check if user action is needed
    const requiresUserAction = recommendedServers.length > 0 &&
      !recommendedServers.some(r => r.isInstalled);

    const actionMessage = requiresUserAction
      ? `To complete this task, please install: ${recommendedServers[0]?.server.name}`
      : undefined;

    return {
      recommendedServers,
      intent,
      suggestedTools,
      requiresUserAction,
      actionMessage,
    };
  }

  /**
   * Suggest specific tools based on the prompt and intent
   */
  private suggestTools(
    prompt: string,
    intent: IntentAnalysisResult,
    recommendedServers: ServerSelectionResult['recommendedServers']
  ): ServerSelectionResult['suggestedTools'] {
    const suggestions: ServerSelectionResult['suggestedTools'] = [];

    for (const { server, matchedTools } of recommendedServers.slice(0, 3)) {
      // Get tools from server (only MCPRegistryServer has tools property)
      const serverTools = 'tools' in server ? (server as MCPRegistryServer).tools : undefined;

      for (const toolName of matchedTools.slice(0, 2)) {
        const tool = serverTools?.find((t: any) => t.name === toolName);
        if (tool) {
          const suggestedArgs = this.inferToolArgs(prompt, intent, tool);
          suggestions.push({
            serverId: server.id,
            toolName: tool.name,
            description: tool.description || '',
            suggestedArgs,
          });
        }
      }

      // If no matched tools, suggest based on intent
      if (matchedTools.length === 0 && serverTools) {
        const intentBasedTool = this.selectToolByIntent(serverTools, intent);
        if (intentBasedTool) {
          suggestions.push({
            serverId: server.id,
            toolName: intentBasedTool.name,
            description: intentBasedTool.description || '',
            suggestedArgs: this.inferToolArgs(prompt, intent, intentBasedTool),
          });
        }
      }
    }

    return suggestions.slice(0, 5);
  }

  /**
   * Select a tool based on intent when no direct match is found
   */
  private selectToolByIntent(tools: any[], intent: IntentAnalysisResult): any | null {
    const intentToolPreferences: Record<IntentCategory, string[]> = {
      'file-system': ['read_file', 'list_directory', 'search_files', 'write_file'],
      'database': ['query', 'list_tables', 'describe_table'],
      'version-control': ['search_repositories', 'list_issues', 'get_file_contents'],
      'browser-automation': ['navigate', 'screenshot', 'click', 'type'],
      'web-search': ['brave_web_search', 'search'],
      'communication': ['send_message', 'list_channels', 'read_channel'],
      'api-integration': ['call', 'request', 'invoke'],
      'development': ['run', 'execute', 'build', 'test'],
      'design': ['get_file', 'list_components', 'export'],
      'project-management': ['create_issue', 'list_issues', 'update_issue'],
      'cloud-services': ['deploy', 'list', 'create'],
      'monitoring': ['get_issues', 'list_errors', 'search'],
      'unknown': [],
    };

    const preferences = intentToolPreferences[intent.primaryIntent] || [];

    for (const pref of preferences) {
      const tool = tools.find(t => t.name.toLowerCase().includes(pref));
      if (tool) return tool;
    }

    return tools.find(t => t.isReadOnly) || tools[0] || null;
  }

  /**
   * Infer tool arguments from the prompt and entities
   */
  private inferToolArgs(
    prompt: string,
    intent: IntentAnalysisResult,
    tool: any
  ): Record<string, unknown> {
    const args: Record<string, unknown> = {};
    const entities = intent.entities;
    const toolName = tool.name.toLowerCase();

    if (toolName.includes('navigate') || toolName.includes('url')) {
      if (entities.urls.length > 0) {
        args.url = entities.urls[0];
      }
    }

    if (toolName.includes('file') || toolName.includes('read') || toolName.includes('write')) {
      if (entities.filePaths.length > 0) {
        args.path = entities.filePaths[0];
      }
    }

    if (toolName.includes('query') || toolName.includes('sql')) {
      const sqlMatch = prompt.match(/(?:query|sql|select|insert|update|delete)[:\s]+["']?([^"'\n]+)["']?/i);
      if (sqlMatch) {
        args.query = sqlMatch[1].trim();
      }
    }

    if (toolName.includes('search')) {
      const searchMatch = prompt.match(/(?:search|find|look for)[:\s]+["']?([^"'\n]+)["']?/i);
      if (searchMatch) {
        args.query = searchMatch[1].trim();
      } else {
        args.query = prompt.slice(0, 100);
      }
    }

    if (toolName.includes('message') || toolName.includes('send')) {
      if (entities.communicationTargets.length > 0) {
        args.channel = entities.communicationTargets[0];
      }
      const msgMatch = prompt.match(/(?:message|say|send)[:\s]+["']([^"']+)["']/i);
      if (msgMatch) {
        args.message = msgMatch[1];
      }
    }

    if (toolName.includes('repository') || toolName.includes('repo')) {
      if (entities.repositories.length > 0) {
        args.repository = entities.repositories[0];
      }
    }

    return args;
  }

  /**
   * Find the best tool for a specific action
   */
  public findToolForAction(action: string, context?: string): ToolSelectionResult | null {
    const prompt = context ? `${action} ${context}` : action;
    const selection = this.selectServers(prompt);

    if (selection.suggestedTools.length === 0) {
      return null;
    }

    const primary = selection.suggestedTools[0];
    const alternatives = selection.suggestedTools.slice(1).map(t => ({
      serverId: t.serverId,
      toolName: t.toolName,
      reason: t.description,
    }));

    return {
      tool: {
        serverId: primary.serverId,
        toolName: primary.toolName,
        description: primary.description,
      },
      confidence: selection.intent.confidence,
      suggestedArgs: primary.suggestedArgs || {},
      alternatives,
    };
  }

  /**
   * Get servers that can handle a specific tool
   */
  public getServersForTool(toolName: string): Array<{ serverId: string; server: MCPRegistryServer; isInstalled: boolean }> {
    const results: Array<{ serverId: string; server: MCPRegistryServer; isInstalled: boolean }> = [];

    for (const server of this.registryServers) {
      const hasTool = server.tools?.some(t =>
        t.name.toLowerCase() === toolName.toLowerCase() ||
        t.name.toLowerCase().includes(toolName.toLowerCase())
      );

      if (hasTool) {
        results.push({
          serverId: server.id,
          server,
          isInstalled: this.installedServers.some(s => s.id === server.id),
        });
      }
    }

    return results;
  }
}

// Export singleton instance
export const mcpServerSelector = new MCPServerSelector();
