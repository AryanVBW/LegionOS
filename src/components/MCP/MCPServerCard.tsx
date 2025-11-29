import React from "react";
import { Download, Star, CheckCircle, Settings, Play, Square, Shield, Zap } from "lucide-react";
import { MCPRegistryServer, MCPInstalledServer } from "../../types/mcp";

interface MCPServerCardProps {
  server: MCPRegistryServer;
  installed?: MCPInstalledServer;
  viewMode: 'grid' | 'list';
  onClick: () => void;
  onInstall: () => void;
  onConfigure: () => void;
}

const MCPServerCard: React.FC<MCPServerCardProps> = ({
  server, installed, viewMode, onClick, onInstall, onConfigure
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

  if (viewMode === 'list') {
    return (
      <div
        onClick={onClick}
        className="flex items-center gap-3 p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg cursor-pointer transition-all group"
      >
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500/20 to-blue-500/20 flex items-center justify-center text-xl">
          {getCategoryIcon(server.category)}
        </div>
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
        <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
          {isInstalled ? (
            <>
              <div className={`w-2 h-2 rounded-full ${isRunning ? 'bg-green-400' : 'bg-gray-400'}`} />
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
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500/20 to-blue-500/20 flex items-center justify-center text-xl">
          {getCategoryIcon(server.category)}
        </div>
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
          <button onClick={onConfigure} className="w-full py-1.5 bg-white/5 hover:bg-white/10 text-white/70 text-xs rounded-md flex items-center justify-center gap-1">
            <Settings className="w-3 h-3" /> Configure
          </button>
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
