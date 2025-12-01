import React, { useState, useRef, useEffect } from "react"
import { X, Terminal, ChevronDown, ChevronUp, Trash2, Copy, Check, Play, Square, Clock, CheckCircle, AlertCircle, Info, AlertTriangle, Command } from "lucide-react"

export interface TerminalLogEntry {
  id: string
  timestamp: number
  type: 'command' | 'output' | 'error' | 'info' | 'success' | 'warning'
  command?: string
  message: string
  details?: string
  commandId?: string
}

interface TerminalConsoleProps {
  logs: TerminalLogEntry[]
  isVisible: boolean
  onClose: () => void
  onClear: () => void
  isExecuting?: boolean
  onCancelExecution?: () => void
}

const TerminalConsole: React.FC<TerminalConsoleProps> = ({
  logs,
  isVisible,
  onClose,
  onClear,
  isExecuting = false,
  onCancelExecution
}) => {
  const [isMinimized, setIsMinimized] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const logsEndRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const dragStartPos = useRef({ x: 0, y: 0 })

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (!isMinimized && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [logs, isMinimized])

  // Handle dragging
  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return
    setIsDragging(true)
    dragStartPos.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y
    }
  }

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return
      setPosition({
        x: e.clientX - dragStartPos.current.x,
        y: e.clientY - dragStartPos.current.y
      })
    }

    const handleMouseUp = () => {
      setIsDragging(false)
    }

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isDragging])

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    } catch (error) {
      console.error('Failed to copy:', error)
    }
  }

  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
  }

  const getLogIcon = (type: TerminalLogEntry['type']) => {
    switch (type) {
      case 'command':
        return <Terminal className="w-3 h-3 text-blue-400" />
      case 'success':
        return <CheckCircle className="w-3 h-3 text-green-400" />
      case 'error':
        return <AlertCircle className="w-3 h-3 text-red-400" />
      case 'warning':
        return <AlertTriangle className="w-3 h-3 text-yellow-400" />
      case 'info':
        return <Info className="w-3 h-3 text-cyan-400" />
      case 'output':
        return <Play className="w-3 h-3 text-purple-400" />
      default:
        return <Terminal className="w-3 h-3 text-white/40" />
    }
  }

  const getLogColor = (type: TerminalLogEntry['type']) => {
    switch (type) {
      case 'command':
        return 'text-blue-300'
      case 'success':
        return 'text-green-300'
      case 'error':
        return 'text-red-300'
      case 'warning':
        return 'text-yellow-300'
      case 'info':
        return 'text-cyan-300'
      case 'output':
        return 'text-purple-300'
      default:
        return 'text-white/70'
    }
  }

  if (!isVisible) return null

  return (
    <div
      ref={containerRef}
      className="fixed z-[2147483646] pointer-events-auto"
      style={{
        left: `calc(100% - 380px + ${position.x}px)`,
        top: `calc(100% - 320px + ${position.y}px)`,
        transform: 'translate(-100%, -100%)'
      }}
    >
      <div className={`w-[360px] bg-black/95 backdrop-blur-xl rounded-lg border border-white/15 shadow-2xl overflow-hidden transition-all duration-200 ${isMinimized ? 'h-auto' : 'max-h-[300px]'}`}>
        {/* Header */}
        <div
          className="flex items-center justify-between px-3 py-2 border-b border-white/10 bg-gradient-to-r from-emerald-500/10 to-cyan-500/10 cursor-move select-none"
          onMouseDown={handleMouseDown}
        >
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-emerald-500/20 flex items-center justify-center">
              <Terminal className="w-3.5 h-3.5 text-emerald-300" />
            </div>
            <div>
              <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                Terminal Console
                {isExecuting && (
                  <span className="flex items-center gap-1 text-[9px] text-yellow-400 animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-yellow-400"></span>
                    Running
                  </span>
                )}
              </h3>
              <p className="text-[9px] text-white/40">{logs.length} entries</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {isExecuting && onCancelExecution && (
              <button
                onClick={onCancelExecution}
                className="p-1 text-red-400 hover:text-red-300 hover:bg-red-500/20 rounded transition-colors"
                title="Cancel Execution"
              >
                <Square className="w-3 h-3" />
              </button>
            )}
            <button
              onClick={onClear}
              className="p-1 text-white/40 hover:text-white/60 hover:bg-white/10 rounded transition-colors"
              title="Clear Logs"
            >
              <Trash2 className="w-3 h-3" />
            </button>
            <button
              onClick={() => setIsMinimized(!isMinimized)}
              className="p-1 text-white/40 hover:text-white/60 hover:bg-white/10 rounded transition-colors"
              title={isMinimized ? "Expand" : "Minimize"}
            >
              {isMinimized ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
            <button
              onClick={onClose}
              className="p-1 text-white/40 hover:text-white/60 hover:bg-white/10 rounded transition-colors"
              title="Close"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Logs Content */}
        {!isMinimized && (
          <div className="overflow-y-auto max-h-[240px] scrollbar-thin scrollbar-thumb-white/10">
            {logs.length === 0 ? (
              <div className="p-4 text-center">
                <Terminal className="w-8 h-8 text-white/20 mx-auto mb-2" />
                <p className="text-[10px] text-white/40">No terminal activity yet</p>
                <p className="text-[9px] text-white/30 mt-1">
                  Ask me to check storage, system info, etc.
                </p>
              </div>
            ) : (
              <div className="p-2 space-y-1">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="group p-2 bg-white/5 rounded-md hover:bg-white/8 transition-colors"
                  >
                    <div className="flex items-start gap-2">
                      <div className="mt-0.5 flex-shrink-0">
                        {getLogIcon(log.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-[10px] font-medium ${getLogColor(log.type)}`}>
                            {log.type.toUpperCase()}
                          </span>
                          <div className="flex items-center gap-1">
                            <span className="text-[8px] text-white/30 flex items-center gap-0.5">
                              <Clock className="w-2 h-2" />
                              {formatTimestamp(log.timestamp)}
                            </span>
                            {log.command && (
                              <button
                                onClick={() => handleCopy(log.command!, log.id)}
                                className="p-0.5 text-white/30 hover:text-white/60 opacity-0 group-hover:opacity-100 transition-opacity"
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
                        </div>
                        
                        {log.command && (
                          <div className="mt-1 p-1.5 bg-black/40 rounded font-mono text-[9px] text-emerald-300 overflow-x-auto">
                            <span className="text-white/40">$ </span>
                            {log.command}
                          </div>
                        )}
                        
                        <p className="mt-1 text-[9px] text-white/70 break-words">
                          {log.message}
                        </p>
                        
                        {log.details && (
                          <pre className="mt-1 p-1.5 bg-black/40 rounded text-[8px] text-white/50 overflow-x-auto whitespace-pre-wrap max-h-[100px]">
                            {log.details}
                          </pre>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={logsEndRef} />
              </div>
            )}
          </div>
        )}

        {/* Footer with quick commands hint */}
        {!isMinimized && logs.length === 0 && (
          <div className="px-3 py-2 border-t border-white/5 bg-white/2">
            <p className="text-[8px] text-white/30 flex items-center gap-1">
              <Command className="w-2.5 h-2.5" />
              Try: "check my storage", "system info", "running processes"
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default TerminalConsole
