import React from "react";
import { Globe, Star, CheckCircle, Settings, Wifi, WifiOff, Shield, Zap, Power, Key, ExternalLink } from "lucide-react";
import { MCPRemoteRegistryServer, MCPRemoteInstalledServer } from "../../types/mcp";

// Icon mapping for popular remote MCP servers
const REMOTE_SERVER_ICONS: Record<string, string> = {
  'remote-figma-mcp': '/mcp-icons/figma.svg',
  'remote-sentry-mcp': '/mcp-icons/sentry.svg',
  'remote-cloudflare-mcp': '/mcp-icons/cloudflare.svg',
  'remote-linear-mcp': '/mcp-icons/linear.svg',
  'remote-asana-mcp': '/mcp-icons/asana.svg',
  'remote-intercom-mcp': '/mcp-icons/intercom.svg',
  'remote-zapier-mcp': '/mcp-icons/zapier.svg',
};

interface RemoteMCPServerCardProps {
  server: MCPRemoteRegistryServer;
  installed?: MCPRemoteInstalledServer;
  viewMode: 'grid' | 'list';
  onClick: () => void;
  onInstall: () => void;
  onConfigure: () => void;
  onToggle?: (enabled: boolean) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
}

const RemoteMCPServerCard: React.FC<RemoteMCPServerCardProps> = ({
  server, installed, viewMode, onClick, onInstall, onConfigure, onToggle, onConnect, onDisconnect
}) => {
  const isInstalled = !!installed;
  const isConnected = installed?.status === 'running';
  const isConnecting = installed?.status === 'connecting';

  const formatDownloads = (n: number) => {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return n.toString();
  };

  const getCategoryIcon = (category: string) => {
    const icons: Record<string, string> = {
      'file-system': '📁', 'database': '🗄️', 'api-integration': '🔌',
      'development': '💻', 'productivity': '⚡', 'communication': '💬',
      'ai-ml': '🤖', 'security': '🔒', 'monitoring': '📊',
      'data-processing': '🔄', 'cloud-services': '☁️', 'version-control': '📝',
      'documentation': '📚', 'testing': '🧪', 'other': '📦'
    };
    return icons[category] || '📦';
  };

  const getAuthTypeLabel = (authType: string) => {
    const labels: Record<string, string> = {
      'none': 'No Auth',
      'api_key': 'API Key',
      'oauth': 'OAuth',
      'bearer': 'Bearer Token'
    };
    return labels[authType] || authType;
  };

  // Get server icon
  const getServerIcon = () => {
    const iconPath = REMOTE_SERVER_ICONS[server.id];
    if (iconPath) {
      return (
        <img 
          src={iconPath} 
          alt={server.name} 
          className="w-6 h-6 object-contain"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
            e.currentTarget.nextElementSibling?.classList.remove('hidden');
          }}
        />
      );
    }
    return null;
  };

  const renderIcon = () => {
    const customIcon = getServerIcon();
    return (
      <div className="w-10 h-10 rounded-lg bg-blue-500/15 flex items-center justify-center relative">
        {customIcon}
        <span className={customIcon ? 'hidden' : 'text-xl'}>{getCategoryIcon(server.category)}</span>
        {/* Remote indicator */}
        <div className="absolute -top-1 -right-1 w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center">
          <Globe className="w-2.5 h-2.5 text-white" />
        </div>
      </div>
    );
  };

  const renderConnectionStatus = () => {
    if (!isInstalled) return null;
    
    if (isConnecting) {
      return (
        <div className="flex items-center gap-1 text-yellow-400 text-xs">
          <div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" />
          <span>Connecting...</span>
        </div>
      );
    }
    
    if (isConnected) {
      return (
        <div className="flex items-center gap-1 text-green-400 text-xs">
          <Wifi className="w-3 h-3" />
          <span>Connected</span>
        </div>
      );
    }
    
    return (
      <div className="flex items-center gap-1 text-gray-400 text-xs">
        <WifiOff className="w-3 h-3" />
        <span>Disconnected</span>
      </div>
    );
  };

  if (viewMode === 'list') {
    return (
      <div
        onClick={onClick}
        className="flex items-center gap-3 p-3 bg-white/5 hover:bg-white/10 border border-blue-500/20 rounded-lg cursor-pointer transition-all group"
      >
        {renderIcon()}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-medium text-white truncate">{server.name}</h3>
            {server.isVerified && <Shield className="w-3.5 h-3.5 text-blue-400" />}
            <span className="text-xs text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">Remote</span>
          </div>
          <p className="text-xs text-gray-400 truncate">{server.description}</p>
        </div>
        
        <div className="flex items-center gap-2">
          {renderConnectionStatus()}
          
          <div className="flex items-center gap-1 text-gray-400 text-xs">
            <Key className="w-3 h-3" />
            <span>{getAuthTypeLabel(server.authType)}</span>
          </div>
          
          <div className="flex items-center gap-1 text-gray-400 text-xs">
            <Star className="w-3 h-3 text-yellow-400" />
            <span>{server.rating.toFixed(1)}</span>
          </div>
        </div>
        
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {isInstalled ? (
            <>
              {isConnected ? (
                <button
                  onClick={(e) => { e.stopPropagation(); onDisconnect?.(); }}
                  className="p-1.5 hover:bg-red-500/20 rounded text-red-400"
                  title="Disconnect"
                >
                  <WifiOff className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={(e) => { e.stopPropagation(); onConnect?.(); }}
                  className="p-1.5 hover:bg-green-500/20 rounded text-green-400"
                  title="Connect"
                >
                  <Wifi className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); onConfigure(); }}
                className="p-1.5 hover:bg-white/10 rounded text-gray-400"
                title="Configure"
              >
                <Settings className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              onClick={(e) => { e.stopPropagation(); onInstall(); }}
              className="px-2 py-1 bg-blue-500 hover:bg-blue-600 rounded text-white text-xs font-medium flex items-center gap-1"
            >
              <Globe className="w-3 h-3" />
              Connect
            </button>
          )}
        </div>
      </div>
    );
  }

  // Grid view
  return (
    <div
      onClick={onClick}
      className="bg-white/5 hover:bg-white/10 border border-blue-500/20 rounded-xl p-4 cursor-pointer transition-all group relative overflow-hidden"
    >
      {/* Remote badge */}
      <div className="absolute top-2 right-2 text-xs text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full flex items-center gap-1">
        <Globe className="w-3 h-3" />
        Remote
      </div>
      
      <div className="flex items-start gap-3 mb-3">
        {renderIcon()}
        <div className="flex-1 min-w-0 pt-1">
          <div className="flex items-center gap-2">
            <h3 className="font-medium text-white truncate">{server.name}</h3>
            {server.isVerified && <Shield className="w-3.5 h-3.5 text-blue-400" />}
          </div>
          {renderConnectionStatus()}
        </div>
      </div>

      <p className="text-sm text-gray-400 line-clamp-2 mb-3">{server.description}</p>

      {/* Auth type and stats */}
      <div className="flex items-center justify-between text-xs text-gray-400 mb-3">
        <div className="flex items-center gap-1">
          <Key className="w-3 h-3" />
          <span>{getAuthTypeLabel(server.authType)}</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <Star className="w-3 h-3 text-yellow-400" />
            <span>{server.rating.toFixed(1)}</span>
          </div>
          <span>{formatDownloads(server.downloads)} users</span>
        </div>
      </div>

      {/* Tools preview */}
      {server.tools.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {server.tools.slice(0, 3).map((tool, i) => (
            <span key={i} className="text-xs bg-white/5 text-gray-300 px-2 py-0.5 rounded">
              {tool.name}
            </span>
          ))}
          {server.tools.length > 3 && (
            <span className="text-xs text-gray-500">+{server.tools.length - 3} more</span>
          )}
        </div>
      )}

      {/* Action buttons */}
      <div className="flex items-center gap-2 pt-2 border-t border-white/5">
        {isInstalled ? (
          <>
            {onToggle && (
              <button
                onClick={(e) => { e.stopPropagation(); onToggle(!installed?.enabled); }}
                className={`flex-1 py-1.5 rounded text-xs font-medium flex items-center justify-center gap-1 transition-colors ${
                  installed?.enabled
                    ? 'bg-green-500/20 text-green-400 hover:bg-green-500/30'
                    : 'bg-white/5 text-gray-400 hover:bg-white/10'
                }`}
              >
                <Power className="w-3 h-3" />
                {installed?.enabled ? 'Enabled' : 'Disabled'}
              </button>
            )}
            {isConnected ? (
              <button
                onClick={(e) => { e.stopPropagation(); onDisconnect?.(); }}
                className="flex-1 py-1.5 bg-red-500/20 hover:bg-red-500/30 rounded text-red-400 text-xs font-medium flex items-center justify-center gap-1"
              >
                <WifiOff className="w-3 h-3" />
                Disconnect
              </button>
            ) : (
              <button
                onClick={(e) => { e.stopPropagation(); onConnect?.(); }}
                className="flex-1 py-1.5 bg-green-500/20 hover:bg-green-500/30 rounded text-green-400 text-xs font-medium flex items-center justify-center gap-1"
              >
                <Wifi className="w-3 h-3" />
                Connect
              </button>
            )}
            <button
              onClick={(e) => { e.stopPropagation(); onConfigure(); }}
              className="p-1.5 hover:bg-white/10 rounded text-gray-400"
              title="Configure"
            >
              <Settings className="w-4 h-4" />
            </button>
          </>
        ) : (
          <button
            onClick={(e) => { e.stopPropagation(); onInstall(); }}
            className="flex-1 py-1.5 bg-blue-500 hover:bg-blue-600 rounded text-white text-xs font-medium flex items-center justify-center gap-1"
          >
            <Globe className="w-3 h-3" />
            Add Remote Server
          </button>
        )}
      </div>

      {/* External link */}
      {server.homepageUrl && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            window.electronAPI?.openExternal?.(server.homepageUrl!);
          }}
          className="absolute bottom-2 right-2 p-1 text-slate-500 hover:text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity"
          title="Visit website"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};

export default RemoteMCPServerCard;
