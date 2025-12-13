import React from "react";
import { 
  Monitor, Download, ExternalLink, CheckCircle, XCircle, 
  Play, RefreshCw, Shield, Zap, Info, Settings
} from "lucide-react";
import { DesktopAppRegistryEntry, DesktopAppInstalledState } from "../../types/mcp";

interface DesktopAppCardProps {
  app: DesktopAppRegistryEntry;
  installedState?: DesktopAppInstalledState;
  onDownload: () => void;
  onOpenApp?: () => void;
  onConfigure?: () => void;
  onViewDetails: () => void;
}

const DesktopAppCard: React.FC<DesktopAppCardProps> = ({
  app,
  installedState,
  onDownload,
  onOpenApp,
  onConfigure,
  onViewDetails,
}) => {
  const isInstalled = installedState?.status === 'installed' || installedState?.status === 'running';
  const isRunning = installedState?.status === 'running';
  const mcpEnabled = installedState?.mcpEnabled;

  const getStatusBadge = () => {
    if (isRunning) {
      return (
        <span className="flex items-center gap-1 text-xs text-green-400 bg-green-500/10 px-2 py-0.5 rounded-full">
          <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
          Running
        </span>
      );
    }
    if (isInstalled) {
      return (
        <span className="flex items-center gap-1 text-xs text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full">
          <CheckCircle className="w-3 h-3" />
          Installed
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1 text-xs text-gray-400 bg-white/5 px-2 py-0.5 rounded-full">
        <XCircle className="w-3 h-3" />
        Not Installed
      </span>
    );
  };

  return (
    <div 
      onClick={onViewDetails}
      className="bg-white/5 hover:bg-white/10 border border-purple-500/20 rounded-xl p-4 cursor-pointer transition-all group relative overflow-hidden"
    >
      {/* Desktop App badge */}
      <div className="absolute top-2 right-2 text-xs text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded-full flex items-center gap-1">
        <Monitor className="w-3 h-3" />
        Desktop App
      </div>

      <div className="flex items-start gap-3 mb-3">
        {/* App Icon */}
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center flex-shrink-0 border border-white/10">
          {app.icon ? (
            <img 
              src={app.icon} 
              alt={app.name} 
              className="w-8 h-8"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                e.currentTarget.nextElementSibling?.classList.remove('hidden');
              }}
            />
          ) : null}
          <Monitor className={`w-6 h-6 text-purple-400 ${app.icon ? 'hidden' : ''}`} />
        </div>

        <div className="flex-1 min-w-0 pt-1">
          <div className="flex items-center gap-2">
            <h3 className="font-medium text-white truncate">{app.name}</h3>
            {app.isVerified && <Shield className="w-3.5 h-3.5 text-purple-400" />}
          </div>
          {getStatusBadge()}
        </div>
      </div>

      <p className="text-xs text-gray-400 line-clamp-2 mb-3">{app.description}</p>

      {/* MCP Server Status */}
      {app.mcpServerConfig && (
        <div className="flex items-center gap-2 mb-3 p-2 bg-white/5 rounded-lg">
          <Zap className={`w-4 h-4 ${mcpEnabled ? 'text-green-400' : 'text-gray-500'}`} />
          <span className="text-xs text-gray-400">
            MCP Server: {mcpEnabled ? (
              <span className="text-green-400">Enabled at {app.mcpServerConfig.localEndpoint}</span>
            ) : (
              <span className="text-gray-500">Enable Dev Mode to activate</span>
            )}
          </span>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
        {!isInstalled ? (
          <button
            onClick={onDownload}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 rounded-lg text-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </button>
        ) : (
          <>
            {onOpenApp && (
              <button
                onClick={onOpenApp}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-green-500/20 hover:bg-green-500/30 text-green-300 rounded-lg text-xs transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                Open
              </button>
            )}
            {onConfigure && (
              <button
                onClick={onConfigure}
                className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-gray-300 rounded-lg text-xs transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            )}
          </>
        )}
        <button
          onClick={() => window.electronAPI?.openExternal?.(app.homepageUrl)}
          className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-gray-300 rounded-lg text-xs transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export default DesktopAppCard;

