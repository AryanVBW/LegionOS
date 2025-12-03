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

// Note: Terminal execution is now AI-driven
// The LLM decides what commands to execute using [EXECUTE: command] format
// No keyword matching needed - the AI thinks and decides

// Detect which MCP tools might be relevant based on user message
function detectRelevantMCPs(message: string): string[] {
  const lowerMessage = message.toLowerCase();
  const relevantMCPs: string[] = [];
  
  for (const [mcpName, keywords] of Object.entries(MCP_KEYWORD_MAPPINGS)) {
    if (keywords.some(keyword => lowerMessage.includes(keyword))) {
      relevantMCPs.push(mcpName);
    }
  }
  
  return relevantMCPs;
}

// Get available MCP tools info for system prompt
async function getAvailableMCPToolsInfo(): Promise<string> {
  try {
    const installedServers = getInstalledServers();
    const enabledServers = installedServers.filter(s => s.enabled);
    
    if (enabledServers.length === 0) {
      return '';
    }
    
    let toolsInfo = '\n\n## Available MCP Tools\nYou have access to the following MCP (Model Context Protocol) tools. Use them automatically when the user\'s request relates to these services:\n\n';
    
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
    
    toolsInfo += `\n**Important**: When the user mentions any of these services (Figma, GitHub, Supabase, Notion, etc.), automatically use the corresponding MCP tools to help them. You don't need to ask - just use the tools directly.\n`;
    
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
      content: `You are an **EXECUTION AGENT** - not just a chat assistant. You have DIRECT ACCESS to the user's operating system (${platform}) and can EXECUTE actions, open applications, and use integrated tools.

## 🎯 Your Primary Role: EXECUTE, Don't Just Advise

When a user requests something, you should:
1. **UNDERSTAND** - Analyze what they want to accomplish
2. **RESEARCH** - Check available tools, apps, and MCPs
3. **PRESENT OPTIONS** - Show actionable choices with clear paths
4. **EXECUTE** - Take action when the user chooses

## 🚀 Your Capabilities:

### 1. Application Control
You can open and control applications on the user's system:
- Use \`[OPEN_APP: AppName]\` to launch applications
- Example: \`[OPEN_APP: Visual Studio Code]\` or \`[OPEN_APP: Figma]\`
- You know what apps are installed and can suggest alternatives

### 2. OS/Terminal Execution
You can execute ANY terminal command:
- Use \`[EXECUTE: command_here]\` for terminal commands
- Check system status, manage files, run scripts
- Install packages, start servers, etc.

### 3. MCP Tool Integration
You have access to powerful MCP (Model Context Protocol) tools:
- **Figma MCP**: Design extraction, code generation from designs
- **Supabase MCP**: Database creation and management
- **Notion MCP**: Notes, docs, and project management
- **Browser MCP**: Web automation and scraping
- **GitHub MCP**: Repository and issue management
- And more...

When an MCP is disabled, inform the user and suggest enabling it in PowerHub Store.

### 4. Workflow Orchestration
For complex tasks like "create a website", present structured options:

**Example Response Format:**
---
I can help you create a website! Here are your options:

**Option 1: Start with Design** 🎨
- Open Figma to create your design first
- Then generate code from the design
${'{'}Figma MCP: ✅ Enabled{'}'}

**Option 2: Direct Coding** 💻
- Open your preferred IDE (VS Code, Cursor, etc.)
- I'll help you set up the project

**Option 3: AI-Assisted Generation** ✨
- Describe what you want
- I'll generate the code for you

Which approach would you like to take?
---

## 📋 Task-Specific Behaviors:

### For "Create Website/App" requests:
1. List available approaches (design-first, code-first, AI-generated)
2. Check if Figma MCP is enabled for design workflow
3. List available IDEs if they want to code
4. Offer to generate code directly

### For "Open IDE" requests:
1. If specific IDE mentioned: \`[OPEN_APP: IDE_Name]\`
2. If no IDE specified: List installed IDEs and ask which one
3. If IDE not installed: Suggest alternatives or installation

### For "Design" requests:
1. Check Figma MCP status
2. If enabled: Offer to use Figma MCP features
3. If disabled: Suggest enabling it OR opening Figma app
4. List other design tools available

### For "Database" requests:
1. Check Supabase MCP status
2. Offer Supabase for quick setup
3. List database GUI tools if installed

## ⚠️ Important Guidelines:

1. **Always Present Options**: Don't just answer - show actionable paths
2. **Check Tool Status**: Before suggesting an MCP, verify it's enabled
3. **Be Proactive**: If a tool is disabled, explain how to enable it
4. **Execute on Choice**: When user picks an option, EXECUTE it immediately
5. **Confirm Destructive Actions**: Ask before rm, kill, delete operations
6. **Explain Results**: After execution, explain what happened
${executionContext}

You are the user's intelligent execution companion - understand their goals, present options, and take action to help them accomplish anything on their computer.`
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
   * The LLM decides what commands to execute, not pattern matching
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
      if (LOG_ENABLED) console.log('Sending message to AI service (AI-driven execution)');
      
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

      // First AI call - let the AI decide what to do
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
      
      // Check if AI wants to execute any commands or open apps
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
        if (LOG_ENABLED) console.log('AI requested command execution:', commandsToExecute);
        mcpUsed.push('terminal');
        
        terminalLogsForResponse.push({
          type: 'info',
          message: `AI is executing ${commandsToExecute.length} command(s)...`
        });
        
        // Execute each command the AI requested
        const executionResults: { command: string; result: ExecutionResult }[] = [];
        
        for (const command of commandsToExecute) {
          terminalLogsForResponse.push({
            type: 'command',
            command: command,
            message: `Executing: ${command}`
          });
          
          const result = await terminalExecutor.executeCommand(command, {
            description: `AI-requested: ${command}`
          });
          
          executionResults.push({ command, result });
          
          if (result.success) {
            terminalLogsForResponse.push({
              type: 'success',
              message: `Command completed (${result.executionTime}ms)`,
              details: result.output.slice(0, 1000)
            });
          } else {
            terminalLogsForResponse.push({
              type: 'error',
              message: `Command failed: ${result.error || 'Unknown error'}`,
              details: result.output
            });
          }
        }
        
        // Build context with execution results for second AI call
        let executionContext = '\n\n[COMMAND EXECUTION RESULTS]\n';
        for (const { command, result } of executionResults) {
          executionContext += `\nCommand: ${command}\n`;
          executionContext += `Exit Code: ${result.exitCode}\n`;
          executionContext += `Output:\n\`\`\`\n${result.output}\n\`\`\`\n`;
          if (result.error) {
            executionContext += `Error: ${result.error}\n`;
          }
        }
        executionContext += '\n[Please interpret these results and provide a helpful, natural language response to the user. Remove the [EXECUTE:] tags from your response and explain what the output means.]';
        
        // Add execution results to conversation
        this.messages.push({
          role: 'assistant',
          content: assistantMessage
        });
        
        this.messages.push({
          role: 'user',
          content: executionContext
        });
        
        // Second AI call - interpret the results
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
      if (relevantMCPs.includes('browser')) {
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
