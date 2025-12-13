import React, { useState, useRef, useEffect, useCallback } from "react"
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
  containerBounds?: { width: number; height: number }
}

const TerminalConsole: React.FC<TerminalConsoleProps> = ({
  logs,
  isVisible,
  onClose,
  onClear,
  isExecuting = false,
  onCancelExecution,
  containerBounds
}) => {
  const [isMinimized, setIsMinimized] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const logsEndRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ x: 20, y: 200 })
  const [size, setSize] = useState({ width: 360, height: 300 })
  const [isDragging, setIsDragging] = useState(false)
  const [isResizing, setIsResizing] = useState<string | null>(null)
  const dragStartPos = useRef({ x: 0, y: 0 })

  const MIN_WIDTH = 280
  const MAX_WIDTH = 500
  const MIN_HEIGHT = 150
  const MAX_HEIGHT = 400

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (!isMinimized && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [logs, isMinimized])

  // Get container bounds (chat window or viewport)
  const getBounds = useCallback(() => {
    if (containerBounds) {
      return { width: containerBounds.width, height: containerBounds.height }
    }
    // Default to viewport bounds
    return { width: window.innerWidth, height: window.innerHeight }
  }, [containerBounds])

  // Constrain position within bounds
  const constrainPosition = useCallback((x: number, y: number, currentWidth: number, currentHeight: number) => {
    const bounds = getBounds()
    const consoleWidth = isMinimized ? MIN_WIDTH : currentWidth
    const consoleHeight = isMinimized ? 40 : currentHeight
    
    const maxX = Math.max(0, bounds.width - consoleWidth - 10)
    const maxY = Math.max(0, bounds.height - consoleHeight - 10)
    
    return {
      x: Math.max(10, Math.min(maxX, x)),
      y: Math.max(10, Math.min(maxY, y))
    }
  }, [getBounds, isMinimized])

  // Handle dragging
  const handleMouseDown = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement
    
    // Check for resize handles
    if (target.classList.contains('resize-handle')) {
      const direction = target.dataset.direction
      if (direction) {
        setIsResizing(direction)
        e.preventDefault()
        return
      }
    }
    
    if (target.closest('button')) return
    if (target.closest('.terminal-header')) {
      setIsDragging(true)
      dragStartPos.current = {
        x: e.clientX - position.x,
        y: e.clientY - position.y
      }
    }
  }

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        const newPos = constrainPosition(
          e.clientX - dragStartPos.current.x,
          e.clientY - dragStartPos.current.y,
          size.width,
          size.height
        )
        setPosition(newPos)
      } else if (isResizing) {
        const bounds = getBounds()
        let newWidth = size.width
        let newHeight = size.height
        let newX = position.x
        let newY = position.y

        if (isResizing.includes('e')) {
          newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, e.clientX - position.x))
          // Ensure it doesn't exceed bounds
          if (position.x + newWidth > bounds.width - 10) {
            newWidth = bounds.width - position.x - 10
          }
        }
        if (isResizing.includes('w')) {
          const deltaX = position.x - e.clientX
          const potentialWidth = size.width + deltaX
          if (potentialWidth >= MIN_WIDTH && potentialWidth <= MAX_WIDTH && e.clientX >= 10) {
            newWidth = potentialWidth
            newX = e.clientX
          }
        }
        if (isResizing.includes('s')) {
          newHeight = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, e.clientY - position.y))
          // Ensure it doesn't exceed bounds
          if (position.y + newHeight > bounds.height - 10) {
            newHeight = bounds.height - position.y - 10
          }
        }
        if (isResizing.includes('n')) {
          const deltaY = position.y - e.clientY
          const potentialHeight = size.height + deltaY
          if (potentialHeight >= MIN_HEIGHT && potentialHeight <= MAX_HEIGHT && e.clientY >= 10) {
            newHeight = potentialHeight
            newY = e.clientY
          }
        }

        setSize({ width: newWidth, height: newHeight })
        setPosition({ x: newX, y: newY })
      }
    }

    const handleMouseUp = () => {
      setIsDragging(false)
      setIsResizing(null)
    }

    if (isDragging || isResizing) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isDragging, isResizing, position, size, constrainPosition, getBounds])

  // Re-constrain position when bounds change or minimize state changes
  useEffect(() => {
    const constrained = constrainPosition(position.x, position.y, size.width, size.height)
    if (constrained.x !== position.x || constrained.y !== position.y) {
      setPosition(constrained)
    }
  }, [containerBounds, isMinimized])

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
        left: position.x,
        top: position.y,
        width: isMinimized ? MIN_WIDTH : size.width,
        height: isMinimized ? 'auto' : size.height,
        cursor: isDragging ? 'grabbing' : 'default'
      }}
      onMouseDown={handleMouseDown}
    >
      <div
        className="rounded-2xl border border-white/20 overflow-hidden h-full flex flex-col relative"
        style={{
          background: 'rgba(10, 10, 15, 0.75)',
          backdropFilter: 'blur(40px) saturate(180%)',
          WebkitBackdropFilter: 'blur(40px) saturate(180%)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 0 60px -15px rgba(16, 185, 129, 0.2)'
        }}
      >
        {/* Glass inner glow */}
        <div
          className="absolute inset-0 pointer-events-none rounded-2xl"
          style={{
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.06) 0%, transparent 50%)',
          }}
        />
        {/* Resize handles */}
        {!isMinimized && (
          <>
            {/* Edge handles */}
            <div className="resize-handle absolute top-0 left-2 right-2 h-1 cursor-n-resize hover:bg-emerald-500/30 transition-colors z-10" data-direction="n" />
            <div className="resize-handle absolute bottom-0 left-2 right-2 h-1 cursor-s-resize hover:bg-emerald-500/30 transition-colors z-10" data-direction="s" />
            <div className="resize-handle absolute left-0 top-2 bottom-2 w-1 cursor-w-resize hover:bg-emerald-500/30 transition-colors z-10" data-direction="w" />
            <div className="resize-handle absolute right-0 top-2 bottom-2 w-1 cursor-e-resize hover:bg-emerald-500/30 transition-colors z-10" data-direction="e" />
            {/* Corner handles */}
            <div className="resize-handle absolute top-0 left-0 w-3 h-3 cursor-nw-resize hover:bg-emerald-500/30 transition-colors rounded-tl-2xl z-10" data-direction="nw" />
            <div className="resize-handle absolute top-0 right-0 w-3 h-3 cursor-ne-resize hover:bg-emerald-500/30 transition-colors rounded-tr-2xl z-10" data-direction="ne" />
            <div className="resize-handle absolute bottom-0 left-0 w-3 h-3 cursor-sw-resize hover:bg-emerald-500/30 transition-colors rounded-bl-2xl z-10" data-direction="sw" />
            <div className="resize-handle absolute bottom-0 right-0 w-3 h-3 cursor-se-resize hover:bg-emerald-500/30 transition-colors rounded-br-2xl z-10" data-direction="se" />
          </>
        )}
        {/* Header - Glass effect */}
        <div
          className="terminal-header relative z-10 flex items-center justify-between px-3 py-2.5 border-b border-white/15 cursor-grab active:cursor-grabbing select-none"
          style={{
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12) 0%, rgba(6, 182, 212, 0.08) 100%)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
          }}
        >
          <div className="flex items-center gap-2">
            <div
              className="w-6 h-6 rounded-xl flex items-center justify-center border border-emerald-400/25"
              style={{ background: 'rgba(16, 185, 129, 0.2)' }}
            >
              <Terminal className="w-3.5 h-3.5 text-emerald-300" />
            </div>
            <div>
              <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                System Console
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
                className="p-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/20 rounded-lg transition-colors"
                title="Cancel Execution"
              >
                <Square className="w-3 h-3" />
              </button>
            )}
            <button
              onClick={onClear}
              className="p-1.5 text-white/50 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              title="Clear Logs"
            >
              <Trash2 className="w-3 h-3" />
            </button>
            <button
              onClick={() => setIsMinimized(!isMinimized)}
              className="p-1.5 text-white/50 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              title={isMinimized ? "Expand" : "Minimize"}
            >
              {isMinimized ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-white/50 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
              title="Close"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Logs Content */}
        {!isMinimized && (
          <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10">
            {logs.length === 0 ? (
              <div className="p-4 text-center">
                <Terminal className="w-8 h-8 text-white/20 mx-auto mb-2" />
                <p className="text-[10px] text-white/40">No system activity yet</p>
                <p className="text-[9px] text-white/30 mt-1">
                  System operations run silently in the background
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
