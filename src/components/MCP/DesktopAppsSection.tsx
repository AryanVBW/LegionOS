import React, { useState, useEffect } from "react";
import {
  Monitor, ChevronDown, ChevronUp, ExternalLink, Info,
  Zap, RefreshCw, AlertCircle, CheckCircle, Play
} from "lucide-react";
import { DesktopAppRegistryEntry, DesktopAppInstalledState, DESKTOP_APP_REGISTRY } from "../../types/mcp";
import DesktopAppCard from "./DesktopAppCard";
import DesktopAppDetailModal from "./DesktopAppDetailModal";

interface DesktopAppsSectionProps {
  onAppSelect?: (app: DesktopAppRegistryEntry) => void;
}

const DesktopAppsSection: React.FC<DesktopAppsSectionProps> = ({ onAppSelect }) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [appStates, setAppStates] = useState<Record<string, DesktopAppInstalledState>>({});
  const [isChecking, setIsChecking] = useState(false);
  const [selectedApp, setSelectedApp] = useState<DesktopAppRegistryEntry | null>(null);

  // Check app installation status
  const checkAppStatus = async () => {
    setIsChecking(true);
    const states: Record<string, DesktopAppInstalledState> = {};

    for (const app of DESKTOP_APP_REGISTRY) {
      try {
        // Check if Figma desktop MCP server is accessible
        if (app.mcpServerConfig?.localEndpoint) {
          const response = await fetch(app.mcpServerConfig.localEndpoint, {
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
            signal: AbortSignal.timeout(2000),
          }).catch(() => null);

          if (response?.ok) {
            states[app.id] = {
              appId: app.id,
              status: 'running',
              lastChecked: new Date().toISOString(),
              mcpEnabled: true,
            };
          } else {
            // App might be installed but MCP not enabled
            states[app.id] = {
              appId: app.id,
              status: 'unknown',
              lastChecked: new Date().toISOString(),
              mcpEnabled: false,
            };
          }
        }
      } catch {
        states[app.id] = {
          appId: app.id,
          status: 'unknown',
          lastChecked: new Date().toISOString(),
          mcpEnabled: false,
        };
      }
    }

    setAppStates(states);
    setIsChecking(false);
  };

  useEffect(() => {
    checkAppStatus();
    // Check every 30 seconds
    const interval = setInterval(checkAppStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleDownload = (app: DesktopAppRegistryEntry) => {
    const platform = process.platform as 'darwin' | 'win32' | 'linux';
    const downloadUrl = app.downloadUrls[platform] || app.homepageUrl;
    window.electronAPI?.openExternal?.(downloadUrl);
  };

  const handleOpenApp = (app: DesktopAppRegistryEntry) => {
    // Try to open the app using the system
    if (app.detection?.bundleId && process.platform === 'darwin') {
      window.electronAPI?.openExternal?.(`file:///Applications/${app.name}.app`);
    }
  };

  const handleViewDetails = (app: DesktopAppRegistryEntry) => {
    setSelectedApp(app);
    onAppSelect?.(app);
  };

  // Count running apps with MCP enabled
  const runningCount = Object.values(appStates).filter(s => s.mcpEnabled).length;

  if (DESKTOP_APP_REGISTRY.length === 0) {
    return null;
  }

  return (
    <>
      <div className="mb-6">
        {/* Section Header */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full flex items-center justify-between p-3 bg-gradient-to-r from-purple-500/10 to-pink-500/10 border border-purple-500/20 rounded-lg hover:bg-purple-500/15 transition-colors mb-3"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center">
              <Monitor className="w-5 h-5 text-purple-400" />
            </div>
            <div className="text-left">
              <h3 className="font-medium text-white flex items-center gap-2">
                Desktop Apps
                <span className="text-xs text-purple-400 bg-purple-500/20 px-2 py-0.5 rounded-full">
                  {DESKTOP_APP_REGISTRY.length}
                </span>
                {runningCount > 0 && (
                  <span className="text-xs text-green-400 bg-green-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                    {runningCount} Active
                  </span>
                )}
              </h3>
              <p className="text-xs text-gray-400">Apps with built-in MCP servers</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={(e) => { e.stopPropagation(); checkAppStatus(); }}
              className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
              title="Refresh status"
            >
              <RefreshCw className={`w-4 h-4 text-gray-400 ${isChecking ? 'animate-spin' : ''}`} />
            </button>
            {isExpanded ? (
              <ChevronUp className="w-5 h-5 text-gray-400" />
            ) : (
              <ChevronDown className="w-5 h-5 text-gray-400" />
            )}
          </div>
        </button>

        {/* Apps Grid */}
        {isExpanded && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {DESKTOP_APP_REGISTRY.map((app) => (
              <DesktopAppCard
                key={app.id}
                app={app}
                installedState={appStates[app.id]}
                onDownload={() => handleDownload(app)}
                onOpenApp={() => handleOpenApp(app)}
                onViewDetails={() => handleViewDetails(app)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedApp && (
        <DesktopAppDetailModal
          app={selectedApp}
          installedState={appStates[selectedApp.id]}
          onClose={() => setSelectedApp(null)}
          onDownload={() => handleDownload(selectedApp)}
          onOpenApp={() => handleOpenApp(selectedApp)}
        />
      )}
    </>
  );
};

export default DesktopAppsSection;
