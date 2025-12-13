import React, { useState, useRef, useEffect, useCallback } from "react"
import { Button } from "../ui/button"
import { X, Send, Loader2, Bot, Terminal, Package, Settings, AlertTriangle, Zap, ExternalLink, Plus, Wrench, ChevronDown, ChevronUp, CheckCircle, AlertCircle, Play, RefreshCw, Monitor, Square, Clock } from "lucide-react"
import MarkdownRenderer from "./MarkdownRenderer"
import { MCPLogEntry } from "./MCPConsole"
import { TerminalLogEntry } from "./TerminalConsole"
import HistorySidebar from "./HistorySidebar"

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
  const [showHistorySidebar, setShowHistorySidebar] = useState(false)
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [aiStatus, setAiStatus] = useState<{ provider: string; model: string } | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const chatContainerRef = useRef<HTMLDivElement>(null)

  // Console window visibility state (now separate windows)
  const [mcpConsoleVisible, setMcpConsoleVisible] = useState(false)
  const [terminalConsoleVisible, setTerminalConsoleVisible] = useState(false)

  // MCP Integration State
  const [showMCPConsole, setShowMCPConsole] = useState(false)
  const [mcpLogs, setMcpLogs] = useState<MCPLogEntry[]>([])
  const [installedMCPs, setInstalledMCPs] = useState<MCPInstalledServer[]>([])
  const [registryMCPs, setRegistryMCPs] = useState<MCPRegistryServer[]>([])
  const [activeMCPs, setActiveMCPs] = useState<string[]>([])
  const [missingMCPs, setMissingMCPs] = useState<{ name: string; reason: string }[]>([])
  const [mcpConfigErrors, setMcpConfigErrors] = useState<{ mcpName: string; error: string }[]>([])
  const [showToolsPanel, setShowToolsPanel] = useState(false)
  const [availableTools, setAvailableTools] = useState<Array<{ serverId: string; serverName: string; tools: any[] }>>([])
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [showInlineLogs, setShowInlineLogs] = useState(true)
  const [isRefreshingTools, setIsRefreshingTools] = useState(false)

  // Terminal Integration State
  const [showTerminalConsole, setShowTerminalConsole] = useState(false)
  const [terminalLogs, setTerminalLogs] = useState<TerminalLogEntry[]>([])
  const [isTerminalExecuting, setIsTerminalExecuting] = useState(false)

  // Processing state for stop functionality
  const [isProcessing, setIsProcessing] = useState(false)
  const abortControllerRef = useRef<AbortController | null>(null)

  // Load AI settings, MCP data, and chat history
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

        // Load persisted chat history
        try {
          const persistedMessages = await window.electronAPI?.chatGetSessionMessages?.()
          if (persistedMessages && persistedMessages.length > 0) {
            const formattedMessages: Message[] = persistedMessages
              .filter((m: any) => m.role !== 'system')
              .map((m: any) => ({
                role: m.role as "user" | "assistant",
                content: m.content,
                timestamp: m.timestamp,
                mcpUsed: m.mcpUsed
              }))
            setMessages(formattedMessages)
          }
        } catch (historyError) {
          console.log('Chat history not available:', historyError)
        }

        // Load persisted MCP logs
        try {
          const persistedLogs = await window.electronAPI?.mcpGetCurrentSessionLogs?.()
          if (persistedLogs && persistedLogs.length > 0) {
            const formattedLogs: MCPLogEntry[] = persistedLogs.map((log: any) => ({
              id: log.id,
              timestamp: log.timestamp,
              type: log.type,
              mcpName: log.mcpName,
              message: log.message,
              details: log.details,
              toolName: log.toolName
            }))
            setMcpLogs(formattedLogs)
          }
        } catch (logsError) {
          console.log('MCP logs not available:', logsError)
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

        // Load available tools from connected servers
        try {
          const connectedServers = await window.electronAPI?.mcpGetConnectedServersWithTools?.()
          if (connectedServers && connectedServers.length > 0) {
            setAvailableTools(connectedServers)
            console.log('Loaded MCP tools:', connectedServers.map(s => `${s.serverName}: ${s.tools?.length || 0} tools`))
          } else {
            // If no connected servers, try to get tools from installed enabled servers
            const allTools = await window.electronAPI?.mcpGetAllTools?.()
            if (allTools && Object.keys(allTools).length > 0) {
              const toolsArray = Object.entries(allTools).map(([serverId, tools]) => ({
                serverId,
                serverName: serverId.replace('installed-', '').split('-')[0],
                tools: tools as any[]
              }))
              setAvailableTools(toolsArray)
              console.log('Loaded MCP tools from all sources:', toolsArray)
            } else {
              // Fallback: Load tools from registry for enabled installed servers
              const enabledServers = installed.filter((s: MCPInstalledServer) => s.enabled)
              if (enabledServers.length > 0) {
                const toolsFromRegistry = enabledServers.map((inst: MCPInstalledServer) => {
                  const regServer = registry.find((r: MCPRegistryServer) => r.id === inst.registryId)
                  return {
                    serverId: inst.id,
                    serverName: inst.name,
                    tools: (regServer as any)?.tools || []
                  }
                }).filter((s: any) => s.tools.length > 0)
                if (toolsFromRegistry.length > 0) {
                  setAvailableTools(toolsFromRegistry)
                  console.log('Loaded MCP tools from registry:', toolsFromRegistry)
                }
              }
            }
          }
        } catch (toolsError) {
          console.log('Tools not available:', toolsError)
        }

        // Get current session
        try {
          const session = await window.electronAPI?.chatGetCurrentSession?.()
          if (session) {
            setCurrentSessionId(session.id)
          }
        } catch (sessionError) {
          console.log('Session not available:', sessionError)
        }

      } catch (error) {
        console.error('Failed to load data:', error)
      }
    }
    loadData()

    // Subscribe to MCP state changes for real-time updates
    const unsubscribe = window.electronAPI?.onMCPStateChanged?.((servers: any[]) => {
      setInstalledMCPs(servers)
      const active = servers.filter((m: MCPInstalledServer) => m.enabled && m.status === 'running').map((m: MCPInstalledServer) => m.name)
      setActiveMCPs(active)

      // Refresh tools when MCP state changes
      window.electronAPI?.mcpGetConnectedServersWithTools?.().then((connectedServers: any[]) => {
        if (connectedServers && connectedServers.length > 0) {
          setAvailableTools(connectedServers)
          console.log('MCP state changed - tools updated:', connectedServers.map(s => `${s.serverName}: ${s.tools?.length || 0} tools`))
        } else {
          // Fallback to registry tools info for installed servers
          const enabledServers = servers.filter((s: MCPInstalledServer) => s.enabled)
          if (enabledServers.length > 0) {
            // Get tools from registry for these servers
            window.electronAPI?.mcpGetRegistry?.().then((registry: any[]) => {
              const toolsFromRegistry = enabledServers.map((installed: MCPInstalledServer) => {
                const regServer = registry.find((r: any) => r.id === installed.registryId)
                return {
                  serverId: installed.id,
                  serverName: installed.name,
                  tools: regServer?.tools || []
                }
              }).filter(s => s.tools.length > 0)
              if (toolsFromRegistry.length > 0) {
                setAvailableTools(toolsFromRegistry)
              }
            }).catch(console.error)
          }
        }
      }).catch(console.error)
    })

    return () => {
      if (unsubscribe) unsubscribe()
    }
  }, [])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // Listen for console window visibility changes
  useEffect(() => {
    const unsubMCPClosed = window.electronAPI?.onConsoleMCPClosed?.(() => {
      setMcpConsoleVisible(false)
    })
    const unsubTerminalClosed = window.electronAPI?.onConsoleTerminalClosed?.(() => {
      setTerminalConsoleVisible(false)
    })
    const unsubMCPVisibility = window.electronAPI?.onConsoleMCPVisibilityChanged?.((isVisible: boolean) => {
      setMcpConsoleVisible(isVisible)
    })
    const unsubTerminalVisibility = window.electronAPI?.onConsoleTerminalVisibilityChanged?.((isVisible: boolean) => {
      setTerminalConsoleVisible(isVisible)
    })

    // Check initial visibility state
    window.electronAPI?.consoleIsVisible?.('mcp').then(setMcpConsoleVisible)
    window.electronAPI?.consoleIsVisible?.('terminal').then(setTerminalConsoleVisible)

    return () => {
      unsubMCPClosed?.()
      unsubTerminalClosed?.()
      unsubMCPVisibility?.()
      unsubTerminalVisibility?.()
    }
  }, [])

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

  const addTerminalLog = useCallback((log: Omit<TerminalLogEntry, 'id' | 'timestamp'>) => {
    const newLog: TerminalLogEntry = {
      ...log,
      id: `tlog-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now()
    }
    setTerminalLogs(prev => [...prev, newLog])
  }, [])

  // Stop the current processing
  const handleStop = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
    setIsLoading(false)
    setIsProcessing(false)
    setIsTerminalExecuting(false)

    // Add a message indicating the request was stopped
    const stoppedMessage: Message = {
      role: "assistant",
      content: "⏹️ Processing stopped by user.",
      timestamp: Date.now()
    }
    setMessages(prev => [...prev, stoppedMessage])
  }, [])

  const handleSend = async () => {
    if (!input.trim() || isLoading) return

    // Create new abort controller for this request
    abortControllerRef.current = new AbortController()

    const userMessage: Message = {
      role: "user",
      content: input,
      timestamp: Date.now()
    }

    setMessages(prev => [...prev, userMessage])
    setInput("")
    setIsLoading(true)
    setIsProcessing(true)

    // Detect if this might be a system/terminal operation (for processing indicator)
    const systemKeywords = ['apps', 'storage', 'disk', 'space', 'memory', 'cpu', 'process', 'running', 'installed', 'list', 'show', 'check', 'system', 'info', 'files', 'folder', 'directory']
    const mightUseSystemConsole = systemKeywords.some(kw => input.toLowerCase().includes(kw))
    if (mightUseSystemConsole) {
      setIsTerminalExecuting(true)
    }

    // Detect relevant MCPs and check for missing ones
    const relevantMCPs = detectRelevantMCPs(input)
    const missing = checkMissingMCPs(relevantMCPs)
    setMissingMCPs(missing)

    // Open MCP console window if relevant MCPs detected
    if (relevantMCPs.length > 0) {
      window.electronAPI?.consoleOpen?.('mcp')
      setMcpConsoleVisible(true)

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
      // AI-driven execution - the LLM decides what commands to run
      // No pre-detection needed, just send the message
      const response = await window.electronAPI.sendChatMessage(input) as {
        text?: string;
        message?: string;
        mcpUsed?: string[];
        mcpLogs?: MCPLogEntry[];
        terminalLogs?: any[];
      }

      // Handle response - ChatHelper returns { text: string }
      const responseText = response?.text || response?.message || "I'm here to help!"

      // Add any MCP logs from the response
      if (response?.mcpLogs) {
        response.mcpLogs.forEach(log => addMCPLog(log))
      }

      // Terminal logs are now handled silently in the System Console
      // We no longer show them in chat or open the console automatically
      // The System Console icon in the header indicates processing status
      if (response?.mcpUsed?.includes('system_console')) {
        // Just update the executing state - logs go to System Console only
        setIsTerminalExecuting(false)
      }

      // Log success if MCPs were used
      if (relevantMCPs.length > 0) {
        addMCPLog({
          type: 'success',
          mcpName: 'System',
          message: 'Response generated successfully'
        })
      }

      // Check if terminal was used
      const terminalUsed = response?.mcpUsed?.includes('terminal')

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
      setIsProcessing(false)
      setIsTerminalExecuting(false)
      abortControllerRef.current = null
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

  const handleNewConversation = async () => {
    try {
      const newSessionId = await window.electronAPI?.chatCreateNewSession?.()
      if (newSessionId) {
        setCurrentSessionId(newSessionId)
        setMessages([])
        setMcpLogs([])
        addMCPLog({
          type: 'info',
          mcpName: 'System',
          message: 'Started new conversation'
        })
      }
    } catch (error) {
      console.error('Failed to create new session:', error)
    }
  }

  const handleRefreshTools = async () => {
    setIsRefreshingTools(true)
    try {
      // Try to get connected servers with tools
      const connectedServers = await window.electronAPI?.mcpGetConnectedServersWithTools?.()
      if (connectedServers && connectedServers.length > 0) {
        setAvailableTools(connectedServers)
        addMCPLog({
          type: 'success',
          mcpName: 'System',
          message: `Refreshed tools: ${connectedServers.reduce((sum: number, s: any) => sum + (s.tools?.length || 0), 0)} tools from ${connectedServers.length} servers`
        })
      } else {
        // Fallback to registry tools
        const installed = await window.electronAPI?.mcpGetInstalled?.() || []
        const registry = await window.electronAPI?.mcpGetRegistry?.() || []
        const enabledServers = installed.filter((s: MCPInstalledServer) => s.enabled)

        if (enabledServers.length > 0) {
          const toolsFromRegistry = enabledServers.map((inst: MCPInstalledServer) => {
            const regServer = registry.find((r: MCPRegistryServer) => r.id === inst.registryId)
            return {
              serverId: inst.id,
              serverName: inst.name,
              tools: (regServer as any)?.tools || []
            }
          }).filter((s: any) => s.tools.length > 0)

          if (toolsFromRegistry.length > 0) {
            setAvailableTools(toolsFromRegistry)
            addMCPLog({
              type: 'info',
              mcpName: 'System',
              message: `Loaded ${toolsFromRegistry.reduce((sum: number, s: any) => sum + s.tools.length, 0)} tools from registry`
            })
          }
        }
      }
    } catch (error) {
      console.error('Failed to refresh tools:', error)
      addMCPLog({
        type: 'error',
        mcpName: 'System',
        message: 'Failed to refresh tools'
      })
    } finally {
      setIsRefreshingTools(false)
    }
  }

  // Calculate total tools count
  const totalToolsCount = availableTools.reduce((sum, server) => sum + (server.tools?.length || 0), 0)

  return (
    <>
      {/* Glassmorphism Chat Window Container - Enhanced Ultra Glass Effect */}
      <div
        className="relative w-[680px] max-h-[1080px] min-w-[480px] min-h-[400px] flex flex-col rounded-3xl border border-white/25 shadow-2xl pointer-events-auto overflow-hidden resize"
        style={{
          resize: 'both',
          background: 'rgba(10, 10, 15, 0.35)',
          backdropFilter: 'blur(40px) saturate(200%)',
          WebkitBackdropFilter: 'blur(40px) saturate(200%)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.08), 0 0 80px -20px rgba(99, 102, 241, 0.15)'
        }}
      >
        {/* Glass inner glow overlay - Enhanced */}
        <div
          className="absolute inset-0 z-[0] rounded-3xl pointer-events-none"
          style={{
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.12) 0%, transparent 40%, rgba(255, 255, 255, 0.03) 100%)',
          }}
        />

        {/* Subtle noise texture for glass effect */}
        <div
          className="absolute inset-0 z-[0] rounded-3xl pointer-events-none opacity-[0.015]"
          style={{
            backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 256 256\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noise\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.8\' numOctaves=\'4\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noise)\'/%3E%3C/svg%3E")',
          }}
        />

        {/* Spline Background - Centered, More Visible Through Glass */}
        <div className="absolute inset-0 z-[1] rounded-3xl overflow-hidden flex items-center justify-center pointer-events-none">
          <div
            className="w-full h-full flex items-center justify-center"
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%) scale(0.4)',
              width: '1600px',
              height: '1600px'
            }}
          >
            <iframe
              src="https://my.spline.design/retrofuturisticcircuitloop-JngSBMetOQh9Jn4XS5OxTiIc/"
              frameBorder="0"
              width="100%"
              height="100%"
              className="opacity-20"
              title="Background Animation"
              style={{ pointerEvents: 'none' }}
            />
          </div>
        </div>

        {/* Header - Drag region with enhanced glass effect */}
        <div
          className="relative z-[10] flex items-center justify-between px-3 py-2 border-b border-white/15 drag-region cursor-move"
          style={{
            background: 'rgba(13, 13, 18, 0.4)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
          }}
        >
          <div className="flex items-center gap-2">
            {/* Unified Icon from 1.svg with animations from 1.css */}
            <div className="w-7 h-7 flex items-center justify-center">
              <img
                src="/1.svg"
                alt="Nexus"
                className="w-6 h-6"
                style={{ filter: 'drop-shadow(0 0 3px rgba(151, 230, 255, 0.4))' }}
              />
            </div>
            {/* Small provider chip - Enhanced Glass Style */}
            {aiStatus ? (
              <span
                className="premium-provider-pill relative inline-flex items-center overflow-hidden text-[9px] font-semibold text-white rounded-full px-2.5 py-1 no-drag"
                style={{
                  background: 'rgba(26, 26, 36, 0.5)',
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  boxShadow: '0 4px 16px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.12)',
                  transition: '0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                }}
              >
                {/* Animated glow background */}
                <div
                  className="absolute inset-0 z-[1]"
                  style={{
                    background: 'transparent',
                    mask: 'repeating-linear-gradient(90deg, transparent 0, transparent 4px, black 5px, black 6px)',
                    WebkitMask: 'repeating-linear-gradient(90deg, transparent 0, transparent 4px, black 5px, black 6px)',
                  }}
                >
                  <div
                    className="provider-glow-effect absolute inset-0"
                    style={{
                      backgroundImage: `
                        radial-gradient(circle at 50% 50%, #3b82f6 0%, transparent 50%),
                        radial-gradient(circle at 45% 45%, #8b5cf6 0%, transparent 45%),
                        radial-gradient(circle at 55% 55%, #06b6d4 0%, transparent 45%)
                      `,
                      mask: 'radial-gradient(circle at 50% 50%, transparent 0%, transparent 10%, black 30%)',
                      WebkitMask: 'radial-gradient(circle at 50% 50%, transparent 0%, transparent 10%, black 30%)',
                      filter: 'drop-shadow(0 0 4px rgba(139, 92, 246, 0.5))',
                    }}
                  />
                </div>

                {/* Provider text with animation */}
                <span className="relative z-[2] flex gap-[1px]" style={{ userSelect: 'none' }}>
                  {'VoxKernel'.split('').map((letter, idx) => (
                    <span
                      key={idx}
                      className="provider-letter"
                      style={{ animationDelay: `${0.1 + idx * 0.04}s` }}
                    >
                      {letter}
                    </span>
                  ))}
                </span>

                {/* Premium styles */}
                <style>{`
                  .premium-provider-pill:hover {
                    transform: translateY(-1px);
                    box-shadow: 0 4px 12px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.15), 0 0 0 1px rgba(139,92,246,0.3) !important;
                  }
                  
                  .provider-glow-effect {
                    animation: provider-transform 2.5s infinite alternate, provider-opacity 5s infinite;
                    animation-timing-function: cubic-bezier(0.6, 0.8, 0.5, 1);
                  }
                  
                  .provider-letter {
                    display: inline-block;
                    opacity: 0;
                    animation: provider-letter-anim 4s infinite linear;
                  }
                  
                  @keyframes provider-transform {
                    0% { transform: translateX(-60%); }
                    100% { transform: translateX(60%); }
                  }
                  
                  @keyframes provider-opacity {
                    0%, 100% { opacity: 0; }
                    20% { opacity: 1; }
                    60% { opacity: 0; }
                  }
                  
                  @keyframes provider-letter-anim {
                    0% { opacity: 0; }
                    5% { 
                      opacity: 1; 
                      text-shadow: 0 0 6px #8b5cf6, 0 0 10px #8b5cf6;
                      transform: scale(1.1) translateY(-0.5px);
                    }
                    20% { opacity: 0.85; }
                    100% { opacity: 0.7; }
                  }
                `}</style>
              </span>
            ) : (
              <span className="px-2 py-0.5 text-[9px] font-medium bg-yellow-500/20 text-yellow-300 rounded-full border border-yellow-500/30">
                No AI
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 no-drag">
            {/* New Conversation Button */}
            <button
              onClick={handleNewConversation}
              className="relative z-[20] p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-700/50 rounded-md transition-colors cursor-pointer"
              title="New Conversation"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            {/* History Button */}
            <button
              onClick={() => setShowHistorySidebar(!showHistorySidebar)}
              className={`relative z-[20] p-1.5 rounded-md transition-colors cursor-pointer ${showHistorySidebar
                ? 'bg-slate-700/60 text-slate-200'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
                }`}
              title="Chat History"
            >
              <Clock className="w-3.5 h-3.5" />
            </button>
            {/* Tools Panel Button */}
            <button
              onClick={() => setShowToolsPanel(!showToolsPanel)}
              className={`relative z-[20] p-1.5 rounded-md transition-colors cursor-pointer ${showToolsPanel
                ? 'bg-slate-700/60 text-slate-200'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
                }`}
              title={`Available Tools (${totalToolsCount})`}
            >
              <Wrench className="w-3.5 h-3.5" />
              {totalToolsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[12px] h-3 px-0.5 bg-slate-600 text-[8px] text-slate-200 rounded-full flex items-center justify-center border border-slate-500/50">
                  {totalToolsCount}
                </span>
              )}
            </button>
            {/* System Console Button - Opens separate window */}
            <button
              onClick={async () => {
                const result = await window.electronAPI?.consoleToggle?.('terminal')
                if (result?.isVisible !== undefined) {
                  setTerminalConsoleVisible(result.isVisible)
                }
              }}
              className={`relative z-[20] p-1.5 rounded-md transition-colors cursor-pointer ${terminalConsoleVisible
                ? 'bg-slate-700/60 text-emerald-400'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
                }`}
              title={`System Console (${terminalLogs.length} logs) - Opens in separate window`}
            >
              <Monitor className="w-3.5 h-3.5" />
              {isTerminalExecuting && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-amber-400 rounded-full animate-pulse"></span>
              )}
              {terminalLogs.length > 0 && !terminalConsoleVisible && (
                <span className="absolute -bottom-0.5 -right-0.5 min-w-[10px] h-2.5 px-0.5 bg-slate-600 text-[7px] text-slate-200 rounded-full flex items-center justify-center border border-slate-500/50">
                  {terminalLogs.length > 99 ? '99+' : terminalLogs.length}
                </span>
              )}
            </button>
            {/* PowerHub Console Button - Opens separate window */}
            <button
              onClick={async () => {
                if (!showInlineLogs && mcpLogs.length > 0) {
                  setShowInlineLogs(true)
                }
                const result = await window.electronAPI?.consoleToggle?.('mcp')
                if (result?.isVisible !== undefined) {
                  setMcpConsoleVisible(result.isVisible)
                }
              }}
              className={`relative z-[20] p-1.5 rounded-lg transition-all duration-200 cursor-pointer ${mcpConsoleVisible
                ? 'text-white/90'
                : 'text-white/50 hover:text-white/90'
                }`}
              style={{
                background: mcpConsoleVisible ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
                backdropFilter: mcpConsoleVisible ? 'blur(8px)' : 'none',
              }}
              title={`PowerHub Console (${activeMCPs.length} active, ${mcpLogs.length} logs) - Opens in separate window`}
            >
              <Terminal className="w-3.5 h-3.5" />
              {activeMCPs.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-400 rounded-full shadow-lg shadow-emerald-400/50"></span>
              )}
              {mcpLogs.length > 0 && !mcpConsoleVisible && (
                <span className="absolute -bottom-0.5 -right-0.5 min-w-[10px] h-2.5 px-0.5 bg-white/20 text-[7px] text-white/90 rounded-full flex items-center justify-center border border-white/20 backdrop-blur-sm">
                  {mcpLogs.length > 99 ? '99+' : mcpLogs.length}
                </span>
              )}
            </button>
            {/* PowerHub Store Button */}
            <button
              onClick={handleOpenPowerHub}
              className="relative z-[20] p-1.5 text-white/50 hover:text-white/90 rounded-lg transition-all duration-200 cursor-pointer hover:bg-white/10"
              title="PowerHub Store"
            >
              <Package className="w-3.5 h-3.5" />
            </button>
            {/* Close Button */}
            <button
              onClick={onClose}
              className="relative z-[20] p-1.5 text-white/50 hover:text-red-400 rounded-lg transition-all duration-200 cursor-pointer hover:bg-red-500/10"
              title="Close Chat"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* MCP Config Errors Banner - Enhanced glass effect */}
        {mcpConfigErrors.length > 0 && (
          <div
            className="relative z-[10] px-3.5 py-2.5 border-b border-red-400/25"
            style={{
              background: 'rgba(239, 68, 68, 0.08)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              boxShadow: 'inset 0 1px 0 rgba(239, 68, 68, 0.1)'
            }}
          >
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

        {/* Active MCPs Indicator - Enhanced glass effect */}
        {activeMCPs.length > 0 && !showToolsPanel && (
          <div
            className="relative z-[10] px-3.5 py-2 border-b border-white/10 flex items-center gap-2"
            style={{
              background: 'rgba(139, 92, 246, 0.05)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
            }}
          >
            <Zap className="w-3 h-3 text-purple-400" />
            <div className="flex items-center gap-1.5 flex-wrap">
              {activeMCPs.slice(0, 3).map((mcp, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 text-[9px] text-purple-300 rounded-lg border border-purple-400/25"
                  style={{
                    background: 'rgba(139, 92, 246, 0.12)',
                    backdropFilter: 'blur(8px)',
                    WebkitBackdropFilter: 'blur(8px)',
                  }}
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

        {/* Tools Panel - Enhanced glass effect */}
        {showToolsPanel && (
          <div
            className="relative z-[10] border-b border-white/15 max-h-[200px] overflow-y-auto scrollbar-thin scrollbar-thumb-white/10"
            style={{
              background: 'linear-gradient(to bottom, rgba(59, 130, 246, 0.06) 0%, rgba(59, 130, 246, 0.02) 100%)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
            }}
          >
            <div className="px-3 py-2">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <Wrench className="w-3 h-3 text-blue-400" />
                  <span className="text-[10px] font-medium text-white/80">Available Tools</span>
                  <span className="text-[9px] text-white/40">({totalToolsCount})</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={handleRefreshTools}
                    disabled={isRefreshingTools}
                    className="p-0.5 text-white/40 hover:text-blue-400 disabled:opacity-50"
                    title="Refresh tools"
                  >
                    <RefreshCw className={`w-3 h-3 ${isRefreshingTools ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    onClick={() => setShowToolsPanel(false)}
                    className="p-0.5 text-white/40 hover:text-white/60"
                  >
                    <ChevronUp className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {availableTools.length === 0 ? (
                <div className="text-center py-3">
                  <p className="text-[10px] text-white/40">No MCP servers connected</p>
                  <button
                    onClick={handleOpenPowerHub}
                    className="text-[9px] text-blue-400 hover:text-blue-300 mt-1"
                  >
                    Install from PowerHub →
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {availableTools.map((server) => (
                    <div
                      key={server.serverId}
                      className="rounded-xl p-2.5 border border-white/10"
                      style={{
                        background: 'rgba(255, 255, 255, 0.04)',
                        backdropFilter: 'blur(12px)',
                        WebkitBackdropFilter: 'blur(12px)',
                      }}
                    >
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-lg shadow-emerald-400/50"></span>
                        <span className="text-[10px] font-medium text-white/85">{server.serverName}</span>
                        <span className="text-[8px] text-white/40">({server.tools?.length || 0} tools)</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {server.tools?.slice(0, 8).map((tool: any, idx: number) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 text-[8px] text-blue-300 rounded-lg cursor-help border border-blue-400/20"
                            title={tool.description || tool.name}
                            style={{
                              background: 'rgba(59, 130, 246, 0.12)',
                            }}
                          >
                            {tool.name}
                          </span>
                        ))}
                        {server.tools?.length > 8 && (
                          <span className="px-1.5 py-0.5 text-[8px] text-white/40">
                            +{server.tools.length - 8} more
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Messages with ultra-glass bubbles */}
        <div className="relative z-[10] flex-1 overflow-y-auto p-3 space-y-3 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent min-h-[200px] max-h-[420px]">
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 ${message.role === "user"
                  ? "text-white border border-white/20"
                  : "text-white/95 border border-white/15"
                  }`}
                style={message.role === "user" ? {
                  background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.55) 0%, rgba(99, 102, 241, 0.55) 100%)',
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)',
                  boxShadow: '0 8px 32px rgba(59, 130, 246, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.25), 0 0 0 1px rgba(255, 255, 255, 0.1)'
                } : {
                  background: 'rgba(26, 26, 36, 0.45)',
                  backdropFilter: 'blur(24px)',
                  WebkitBackdropFilter: 'blur(24px)',
                  boxShadow: '0 8px 32px rgba(0, 0, 0, 0.15), inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 0 0 1px rgba(255, 255, 255, 0.05)'
                }}
              >
                {message.role === "user" ? (
                  <p className="text-[11px] leading-relaxed whitespace-pre-wrap">{message.content}</p>
                ) : (
                  <MarkdownRenderer content={message.content} />
                )}
                {/* MCP Usage Indicator - Glass Style */}
                {message.mcpUsed && message.mcpUsed.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-white/10 flex items-center gap-1.5">
                    <Terminal className="w-2.5 h-2.5 text-purple-400" />
                    <span className="text-[8px] text-purple-300/90">
                      Used: {message.mcpUsed.join(', ')}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div
                className="text-white/95 rounded-2xl px-4 py-3 flex items-center gap-2 border border-white/15"
                style={{
                  background: 'rgba(26, 26, 36, 0.45)',
                  backdropFilter: 'blur(24px)',
                  WebkitBackdropFilter: 'blur(24px)',
                  boxShadow: '0 8px 32px rgba(0, 0, 0, 0.15), inset 0 1px 0 rgba(255, 255, 255, 0.08)'
                }}
              >
                {isTerminalExecuting ? (
                  <>
                    <Monitor className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                    <span className="text-[10px] text-white/70">Processing via System Console...</span>
                  </>
                ) : (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
                    <span className="text-[10px] text-white/70">Thinking...</span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Inline PowerHub Activity Log - Enhanced glass effect */}
          {showInlineLogs && mcpLogs.length > 0 && (
            <div
              className="mt-2 mx-1.5 p-3 border border-purple-400/25 rounded-2xl"
              style={{
                background: 'rgba(139, 92, 246, 0.06)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                boxShadow: '0 4px 24px rgba(139, 92, 246, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.06)'
              }}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <Terminal className="w-3 h-3 text-purple-400" />
                  <span className="text-[9px] font-medium text-purple-300">PowerHub Activity</span>
                  <span className="text-[8px] text-white/40">({mcpLogs.length})</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      window.electronAPI?.consoleOpen?.('mcp')
                      setMcpConsoleVisible(true)
                    }}
                    className="text-[8px] text-purple-400 hover:text-purple-300"
                  >
                    Open Window
                  </button>
                  <button
                    onClick={() => setShowInlineLogs(false)}
                    className="p-0.5 text-white/40 hover:text-white/60"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
              <div className="space-y-1 max-h-[80px] overflow-y-auto scrollbar-thin scrollbar-thumb-white/10">
                {mcpLogs.slice(-5).map((log) => (
                  <div
                    key={log.id}
                    className={`flex items-start gap-1.5 text-[9px] ${log.type === 'error' ? 'text-red-300' :
                      log.type === 'success' || log.type === 'tool_result' ? 'text-green-300' :
                        log.type === 'warning' ? 'text-yellow-300' :
                          log.type === 'action' || log.type === 'tool_call' ? 'text-blue-300' :
                            'text-white/60'
                      }`}
                  >
                    {log.type === 'error' && <AlertCircle className="w-2.5 h-2.5 flex-shrink-0 mt-0.5" />}
                    {(log.type === 'success' || log.type === 'tool_result') && <CheckCircle className="w-2.5 h-2.5 flex-shrink-0 mt-0.5" />}
                    {log.type === 'warning' && <AlertTriangle className="w-2.5 h-2.5 flex-shrink-0 mt-0.5" />}
                    {(log.type === 'action' || log.type === 'tool_call') && <Play className="w-2.5 h-2.5 flex-shrink-0 mt-0.5" />}
                    {log.type === 'info' && <Terminal className="w-2.5 h-2.5 flex-shrink-0 mt-0.5" />}
                    <span className="truncate">
                      <span className="text-purple-400">[{log.mcpName}]</span>{' '}
                      {log.toolName && <span className="text-blue-400">{log.toolName}: </span>}
                      {log.message}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input with enhanced glass effect */}
        <div
          className="relative z-[10] flex gap-2.5 p-3.5 border-t border-white/15"
          style={{
            background: 'rgba(15, 15, 20, 0.35)',
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="what can i do for you?"
            disabled={isLoading}
            className="flex-1 h-10 px-4 py-1 text-[11px] rounded-2xl text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-blue-400/40 transition-all duration-200 disabled:opacity-50"
            style={{
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)'
            }}
          />
          {isProcessing ? (
            <Button
              onClick={handleStop}
              size="sm"
              className="text-white h-10 px-4 min-w-[110px] flex items-center gap-1.5 rounded-2xl hover:brightness-110 transition-all border border-white/20"
              title="Click to stop processing"
              style={{
                background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.5) 0%, rgba(139, 92, 246, 0.5) 100%)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                boxShadow: '0 4px 20px rgba(99, 102, 241, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.15)'
              }}
            >
              <div className="relative flex items-center gap-1.5">
                <Loader2 className="w-3 h-3 animate-spin text-white/90" />
                <span className="text-[10px] font-medium text-white/95">Processing</span>
                <Square className="w-2.5 h-2.5 fill-current text-white/80" />
              </div>
            </Button>
          ) : (
            <Button
              onClick={handleSend}
              disabled={!input.trim()}
              size="icon-sm"
              className="text-white h-10 w-10 rounded-2xl border border-white/20 hover:border-white/30 transition-all disabled:opacity-40"
              style={{
                background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.5) 0%, rgba(99, 102, 241, 0.5) 100%)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                boxShadow: '0 4px 20px rgba(59, 130, 246, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.15)'
              }}
            >
              <Send className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* History Sidebar */}
      <HistorySidebar
        isOpen={showHistorySidebar}
        onClose={() => setShowHistorySidebar(false)}
        onResumeSession={async (sessionId) => {
          try {
            // Reload session messages into the chat
            const persistedMessages = await window.electronAPI?.chatGetSessionMessages?.(sessionId)
            if (persistedMessages && persistedMessages.length > 0) {
              const formattedMessages: Message[] = persistedMessages
                .filter((m: any) => m.role !== 'system')
                .map((m: any) => ({
                  role: m.role as "user" | "assistant",
                  content: m.content,
                  timestamp: m.timestamp,
                  mcpUsed: m.mcpUsed
                }))
              setMessages(formattedMessages)
            }
            setShowHistorySidebar(false)
          } catch (error) {
            console.error('Failed to resume session:', error)
          }
        }}
      />

      {/* Console windows are now separate Electron windows - no embedded components needed */}
      {/* Logs are synced via IPC to the separate console windows */}
    </>
  )
}

export default ChatWindow
