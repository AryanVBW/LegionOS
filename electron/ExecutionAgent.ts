// electron/ExecutionAgent.ts
// Execution Agent - Understands, researches, and executes user tasks
// This is not just a chat agent - it's an intelligent execution agent

import { shell, app } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';
import { getInstalledServers } from './MCPManager';

const execAsync = promisify(exec);

// ============================================================================
// Types
// ============================================================================

export interface TaskIntent {
  category: TaskCategory;
  action: string;
  context: Record<string, any>;
  confidence: number;
}

export type TaskCategory = 
  | 'create_website'
  | 'create_app'
  | 'design'
  | 'coding'
  | 'database'
  | 'file_management'
  | 'system_operation'
  | 'browser_automation'
  | 'communication'
  | 'project_management'
  | 'general';

export interface ActionOption {
  id: string;
  title: string;
  description: string;
  icon: string;
  type: 'mcp' | 'app' | 'command' | 'workflow';
  mcpId?: string;
  appPath?: string;
  command?: string;
  enabled: boolean;
  reason?: string; // Why disabled
  steps?: string[]; // For workflows
}

export interface ExecutionPlan {
  taskDescription: string;
  intent: TaskIntent;
  options: ActionOption[];
  recommendation?: string;
  context: ExecutionContext;
}

export interface ExecutionContext {
  platform: NodeJS.Platform;
  installedApps: InstalledApp[];
  availableMCPs: MCPStatus[];
  systemCapabilities: string[];
}

export interface InstalledApp {
  name: string;
  path: string;
  type: 'ide' | 'browser' | 'design' | 'terminal' | 'database' | 'communication' | 'other';
  icon?: string;
}

export interface MCPStatus {
  id: string;
  name: string;
  enabled: boolean;
  running: boolean;
  hasRequiredConfig: boolean;
  missingConfig?: string[];
}

// ============================================================================
// Task Intent Patterns
// ============================================================================

const TASK_PATTERNS: Array<{
  pattern: RegExp;
  category: TaskCategory;
  action: string;
  extractContext?: (match: RegExpMatchArray) => Record<string, any>;
}> = [
  // Website/Web App Creation
  {
    pattern: /(?:create|build|make|develop|start)\s+(?:a\s+)?(?:new\s+)?(?:website|web\s*site|web\s*app|web\s*application|landing\s*page|portfolio)/i,
    category: 'create_website',
    action: 'create_website',
    extractContext: (match) => ({ type: 'website' })
  },
  {
    pattern: /(?:create|build|make|develop|start)\s+(?:a\s+)?(?:new\s+)?(?:react|vue|angular|next\.?js|svelte|astro)\s+(?:app|project|website)/i,
    category: 'create_website',
    action: 'create_framework_project',
    extractContext: (match) => {
      const framework = match[0].match(/react|vue|angular|next\.?js|svelte|astro/i)?.[0]?.toLowerCase();
      return { framework };
    }
  },
  
  // App Creation
  {
    pattern: /(?:create|build|make|develop|start)\s+(?:a\s+)?(?:new\s+)?(?:mobile\s*app|ios\s*app|android\s*app|desktop\s*app|electron\s*app)/i,
    category: 'create_app',
    action: 'create_app',
    extractContext: (match) => {
      const appType = match[0].match(/mobile|ios|android|desktop|electron/i)?.[0]?.toLowerCase();
      return { appType };
    }
  },
  
  // Design Tasks
  {
    pattern: /(?:design|create\s+design|make\s+design|ui\s*design|ux\s*design|mockup|wireframe|prototype)/i,
    category: 'design',
    action: 'design_task',
    extractContext: () => ({ needsDesignTool: true })
  },
  {
    pattern: /(?:open|use|start)\s+(?:figma|sketch|adobe\s*xd|canva)/i,
    category: 'design',
    action: 'open_design_tool',
    extractContext: (match) => {
      const tool = match[0].match(/figma|sketch|adobe\s*xd|canva/i)?.[0]?.toLowerCase();
      return { tool };
    }
  },
  
  // Coding Tasks
  {
    pattern: /(?:open|use|start|launch)\s+(?:vs\s*code|vscode|visual\s*studio\s*code|sublime|atom|webstorm|intellij|pycharm|xcode|android\s*studio)/i,
    category: 'coding',
    action: 'open_ide',
    extractContext: (match) => {
      const ide = match[0].match(/vs\s*code|vscode|visual\s*studio\s*code|sublime|atom|webstorm|intellij|pycharm|xcode|android\s*studio/i)?.[0];
      return { ide };
    }
  },
  {
    pattern: /(?:write|create|generate)\s+(?:code|script|function|class|component)/i,
    category: 'coding',
    action: 'write_code'
  },
  
  // Database Tasks
  {
    pattern: /(?:create|setup|configure)\s+(?:a\s+)?(?:database|db|supabase|firebase|mongodb|postgresql|mysql)/i,
    category: 'database',
    action: 'setup_database',
    extractContext: (match) => {
      const dbType = match[0].match(/supabase|firebase|mongodb|postgresql|mysql/i)?.[0]?.toLowerCase();
      return { dbType };
    }
  },
  
  // Browser Automation
  {
    pattern: /(?:open|navigate|go\s+to|browse|visit)\s+(?:website|url|page|site)?\s*(?:https?:\/\/)?[\w.-]+\.\w+/i,
    category: 'browser_automation',
    action: 'navigate_url',
    extractContext: (match) => {
      const urlMatch = match[0].match(/(https?:\/\/)?[\w.-]+\.\w+[\w./?=&#-]*/i);
      return { url: urlMatch?.[0] };
    }
  },
  
  // Communication
  {
    pattern: /(?:send|write|compose)\s+(?:a\s+)?(?:message|email|slack\s*message|notification)/i,
    category: 'communication',
    action: 'send_message'
  },
  
  // Project Management
  {
    pattern: /(?:create|add|make)\s+(?:a\s+)?(?:task|issue|ticket|todo|story)/i,
    category: 'project_management',
    action: 'create_task'
  },
  {
    pattern: /(?:check|show|list)\s+(?:my\s+)?(?:tasks|issues|tickets|todos|backlog)/i,
    category: 'project_management',
    action: 'list_tasks'
  },
  
  // File Management
  {
    pattern: /(?:create|make|new)\s+(?:a\s+)?(?:file|folder|directory)/i,
    category: 'file_management',
    action: 'create_file'
  },
  {
    pattern: /(?:open|read|show)\s+(?:file|folder|directory)/i,
    category: 'file_management',
    action: 'open_file'
  },
];

// ============================================================================
// App Detection (Platform-specific)
// ============================================================================

const MAC_APP_LOCATIONS = [
  '/Applications',
  path.join(os.homedir(), 'Applications'),
  '/System/Applications'
];

const KNOWN_APPS: Record<string, { type: InstalledApp['type']; aliases: string[] }> = {
  // IDEs
  'Visual Studio Code': { type: 'ide', aliases: ['vscode', 'vs code', 'code'] },
  'Cursor': { type: 'ide', aliases: ['cursor'] },
  'Sublime Text': { type: 'ide', aliases: ['sublime', 'subl'] },
  'Atom': { type: 'ide', aliases: ['atom'] },
  'WebStorm': { type: 'ide', aliases: ['webstorm'] },
  'IntelliJ IDEA': { type: 'ide', aliases: ['intellij', 'idea'] },
  'PyCharm': { type: 'ide', aliases: ['pycharm'] },
  'Xcode': { type: 'ide', aliases: ['xcode'] },
  'Android Studio': { type: 'ide', aliases: ['android studio'] },
  'Zed': { type: 'ide', aliases: ['zed'] },
  'Nova': { type: 'ide', aliases: ['nova'] },
  'Fleet': { type: 'ide', aliases: ['fleet'] },
  
  // Browsers
  'Google Chrome': { type: 'browser', aliases: ['chrome', 'google chrome'] },
  'Firefox': { type: 'browser', aliases: ['firefox', 'mozilla firefox'] },
  'Safari': { type: 'browser', aliases: ['safari'] },
  'Arc': { type: 'browser', aliases: ['arc'] },
  'Brave Browser': { type: 'browser', aliases: ['brave'] },
  'Microsoft Edge': { type: 'browser', aliases: ['edge', 'microsoft edge'] },
  'Opera': { type: 'browser', aliases: ['opera'] },
  
  // Design Tools
  'Figma': { type: 'design', aliases: ['figma'] },
  'Sketch': { type: 'design', aliases: ['sketch'] },
  'Adobe XD': { type: 'design', aliases: ['xd', 'adobe xd'] },
  'Adobe Photoshop': { type: 'design', aliases: ['photoshop', 'ps'] },
  'Adobe Illustrator': { type: 'design', aliases: ['illustrator', 'ai'] },
  'Canva': { type: 'design', aliases: ['canva'] },
  'Affinity Designer': { type: 'design', aliases: ['affinity designer'] },
  
  // Terminals
  'Terminal': { type: 'terminal', aliases: ['terminal'] },
  'iTerm': { type: 'terminal', aliases: ['iterm', 'iterm2'] },
  'Warp': { type: 'terminal', aliases: ['warp'] },
  'Hyper': { type: 'terminal', aliases: ['hyper'] },
  'Alacritty': { type: 'terminal', aliases: ['alacritty'] },
  
  // Database Tools
  'TablePlus': { type: 'database', aliases: ['tableplus'] },
  'DBeaver': { type: 'database', aliases: ['dbeaver'] },
  'Sequel Pro': { type: 'database', aliases: ['sequel pro'] },
  'MongoDB Compass': { type: 'database', aliases: ['mongodb compass', 'compass'] },
  'Postico': { type: 'database', aliases: ['postico'] },
  
  // Communication
  'Slack': { type: 'communication', aliases: ['slack'] },
  'Discord': { type: 'communication', aliases: ['discord'] },
  'Microsoft Teams': { type: 'communication', aliases: ['teams', 'microsoft teams'] },
  'Zoom': { type: 'communication', aliases: ['zoom'] },
};

// ============================================================================
// Execution Agent Class
// ============================================================================

export class ExecutionAgent {
  private platform: NodeJS.Platform;
  private cachedApps: InstalledApp[] | null = null;
  private appCacheTime: number = 0;
  private readonly APP_CACHE_TTL = 60000; // 1 minute cache

  constructor() {
    this.platform = os.platform();
  }

  /**
   * Analyze user message and detect task intent
   */
  public detectTaskIntent(message: string): TaskIntent | null {
    const lowerMessage = message.toLowerCase();
    
    for (const { pattern, category, action, extractContext } of TASK_PATTERNS) {
      const match = message.match(pattern);
      if (match) {
        const context = extractContext ? extractContext(match) : {};
        return {
          category,
          action,
          context,
          confidence: 0.8 // Base confidence
        };
      }
    }
    
    return null;
  }

  /**
   * Get installed applications on the system
   */
  public async getInstalledApps(forceRefresh = false): Promise<InstalledApp[]> {
    // Return cached if valid
    if (!forceRefresh && this.cachedApps && (Date.now() - this.appCacheTime) < this.APP_CACHE_TTL) {
      return this.cachedApps;
    }

    const apps: InstalledApp[] = [];

    if (this.platform === 'darwin') {
      // macOS: Scan Applications folders
      for (const location of MAC_APP_LOCATIONS) {
        try {
          if (fs.existsSync(location)) {
            const entries = fs.readdirSync(location);
            for (const entry of entries) {
              if (entry.endsWith('.app')) {
                const appName = entry.replace('.app', '');
                const appPath = path.join(location, entry);
                const knownApp = KNOWN_APPS[appName];
                
                apps.push({
                  name: appName,
                  path: appPath,
                  type: knownApp?.type || 'other'
                });
              }
            }
          }
        } catch (error) {
          console.error(`Error scanning ${location}:`, error);
        }
      }
    } else if (this.platform === 'win32') {
      // Windows: Check common locations and registry
      try {
        const { stdout } = await execAsync('powershell -Command "Get-StartApps | Select-Object Name, AppID | ConvertTo-Json"');
        const startApps = JSON.parse(stdout);
        for (const app of startApps) {
          const knownApp = Object.entries(KNOWN_APPS).find(([name]) => 
            app.Name.toLowerCase().includes(name.toLowerCase())
          );
          apps.push({
            name: app.Name,
            path: app.AppID,
            type: knownApp?.[1]?.type || 'other'
          });
        }
      } catch (error) {
        console.error('Error getting Windows apps:', error);
      }
    } else {
      // Linux: Check common locations
      const linuxPaths = ['/usr/share/applications', path.join(os.homedir(), '.local/share/applications')];
      for (const location of linuxPaths) {
        try {
          if (fs.existsSync(location)) {
            const entries = fs.readdirSync(location);
            for (const entry of entries) {
              if (entry.endsWith('.desktop')) {
                const appName = entry.replace('.desktop', '');
                apps.push({
                  name: appName,
                  path: path.join(location, entry),
                  type: 'other'
                });
              }
            }
          }
        } catch (error) {
          console.error(`Error scanning ${location}:`, error);
        }
      }
    }

    this.cachedApps = apps;
    this.appCacheTime = Date.now();
    return apps;
  }

  /**
   * Get MCP servers status
   */
  public getMCPStatus(): MCPStatus[] {
    try {
      const servers = getInstalledServers();
      return servers.map(server => ({
        id: server.registryId || server.id,
        name: server.name,
        enabled: server.enabled,
        running: server.status === 'running',
        hasRequiredConfig: true, // TODO: Check actual config
        missingConfig: [] as string[]
      }));
    } catch (error) {
      console.error('Error getting MCP status:', error);
      return [];
    }
  }

  /**
   * Build execution context
   */
  public async buildExecutionContext(): Promise<ExecutionContext> {
    const [installedApps, mcpStatus] = await Promise.all([
      this.getInstalledApps(),
      Promise.resolve(this.getMCPStatus())
    ]);

    return {
      platform: this.platform,
      installedApps,
      availableMCPs: mcpStatus,
      systemCapabilities: this.getSystemCapabilities()
    };
  }

  /**
   * Get system capabilities
   */
  private getSystemCapabilities(): string[] {
    const capabilities: string[] = ['terminal', 'file_system'];
    
    if (this.platform === 'darwin') {
      capabilities.push('applescript', 'open_command');
    }
    
    return capabilities;
  }

  /**
   * Generate execution plan with options for a task
   */
  public async generateExecutionPlan(message: string): Promise<ExecutionPlan | null> {
    const intent = this.detectTaskIntent(message);
    if (!intent) return null;

    const context = await this.buildExecutionContext();
    const options = await this.generateOptionsForIntent(intent, context);

    return {
      taskDescription: message,
      intent,
      options,
      recommendation: this.getRecommendation(intent, options),
      context
    };
  }

  /**
   * Generate action options based on intent
   */
  private async generateOptionsForIntent(intent: TaskIntent, context: ExecutionContext): Promise<ActionOption[]> {
    const options: ActionOption[] = [];

    switch (intent.category) {
      case 'create_website':
        options.push(...this.getWebsiteCreationOptions(intent, context));
        break;
      case 'design':
        options.push(...this.getDesignOptions(intent, context));
        break;
      case 'coding':
        options.push(...this.getCodingOptions(intent, context));
        break;
      case 'database':
        options.push(...this.getDatabaseOptions(intent, context));
        break;
      case 'project_management':
        options.push(...this.getProjectManagementOptions(intent, context));
        break;
      default:
        options.push(...this.getGeneralOptions(intent, context));
    }

    return options;
  }

  /**
   * Website creation options
   */
  private getWebsiteCreationOptions(intent: TaskIntent, context: ExecutionContext): ActionOption[] {
    const options: ActionOption[] = [];
    
    // Option 1: Start with Figma design
    const figmaMCP = context.availableMCPs.find(m => m.id.includes('figma'));
    options.push({
      id: 'figma_design',
      title: 'Start with Figma Design',
      description: 'Create a design in Figma first, then generate code from it',
      icon: 'figma',
      type: 'mcp',
      mcpId: 'mcp-server-figma',
      enabled: figmaMCP?.enabled ?? false,
      reason: !figmaMCP?.enabled ? 'Figma MCP is not enabled. Enable it in PowerHub Store.' : undefined,
      steps: [
        'Open Figma and create your design',
        'Use Figma MCP to extract design tokens',
        'Generate code from design'
      ]
    });

    // Option 2: Direct coding with IDE
    const ides = context.installedApps.filter(a => a.type === 'ide');
    if (ides.length > 0) {
      options.push({
        id: 'direct_coding',
        title: 'Start Coding Directly',
        description: `Open your preferred IDE and start building`,
        icon: 'code',
        type: 'workflow',
        enabled: true,
        steps: [
          'Choose your IDE',
          'Create project with framework',
          'Start development server'
        ]
      });
    }

    // Option 3: Use a web platform
    const browserMCP = context.availableMCPs.find(m => m.id.includes('browser'));
    options.push({
      id: 'web_platform',
      title: 'Use Web Platform',
      description: 'Use platforms like CodeSandbox, StackBlitz, or Replit',
      icon: 'globe',
      type: 'workflow',
      enabled: true,
      steps: [
        'Open web-based IDE',
        'Choose template',
        'Start coding in browser'
      ]
    });

    // Option 4: AI-assisted generation
    options.push({
      id: 'ai_generate',
      title: 'AI-Assisted Generation',
      description: 'Let me help you generate the website code',
      icon: 'sparkles',
      type: 'workflow',
      enabled: true,
      steps: [
        'Describe your website requirements',
        'I will generate the code',
        'Review and customize'
      ]
    });

    return options;
  }

  /**
   * Design task options
   */
  private getDesignOptions(intent: TaskIntent, context: ExecutionContext): ActionOption[] {
    const options: ActionOption[] = [];
    
    // Figma
    const figmaMCP = context.availableMCPs.find(m => m.id.includes('figma'));
    const figmaApp = context.installedApps.find(a => a.name.toLowerCase().includes('figma'));
    
    options.push({
      id: 'use_figma',
      title: 'Use Figma',
      description: figmaMCP?.enabled 
        ? 'Design in Figma with AI assistance via MCP'
        : 'Open Figma desktop app',
      icon: 'figma',
      type: figmaMCP?.enabled ? 'mcp' : 'app',
      mcpId: figmaMCP?.enabled ? 'mcp-server-figma' : undefined,
      appPath: figmaApp?.path,
      enabled: figmaMCP?.enabled || !!figmaApp,
      reason: !figmaMCP?.enabled && !figmaApp ? 'Figma not installed. Install the app or enable Figma MCP.' : undefined
    });

    // Other design apps
    const designApps = context.installedApps.filter(a => a.type === 'design' && !a.name.toLowerCase().includes('figma'));
    for (const app of designApps.slice(0, 3)) {
      options.push({
        id: `use_${app.name.toLowerCase().replace(/\s+/g, '_')}`,
        title: `Use ${app.name}`,
        description: `Open ${app.name} for design work`,
        icon: 'palette',
        type: 'app',
        appPath: app.path,
        enabled: true
      });
    }

    // Web-based design
    options.push({
      id: 'web_design',
      title: 'Use Web-Based Design Tool',
      description: 'Use Canva, Figma Web, or other online tools',
      icon: 'globe',
      type: 'workflow',
      enabled: true
    });

    return options;
  }

  /**
   * Coding task options
   */
  private getCodingOptions(intent: TaskIntent, context: ExecutionContext): ActionOption[] {
    const options: ActionOption[] = [];
    const ides = context.installedApps.filter(a => a.type === 'ide');

    // List available IDEs
    for (const ide of ides.slice(0, 5)) {
      options.push({
        id: `open_${ide.name.toLowerCase().replace(/\s+/g, '_')}`,
        title: `Open ${ide.name}`,
        description: `Launch ${ide.name} IDE`,
        icon: 'code',
        type: 'app',
        appPath: ide.path,
        enabled: true
      });
    }

    // Terminal option
    options.push({
      id: 'use_terminal',
      title: 'Use Terminal',
      description: 'Execute commands directly in terminal',
      icon: 'terminal',
      type: 'command',
      enabled: true
    });

    return options;
  }

  /**
   * Database task options
   */
  private getDatabaseOptions(intent: TaskIntent, context: ExecutionContext): ActionOption[] {
    const options: ActionOption[] = [];
    
    // Supabase MCP
    const supabaseMCP = context.availableMCPs.find(m => m.id.includes('supabase'));
    options.push({
      id: 'use_supabase',
      title: 'Use Supabase',
      description: supabaseMCP?.enabled 
        ? 'Create and manage Supabase database with AI assistance'
        : 'Enable Supabase MCP for database management',
      icon: 'database',
      type: 'mcp',
      mcpId: 'mcp-server-supabase',
      enabled: supabaseMCP?.enabled ?? false,
      reason: !supabaseMCP?.enabled ? 'Supabase MCP is not enabled. Enable it in PowerHub Store.' : undefined
    });

    // Database GUI apps
    const dbApps = context.installedApps.filter(a => a.type === 'database');
    for (const app of dbApps) {
      options.push({
        id: `use_${app.name.toLowerCase().replace(/\s+/g, '_')}`,
        title: `Use ${app.name}`,
        description: `Open ${app.name} for database management`,
        icon: 'database',
        type: 'app',
        appPath: app.path,
        enabled: true
      });
    }

    return options;
  }

  /**
   * Project management options
   */
  private getProjectManagementOptions(intent: TaskIntent, context: ExecutionContext): ActionOption[] {
    const options: ActionOption[] = [];
    
    // Notion MCP
    const notionMCP = context.availableMCPs.find(m => m.id.includes('notion'));
    options.push({
      id: 'use_notion',
      title: 'Use Notion',
      description: notionMCP?.enabled 
        ? 'Manage tasks and docs in Notion with AI'
        : 'Enable Notion MCP for task management',
      icon: 'notion',
      type: 'mcp',
      mcpId: 'mcp-server-notion',
      enabled: notionMCP?.enabled ?? false,
      reason: !notionMCP?.enabled ? 'Notion MCP is not enabled. Enable it in PowerHub Store.' : undefined
    });

    // Linear MCP
    const linearMCP = context.availableMCPs.find(m => m.id.includes('linear'));
    if (linearMCP) {
      options.push({
        id: 'use_linear',
        title: 'Use Linear',
        description: linearMCP.enabled 
          ? 'Manage issues in Linear with AI'
          : 'Enable Linear MCP for issue tracking',
        icon: 'linear',
        type: 'mcp',
        mcpId: 'mcp-server-linear',
        enabled: linearMCP.enabled,
        reason: !linearMCP.enabled ? 'Linear MCP is not enabled.' : undefined
      });
    }

    return options;
  }

  /**
   * General options
   */
  private getGeneralOptions(intent: TaskIntent, context: ExecutionContext): ActionOption[] {
    return [
      {
        id: 'terminal_execute',
        title: 'Execute via Terminal',
        description: 'Run commands directly on your system',
        icon: 'terminal',
        type: 'command',
        enabled: true
      },
      {
        id: 'ai_assist',
        title: 'AI Assistance',
        description: 'Let me help you with this task',
        icon: 'sparkles',
        type: 'workflow',
        enabled: true
      }
    ];
  }

  /**
   * Get recommendation based on intent and options
   */
  private getRecommendation(intent: TaskIntent, options: ActionOption[]): string {
    const enabledOptions = options.filter(o => o.enabled);
    
    if (enabledOptions.length === 0) {
      return 'No tools available for this task. Consider enabling relevant MCPs in PowerHub Store.';
    }

    // Find best option based on category
    switch (intent.category) {
      case 'create_website':
        const figmaOption = enabledOptions.find(o => o.id === 'figma_design');
        if (figmaOption) {
          return 'I recommend starting with a Figma design to plan your website layout, then generating code from it.';
        }
        return 'I recommend starting with direct coding in your preferred IDE.';
      
      case 'design':
        return 'For design work, Figma is highly recommended for its collaboration features and AI integration.';
      
      case 'database':
        const supabaseOption = enabledOptions.find(o => o.id === 'use_supabase');
        if (supabaseOption) {
          return 'Supabase is recommended for its ease of use and built-in authentication.';
        }
        return 'Consider enabling Supabase MCP for seamless database management.';
      
      default:
        return `I found ${enabledOptions.length} options for this task. Choose the one that best fits your workflow.`;
    }
  }

  /**
   * Execute an action option
   */
  public async executeAction(option: ActionOption): Promise<{ success: boolean; message: string; data?: any }> {
    try {
      switch (option.type) {
        case 'app':
          if (option.appPath) {
            await this.openApp(option.appPath);
            return { success: true, message: `Opened ${option.title}` };
          }
          return { success: false, message: 'App path not specified' };
        
        case 'mcp':
          // MCP actions are handled by the chat system
          return { 
            success: true, 
            message: `Using ${option.title} MCP`,
            data: { mcpId: option.mcpId }
          };
        
        case 'command':
          if (option.command) {
            const result = await execAsync(option.command);
            return { success: true, message: 'Command executed', data: result };
          }
          return { success: true, message: 'Ready for terminal commands' };
        
        case 'workflow':
          return { 
            success: true, 
            message: `Starting workflow: ${option.title}`,
            data: { steps: option.steps }
          };
        
        default:
          return { success: false, message: 'Unknown action type' };
      }
    } catch (error) {
      return { 
        success: false, 
        message: `Failed to execute: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Open an application
   */
  public async openApp(appPath: string): Promise<void> {
    if (this.platform === 'darwin') {
      await execAsync(`open "${appPath}"`);
    } else if (this.platform === 'win32') {
      await execAsync(`start "" "${appPath}"`);
    } else {
      await execAsync(`xdg-open "${appPath}"`);
    }
  }

  /**
   * Open app by name (searches installed apps)
   */
  public async openAppByName(appName: string): Promise<{ success: boolean; message: string }> {
    const apps = await this.getInstalledApps();
    const lowerName = appName.toLowerCase();
    
    // Find by exact name or alias
    let app = apps.find(a => a.name.toLowerCase() === lowerName);
    
    if (!app) {
      // Search by alias
      for (const [knownName, { aliases }] of Object.entries(KNOWN_APPS)) {
        if (aliases.some(alias => lowerName.includes(alias))) {
          app = apps.find(a => a.name.toLowerCase().includes(knownName.toLowerCase()));
          if (app) break;
        }
      }
    }
    
    if (!app) {
      // Fuzzy search
      app = apps.find(a => a.name.toLowerCase().includes(lowerName) || lowerName.includes(a.name.toLowerCase()));
    }
    
    if (app) {
      await this.openApp(app.path);
      return { success: true, message: `Opened ${app.name}` };
    }
    
    return { success: false, message: `Could not find app: ${appName}` };
  }

  /**
   * Get apps by type
   */
  public async getAppsByType(type: InstalledApp['type']): Promise<InstalledApp[]> {
    const apps = await this.getInstalledApps();
    return apps.filter(a => a.type === type);
  }

  /**
   * Check if an MCP is available and enabled
   */
  public isMCPAvailable(mcpId: string): { available: boolean; enabled: boolean; message: string } {
    const mcps = this.getMCPStatus();
    const mcp = mcps.find(m => m.id.includes(mcpId) || m.name.toLowerCase().includes(mcpId.toLowerCase()));
    
    if (!mcp) {
      return { available: false, enabled: false, message: `${mcpId} MCP is not installed. Install it from PowerHub Store.` };
    }
    
    if (!mcp.enabled) {
      return { available: true, enabled: false, message: `${mcp.name} MCP is disabled. Enable it in PowerHub Store to use this feature.` };
    }
    
    return { available: true, enabled: true, message: `${mcp.name} MCP is ready to use.` };
  }
}

// Singleton instance
export const executionAgent = new ExecutionAgent();
