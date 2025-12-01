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

const MCPConsole: React.FC<MCPConsoleProps> = ({
  logs,
  isVisible,
  onClose,
  onClear,
  onOpenPowerHub,
  activeMCPs,
  missingMCPs = []
}) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [position, setPosition] = useState({ x: 20, y: 100 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [expandedLogs, setExpandedLogs] = useState<Set<string>>(new Set());
  const consoleRef = useRef<HTMLDivElement>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (!isMinimized && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, isMinimized]);

  // Dragging handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.console-header')) {
      setIsDragging(true);
      setDragOffset({
        x: e.clientX - position.x,
        y: e.clientY - position.y
      });
    }
  }, [position]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (isDragging) {
      const newX = Math.max(0, Math.min(window.innerWidth - 300, e.clientX - dragOffset.x));
      const newY = Math.max(0, Math.min(window.innerHeight - 100, e.clientY - dragOffset.y));
      setPosition({ x: newX, y: newY });
    }
  }, [isDragging, dragOffset]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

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
        width: isMinimized ? 200 : 320,
        cursor: isDragging ? 'grabbing' : 'default'
      }}
      onMouseDown={handleMouseDown}
    >
      <div className="bg-black/95 backdrop-blur-xl rounded-lg border border-white/15 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="console-header flex items-center justify-between px-3 py-2 border-b border-white/10 bg-gradient-to-r from-purple-500/20 to-blue-500/20 cursor-grab active:cursor-grabbing">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-purple-400" />
            <span className="text-xs font-semibold text-white">MCP Console</span>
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
            <div className="max-h-[200px] overflow-y-auto scrollbar-thin scrollbar-thumb-white/20">
              {logs.length === 0 ? (
                <div className="px-3 py-6 text-center">
                  <Terminal className="w-6 h-6 text-white/20 mx-auto mb-2" />
                  <p className="text-[10px] text-white/40">No MCP activity yet</p>
                  <p className="text-[9px] text-white/30 mt-1">
                    MCP logs will appear here when tools are used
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
