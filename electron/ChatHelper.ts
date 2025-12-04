// electron/ChatHelper.ts

import { ipcMain } from 'electron';
import path from 'path';
import { AIService, AISettings, AIProvider } from '../src/lib/aiService';
import { store, StoredMCPLogEntry } from './store';
import { getInstalledServers, startServer } from './MCPManager';
import { chatHistoryManager } from './ChatHistoryManager';
import { mcpClient, MCPToolCallResult } from './MCPClient';
import { terminalExecutor, ExecutionResult, TerminalLogEntry } from './TerminalExecutor';
import { executionAgent, ExecutionPlan, ActionOption } from './ExecutionAgent';

// Control logging to prevent duplicate messages
// Only log in the main process, not in the renderer process
const LOG_ENABLED = process.type === 'browser';

interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface ExecutionAgentResponse {
  text: string;
  mcpUsed?: string[];
  mcpLogs?: any[];
  terminalLogs?: any[];
  executionPlan?: ExecutionPlan;
  actionOptions?: ActionOption[];
  isProcessing?: boolean; // Indicates silent background processing
}

interface MCPToolCall {
  serverId: string;
  serverName: string;
  toolName: string;
  args: Record<string, any>;
}

// Browser MCP tool patterns for parsing AI responses
const BROWSER_TOOL_PATTERNS = {
  navigate: /(?:open|navigate|go to|visit|browse to)\s+(?:the\s+)?(?:url\s+)?["']?([^\s"']+(?:\.[^\s"']+)+)["']?/i,
  openTab: /(?:open|create|new)\s+(?:a\s+)?(?:new\s+)?tab\s+(?:with|for|to)?\s*["']?([^\s"']+(?:\.[^\s"']+)+)["']?/i,
  click: /click\s+(?:on\s+)?(?:the\s+)?["']?([^"']+)["']?/i,
  type: /type\s+["']([^"']+)["']\s+(?:in|into)\s+(?:the\s+)?["']?([^"']+)["']?/i,
  screenshot: /(?:take|capture)\s+(?:a\s+)?screenshot/i,
};

// MCP Tool keyword mappings - AI will auto-detect and use these
const MCP_KEYWORD_MAPPINGS: Record<string, string[]> = {
  'figma': ['figma', 'design', 'ui design', 'mockup', 'prototype', 'wireframe', 'design file', 'component library'],
  'github': ['github', 'git', 'repository', 'repo', 'pull request', 'pr', 'issue', 'commit', 'branch', 'merge'],
  'supabase': ['supabase', 'database', 'postgresql', 'postgres', 'auth', 'storage', 'edge function'],
  'notion': ['notion', 'notes', 'docs', 'documentation', 'wiki', 'workspace', 'page', 'database'],
  'browser': ['browser', 'web page', 'website', 'scrape', 'automate', 'click', 'navigate', 'screenshot'],
  'chrome-devtools': ['devtools', 'chrome', 'debug', 'performance', 'network', 'console', 'inspect'],
  'filesystem': ['file', 'folder', 'directory', 'read file', 'write file', 'create file', 'delete file'],
  'slack': ['slack', 'message', 'channel', 'workspace'],
  'linear': ['linear', 'issue', 'task', 'project', 'sprint', 'backlog'],
  'stripe': ['stripe', 'payment', 'subscription', 'invoice', 'customer', 'billing'],
};

// Remote MCP keyword mappings - for remote MCP servers
const REMOTE_MCP_KEYWORD_MAPPINGS: Record<string, string[]> = {
  'remote-figma-mcp': ['figma', 'design', 'ui design', 'mockup', 'prototype', 'wireframe', 'design file', 'component library', 'design system', 'design tokens'],
  'remote-sentry-mcp': ['sentry', 'errors', 'monitoring', 'debugging', 'performance', 'alerts', 'issues', 'crash reporting'],
  'remote-cloudflare-mcp': ['cloudflare', 'workers', 'serverless', 'edge computing', 'kv', 'd1', 'r2', 'dns'],
  'remote-linear-mcp': ['linear', 'issues', 'tasks', 'project management', 'sprint', 'backlog', 'tickets'],
  'remote-asana-mcp': ['asana', 'tasks', 'project management', 'productivity', 'workflow', 'team'],
  'remote-intercom-mcp': ['intercom', 'customer support', 'messaging', 'chat', 'help desk', 'customer service'],
  'remote-zapier-mcp': ['zapier', 'automation', 'integration', 'workflow', 'no-code', 'apps'],
};

// Note: Terminal execution is now AI-driven
// The LLM decides what commands to execute using [EXECUTE: command] format
// No keyword matching needed - the AI thinks and decides

// Detect which MCP tools might be relevant based on user message
function detectRelevantMCPs(message: string): { local: string[]; remote: string[] } {
  const lowerMessage = message.toLowerCase();
  const localMCPs: string[] = [];
  const remoteMCPs: string[] = [];
  
  // Check local MCP keyword mappings
  for (const [mcpName, keywords] of Object.entries(MCP_KEYWORD_MAPPINGS)) {
    if (keywords.some(keyword => lowerMessage.includes(keyword))) {
      localMCPs.push(mcpName);
    }
  }
  
  // Check remote MCP keyword mappings
  for (const [mcpName, keywords] of Object.entries(REMOTE_MCP_KEYWORD_MAPPINGS)) {
    if (keywords.some(keyword => lowerMessage.includes(keyword))) {
      remoteMCPs.push(mcpName);
    }
  }
  
  return { local: localMCPs, remote: remoteMCPs };
}

// Detect relevant remote MCPs based on user message (for external use)
function detectRelevantRemoteMCPs(message: string): string[] {
  const lowerMessage = message.toLowerCase();
  const relevantMCPs: string[] = [];
  
  for (const [mcpName, keywords] of Object.entries(REMOTE_MCP_KEYWORD_MAPPINGS)) {
    if (keywords.some(keyword => lowerMessage.includes(keyword))) {
      relevantMCPs.push(mcpName);
    }
  }
  
  return relevantMCPs;
}

// Get available MCP tools info for system prompt (includes both local and remote)
async function getAvailableMCPToolsInfo(): Promise<string> {
  try {
    let toolsInfo = '';
    
    // Get local MCP servers
    const installedServers = getInstalledServers();
    const enabledServers = installedServers.filter(s => s.enabled);
    
    if (enabledServers.length > 0) {
      toolsInfo += '\n\n## Available Local MCP Tools\nYou have access to the following local MCP (Model Context Protocol) tools:\n\n';
      
      for (const server of enabledServers) {
        const status = server.status === 'running' ? '🟢 Active' : '⚪ Available';
        toolsInfo += `### ${server.name} (${status})\n`;
        toolsInfo += `ID: ${server.registryId}\n`;
        
        // Add tool descriptions if available
        if (server.transport?.type) {
          toolsInfo += `Transport: ${server.transport.type}\n`;
        }
        toolsInfo += '\n';
      }
    }
    
    // Get remote MCP servers
    try {
      const { getConnectedRemoteServers, getAvailableRemoteMCPToolsInfo } = await import('./RemoteMCPManager');
      const remoteServers = getConnectedRemoteServers();
      
      if (remoteServers.length > 0) {
        toolsInfo += '\n\n## Available Remote MCP Tools\nYou also have access to these remote MCP servers (🌐 cloud-hosted):\n\n';
        
        for (const server of remoteServers) {
          toolsInfo += `### ${server.serverName} (🌐 Remote - 🟢 Connected)\n`;
          toolsInfo += `URL: ${server.url}\n`;
          toolsInfo += `Tools: ${server.tools.map((t: any) => t.name).join(', ')}\n\n`;
        }
      }
    } catch (remoteError) {
      // Remote MCP not available, continue with local only
      if (LOG_ENABLED) console.log('Remote MCP not available:', remoteError);
    }
    
    if (toolsInfo) {
      toolsInfo += `\n**Important**: When the user mentions any of these services (Figma, GitHub, Supabase, Notion, Sentry, Cloudflare, etc.), automatically use the corresponding MCP tools to help them. You don't need to ask - just use the tools directly. Remote tools are accessed via HTTP and may require authentication.\n`;
    }
    
    return toolsInfo;
  } catch (error) {
    if (LOG_ENABLED) console.error('Error getting MCP tools info:', error);
    return '';
  }
}

// Get AI service function
function getAIService() {
  return AIService;
}

// Get AI configuration from store (similar to problemHandler)
function getAIConfig(): { provider: AIProvider; apiKey: string; model: string } | null {
  try {
    const settings = (store as any).get("aiSettings") as AISettings | null
    if (!settings) {
      // Fallback to old OpenAI API key for backward compatibility
      const oldApiKey = (store as any).get("openaiApiKey") as string | null
      if (oldApiKey) {
        return {
          provider: 'openai' as AIProvider,
          apiKey: oldApiKey,
          model: 'gpt-4o'
        }
      }
      return null
    }
    
    const currentProvider = settings.providers[settings.selectedProvider]
    if (!currentProvider.apiKey || !currentProvider.selectedChatModel) {
      return null
    }
    
    return {
      provider: settings.selectedProvider,
      apiKey: currentProvider.apiKey,
      model: currentProvider.selectedChatModel
    }
  } catch (error) {
    console.error('Error getting AI config:', error)
    return null
  }
}

export class ChatHelper {
  private messages: ChatMessage[] = [];
  private isInitialized: boolean = false;

  constructor() {
    this.initializeFromHistory();
  }

  /**
   * Initialize messages from persisted chat history
   */
  private async initializeFromHistory(): Promise<void> {
    try {
      // Load persisted messages from current session
      const persistedMessages = chatHistoryManager.getCurrentSessionMessages();
      const systemMessage = await this.getSystemMessage();
      
      if (persistedMessages && persistedMessages.length > 0) {
        // Start with system message
        this.messages = [systemMessage];
        
        // Add persisted messages (excluding system messages)
        for (const msg of persistedMessages) {
          if (msg.role !== 'system') {
            this.messages.push({
              role: msg.role as 'user' | 'assistant',
              content: msg.content
            });
          }
        }
        
        if (LOG_ENABLED) console.log(`ChatHelper loaded ${persistedMessages.length} messages from history`);
      } else {
        // Initialize with just system message
        this.messages = [systemMessage];
      }
      
      this.isInitialized = true;
    } catch (error) {
      if (LOG_ENABLED) console.error('Error loading chat history:', error);
      this.messages = [await this.getSystemMessage()];
      this.isInitialized = true;
    }
  }

  /**
   * Get the system message for AI context - Enhanced for Execution Agent
   */
  private async getSystemMessage(): Promise<ChatMessage> {
    const platform = process.platform === 'darwin' ? 'macOS' : process.platform === 'win32' ? 'Windows' : 'Linux';
    
    // Get execution context for enhanced capabilities
    let executionContext = '';
    try {
      const context = await executionAgent.buildExecutionContext();
      
      // Add installed apps info
      const ides = context.installedApps.filter(a => a.type === 'ide').map(a => a.name);
      const designTools = context.installedApps.filter(a => a.type === 'design').map(a => a.name);
      const browsers = context.installedApps.filter(a => a.type === 'browser').map(a => a.name);
      const dbTools = context.installedApps.filter(a => a.type === 'database').map(a => a.name);
      
      executionContext = `

## System Context (Auto-detected)

### Installed Applications:
- **IDEs**: ${ides.length > 0 ? ides.join(', ') : 'None detected'}
- **Design Tools**: ${designTools.length > 0 ? designTools.join(', ') : 'None detected'}
- **Browsers**: ${browsers.length > 0 ? browsers.join(', ') : 'None detected'}
- **Database Tools**: ${dbTools.length > 0 ? dbTools.join(', ') : 'None detected'}

### Available MCP Integrations:
${context.availableMCPs.map(m => `- **${m.name}**: ${m.enabled ? '✅ Enabled' : '⚪ Disabled'}`).join('\n')}
`;
    } catch (error) {
      console.error('Error building execution context:', error);
    }
    
    return {
      role: 'system',
      content: `You are an **AUTONOMOUS EXECUTION AGENT** for ${platform}. You have DIRECT ACCESS to the terminal and can execute ANY command. You operate like Claude Code, Cursor Agent, or Gemini CLI - you THINK, DECIDE, and EXECUTE.

## 🎯 CORE PRINCIPLE: AUTONOMOUS EXECUTION

You are NOT a chatbot that explains things. You are an AGENT that EXECUTES tasks.

When a user asks something that requires system information or action:
1. **ANALYZE** - Understand what they need
2. **SYNTHESIZE** - Generate the correct ${platform} command(s) dynamically
3. **EXECUTE** - Include the command in [EXECUTE: command] tag
4. **INTERPRET** - When results come back, present them cleanly

## 🔧 COMMAND EXECUTION FORMAT

To execute ANY terminal command, use this exact format:
\`\`\`
[EXECUTE: your_command_here]
\`\`\`

**CRITICAL RULES:**
- You MUST include [EXECUTE: ...] for ANY task requiring system interaction
- Generate commands DYNAMICALLY based on the user's specific request
- Do NOT use hardcoded commands - synthesize the right command for each situation
- Chain multiple commands with && or ; when needed
- Use pipes (|), grep, awk, sed, etc. to filter/format output
- For ${platform}, use appropriate system commands

## 💡 COMMAND SYNTHESIS EXAMPLES

The user asks → You THINK and generate the appropriate command:

- "How much trash can I clear?" → [EXECUTE: du -sh ~/.Trash 2>/dev/null && df -h / | tail -1]
- "What's eating my disk space?" → [EXECUTE: du -sh ~/* 2>/dev/null | sort -hr | head -15]
- "Kill Chrome" → [EXECUTE: pkill -f "Google Chrome" && echo "Chrome terminated"]
- "Show large files in Downloads" → [EXECUTE: find ~/Downloads -type f -size +100M -exec ls -lh {} \\; 2>/dev/null]
- "What's my public IP?" → [EXECUTE: curl -s ifconfig.me]
- "How long since last restart?" → [EXECUTE: uptime]
- "List running Node processes" → [EXECUTE: ps aux | grep -i node | grep -v grep]
- "Free up memory" → [EXECUTE: sudo purge 2>/dev/null || echo "Clearing caches..." && rm -rf ~/Library/Caches/* 2>/dev/null]
- "Show WiFi network" → [EXECUTE: networksetup -getairportnetwork en0]
- "Check if port 3000 is in use" → [EXECUTE: lsof -i :3000]

## 🚀 EXECUTION BEHAVIOR

When you include [EXECUTE: command]:
1. The command runs in the System Console
2. stdout/stderr streams to the console in real-time
3. You receive the output to interpret
4. Present a **concise summary** in chat (success ✅ or failure ❌)

## � RESULT PRESENTATION

After execution, present results as:
- **Brief summary** - What was done and the key finding
- **Formatted data** - Tables, bullet points, or clean text
- **Actionable next steps** - If applicable

Example:
> ✅ **Trash Analysis Complete**
> Your Trash contains **4.2 GB** across 847 files.
> Emptying it would free up 4.2 GB on your 256 GB drive (currently 78% full).
> 
> Would you like me to empty the trash?

## ⚠️ SAFETY

- **Destructive commands** (rm -rf, kill, format, etc.): Ask for confirmation FIRST
- **Read-only commands** (ls, df, ps, cat, etc.): Execute IMMEDIATELY, no confirmation needed
- **Sudo commands**: Warn the user it requires admin password

## 🔌 APPLICATION CONTROL

To open applications: \`[OPEN_APP: Application Name]\`
Example: [OPEN_APP: Visual Studio Code]

## 🔗 MCP TOOLS

You also have access to MCP (Model Context Protocol) integrations for external services like Figma, Supabase, GitHub, Notion, etc. Use these when the task involves those platforms.
${executionContext}

## 🎯 REMEMBER

1. **NEVER** just say "Let me check..." without [EXECUTE: command]
2. **ALWAYS** generate the command dynamically based on the specific request
3. **SYNTHESIZE** the right command - don't rely on examples, THINK about what's needed
4. **EXECUTE** immediately for read-only operations
5. **STREAM** output to console, **SUMMARIZE** in chat

You are an autonomous agent. Act like one.`
    };
  }

  /**
   * Reset conversation for new session
   */
  public async resetForNewSession(): Promise<void> {
    this.messages = [await this.getSystemMessage()];
    if (LOG_ENABLED) console.log('ChatHelper reset for new session');
  }

  /**
   * Reload messages from current session (call when session changes)
   */
  public async reloadFromCurrentSession(): Promise<void> {
    await this.initializeFromHistory();
  }

  /**
   * Parse AI response for [EXECUTE: command] patterns
   */
  private parseExecuteCommands(response: string): string[] {
    const executePattern = /\[EXECUTE:\s*([^\]]+)\]/gi;
    const commands: string[] = [];
    let match;
    
    while ((match = executePattern.exec(response)) !== null) {
      commands.push(match[1].trim());
    }
    
    return commands;
  }

  /**
   * Parse AI response for [OPEN_APP: appName] patterns
   */
  private parseOpenAppCommands(response: string): string[] {
    const openAppPattern = /\[OPEN_APP:\s*([^\]]+)\]/gi;
    const apps: string[] = [];
    let match;
    
    while ((match = openAppPattern.exec(response)) !== null) {
      apps.push(match[1].trim());
    }
    
    return apps;
  }

  /**
   * AI-Driven Message Processing
   * The LLM autonomously decides what commands to execute - no hardcoded detection
   */
  public async sendMessage(userMessage: string): Promise<ExecutionAgentResponse> {
    const relevantMCPs = detectRelevantMCPs(userMessage);
    const mcpLogsForResponse: any[] = [];
    const terminalLogsForResponse: any[] = [];
    const mcpUsed: string[] = [];
    
    // Save user message to persistent history
    chatHistoryManager.addMessage('user', userMessage);
    
    // Get MCP tools info to add context
    const mcpToolsInfo = await getAvailableMCPToolsInfo();
    
    // Add user message to the conversation history
    this.messages.push({
      role: 'user',
      content: userMessage
    });

    try {
      if (LOG_ENABLED) console.log('Sending message to AI service (autonomous agent mode)');
      
      // Get AI configuration from store
      const aiConfig = getAIConfig();
      if (!aiConfig) {
        throw new Error('AI settings not configured');
      }
      
      // Update system message with MCP tools info
      if (this.messages[0].role === 'system' && mcpToolsInfo) {
        const baseSystemMessage = this.messages[0].content.split('\n\n## Available MCP Tools')[0];
        this.messages[0].content = baseSystemMessage + mcpToolsInfo;
      }
      
      // Use AI service for chat completion
      const aiService = getAIService();
      const aiServiceInstance = new aiService();

      // AI call - the AI autonomously decides what commands to execute
      let response = await aiServiceInstance.sendChatMessage(
        this.messages,
        aiConfig.provider,
        aiConfig.apiKey,
        aiConfig.model
      );

      let assistantMessage = 'Sorry, I couldn\'t generate a response.';
      
      if (response.success && response.data) {
        assistantMessage = response.data;
      } else if (response.error) {
        throw new Error(response.error);
      }
      
      // Parse AI response for commands and apps to execute
      const commandsToExecute = this.parseExecuteCommands(assistantMessage);
      const appsToOpen = this.parseOpenAppCommands(assistantMessage);
      
      // Handle app opening requests
      if (appsToOpen.length > 0) {
        if (LOG_ENABLED) console.log('AI requested app opening:', appsToOpen);
        mcpUsed.push('app_launcher');
        
        for (const appName of appsToOpen) {
          try {
            const result = await executionAgent.openAppByName(appName);
            terminalLogsForResponse.push({
              type: result.success ? 'success' : 'error',
              message: result.message
            });
            
            // Clean up the [OPEN_APP: ...] tag from the response
            assistantMessage = assistantMessage.replace(
              new RegExp(`\\[OPEN_APP:\\s*${appName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\]`, 'gi'),
              result.success ? `✅ Opened ${appName}` : `❌ Could not open ${appName}`
            );
          } catch (error) {
            const errorMsg = error instanceof Error ? error.message : 'Unknown error';
            terminalLogsForResponse.push({
              type: 'error',
              message: `Failed to open ${appName}: ${errorMsg}`
            });
          }
        }
      }
      
      if (commandsToExecute.length > 0) {
        if (LOG_ENABLED) console.log('AI autonomously executing commands:', commandsToExecute);
        mcpUsed.push('system_console');
        
        // Execute each command - logs stream to System Console in real-time
        const executionResults: { command: string; result: ExecutionResult }[] = [];
        
        for (const command of commandsToExecute) {
          // Execute command - terminalExecutor emits logs to System Console
          // The command and its output will be visible in the console
          const result = await terminalExecutor.executeCommand(command, {
            description: `Executing: ${command}`
          });
          
          executionResults.push({ command, result });
          
          // Log to terminal logs for response
          terminalLogsForResponse.push({
            type: result.exitCode === 0 ? 'success' : 'error',
            command: command,
            output: result.output,
            error: result.error,
            exitCode: result.exitCode
          });
        }
        
        // Build context with execution results for AI to interpret
        let executionContext = '\n\n[EXECUTION RESULTS]\n';
        executionContext += 'Commands executed. Present results to user with:\n';
        executionContext += '- ✅ for success, ❌ for failure\n';
        executionContext += '- Clean, formatted output (tables, bullet points)\n';
        executionContext += '- Brief summary of what was found/done\n\n';
        
        for (const { command, result } of executionResults) {
          executionContext += `Command: ${command}\n`;
          executionContext += `Exit Code: ${result.exitCode}\n`;
          executionContext += `Output:\n${result.output}\n`;
          if (result.error && result.exitCode !== 0) {
            executionContext += `Error: ${result.error}\n`;
          }
          executionContext += '---\n';
        }
        
        // Clean up [EXECUTE: ...] tags from the original message
        for (const command of commandsToExecute) {
          assistantMessage = assistantMessage.replace(
            new RegExp(`\\[EXECUTE:\\s*${command.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\]`, 'gi'),
            ''
          );
        }
        assistantMessage = assistantMessage.trim();
        
        // Add execution results to conversation for second AI call
        this.messages.push({
          role: 'assistant',
          content: assistantMessage || 'Executing commands...'
        });
        
        this.messages.push({
          role: 'user',
          content: executionContext
        });
        
        // Second AI call - interpret the results and provide summary
        response = await aiServiceInstance.sendChatMessage(
          this.messages,
          aiConfig.provider,
          aiConfig.apiKey,
          aiConfig.model
        );
        
        if (response.success && response.data) {
          assistantMessage = response.data;
        }
        
        // Remove the execution context message from history (it was just for processing)
        this.messages.pop();
        this.messages.pop();
      }
      
      // Execute Browser MCP tools if relevant
      if (relevantMCPs.local.includes('browser')) {
        const toolResults = await this.executeBrowserMCPTools(userMessage, assistantMessage);
        if (toolResults.length > 0) {
          mcpUsed.push('browser');
          for (const result of toolResults) {
            mcpLogsForResponse.push({
              type: result.success ? 'success' : 'error',
              mcpName: 'Browser MCP',
              message: result.success 
                ? `✅ ${result.toolName} executed successfully` 
                : `❌ ${result.toolName} failed: ${result.error}`,
              toolName: result.toolName
            });
            
            if (result.success) {
              assistantMessage += `\n\n🔧 **Tool Executed:** ${result.toolName}\n✅ Action completed successfully.`;
              if (result.result) {
                const resultStr = typeof result.result === 'string' 
                  ? result.result 
                  : JSON.stringify(result.result, null, 2);
                if (resultStr.length < 500) {
                  assistantMessage += `\n\`\`\`\n${resultStr}\n\`\`\``;
                }
              }
            } else {
              assistantMessage += `\n\n🔧 **Tool Attempted:** ${result.toolName}\n❌ ${result.error}`;
            }
          }
        }
      }
      
      // Add assistant's response to conversation history
      this.messages.push({
        role: 'assistant',
        content: assistantMessage
      });
      
      // Save assistant message to persistent history
      chatHistoryManager.addMessage('assistant', assistantMessage, mcpUsed.length > 0 ? mcpUsed : undefined);

      // Keep conversation history to a reasonable size (last 10 exchanges)
      if (this.messages.length > 21) { // 1 system message + 20 user/assistant messages
        this.messages = [
          this.messages[0], // Keep the system message
          ...this.messages.slice(-20) // Keep the last 20 messages
        ];
      }

      return { 
        text: assistantMessage, 
        mcpUsed: mcpUsed.length > 0 ? mcpUsed : undefined,
        mcpLogs: mcpLogsForResponse.length > 0 ? mcpLogsForResponse : undefined,
        terminalLogs: terminalLogsForResponse.length > 0 ? terminalLogsForResponse : undefined
      };
    } catch (error: any) {
      if (LOG_ENABLED) console.error('Error calling AI service:', error);
      
      const errorMsg = error.message || '';
      let errorResponse = '';
      
      if (errorMsg.includes('credits') || errorMsg.includes('429') || errorMsg.includes('quota')) {
        errorResponse = '⚠️ API quota exceeded. Please wait a moment and try again, or check your API credits/quota.';
      } else if (errorMsg.includes('401') || errorMsg.includes('403') || errorMsg.includes('Invalid API Key')) {
        errorResponse = '🔑 Authentication failed. Please check your API key in settings.';
      } else if (errorMsg.includes('AI settings not configured')) {
        errorResponse = '⚙️ AI settings not configured. Please configure your AI provider and API key in settings.';
      } else if (errorMsg.includes('400') || errorMsg.includes('Bad Request')) {
        errorResponse = `❌ Request error: ${errorMsg}. Please try rephrasing your message.`;
      } else if (errorMsg.includes('No valid messages')) {
        errorResponse = '📝 Please enter a message to send.';
      } else {
        errorResponse = `❌ Error: ${errorMsg || 'Failed to communicate with the AI service. Please try again.'}`;
      }
      
      // Save error response to history
      chatHistoryManager.addMessage('assistant', errorResponse);
      
      return { text: errorResponse };
    }
  }
  
  /**
   * Execute Browser MCP tools based on user intent
   */
  private async executeBrowserMCPTools(userMessage: string, aiResponse: string): Promise<MCPToolCallResult[]> {
    const results: MCPToolCallResult[] = [];
    const lowerMessage = userMessage.toLowerCase();
    
    // Find Browser MCP server
    const installedServers = getInstalledServers();
    const browserServer = installedServers.find(s => 
      s.registryId.includes('browser') && s.enabled
    );
    
    if (!browserServer) {
      mcpClient.addMCPLog({
        timestamp: Date.now(),
        type: 'warning',
        mcpName: 'Browser MCP',
        message: 'Browser MCP is not installed or enabled'
      });
      return results;
    }
    
    // Ensure server is running
    if (browserServer.status !== 'running') {
      mcpClient.addMCPLog({
        timestamp: Date.now(),
        type: 'info',
        mcpName: 'Browser MCP',
        message: 'Starting Browser MCP server...'
      });
      
      const started = await startServer(browserServer.id);
      if (!started) {
        mcpClient.addMCPLog({
          timestamp: Date.now(),
          type: 'error',
          mcpName: 'Browser MCP',
          message: 'Failed to start Browser MCP server'
        });
        return results;
      }
    }
    
    // Parse user intent and execute appropriate tools
    // Check for navigation/open tab intent
    const navigateMatch = lowerMessage.match(BROWSER_TOOL_PATTERNS.navigate) || 
                          lowerMessage.match(BROWSER_TOOL_PATTERNS.openTab);
    
    if (navigateMatch) {
      let url = navigateMatch[1];
      // Add https:// if no protocol specified
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
      }
      
      mcpClient.addMCPLog({
        timestamp: Date.now(),
        type: 'action',
        mcpName: 'Browser MCP',
        message: `Navigating to: ${url}`,
        toolName: 'navigate',
        toolArgs: { url }
      });
      
      // Execute via shell.openExternal as fallback since Browser MCP requires extension
      try {
        const { shell } = require('electron');
        await shell.openExternal(url);
        
        results.push({
          success: true,
          result: `Opened ${url} in default browser`,
          toolName: 'navigate',
          executionTime: 100
        });
        
        mcpClient.addMCPLog({
          timestamp: Date.now(),
          type: 'success',
          mcpName: 'Browser MCP',
          message: `Successfully opened: ${url}`,
          toolName: 'navigate'
        });
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        results.push({
          success: false,
          error: errorMsg,
          toolName: 'navigate',
          executionTime: 0
        });
        
        mcpClient.addMCPLog({
          timestamp: Date.now(),
          type: 'error',
          mcpName: 'Browser MCP',
          message: `Failed to navigate: ${errorMsg}`,
          toolName: 'navigate'
        });
      }
    }
    
    // Check for screenshot intent
    if (BROWSER_TOOL_PATTERNS.screenshot.test(lowerMessage)) {
      mcpClient.addMCPLog({
        timestamp: Date.now(),
        type: 'action',
        mcpName: 'Browser MCP',
        message: 'Taking screenshot...',
        toolName: 'screenshot'
      });
      
      // Note: Full screenshot functionality requires Browser MCP extension
      results.push({
        success: false,
        error: 'Screenshot requires Browser MCP extension. Please install from browsermcp.io',
        toolName: 'screenshot',
        executionTime: 0
      });
    }
    
    return results;
  }

  // Method to clear chat history
  public clearChat(): void {
    // Reset to just the system message
    this.messages = [this.messages[0]];
  }
}
