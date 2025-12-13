import React, { useState, useEffect } from "react";
import {
  Monitor, Zap, CheckCircle, XCircle, RefreshCw,
  ExternalLink, AlertCircle, Keyboard, ChevronDown, ChevronUp,
  MousePointer, Link2, Wrench, Image, Code, FileCode
} from "lucide-react";

interface FigmaDevModeStatusProps {
  onStatusChange?: (isRunning: boolean) => void;
  compact?: boolean;
}

const FigmaDevModeStatus: React.FC<FigmaDevModeStatusProps> = ({ onStatusChange, compact = false }) => {
  const [status, setStatus] = useState<'checking' | 'running' | 'not_running' | 'error'>('checking');
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [serverInfo, setServerInfo] = useState<{ name?: string; version?: string } | null>(null);

  const checkFigmaDevMode = async () => {
    setIsChecking(true);
    try {
      const response = await fetch('http://127.0.0.1:3845/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2024-11-05',
            capabilities: {},
            clientInfo: { name: 'nexus-v', version: '1.0.0' }
          }
        }),
        signal: AbortSignal.timeout(3000),
      });

      if (response.ok) {
        const data = await response.json();
        setStatus('running');
        setServerInfo({
          name: data.result?.serverInfo?.name,
          version: data.result?.serverInfo?.version,
        });
        onStatusChange?.(true);
      } else {
        setStatus('not_running');
        onStatusChange?.(false);
      }
    } catch {
      setStatus('not_running');
      onStatusChange?.(false);
    } finally {
      setLastChecked(new Date());
      setIsChecking(false);
    }
  };

  useEffect(() => {
    checkFigmaDevMode();
    // Check every 30 seconds
    const interval = setInterval(checkFigmaDevMode, 30000);
    return () => clearInterval(interval);
  }, []);

  const getStatusDisplay = () => {
    switch (status) {
      case 'checking':
        return (
          <div className="flex items-center gap-2 text-gray-400">
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span className="text-sm">Checking Figma Dev Mode...</span>
          </div>
        );
      case 'running':
        return (
          <div className="flex items-center gap-2 text-green-400">
            <CheckCircle className="w-4 h-4" />
            <span className="text-sm">Figma Dev Mode Active</span>
            <span className="text-xs text-green-400/60">• MCP Server Running</span>
          </div>
        );
      case 'not_running':
        return (
          <div className="flex items-center gap-2 text-yellow-400">
            <AlertCircle className="w-4 h-4" />
            <span className="text-sm">Figma Dev Mode Not Detected</span>
          </div>
        );
      case 'error':
        return (
          <div className="flex items-center gap-2 text-red-400">
            <XCircle className="w-4 h-4" />
            <span className="text-sm">Connection Error</span>
          </div>
        );
    }
  };

  // Available MCP tools for Figma desktop server
  const figmaTools = [
    { name: 'get_design_context', description: 'Get design info from selection/links', icon: MousePointer },
    { name: 'get_variable_defs', description: 'Extract design tokens', icon: Code },
    { name: 'get_code_connect_map', description: 'Get Code Connect mappings', icon: FileCode },
    { name: 'get_screenshot', description: 'Capture design screenshots', icon: Image },
  ];

  return (
    <div className="p-3 bg-white/5 border border-white/10 rounded-lg">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Monitor className="w-4 h-4 text-purple-400" />
          <span className="text-sm font-medium text-white">Figma Dev Mode Status</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={checkFigmaDevMode}
            disabled={isChecking}
            className="p-1.5 hover:bg-white/10 rounded-lg transition-colors disabled:opacity-50"
            title="Refresh status"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-gray-400 ${isChecking ? 'animate-spin' : ''}`} />
          </button>
          {!compact && status === 'running' && (
            <button
              onClick={() => setShowDetails(!showDetails)}
              className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
              title="Toggle details"
            >
              {showDetails ? (
                <ChevronUp className="w-3.5 h-3.5 text-gray-400" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
              )}
            </button>
          )}
        </div>
      </div>

      {getStatusDisplay()}

      {status === 'not_running' && (
        <div className="mt-3 p-2 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
          <p className="text-xs text-yellow-300 mb-2">
            To enable Figma Dev Mode:
          </p>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-white/70">
              <span className="text-yellow-400 font-medium">1.</span>
              <span>Open a Figma Design file</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-white/70">
              <span className="text-yellow-400 font-medium">2.</span>
              <Keyboard className="w-3.5 h-3.5 text-yellow-400" />
              <span>Press <code className="px-1.5 py-0.5 bg-yellow-500/20 rounded text-yellow-300 font-mono">Shift+D</code></span>
            </div>
            <div className="flex items-center gap-2 text-xs text-white/70">
              <span className="text-yellow-400 font-medium">3.</span>
              <span>Click "Enable desktop MCP server" in Dev Mode panel</span>
            </div>
          </div>
          <button
            onClick={() => window.electronAPI?.openExternal?.('https://help.figma.com/hc/en-us/articles/15023124644247-Guide-to-Dev-Mode')}
            className="mt-2 flex items-center gap-1.5 text-xs text-purple-400 hover:text-purple-300 transition-colors"
          >
            <ExternalLink className="w-3 h-3" />
            Learn more about Dev Mode
          </button>
        </div>
      )}

      {status === 'running' && (
        <>
          <div className="mt-3 p-2 bg-green-500/10 border border-green-500/20 rounded-lg">
            <p className="text-xs text-green-300 flex items-center gap-2">
              <Zap className="w-3.5 h-3.5" />
              Ready! Select frames in Figma and start prompting.
            </p>
            <p className="text-xs text-white/50 mt-1">
              Endpoint: <code className="text-green-300/70">http://127.0.0.1:3845/mcp</code>
            </p>
            {serverInfo?.version && (
              <p className="text-xs text-white/40 mt-0.5">
                Server: {serverInfo.name || 'Figma'} v{serverInfo.version}
              </p>
            )}
          </div>

          {/* Workflow hints */}
          {!compact && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="p-2 bg-purple-500/10 border border-purple-500/20 rounded-lg">
                <div className="flex items-center gap-1.5 mb-1">
                  <MousePointer className="w-3 h-3 text-purple-400" />
                  <span className="text-[10px] font-medium text-purple-300">Selection Mode</span>
                </div>
                <p className="text-[10px] text-gray-400">
                  Select frames in Figma, then prompt to implement
                </p>
              </div>
              <div className="p-2 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                <div className="flex items-center gap-1.5 mb-1">
                  <Link2 className="w-3 h-3 text-blue-400" />
                  <span className="text-[10px] font-medium text-blue-300">Link Mode</span>
                </div>
                <p className="text-[10px] text-gray-400">
                  Paste Figma links in prompts to specify designs
                </p>
              </div>
            </div>
          )}

          {/* Available tools */}
          {showDetails && !compact && (
            <div className="mt-3 p-2 bg-white/5 rounded-lg border border-white/10">
              <div className="flex items-center gap-1.5 mb-2">
                <Wrench className="w-3 h-3 text-gray-400" />
                <span className="text-xs font-medium text-white">Available Tools</span>
              </div>
              <div className="space-y-1.5">
                {figmaTools.map((tool) => (
                  <div key={tool.name} className="flex items-center gap-2 text-xs">
                    <tool.icon className="w-3 h-3 text-purple-400" />
                    <code className="text-purple-300 font-mono">{tool.name}</code>
                    <span className="text-gray-500">- {tool.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {lastChecked && (
        <p className="text-[10px] text-white/30 mt-2">
          Last checked: {lastChecked.toLocaleTimeString()}
        </p>
      )}
    </div>
  );
};

export default FigmaDevModeStatus;
