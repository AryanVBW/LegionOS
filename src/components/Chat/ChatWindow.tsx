import React, { useState, useRef, useEffect, useCallback } from "react"
import { Button } from "../ui/button"
import { X, Send, Loader2, Bot, Terminal, Package, Settings, AlertTriangle, Zap, ExternalLink } from "lucide-react"
import MarkdownRenderer from "./MarkdownRenderer"
import MCPConsole, { MCPLogEntry } from "./MCPConsole"

interface Message {
  role: "user" | "assistant"
  content: string
  timestamp: number
  mcpUsed?: string[]
}

interface ChatWindowProps {
  onClose: () => void
  onOpenPowerHub?: () => void
}

interface AISettings {
  selectedProvider: string
  providers: Record<string, { selectedChatModel?: string; name?: string }>
}

interface MCPInstalledServer {
  id: string
  registryId: string
  name: string
  enabled: boolean
  status: string
}

interface MCPRegistryServer {
  id: string
  name: string
  description: string
  requiredEnvVars: { name: string; description: string }[]
}

const ChatWindow: React.FC<ChatWindowProps> = ({ onClose, onOpenPowerHub }) => {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [aiStatus, setAiStatus] = useState<{ provider: string; model: string } | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  
  // MCP Integration State
  const [showMCPConsole, setShowMCPConsole] = useState(false)
  const [mcpLogs, setMcpLogs] = useState<MCPLogEntry[]>([])
  const [installedMCPs, setInstalledMCPs] = useState<MCPInstalledServer[]>([])
  const [registryMCPs, setRegistryMCPs] = useState<MCPRegistryServer[]>([])
  const [activeMCPs, setActiveMCPs] = useState<string[]>([])
  const [missingMCPs, setMissingMCPs] = useState<{ name: string; reason: string }[]>([])
  const [mcpConfigErrors, setMcpConfigErrors] = useState<{ mcpName: string; error: string }[]>([])

  // Load AI settings and MCP data
  useEffect(() => {
    const loadData = async () => {
      try {
        // Load AI settings
        const settings = await window.electronAPI.getAISettings() as AISettings | null
        if (settings?.selectedProvider && settings?.providers) {
          const provider = settings.selectedProvider
          const providerConfig = settings.providers[provider]
          if (providerConfig?.selectedChatModel) {
            setAiStatus({
              provider: providerConfig.name || provider,
              model: providerConfig.selectedChatModel
            })
          }
        }
        
        // Load MCP data
        const [installed, registry] = await Promise.all([
          window.electronAPI?.mcpGetInstalled?.() || [],
          window.electronAPI?.mcpGetRegistry?.() || []
        ])
        setInstalledMCPs(installed)
        setRegistryMCPs(registry)
        
        // Check for config errors (missing env vars, etc.)
        const errors: { mcpName: string; error: string }[] = []
        for (const mcp of installed) {
          if (mcp.enabled) {
            const registryInfo = registry.find((r: MCPRegistryServer) => r.id === mcp.registryId)
            if (registryInfo?.requiredEnvVars?.length > 0) {
              // Check if all required env vars are set
              const health = await window.electronAPI?.mcpCheckHealth?.(mcp.id)
              if (health?.status === 'error') {
                errors.push({ mcpName: mcp.name, error: health.error || 'Configuration error' })
              }
            }
          }
        }
        setMcpConfigErrors(errors)
        
        // Set active MCPs
        const active = installed.filter((m: MCPInstalledServer) => m.enabled && m.status === 'running').map((m: MCPInstalledServer) => m.name)
        setActiveMCPs(active)
        
      } catch (error) {
        console.error('Failed to load data:', error)
      }
    }
    loadData()
  }, [])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // MCP keyword detection for showing console
  const MCP_KEYWORDS: Record<string, string[]> = {
    'figma': ['figma', 'design', 'ui design', 'mockup', 'prototype'],
    'github': ['github', 'git', 'repository', 'repo', 'pull request', 'pr', 'issue', 'commit'],
    'supabase': ['supabase', 'database', 'postgresql', 'postgres', 'auth', 'storage'],
    'notion': ['notion', 'notes', 'docs', 'documentation', 'wiki', 'workspace'],
    'browser': ['browser', 'web page', 'website', 'scrape', 'automate', 'click', 'navigate'],
    'chrome-devtools': ['devtools', 'chrome', 'debug', 'performance', 'network', 'console'],
    'filesystem': ['file', 'folder', 'directory', 'read file', 'write file'],
    'slack': ['slack', 'message', 'channel'],
    'linear': ['linear', 'issue', 'task', 'project', 'sprint'],
  }

  const detectRelevantMCPs = useCallback((message: string): string[] => {
    const lowerMessage = message.toLowerCase()
    const relevant: string[] = []
    
    for (const [mcpName, keywords] of Object.entries(MCP_KEYWORDS)) {
      if (keywords.some(keyword => lowerMessage.includes(keyword))) {
        relevant.push(mcpName)
      }
    }
    
    return relevant
  }, [])

  const checkMissingMCPs = useCallback((relevantMCPs: string[]): { name: string; reason: string }[] => {
    const missing: { name: string; reason: string }[] = []
    
    for (const mcpName of relevantMCPs) {
      const installed = installedMCPs.find(m => 
        m.name.toLowerCase().includes(mcpName) || 
        m.registryId.toLowerCase().includes(mcpName)
      )
      
      if (!installed) {
        missing.push({ name: mcpName, reason: 'Not installed' })
      } else if (!installed.enabled) {
        missing.push({ name: mcpName, reason: 'Disabled' })
      } else if (installed.status !== 'running') {
        missing.push({ name: mcpName, reason: 'Not running' })
      }
    }
    
    return missing
  }, [installedMCPs])

  const addMCPLog = useCallback((log: Omit<MCPLogEntry, 'id' | 'timestamp'>) => {
    const newLog: MCPLogEntry = {
      ...log,
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now()
    }
    setMcpLogs(prev => [...prev, newLog])
  }, [])

  const handleSend = async () => {
    if (!input.trim() || isLoading) return

    const userMessage: Message = {
      role: "user",
      content: input,
      timestamp: Date.now()
    }

    setMessages(prev => [...prev, userMessage])
    setInput("")
    setIsLoading(true)

    // Detect relevant MCPs and check for missing ones
    const relevantMCPs = detectRelevantMCPs(input)
    const missing = checkMissingMCPs(relevantMCPs)
    setMissingMCPs(missing)

    // Show MCP console if relevant MCPs detected
    if (relevantMCPs.length > 0) {
      setShowMCPConsole(true)
      
      // Log the detection
      addMCPLog({
        type: 'info',
        mcpName: 'System',
        message: `Detected relevant MCPs: ${relevantMCPs.join(', ')}`
      })

      // Log missing MCPs
      if (missing.length > 0) {
        addMCPLog({
          type: 'warning',
          mcpName: 'System',
          message: `Missing MCPs: ${missing.map(m => `${m.name} (${m.reason})`).join(', ')}`
        })
      }

      // Log active MCPs being used
      const activeRelevant = relevantMCPs.filter(mcp => 
        installedMCPs.some(m => 
          (m.name.toLowerCase().includes(mcp) || m.registryId.toLowerCase().includes(mcp)) &&
          m.enabled && m.status === 'running'
        )
      )
      if (activeRelevant.length > 0) {
        addMCPLog({
          type: 'action',
          mcpName: 'System',
          message: `Using MCPs: ${activeRelevant.join(', ')}`
        })
      }
    }

    try {
      const response = await window.electronAPI.sendChatMessage(input) as { 
        text?: string; 
        message?: string;
        mcpUsed?: string[];
        mcpLogs?: MCPLogEntry[];
      }
      
      // Handle response - ChatHelper returns { text: string }
      const responseText = response?.text || response?.message || "I'm here to help!"

      // Add any MCP logs from the response
      if (response?.mcpLogs) {
        response.mcpLogs.forEach(log => addMCPLog(log))
      }

      // Log success if MCPs were used
      if (relevantMCPs.length > 0) {
        addMCPLog({
          type: 'success',
          mcpName: 'System',
          message: 'Response generated successfully'
        })
      }

      const assistantMessage: Message = {
        role: "assistant",
        content: responseText,
        timestamp: Date.now(),
        mcpUsed: response?.mcpUsed || relevantMCPs
      }

      setMessages(prev => [...prev, assistantMessage])
    } catch (error: any) {
      console.error("Chat error:", error)
      
      // Log error
      if (relevantMCPs.length > 0) {
        addMCPLog({
          type: 'error',
          mcpName: 'System',
          message: error?.message || 'Failed to generate response',
          details: error?.stack
        })
      }

      const errorMessage: Message = {
        role: "assistant",
        content: error?.message || "Sorry, I encountered an error. Please try again.",
        timestamp: Date.now()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleOpenPowerHub = () => {
    if (onOpenPowerHub) {
      onOpenPowerHub()
    }
  }

  return (
    <>
      <div className="w-[360px] max-h-[480px] flex flex-col bg-black/90 backdrop-blur-xl rounded-lg border border-white/15 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/10 bg-gradient-to-r from-blue-500/10 to-purple-500/10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center">
              <Bot className="w-4 h-4 text-blue-300" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">AI Assistant</h3>
              {aiStatus ? (
                <p className="text-[10px] text-white/50 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400"></span>
                  {aiStatus.provider} • {aiStatus.model.length > 20 ? aiStatus.model.slice(0, 20) + '...' : aiStatus.model}
                </p>
              ) : (
                <p className="text-[10px] text-yellow-400/70 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-yellow-400"></span>
                  Configure AI in Settings
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1">
            {/* MCP Status Button */}
            <button
              onClick={() => setShowMCPConsole(!showMCPConsole)}
              className={`p-1.5 rounded-md transition-colors ${
                showMCPConsole 
                  ? 'bg-purple-500/20 text-purple-400' 
                  : 'text-white/40 hover:text-white/60 hover:bg-white/10'
              }`}
              title={`Tools Console (${activeMCPs.length} active)`}
            >
              <Terminal className="w-3.5 h-3.5" />
              {activeMCPs.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-green-400 rounded-full"></span>
              )}
            </button>
            {/* PowerHub Store Button */}
            <button
              onClick={handleOpenPowerHub}
              className="p-1.5 text-white/40 hover:text-purple-400 hover:bg-white/10 rounded-md transition-colors"
              title="PowerHub Store"
            >
              <Package className="w-3.5 h-3.5" />
            </button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              className="text-white/60 hover:text-white hover:bg-white/10"
            >
              <X className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        {/* MCP Config Errors Banner */}
        {mcpConfigErrors.length > 0 && (
          <div className="px-3 py-2 bg-red-500/10 border-b border-red-500/20">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-red-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-[10px] text-red-300 font-medium"> Configuration Issues:</p>
                <div className="mt-1 space-y-0.5">
                  {mcpConfigErrors.slice(0, 2).map((err, idx) => (
                    <p key={idx} className="text-[9px] text-red-200/80">
                      {err.mcpName}: {err.error}
                    </p>
                  ))}
                </div>
                <button
                  onClick={handleOpenPowerHub}
                  className="text-[9px] text-blue-400 hover:text-blue-300 mt-1 flex items-center gap-0.5"
                >
                  Fix in PowerHub <ExternalLink className="w-2.5 h-2.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Active MCPs Indicator */}
        {activeMCPs.length > 0 && (
          <div className="px-3 py-1.5 bg-purple-500/5 border-b border-white/5 flex items-center gap-2">
            <Zap className="w-3 h-3 text-purple-400" />
            <div className="flex items-center gap-1 flex-wrap">
              {activeMCPs.slice(0, 3).map((mcp, idx) => (
                <span
                  key={idx}
                  className="px-1.5 py-0.5 text-[9px] bg-purple-500/20 text-purple-300 rounded"
                >
                  {mcp}
                </span>
              ))}
              {activeMCPs.length > 3 && (
                <span className="text-[9px] text-white/40">+{activeMCPs.length - 3} more</span>
              )}
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-2 space-y-2 scrollbar-thin min-h-[140px] max-h-[280px]">
          {messages.length === 0 && (
            <div className="text-center py-6">
              <Bot className="w-8 h-8 text-white/20 mx-auto mb-2" />
              <p className="text-white/40 text-[11px]">Start a conversation...</p>
              <p className="text-white/30 text-[9px] mt-1">
                I can help with tasks using {registryMCPs.length} available Tools
              </p>
            </div>
          )}
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[90%] rounded-lg ${message.role === "user"
                  ? "bg-blue-500 text-white px-3 py-2"
                  : "bg-white/10 text-white/90 px-3 py-2"
                  }`}
              >
                {message.role === "user" ? (
                  <p className="text-[11px] leading-relaxed whitespace-pre-wrap">{message.content}</p>
                ) : (
                  <MarkdownRenderer content={message.content} />
                )}
                {/* MCP Usage Indicator */}
                {message.mcpUsed && message.mcpUsed.length > 0 && (
                  <div className="mt-1.5 pt-1.5 border-t border-white/10 flex items-center gap-1">
                    <Terminal className="w-2.5 h-2.5 text-purple-400" />
                    <span className="text-[8px] text-purple-300">
                      Used: {message.mcpUsed.join(', ')}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-white/10 text-white/90 rounded-lg px-3 py-2 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
                <span className="text-[10px] text-white/60">Thinking...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="flex gap-1.5 p-2 border-t border-white/10 bg-black/40">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask anything... (tools auto-detected)"
            disabled={isLoading}
            className="flex-1 h-8 px-3 py-1 text-[11px] rounded-md bg-white/5 border border-white/10 text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-blue-500/50 focus:border-blue-500/50 focus:bg-white/10 hover:bg-white/8 hover:border-white/20 transition-all duration-200 disabled:opacity-50"
          />
          <Button
            onClick={handleSend}
            disabled={isLoading || !input.trim()}
            size="icon-sm"
            className="bg-blue-500 hover:bg-blue-600 text-white h-8 w-8"
          >
            <Send className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* MCP Console - Draggable */}
      <MCPConsole
        logs={mcpLogs}
        isVisible={showMCPConsole}
        onClose={() => setShowMCPConsole(false)}
        onClear={() => setMcpLogs([])}
        onOpenPowerHub={handleOpenPowerHub}
        activeMCPs={activeMCPs}
        missingMCPs={missingMCPs}
      />
    </>
  )
}

export default ChatWindow
