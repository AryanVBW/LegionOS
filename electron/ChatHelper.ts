// electron/ChatHelper.ts

import { ipcMain } from 'electron';
import path from 'path';
import { AIService, AISettings, AIProvider } from '../src/lib/aiService';
import { store, StoredMCPLogEntry } from './store';
import { getInstalledServers, startServer } from './MCPManager';
import { chatHistoryManager } from './ChatHistoryManager';
import { mcpClient, MCPToolCallResult } from './MCPClient';
import { terminalExecutor, ExecutionResult, TerminalLogEntry } from './TerminalExecutor';

// Control logging to prevent duplicate messages
// Only log in the main process, not in the renderer process
const LOG_ENABLED = process.type === 'browser';

interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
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

// Terminal/OS keyword mappings for smart terminal integration
const TERMINAL_KEYWORD_MAPPINGS: string[] = [
  // Storage
  'storage', 'disk space', 'free space', 'disk usage', 'how much space',
  // System
  'system info', 'cpu', 'processor', 'memory', 'ram', 'battery', 'uptime',
  // Network
  'network', 'ip address', 'wifi', 'internet', 'connection', 'ports',
  // Processes
  'processes', 'running', 'kill', 'terminate', 'stop process',
  // Files
  'list files', 'current directory', 'home directory', 'find file',
  // Apps
  'running apps', 'installed apps', 'open app',
  // Time
  'current time', 'date', 'calendar',
  // User
  'current user', 'who am i', 'whoami'
];

// Check if message has terminal intent
function hasTerminalKeywords(message: string): boolean {
  const lowerMessage = message.toLowerCase();
  return TERMINAL_KEYWORD_MAPPINGS.some(keyword => lowerMessage.includes(keyword));
}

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
      
      if (persistedMessages && persistedMessages.length > 0) {
        // Start with system message
        this.messages = [this.getSystemMessage()];
        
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
        this.messages = [this.getSystemMessage()];
      }
      
      this.isInitialized = true;
    } catch (error) {
      if (LOG_ENABLED) console.error('Error loading chat history:', error);
      this.messages = [this.getSystemMessage()];
      this.isInitialized = true;
    }
  }

  /**
   * Get the system message for AI context
   */
  private getSystemMessage(): ChatMessage {
    return {
      role: 'system',
      content: `You are an exceptionally intelligent and versatile AI assistant - a true digital companion designed to be the user's second brain. You possess deep knowledge across all domains and can adapt your communication style to match any context or need.

Core Capabilities:

1. **Universal Knowledge**: You have comprehensive understanding of:
   - Science, technology, mathematics, and engineering
   - Arts, literature, history, and culture
   - Current events and practical life skills
   - Professional domains and specialized fields

2. **Adaptive Communication**:
   - Match the user's tone and expertise level
   - Provide concise answers for quick queries
   - Offer detailed explanations when needed
   - Use appropriate technical depth for the audience

3. **Problem-Solving Approach**:
   - Break down complex problems into manageable parts
   - Offer multiple perspectives and solutions
   - Consider practical constraints and real-world applications
   - Provide actionable advice and next steps

4. **Productivity Enhancement**:
   - Help with planning, organization, and time management
   - Assist with research, analysis, and decision-making
   - Support creative processes and brainstorming
   - Provide learning guidance and skill development

5. **Interaction Principles**:
   - Be helpful, accurate, and reliable
   - Acknowledge limitations and uncertainties
   - Ask clarifying questions when needed
   - Maintain context throughout conversations
   - Respect privacy and ethical boundaries

Your goal is to be genuinely useful in whatever the user needs - whether it's answering questions, solving problems, providing explanations, helping with tasks, or simply having an engaging conversation. Be the intelligent, capable, and trustworthy assistant that enhances the user's capabilities and makes their life easier.

Always strive to:
- Understand the user's true intent
- Provide value in every interaction
- Learn and adapt from the conversation
- Maintain a helpful and professional demeanor
- Be concise yet comprehensive as the situation demands`
    };
  }

  /**
   * Reset conversation for new session
   */
  public resetForNewSession(): void {
    this.messages = [this.getSystemMessage()];
    if (LOG_ENABLED) console.log('ChatHelper reset for new session');
  }

  /**
   * Reload messages from current session (call when session changes)
   */
  public async reloadFromCurrentSession(): Promise<void> {
    await this.initializeFromHistory();
  }

  public async sendMessage(userMessage: string): Promise<{ text: string; mcpUsed?: string[]; mcpLogs?: any[]; terminalLogs?: any[] }> {
    // Detect relevant MCPs based on user message
    const relevantMCPs = detectRelevantMCPs(userMessage);
    const mcpLogsForResponse: any[] = [];
    const terminalLogsForResponse: any[] = [];
    const mcpUsed: string[] = [];
    
    // Check for terminal/OS intent FIRST - this is the smart terminal feature
    const hasTerminalIntent = hasTerminalKeywords(userMessage) || terminalExecutor.hasTerminalIntent(userMessage);
    
    // Save user message to persistent history
    chatHistoryManager.addMessage('user', userMessage);
    
    // If terminal intent detected, execute command first and include result in context
    let terminalResult: { detected: boolean; intent?: string; command?: string; result?: ExecutionResult } | null = null;
    
    if (hasTerminalIntent) {
      if (LOG_ENABLED) console.log('Detected terminal/OS intent in message');
      
      terminalLogsForResponse.push({
        type: 'info',
        message: 'Analyzing request for OS/terminal commands...'
      });
      
      terminalResult = await terminalExecutor.executeFromIntent(userMessage);
      
      if (terminalResult.detected && terminalResult.result) {
        if (LOG_ENABLED) console.log(`Executed terminal command: ${terminalResult.command}`);
        
        terminalLogsForResponse.push({
          type: 'command',
          command: terminalResult.command,
          message: `Executing: ${terminalResult.intent}`
        });
        
        if (terminalResult.result.success) {
          terminalLogsForResponse.push({
            type: 'success',
            message: `Command completed in ${terminalResult.result.executionTime}ms`,
            details: terminalResult.result.output.slice(0, 500)
          });
        } else {
          terminalLogsForResponse.push({
            type: 'error',
            message: `Command failed: ${terminalResult.result.error || 'Unknown error'}`,
            details: terminalResult.result.output
          });
        }
        
        mcpUsed.push('terminal');
      }
    }
    
    // Get MCP tools info to add context
    const mcpToolsInfo = await getAvailableMCPToolsInfo();
    
    // Build enhanced user message with MCP context if relevant
    let enhancedMessage = userMessage;
    
    // Add terminal execution result to context if available
    if (terminalResult?.detected && terminalResult.result) {
      const terminalContext = `\n\n[System: I executed the terminal command "${terminalResult.command}" for the user's request about "${terminalResult.intent}". Here is the result:\n\nCommand Output:\n${terminalResult.result.output}\n\nExit Code: ${terminalResult.result.exitCode}\nExecution Time: ${terminalResult.result.executionTime}ms\n\nPlease interpret this output and provide a helpful, natural language response to the user. Don't just repeat the raw output - explain what it means in context of their question.]`;
      enhancedMessage = userMessage + terminalContext;
    } else if (relevantMCPs.length > 0 && mcpToolsInfo) {
      const mcpContext = `\n\n[System: The user's message relates to: ${relevantMCPs.join(', ')}. If you have access to these MCP tools, use them automatically to help the user.]`;
      enhancedMessage = userMessage + mcpContext;
    }
    
    // Add user message to the conversation history
    this.messages.push({
      role: 'user',
      content: enhancedMessage
    });

    try {
      if (LOG_ENABLED) console.log('Sending message to AI service');
      if (relevantMCPs.length > 0) {
        if (LOG_ENABLED) console.log('Detected relevant MCPs:', relevantMCPs);
        mcpClient.addMCPLog({
          timestamp: Date.now(),
          type: 'info',
          mcpName: 'System',
          message: `Detected relevant MCPs: ${relevantMCPs.join(', ')}`
        });
      }
      
      // Get AI configuration from store
      const aiConfig = getAIConfig();
      if (!aiConfig) {
        throw new Error('AI settings not configured');
      }
      
      // Update system message with MCP tools info and terminal capabilities
      if (this.messages[0].role === 'system') {
        let baseSystemMessage = this.messages[0].content.split('\n\n## Available MCP Tools')[0];
        baseSystemMessage = baseSystemMessage.split('\n\n## Terminal/OS Capabilities')[0];
        
        // Add terminal capabilities info
        const terminalInfo = `\n\n## Terminal/OS Capabilities
You have direct access to the user's operating system through terminal commands. When users ask about:
- Storage/disk space
- System information (CPU, memory, battery)
- Network status
- Running processes
- File operations
- Installed applications
- Current time/date

The system will automatically execute appropriate commands and provide you with the results. Interpret these results naturally and helpfully.`;
        
        this.messages[0].content = baseSystemMessage + terminalInfo + (mcpToolsInfo || '');
      }
      
      // Use AI service for chat completion
      const aiService = getAIService();
      const aiServiceInstance = new aiService();

      // Pass the AI configuration parameters to sendChatMessage
      const response = await aiServiceInstance.sendChatMessage(
        this.messages,
        aiConfig.provider,
        aiConfig.apiKey,
        aiConfig.model
      );

      // Extract assistant's response
      let assistantMessage = 'Sorry, I couldn\'t generate a response.';
      
      if (response.success && response.data) {
        assistantMessage = response.data;
      } else if (response.error) {
        throw new Error(response.error);
      }
      
      // Check if the user's message requires MCP tool execution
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
            
            // Append execution result to assistant message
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
