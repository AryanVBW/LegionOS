// ConsolePage.tsx - Standalone page for MCP and Terminal consoles in separate windows
import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  Terminal, X, Minimize2, Maximize2, AlertCircle, CheckCircle,
  Loader2, ChevronDown, ChevronUp, Trash2, Package,
  ExternalLink, AlertTriangle, Info, Copy, Check, Play, Square, Clock, Command, Monitor,
  RefreshCw, Cpu, HardDrive, Wifi, Settings2, Download
} from 'lucide-react'
import { useClickThrough } from '../hooks/useClickThrough'

// MCP Log Entry type
interface MCPLogEntry {
  id: string
  timestamp: number
  type: 'info' | 'action' | 'success' | 'error' | 'warning' | 'instruction' | 'tool_call' | 'tool_result'
  mcpName: string
  message: string
  details?: string
  toolName?: string
  toolArgs?: Record<string, any>
  toolResult?: any
}

// Terminal Log Entry type
interface TerminalLogEntry {
  id: string
  timestamp: number
  type: 'command' | 'output' | 'error' | 'info' | 'success' | 'warning'
  command?: string
  message: string
  details?: string
  commandId?: string
}

interface ConsolePageProps {
  type: 'mcp' | 'terminal'
}

// System Environment Info type
interface SystemEnvInfo {
  platform: string
  arch: string
  macOSVersion: string | null
  shell: string
  brewAvailable: boolean
  availableToolsCount: number
  totalToolsCount: number
  missingEssentialCount: number
  scanStatus: 'idle' | 'scanning' | 'completed' | 'error'
  scanDurationMs: number
}

const ConsolePage: React.FC<ConsolePageProps> = ({ type }) => {
  const [logs, setLogs] = useState<(MCPLogEntry | TerminalLogEntry)[]>([])
  const [expandedLogs, setExpandedLogs] = useState<Set<string>>(new Set())
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [activeMCPs, setActiveMCPs] = useState<string[]>([])
  const [isExecuting, setIsExecuting] = useState(false)
  const [ghostMode, setGhostMode] = useState(false)
  const [systemEnv, setSystemEnv] = useState<SystemEnvInfo | null>(null)
  const [isLoadingEnv, setIsLoadingEnv] = useState(false)
  const [showSystemInfo, setShowSystemInfo] = useState(false)
  const logsEndRef = useRef<HTMLDivElement>(null)

  // Track completed commands by their commandId
  const [completedCommands, setCompletedCommands] = useState<Set<string>>(new Set())

  // Track the current running command ID for cancellation
  const [currentCommandId, setCurrentCommandId] = useState<string | null>(null)

  // Initialize click-through behavior for ghost mode
  useClickThrough()

  // Fetch and track ghost mode state
  useEffect(() => {
    const fetchGhostMode = async () => {
      try {
        const result = await window.electronAPI.getGhostMode()
        if (result.success) {
          setGhostMode(result.enabled)
        }
      } catch (error) {
        console.warn('Failed to get ghost mode state:', error)
      }
    }
    fetchGhostMode()

    // Poll for ghost mode changes
    const interval = setInterval(fetchGhostMode, 300)
    return () => clearInterval(interval)
  }, [])

  // Fetch system environment info for terminal console
  useEffect(() => {
    if (type === 'terminal') {
      loadSystemEnvironment()
    }
  }, [type])

  const loadSystemEnvironment = async () => {
    setIsLoadingEnv(true)
    try {
      const env = await (window.electronAPI as any)?.systemEnvGetEnvironment?.()
      if (env) {
        setSystemEnv({
          platform: env.platform,
          arch: env.arch,
          macOSVersion: env.macOSVersion,
          shell: env.defaultShell,
          brewAvailable: env.packageManagers?.some((pm: any) => pm.name === 'Homebrew' && pm.available) || false,
          availableToolsCount: env.stats?.availableCount || env.cliTools?.filter((t: any) => t.available).length || 0,
          totalToolsCount: env.stats?.totalTools || env.cliTools?.length || 0,
          missingEssentialCount: env.stats?.missingEssentialCount || 0,
          scanStatus: env.scanStatus || 'completed',
          scanDurationMs: env.stats?.scanDurationMs || 0
        })
      }
    } catch (error) {
      console.error('Failed to load system environment:', error)
    } finally {
      setIsLoadingEnv(false)
    }
  }

  const refreshSystemEnvironment = async () => {
    setIsLoadingEnv(true)
    try {
      await (window.electronAPI as any)?.systemEnvRefresh?.()
      await loadSystemEnvironment()
    } catch (error) {
      console.error('Failed to refresh system environment:', error)
    } finally {
      setIsLoadingEnv(false)
    }
  }

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [logs])

  // Listen for logs from main process
  useEffect(() => {
    if (type === 'mcp') {
      // Listen for MCP logs
      const unsubLog = window.electronAPI?.onMCPLog?.((log: MCPLogEntry) => {
        setLogs(prev => [...prev, log])
      })
      const unsubClear = window.electronAPI?.onMCPClearLogs?.(() => {
        setLogs([])
      })

      // Load existing logs
      window.electronAPI?.mcpGetCurrentSessionLogs?.().then((existingLogs: MCPLogEntry[]) => {
        if (existingLogs?.length > 0) {
          setLogs(existingLogs)
        }
      })

      // Load active MCPs
      window.electronAPI?.mcpGetInstalled?.().then((installed: any[]) => {
        const active = installed?.filter(m => m.enabled && m.status === 'running').map(m => m.name) || []
        setActiveMCPs(active)
      })

      // Subscribe to MCP state changes
      const unsubState = window.electronAPI?.onMCPStateChanged?.((servers: any[]) => {
        const active = servers?.filter(m => m.enabled && m.status === 'running').map(m => m.name) || []
        setActiveMCPs(active)
      })

      return () => {
        unsubLog?.()
        unsubClear?.()
        unsubState?.()
      }
    } else {
      // Listen for Terminal logs
      const unsubLog = window.electronAPI?.onTerminalLog?.((log: TerminalLogEntry) => {
        setLogs(prev => [...prev, log])
        if (log.type === 'command') {
          setIsExecuting(true)
          // Track the current command ID for cancellation
          if (log.commandId) {
            setCurrentCommandId(log.commandId)
          }
        } else if (log.type === 'success' || log.type === 'error') {
          setIsExecuting(false)
          setCurrentCommandId(null)
          // Track completed commands by their commandId
          if (log.commandId) {
            setCompletedCommands(prev => new Set([...prev, log.commandId!]))
          }
        }
      })
      const unsubClear = window.electronAPI?.onTerminalClearLogs?.(() => {
        setLogs([])
        setCompletedCommands(new Set())
      })

      // Load existing logs and build completed commands set
      window.electronAPI?.terminalGetLogs?.().then((existingLogs: TerminalLogEntry[]) => {
        if (existingLogs?.length > 0) {
          setLogs(existingLogs)
          // Build set of completed command IDs from existing logs
          const completed = new Set<string>()
          existingLogs.forEach(log => {
            if ((log.type === 'success' || log.type === 'error') && log.commandId) {
              completed.add(log.commandId)
            }
          })
          setCompletedCommands(completed)
        }
      })

      return () => {
        unsubLog?.()
        unsubClear?.()
      }
    }
  }, [type])

  const handleClear = () => {
    setLogs([])
    if (type === 'mcp') {
      window.electronAPI?.consoleClearMCP?.()
    } else {
      window.electronAPI?.consoleClearTerminal?.()
    }
  }

  const handleClose = () => {
    window.electronAPI?.consoleClose?.(type)
  }

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    } catch (error) {
      console.error('Failed to copy:', error)
    }
  }

  const toggleLogExpand = (logId: string) => {
    setExpandedLogs(prev => {
      const newSet = new Set(prev)
      if (newSet.has(logId)) {
        newSet.delete(logId)
      } else {
        newSet.add(logId)
      }
      return newSet
    })
  }

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
  }

  // Get icon for log entry - for command type, check if it's completed
  const getLogIcon = (log: MCPLogEntry | TerminalLogEntry) => {
    const logType = log.type

    // For command type, check if this command has completed
    if (logType === 'command' && 'commandId' in log && log.commandId) {
      const isCompleted = completedCommands.has(log.commandId)
      if (isCompleted) {
        return <CheckCircle className="w-3 h-3 text-green-400" />
      }
      return <Loader2 className="w-3 h-3 text-blue-400 animate-spin" />
    }

    switch (logType) {
      case 'success':
      case 'tool_result':
        return <CheckCircle className="w-3 h-3 text-green-400" />
      case 'error':
        return <AlertCircle className="w-3 h-3 text-red-400" />
      case 'warning':
        return <AlertTriangle className="w-3 h-3 text-yellow-400" />
      case 'action':
      case 'tool_call':
        return <Loader2 className="w-3 h-3 text-blue-400 animate-spin" />
      case 'instruction':
        return <Info className="w-3 h-3 text-purple-400" />
      case 'output':
        return <Play className="w-3 h-3 text-purple-400" />
      default:
        return <Terminal className="w-3 h-3 text-white/50" />
    }
  }

  const getLogColor = (logType: string) => {
    switch (logType) {
      case 'success':
      case 'tool_result':
        return 'border-l-green-500/50 bg-green-500/5'
      case 'error':
        return 'border-l-red-500/50 bg-red-500/5'
      case 'warning':
        return 'border-l-yellow-500/50 bg-yellow-500/5'
      case 'action':
      case 'tool_call':
      case 'command':
        return 'border-l-blue-500/50 bg-blue-500/5'
      case 'instruction':
        return 'border-l-purple-500/50 bg-purple-500/5'
      case 'output':
        return 'border-l-purple-500/50 bg-purple-500/5'
      default:
        return 'border-l-white/20 bg-white/5'
    }
  }

  const isMCP = type === 'mcp'
  const accentColor = isMCP ? 'purple' : 'emerald'

  return (
    <div className={`h-screen w-screen bg-black/85 backdrop-blur-xl flex flex-col overflow-hidden pointer-events-auto`}>
      {/* Header - Drag region */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 drag-region cursor-move">
        <div className="flex items-center gap-2">
          {isMCP ? (
            <Terminal className="w-4 h-4 text-slate-400" />
          ) : (
            <Monitor className="w-4 h-4 text-slate-400" />
          )}
          <span className="text-xs font-semibold text-white">
            {isMCP ? 'PowerHub Console' : 'System Console'}
          </span>
          {isMCP && activeMCPs.length > 0 && (
            <span className="px-1.5 py-0.5 text-[9px] bg-slate-700/50 text-slate-300 rounded-full border border-slate-600/30">
              {activeMCPs.length} active
            </span>
          )}
          {!isMCP && isExecuting && (
            <span className="flex items-center gap-1 text-[9px] text-amber-400/80">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
              Running
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 no-drag">
          <button
            onClick={handleClear}
            className="p-1 hover:bg-white/10 rounded transition-colors"
            title="Clear logs"
          >
            <Trash2 className="w-3 h-3 text-slate-500" />
          </button>
          <button
            onClick={handleClose}
            className="p-1 hover:bg-white/10 rounded transition-colors"
            title="Close"
          >
            <X className="w-3 h-3 text-slate-500" />
          </button>
        </div>
      </div>

      {/* Active MCPs (MCP Console only) */}
      {isMCP && activeMCPs.length > 0 && (
        <div className="px-3 py-1.5 bg-white/5 border-b border-white/10">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[9px] text-white/40">Active:</span>
            {activeMCPs.map((mcp, idx) => (
              <span
                key={idx}
                className="px-1.5 py-0.5 text-[9px] bg-purple-500/20 text-purple-300 rounded"
              >
                {mcp}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* System Environment Info (Terminal Console only) */}
      {!isMCP && systemEnv && (
        <div className="border-b border-white/10">
          <button
            onClick={() => setShowSystemInfo(!showSystemInfo)}
            className="w-full px-3 py-1.5 bg-emerald-500/5 hover:bg-emerald-500/10 transition-colors flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <Cpu className="w-3 h-3 text-emerald-400" />
              <span className="text-[9px] text-white/60">
                {systemEnv.platform} ({systemEnv.arch}) • {systemEnv.availableToolsCount}/{systemEnv.totalToolsCount} tools
              </span>
              {systemEnv.brewAvailable && (
                <span className="px-1 py-0.5 text-[8px] bg-green-500/20 text-green-400 rounded">brew ✓</span>
              )}
              {systemEnv.missingEssentialCount > 0 && (
                <span className="px-1 py-0.5 text-[8px] bg-yellow-500/20 text-yellow-400 rounded">
                  {systemEnv.missingEssentialCount} missing
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  refreshSystemEnvironment()
                }}
                disabled={isLoadingEnv}
                className="p-0.5 hover:bg-white/10 rounded"
                title="Refresh system info"
              >
                <RefreshCw className={`w-2.5 h-2.5 text-white/40 ${isLoadingEnv ? 'animate-spin' : ''}`} />
              </button>
              {showSystemInfo ? (
                <ChevronUp className="w-2.5 h-2.5 text-white/40" />
              ) : (
                <ChevronDown className="w-2.5 h-2.5 text-white/40" />
              )}
            </div>
          </button>

          {showSystemInfo && (
            <div className="px-3 py-2 bg-black/30 space-y-1.5">
              <div className="grid grid-cols-2 gap-2 text-[9px]">
                <div className="flex items-center gap-1.5">
                  <HardDrive className="w-2.5 h-2.5 text-white/30" />
                  <span className="text-white/40">Platform:</span>
                  <span className="text-white/70">{systemEnv.platform}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Cpu className="w-2.5 h-2.5 text-white/30" />
                  <span className="text-white/40">Arch:</span>
                  <span className="text-white/70">{systemEnv.arch}</span>
                </div>
                {systemEnv.macOSVersion && (
                  <div className="flex items-center gap-1.5">
                    <Settings2 className="w-2.5 h-2.5 text-white/30" />
                    <span className="text-white/40">macOS:</span>
                    <span className="text-white/70">{systemEnv.macOSVersion}</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <Terminal className="w-2.5 h-2.5 text-white/30" />
                  <span className="text-white/40">Shell:</span>
                  <span className="text-white/70 truncate">{systemEnv.shell?.split('/').pop()}</span>
                </div>
              </div>

              <div className="pt-1 border-t border-white/5">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] text-white/40">CLI Tools Available</span>
                  <span className="text-[9px] text-emerald-400">
                    {systemEnv.availableToolsCount} / {systemEnv.totalToolsCount}
                  </span>
                </div>
                <div className="mt-1 h-1 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500/50 rounded-full transition-all"
                    style={{ width: `${(systemEnv.availableToolsCount / systemEnv.totalToolsCount) * 100}%` }}
                  />
                </div>
              </div>

              {systemEnv.missingEssentialCount > 0 && (
                <div className="pt-1 flex items-center gap-1 text-[9px] text-yellow-400">
                  <AlertTriangle className="w-2.5 h-2.5" />
                  <span>{systemEnv.missingEssentialCount} essential tool(s) missing</span>
                </div>
              )}

              {systemEnv.scanDurationMs > 0 && (
                <div className="pt-1 flex items-center justify-between text-[8px] text-white/30">
                  <span>Last scan: {new Date().toLocaleTimeString()}</span>
                  <span>Duration: {systemEnv.scanDurationMs}ms</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Logs */}
      <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-white/20">
        {logs.length === 0 ? (
          <div className="px-3 py-6 text-center h-full flex flex-col items-center justify-center">
            {isMCP ? (
              <>
                <Terminal className="w-8 h-8 text-white/20 mx-auto mb-2" />
                <p className="text-[10px] text-white/40">No Tools activity yet</p>
                <p className="text-[9px] text-white/30 mt-1">
                  Tools logs will appear here when tools are used
                </p>
              </>
            ) : (
              <>
                <Monitor className="w-8 h-8 text-white/20 mx-auto mb-2" />
                <p className="text-[10px] text-white/40">No system activity yet</p>
                <p className="text-[9px] text-white/30 mt-1">
                  System operations run silently in the background
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {logs.map((log) => (
              <div
                key={log.id}
                className={`px-3 py-2 border-l-2 ${getLogColor(log.type)} hover:bg-white/5 transition-colors`}
              >
                <div className="flex items-start gap-2">
                  {getLogIcon(log)}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] text-white/40 font-mono">
                        {formatTime(log.timestamp)}
                      </span>
                      {isMCP && 'mcpName' in log && (
                        <span className="text-[9px] text-purple-400 font-medium">
                          [{(log as MCPLogEntry).mcpName}]
                        </span>
                      )}
                      {isMCP && 'toolName' in log && (log as MCPLogEntry).toolName && (
                        <span className="text-[9px] text-blue-400">
                          {(log as MCPLogEntry).toolName}
                        </span>
                      )}
                      {!isMCP && 'command' in log && (log as TerminalLogEntry).command && (
                        <button
                          onClick={() => handleCopy((log as TerminalLogEntry).command!, log.id)}
                          className="p-0.5 text-white/30 hover:text-white/60"
                          title="Copy command"
                        >
                          {copiedId === log.id ? (
                            <Check className="w-2.5 h-2.5 text-green-400" />
                          ) : (
                            <Copy className="w-2.5 h-2.5" />
                          )}
                        </button>
                      )}
                    </div>

                    {/* Terminal command display */}
                    {!isMCP && 'command' in log && (log as TerminalLogEntry).command && (
                      <div className="mt-1 p-1.5 bg-black/40 rounded font-mono text-[9px] text-emerald-300 overflow-x-auto">
                        <span className="text-white/40">$ </span>
                        {(log as TerminalLogEntry).command}
                      </div>
                    )}

                    <p className="text-[10px] text-white/80 mt-0.5 break-words">
                      {log.message}
                    </p>

                    {/* MCP tool arguments */}
                    {isMCP && log.type === 'tool_call' && 'toolArgs' in log && (log as MCPLogEntry).toolArgs && Object.keys((log as MCPLogEntry).toolArgs!).length > 0 && (
                      <div className="mt-1 p-1.5 bg-blue-500/10 rounded border border-blue-500/20">
                        <span className="text-[8px] text-blue-400 uppercase tracking-wider">Arguments:</span>
                        <pre className="mt-0.5 text-[9px] text-white/60 font-mono overflow-x-auto">
                          {JSON.stringify((log as MCPLogEntry).toolArgs, null, 2)}
                        </pre>
                      </div>
                    )}

                    {/* MCP tool result */}
                    {isMCP && log.type === 'tool_result' && 'toolResult' in log && (log as MCPLogEntry).toolResult && (
                      <div className="mt-1 p-1.5 bg-green-500/10 rounded border border-green-500/20">
                        <span className="text-[8px] text-green-400 uppercase tracking-wider">Result:</span>
                        <pre className="mt-0.5 text-[9px] text-white/60 font-mono overflow-x-auto max-h-[100px]">
                          {typeof (log as MCPLogEntry).toolResult === 'string'
                            ? (log as MCPLogEntry).toolResult
                            : JSON.stringify((log as MCPLogEntry).toolResult, null, 2)}
                        </pre>
                      </div>
                    )}

                    {/* Details section */}
                    {log.details && (
                      <div className="mt-1">
                        <button
                          onClick={() => toggleLogExpand(log.id)}
                          className="text-[9px] text-white/40 hover:text-white/60 flex items-center gap-0.5"
                        >
                          {expandedLogs.has(log.id) ? (
                            <>
                              <ChevronUp className="w-2.5 h-2.5" /> Hide details
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-2.5 h-2.5" /> Show details
                            </>
                          )}
                        </button>
                        {expandedLogs.has(log.id) && (
                          <pre className="mt-1 p-1.5 bg-black/40 rounded text-[9px] text-white/60 font-mono overflow-x-auto whitespace-pre-wrap max-h-[150px]">
                            {log.details}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
            <div ref={logsEndRef} />
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-3 py-1.5 border-t border-white/10 bg-black/40 flex items-center justify-between">
        <span className="text-[9px] text-white/40">
          {logs.length} {logs.length === 1 ? 'entry' : 'entries'}
        </span>
        {!isMCP && isExecuting && (
          <button
            onClick={async () => {
              // Use the tracked currentCommandId for faster cancellation
              if (currentCommandId) {
                await window.electronAPI?.terminalCancelCommand?.(currentCommandId)
              } else {
                // Fallback: query command history if currentCommandId is not set
                const history = await window.electronAPI?.terminalGetCommandHistory?.()
                const runningCmd = history?.find((cmd: any) => cmd.status === 'running')
                if (runningCmd) {
                  await window.electronAPI?.terminalCancelCommand?.(runningCmd.id)
                }
              }
              setIsExecuting(false)
              setCurrentCommandId(null)
            }}
            className="text-[9px] text-red-400 hover:text-red-300 flex items-center gap-1"
          >
            <Square className="w-2.5 h-2.5" /> Cancel
          </button>
        )}
      </div>
    </div>
  )
}

export default ConsolePage
