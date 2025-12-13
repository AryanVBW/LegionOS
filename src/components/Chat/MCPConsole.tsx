import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Terminal, X, Minimize2, Maximize2, AlertCircle, CheckCircle, 
  Loader2, ChevronDown, ChevronUp, Trash2, Settings, Package,
  ExternalLink, AlertTriangle, Info
} from 'lucide-react';

export interface MCPLogEntry {
  id: string;
  timestamp: number;
  type: 'info' | 'action' | 'success' | 'error' | 'warning' | 'instruction' | 'tool_call' | 'tool_result';
  mcpName: string;
  message: string;
  details?: string;
  toolName?: string;
  toolArgs?: Record<string, any>;
  toolResult?: any;
}

interface MCPConsoleProps {
  logs: MCPLogEntry[];
  isVisible: boolean;
  onClose: () => void;
  onClear: () => void;
  onOpenPowerHub: () => void;
  activeMCPs: string[];
  missingMCPs?: { name: string; reason: string }[];
}

interface MCPConsolePropsExtended extends MCPConsoleProps {
  containerBounds?: { width: number; height: number };
}

const MCPConsole: React.FC<MCPConsolePropsExtended> = ({
  logs,
  isVisible,
  onClose,
  onClear,
  onOpenPowerHub,
  activeMCPs,
  missingMCPs = [],
  containerBounds
}) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [position, setPosition] = useState({ x: 20, y: 100 });
  const [size, setSize] = useState({ width: 320, height: 300 });
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [expandedLogs, setExpandedLogs] = useState<Set<string>>(new Set());
  const consoleRef = useRef<HTMLDivElement>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);

  const MIN_WIDTH = 200;
  const MAX_WIDTH = 500;
  const MIN_HEIGHT = 150;
  const MAX_HEIGHT = 400;

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (!isMinimized && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, isMinimized]);

  // Get container bounds (chat window or viewport)
  const getBounds = useCallback(() => {
    if (containerBounds) {
      return { width: containerBounds.width, height: containerBounds.height };
    }
    // Default to viewport bounds
    return { width: window.innerWidth, height: window.innerHeight };
  }, [containerBounds]);

  // Constrain position within bounds
  const constrainPosition = useCallback((x: number, y: number, currentWidth: number, currentHeight: number) => {
    const bounds = getBounds();
    const consoleWidth = isMinimized ? MIN_WIDTH : currentWidth;
    const consoleHeight = isMinimized ? 40 : currentHeight;
    
    const maxX = Math.max(0, bounds.width - consoleWidth - 10);
    const maxY = Math.max(0, bounds.height - consoleHeight - 10);
    
    return {
      x: Math.max(10, Math.min(maxX, x)),
      y: Math.max(10, Math.min(maxY, y))
    };
  }, [getBounds, isMinimized]);

  // Dragging handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    
    // Check for resize handles
    if (target.classList.contains('resize-handle')) {
      const direction = target.dataset.direction;
      if (direction) {
        setIsResizing(direction);
        e.preventDefault();
        return;
      }
    }
    
    if (target.closest('.console-header')) {
      setIsDragging(true);
      setDragOffset({
        x: e.clientX - position.x,
        y: e.clientY - position.y
      });
    }
  }, [position]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (isDragging) {
      const newPos = constrainPosition(
        e.clientX - dragOffset.x,
        e.clientY - dragOffset.y,
        size.width,
        size.height
      );
      setPosition(newPos);
    } else if (isResizing) {
      const bounds = getBounds();
      let newWidth = size.width;
      let newHeight = size.height;
      let newX = position.x;
      let newY = position.y;

      if (isResizing.includes('e')) {
        newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, e.clientX - position.x));
        // Ensure it doesn't exceed bounds
        if (position.x + newWidth > bounds.width - 10) {
          newWidth = bounds.width - position.x - 10;
        }
      }
      if (isResizing.includes('w')) {
        const deltaX = position.x - e.clientX;
        const potentialWidth = size.width + deltaX;
        if (potentialWidth >= MIN_WIDTH && potentialWidth <= MAX_WIDTH && e.clientX >= 10) {
          newWidth = potentialWidth;
          newX = e.clientX;
        }
      }
      if (isResizing.includes('s')) {
        newHeight = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, e.clientY - position.y));
        // Ensure it doesn't exceed bounds
        if (position.y + newHeight > bounds.height - 10) {
          newHeight = bounds.height - position.y - 10;
        }
      }
      if (isResizing.includes('n')) {
        const deltaY = position.y - e.clientY;
        const potentialHeight = size.height + deltaY;
        if (potentialHeight >= MIN_HEIGHT && potentialHeight <= MAX_HEIGHT && e.clientY >= 10) {
          newHeight = potentialHeight;
          newY = e.clientY;
        }
      }

      setSize({ width: newWidth, height: newHeight });
      setPosition({ x: newX, y: newY });
    }
  }, [isDragging, isResizing, dragOffset, position, size, constrainPosition, getBounds]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setIsResizing(null);
  }, []);

  useEffect(() => {
    if (isDragging || isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, isResizing, handleMouseMove, handleMouseUp]);

  // Re-constrain position when bounds change or minimize state changes
  useEffect(() => {
    const constrained = constrainPosition(position.x, position.y, size.width, size.height);
    if (constrained.x !== position.x || constrained.y !== position.y) {
      setPosition(constrained);
    }
  }, [containerBounds, isMinimized]);

  const toggleLogExpand = (logId: string) => {
    setExpandedLogs(prev => {
      const newSet = new Set(prev);
      if (newSet.has(logId)) {
        newSet.delete(logId);
      } else {
        newSet.add(logId);
      }
      return newSet;
    });
  };

  const getLogIcon = (type: MCPLogEntry['type']) => {
    switch (type) {
      case 'success':
      case 'tool_result':
        return <CheckCircle className="w-3 h-3 text-green-400" />;
      case 'error':
        return <AlertCircle className="w-3 h-3 text-red-400" />;
      case 'warning':
        return <AlertTriangle className="w-3 h-3 text-yellow-400" />;
      case 'action':
      case 'tool_call':
        return <Loader2 className="w-3 h-3 text-blue-400 animate-spin" />;
      case 'instruction':
        return <Info className="w-3 h-3 text-purple-400" />;
      default:
        return <Terminal className="w-3 h-3 text-white/50" />;
    }
  };

  const getLogColor = (type: MCPLogEntry['type']) => {
    switch (type) {
      case 'success': 
      case 'tool_result':
        return 'border-l-green-500/50 bg-green-500/5';
      case 'error': return 'border-l-red-500/50 bg-red-500/5';
      case 'warning': return 'border-l-yellow-500/50 bg-yellow-500/5';
      case 'action': 
      case 'tool_call':
        return 'border-l-blue-500/50 bg-blue-500/5';
      case 'instruction': return 'border-l-purple-500/50 bg-purple-500/5';
      default: return 'border-l-white/20 bg-white/5';
    }
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  if (!isVisible) return null;

  return (
    <div
      ref={consoleRef}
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
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 0 60px -15px rgba(139, 92, 246, 0.2)'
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
            <div className="resize-handle absolute top-0 left-2 right-2 h-1 cursor-n-resize hover:bg-purple-500/30 transition-colors z-10" data-direction="n" />
            <div className="resize-handle absolute bottom-0 left-2 right-2 h-1 cursor-s-resize hover:bg-purple-500/30 transition-colors z-10" data-direction="s" />
            <div className="resize-handle absolute left-0 top-2 bottom-2 w-1 cursor-w-resize hover:bg-purple-500/30 transition-colors z-10" data-direction="w" />
            <div className="resize-handle absolute right-0 top-2 bottom-2 w-1 cursor-e-resize hover:bg-purple-500/30 transition-colors z-10" data-direction="e" />
            {/* Corner handles */}
            <div className="resize-handle absolute top-0 left-0 w-3 h-3 cursor-nw-resize hover:bg-purple-500/30 transition-colors rounded-tl-2xl z-10" data-direction="nw" />
            <div className="resize-handle absolute top-0 right-0 w-3 h-3 cursor-ne-resize hover:bg-purple-500/30 transition-colors rounded-tr-2xl z-10" data-direction="ne" />
            <div className="resize-handle absolute bottom-0 left-0 w-3 h-3 cursor-sw-resize hover:bg-purple-500/30 transition-colors rounded-bl-2xl z-10" data-direction="sw" />
            <div className="resize-handle absolute bottom-0 right-0 w-3 h-3 cursor-se-resize hover:bg-purple-500/30 transition-colors rounded-br-2xl z-10" data-direction="se" />
          </>
        )}
        {/* Header - Glass effect */}
        <div
          className="console-header relative z-10 flex items-center justify-between px-3 py-2.5 border-b border-white/15 cursor-grab active:cursor-grabbing"
          style={{
            background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.15) 0%, rgba(59, 130, 246, 0.15) 100%)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
          }}
        >
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-purple-400" />
            <span className="text-xs font-semibold text-white">PowerHub Console</span>
            {activeMCPs.length > 0 && (
              <span className="px-1.5 py-0.5 text-[9px] bg-green-500/20 text-green-400 rounded-full">
                {activeMCPs.length} active
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsMinimized(!isMinimized)}
              className="p-1 hover:bg-white/10 rounded transition-colors"
              title={isMinimized ? 'Expand' : 'Minimize'}
            >
              {isMinimized ? (
                <Maximize2 className="w-3 h-3 text-white/60" />
              ) : (
                <Minimize2 className="w-3 h-3 text-white/60" />
              )}
            </button>
            <button
              onClick={onClose}
              className="p-1 hover:bg-white/10 rounded transition-colors"
              title="Close"
            >
              <X className="w-3 h-3 text-white/60" />
            </button>
          </div>
        </div>

        {!isMinimized && (
          <>
            {/* Missing MCPs Warning */}
            {missingMCPs.length > 0 && (
              <div className="px-3 py-2 bg-yellow-500/10 border-b border-yellow-500/20">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-yellow-400 mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-[10px] text-yellow-300 font-medium">Missing MCPs for this task:</p>
                    <div className="mt-1 space-y-1">
                      {missingMCPs.map((mcp, idx) => (
                        <div key={idx} className="flex items-center justify-between">
                          <span className="text-[9px] text-yellow-200/80">{mcp.name}</span>
                          <button
                            onClick={onOpenPowerHub}
                            className="text-[9px] text-blue-400 hover:text-blue-300 flex items-center gap-0.5"
                          >
                            Install <ExternalLink className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Active MCPs */}
            {activeMCPs.length > 0 && (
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

            {/* Logs */}
            <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-white/20">
              {logs.length === 0 ? (
                <div className="px-3 py-6 text-center">
                  <Terminal className="w-6 h-6 text-white/20 mx-auto mb-2" />
                  <p className="text-[10px] text-white/40">No PowerHub activity yet</p>
                  <p className="text-[9px] text-white/30 mt-1">
                    PowerHub logs will appear here when tools are used
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      className={`px-3 py-2 border-l-2 ${getLogColor(log.type)} hover:bg-white/5 transition-colors`}
                    >
                      <div className="flex items-start gap-2">
                        {getLogIcon(log.type)}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] text-white/40 font-mono">
                              {formatTime(log.timestamp)}
                            </span>
                            <span className="text-[9px] text-purple-400 font-medium">
                              [{log.mcpName}]
                            </span>
                            {log.toolName && (
                              <span className="text-[9px] text-blue-400">
                                {log.toolName}
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-white/80 mt-0.5 break-words">
                            {log.message}
                          </p>
                          {/* Show tool arguments for tool_call */}
                          {log.type === 'tool_call' && log.toolArgs && Object.keys(log.toolArgs).length > 0 && (
                            <div className="mt-1 p-1.5 bg-blue-500/10 rounded border border-blue-500/20">
                              <span className="text-[8px] text-blue-400 uppercase tracking-wider">Arguments:</span>
                              <pre className="mt-0.5 text-[9px] text-white/60 font-mono overflow-x-auto">
                                {JSON.stringify(log.toolArgs, null, 2)}
                              </pre>
                            </div>
                          )}
                          {/* Show tool result for tool_result */}
                          {log.type === 'tool_result' && log.toolResult && (
                            <div className="mt-1 p-1.5 bg-green-500/10 rounded border border-green-500/20">
                              <span className="text-[8px] text-green-400 uppercase tracking-wider">Result:</span>
                              <pre className="mt-0.5 text-[9px] text-white/60 font-mono overflow-x-auto max-h-[100px]">
                                {typeof log.toolResult === 'string' 
                                  ? log.toolResult 
                                  : JSON.stringify(log.toolResult, null, 2)}
                              </pre>
                            </div>
                          )}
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
                                <pre className="mt-1 p-1.5 bg-black/40 rounded text-[9px] text-white/60 font-mono overflow-x-auto">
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
              <button
                onClick={onClear}
                className="text-[9px] text-white/40 hover:text-white/60 flex items-center gap-1"
              >
                <Trash2 className="w-2.5 h-2.5" /> Clear
              </button>
              <button
                onClick={onOpenPowerHub}
                className="text-[9px] text-purple-400 hover:text-purple-300 flex items-center gap-1"
              >
                <Package className="w-2.5 h-2.5" /> PowerHub Store
              </button>
            </div>
          </>
        )}

        {/* Minimized view */}
        {isMinimized && logs.length > 0 && (
          <div className="px-3 py-1.5 flex items-center gap-2">
            {logs[logs.length - 1] && (
              <>
                {getLogIcon(logs[logs.length - 1].type)}
                <span className="text-[9px] text-white/60 truncate">
                  {logs[logs.length - 1].message}
                </span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default MCPConsole;
