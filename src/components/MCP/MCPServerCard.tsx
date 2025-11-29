import React from "react";
import { Download, Star, CheckCircle, Settings, Play, Square, Shield, Zap, Power } from "lucide-react";
import { MCPRegistryServer, MCPInstalledServer } from "../../types/mcp";

// Icon mapping for popular MCP servers - maps server ID to icon path
const SERVER_ICONS: Record<string, string> = {
  'mcp-server-github': '/mcp-icons/github.svg',
  'mcp-server-supabase': '/mcp-icons/supabase.svg',
  'mcp-server-notion': '/mcp-icons/notion.svg',
  'mcp-server-figma': '/mcp-icons/figma.svg',
  'mcp-server-linear': '/mcp-icons/linear.svg',
  'mcp-server-gitlab': '/mcp-icons/gitlab.svg',
  'mcp-server-stripe': '/mcp-icons/stripe.svg',
  'mcp-server-vercel': '/mcp-icons/vercel.svg',
  'mcp-server-sentry': '/mcp-icons/sentry.svg',
  'mcp-server-mongodb': '/mcp-icons/mongodb.svg',
  'mcp-server-playwright': '/mcp-icons/playwright.svg',
  'mcp-server-browser': '/mcp-icons/browser-use.svg',
  'mcp-server-chrome-devtools': '/mcp-icons/chrome-devtools.svg',
  'mcp-server-postgres': '/mcp-icons/neon.svg',
  'mcp-server-slack': '/mcp-icons/atlassian.svg',
  'mcp-server-puppeteer': '/mcp-icons/browserbase.svg',
  'mcp-server-brave-search': '/mcp-icons/context7.svg',
  'mcp-server-filesystem': '/mcp-icons/cap.svg',
};

interface MCPServerCardProps {
  server: MCPRegistryServer;
  installed?: MCPInstalledServer;
  viewMode: 'grid' | 'list';
  onClick: () => void;
  onInstall: () => void;
  onConfigure: () => void;
  onToggle?: (enabled: boolean) => void;
}

const MCPServerCard: React.FC<MCPServerCardProps> = ({
  server, installed, viewMode, onClick, onInstall, onConfigure, onToggle
}) => {
  const isInstalled = !!installed;
  const isRunning = installed?.status === 'running';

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

  // Get server icon - use custom icon if available, otherwise fallback to category emoji
  const getServerIcon = () => {
    const iconPath = SERVER_ICONS[server.id];
    if (iconPath) {
      return (
        <img 
          src={iconPath} 
          alt={server.name} 
          className="w-6 h-6 object-contain"
          onError={(e) => {
            // Fallback to emoji if image fails to load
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
      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500/20 to-blue-500/20 flex items-center justify-center">
        {customIcon}
        <span className={customIcon ? 'hidden' : 'text-xl'}>{getCategoryIcon(server.category)}</span>
      </div>
    );
  };

  if (viewMode === 'list') {
    return (
      <div
        onClick={onClick}
        className="flex items-center gap-3 p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg cursor-pointer transition-all group"
      >
        {renderIcon()}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-medium text-white truncate">{server.name}</h3>
            {server.isVerified && <Shield className="w-3.5 h-3.5 text-blue-400" />}
            {server.isFeatured && <Zap className="w-3.5 h-3.5 text-yellow-400" />}
          </div>
          <p className="text-xs text-white/50 truncate">{server.description}</p>
        </div>
        <div className="flex items-center gap-4 text-xs text-white/50">
          <span className="flex items-center gap-1">
            <Download className="w-3 h-3" /> {formatDownloads(server.downloads)}
          </span>
          <span className="flex items-center gap-1">
            <Star className="w-3 h-3 text-yellow-400" /> {server.rating.toFixed(1)}
          </span>
        </div>
        <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
          {isInstalled ? (
            <>
              {/* Quick Toggle Switch */}
              <button
                onClick={() => onToggle?.(!installed?.enabled)}
                className={`relative w-9 h-5 rounded-full transition-colors duration-200 ${installed?.enabled ? 'bg-green-500' : 'bg-gray-600'}`}
                title={installed?.enabled ? 'Disable MCP' : 'Enable MCP'}
              >
                <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200 ${installed?.enabled ? 'translate-x-4.5 left-0.5' : 'translate-x-0.5 left-0'}`} 
                     style={{ transform: installed?.enabled ? 'translateX(18px)' : 'translateX(2px)' }} />
              </button>
              <button onClick={onConfigure} className="p-1.5 hover:bg-white/10 rounded-md">
                <Settings className="w-4 h-4 text-white/70" />
              </button>
            </>
          ) : (
            <button onClick={onInstall} className="px-2 py-1 bg-purple-500 hover:bg-purple-600 text-white text-xs rounded-md">
              Install
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      className="p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg cursor-pointer transition-all group"
    >
      <div className="flex items-start justify-between mb-2">
        {renderIcon()}
        <div className="flex items-center gap-1">
          {server.isVerified && <Shield className="w-3.5 h-3.5 text-blue-400" />}
          {server.isFeatured && <Zap className="w-3.5 h-3.5 text-yellow-400" />}
          {isInstalled && <div className={`w-2 h-2 rounded-full ${isRunning ? 'bg-green-400' : 'bg-gray-400'}`} />}
        </div>
      </div>
      <h3 className="font-medium text-white text-sm mb-1 truncate">{server.name}</h3>
      <p className="text-xs text-white/50 line-clamp-2 mb-2 h-8">{server.description}</p>
      <div className="flex items-center justify-between text-xs text-white/40">
        <span className="flex items-center gap-1">
          <Download className="w-3 h-3" /> {formatDownloads(server.downloads)}
        </span>
        <span className="flex items-center gap-1">
          <Star className="w-3 h-3 text-yellow-400" /> {server.rating.toFixed(1)}
        </span>
      </div>
      <div className="mt-2 pt-2 border-t border-white/5" onClick={e => e.stopPropagation()}>
        {isInstalled ? (
          <div className="flex items-center gap-2">
            {/* Quick Toggle Switch for Grid View */}
            <button
              onClick={() => onToggle?.(!installed?.enabled)}
              className={`relative w-10 h-5 rounded-full transition-colors duration-200 flex-shrink-0 ${installed?.enabled ? 'bg-green-500' : 'bg-gray-600'}`}
              title={installed?.enabled ? 'Disable MCP' : 'Enable MCP'}
            >
              <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200`} 
                   style={{ transform: installed?.enabled ? 'translateX(22px)' : 'translateX(2px)' }} />
            </button>
            <button onClick={onConfigure} className="flex-1 py-1.5 bg-white/5 hover:bg-white/10 text-white/70 text-xs rounded-md flex items-center justify-center gap-1">
              <Settings className="w-3 h-3" /> Configure
            </button>
          </div>
        ) : (
          <button onClick={onInstall} className="w-full py-1.5 bg-purple-500 hover:bg-purple-600 text-white text-xs rounded-md flex items-center justify-center gap-1">
            <Download className="w-3 h-3" /> Install
          </button>
        )}
      </div>
    </div>
  );
};

export default MCPServerCard;
