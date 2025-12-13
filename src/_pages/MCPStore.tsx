import React, { useState, useEffect, useRef, useMemo } from "react";
import { useToast } from "../App";
import {
  Search, Filter, Download, Star, CheckCircle, XCircle, RefreshCw,
  Package, Settings, Play, Square, Trash2, ExternalLink, ChevronDown,
  Tag, Clock, Shield, Zap, AlertTriangle, Info, ArrowLeft, Grid, List, Plus, FileJson
} from "lucide-react";
import {
  MCPRegistryServer, MCPInstalledServer, MCPStoreFilters, MCPCategory,
  MCP_CATEGORIES, DEFAULT_MCP_STORE_FILTERS, DesktopAppRegistryEntry
} from "../types/mcp";
import MCPServerCard from "../components/MCP/MCPServerCard";
import MCPServerDetail from "../components/MCP/MCPServerDetail";
import MCPConfigModal from "../components/MCP/MCPConfigModal";
import MCPFilters from "../components/MCP/MCPFilters";
import MCPCustomInstallModal from "../components/MCP/MCPCustomInstallModal";
import MCPConfigEditor from "../components/MCP/MCPConfigEditor";
import DesktopAppsSection from "../components/MCP/DesktopAppsSection";

interface MCPStoreProps {
  onNavigateBack: () => void;
}

const MCPStore: React.FC<MCPStoreProps> = ({ onNavigateBack }) => {
  const { showToast } = useToast();
  const contentRef = useRef<HTMLDivElement>(null);

  // State
  const [registryServers, setRegistryServers] = useState<MCPRegistryServer[]>([]);
  const [installedServers, setInstalledServers] = useState<MCPInstalledServer[]>([]);
  const [filters, setFilters] = useState<MCPStoreFilters>(DEFAULT_MCP_STORE_FILTERS);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedServerId, setSelectedServerId] = useState<string | null>(null);
  const [configServerId, setConfigServerId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [activeTab, setActiveTab] = useState<'browse' | 'installed'>('installed');
  const [showFilters, setShowFilters] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [showCustomInstall, setShowCustomInstall] = useState(false);
  const [showConfigEditor, setShowConfigEditor] = useState(false);

  // Load data on mount
  useEffect(() => {
    loadData();
  }, []);

  // Height update
  useEffect(() => {
    const updateDimensions = () => {
      if (contentRef.current) {
        window.electronAPI?.updateContentDimensions({
          width: contentRef.current.scrollWidth,
          height: contentRef.current.scrollHeight
        });
      }
    };
    const observer = new ResizeObserver(updateDimensions);
    if (contentRef.current) observer.observe(contentRef.current);
    updateDimensions();
    return () => observer.disconnect();
  }, [registryServers, installedServers, selectedServerId]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [registry, installed, syncTime] = await Promise.all([
        window.electronAPI?.mcpGetRegistry?.() || [],
        window.electronAPI?.mcpGetInstalled?.() || [],
        window.electronAPI?.mcpGetLastSync?.() || null
      ]);
      setRegistryServers(registry);
      setInstalledServers(installed);
      setLastSync(syncTime);
    } catch (error) {
      console.error('Failed to load MCP data:', error);
      showToast('Error', 'Failed to load MCP servers', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const refreshRegistry = async () => {
    setIsLoading(true);
    try {
      const registry = await window.electronAPI?.mcpRefreshRegistry?.();
      if (registry) {
        setRegistryServers(registry);
        setLastSync(new Date().toISOString());
        showToast('Success', 'Registry refreshed successfully', 'success');
      }
    } catch (error) {
      showToast('Error', 'Failed to refresh registry', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Filter and sort servers
  const filteredServers = useMemo(() => {
    let servers = activeTab === 'installed'
      ? registryServers.filter(s => installedServers.some(i => i.registryId === s.id))
      : registryServers;

    // Search filter
    if (filters.search) {
      const search = filters.search.toLowerCase();
      servers = servers.filter(s =>
        s.name.toLowerCase().includes(search) ||
        s.description.toLowerCase().includes(search) ||
        s.tags.some(t => t.toLowerCase().includes(search))
      );
    }

    // Category filter
    if (filters.category !== 'all') {
      servers = servers.filter(s => s.category === filters.category);
    }

    // Tags filter
    if (filters.tags.length > 0) {
      servers = servers.filter(s => filters.tags.some(t => s.tags.includes(t)));
    }

    // Transport filter
    if (filters.transportType !== 'all') {
      servers = servers.filter(s => s.transportType === filters.transportType);
    }

    // Rating filter
    if (filters.minRating > 0) {
      servers = servers.filter(s => s.rating >= filters.minRating);
    }

    // Verified filter
    if (filters.showVerified) {
      servers = servers.filter(s => s.isVerified);
    }

    // Featured filter
    if (filters.showFeatured) {
      servers = servers.filter(s => s.isFeatured);
    }

    // Sort
    servers.sort((a, b) => {
      let cmp = 0;
      switch (filters.sortBy) {
        case 'name': cmp = a.name.localeCompare(b.name); break;
        case 'downloads': cmp = b.downloads - a.downloads; break;
        case 'rating': cmp = b.rating - a.rating; break;
        case 'lastUpdated': cmp = new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime(); break;
        case 'createdAt': cmp = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(); break;
      }
      return filters.sortOrder === 'desc' ? cmp : -cmp;
    });

    return servers;
  }, [registryServers, installedServers, filters, activeTab]);

  const getInstalledServer = (registryId: string) =>
    installedServers.find(s => s.registryId === registryId);

  const handleInstall = async (server: MCPRegistryServer) => {
    try {
      showToast('Installing', `Installing ${server.name}...`, 'neutral');
      const result = await window.electronAPI?.mcpInstallServer?.(server, {});
      if (result?.success) {
        showToast('Success', `${server.name} installed successfully`, 'success');
        loadData();
      } else {
        showToast('Error', result?.error || 'Installation failed', 'error');
      }
    } catch (error) {
      showToast('Error', 'Failed to install server', 'error');
    }
  };

  const handleUninstall = async (serverId: string) => {
    try {
      const success = await window.electronAPI?.mcpUninstallServer?.(serverId);
      if (success) {
        showToast('Success', 'Server uninstalled', 'success');
        loadData();
      }
    } catch (error) {
      showToast('Error', 'Failed to uninstall server', 'error');
    }
  };

  const handleToggle = async (serverId: string, enabled: boolean) => {
    try {
      await window.electronAPI?.mcpToggleServer?.(serverId, enabled);
      loadData();
    } catch (error) {
      showToast('Error', 'Failed to toggle server', 'error');
    }
  };

  const handleStart = async (serverId: string) => {
    try {
      await window.electronAPI?.mcpStartServer?.(serverId);
      showToast('Success', 'Server started', 'success');
      loadData();
    } catch (error) {
      showToast('Error', 'Failed to start server', 'error');
    }
  };

  const handleStop = async (serverId: string) => {
    try {
      await window.electronAPI?.mcpStopServer?.(serverId);
      showToast('Success', 'Server stopped', 'success');
      loadData();
    } catch (error) {
      showToast('Error', 'Failed to stop server', 'error');
    }
  };

  // Detail view
  if (selectedServerId) {
    const server = registryServers.find(s => s.id === selectedServerId);
    const installed = getInstalledServer(selectedServerId);
    if (server) {
      return (
        <MCPServerDetail
          server={server}
          installed={installed}
          onBack={() => setSelectedServerId(null)}
          onInstall={() => handleInstall(server)}
          onUninstall={() => installed && handleUninstall(installed.id)}
          onConfigure={() => installed && setConfigServerId(installed.id)}
          onStart={() => installed && handleStart(installed.id)}
          onStop={() => installed && handleStop(installed.id)}
          onToggle={(enabled: boolean) => installed && handleToggle(installed.id, enabled)}
        />
      );
    }
  }

  return (
    <div ref={contentRef} className="bg-black/85 backdrop-blur-xl rounded-lg border border-white/15 shadow-2xl pointer-events-auto w-[680px] h-[85vh] min-h-[600px] overflow-hidden flex flex-col">
      {/* Header - Drag region for window movement */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 drag-region cursor-move">
        <div className="flex items-center gap-3">
          <button onClick={onNavigateBack} className="p-1.5 hover:bg-white/10 rounded-md transition-colors no-drag">
            <ArrowLeft className="w-4 h-4 text-slate-400" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-white flex items-center gap-2">
              <Package className="w-5 h-5 text-slate-300" />
              PowerHub Store
            </h1>
            <p className="text-xs text-slate-500">Marketplace</p>
          </div>
        </div>
        <div className="flex items-center gap-2 no-drag">
          <button
            onClick={() => setShowCustomInstall(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700/40 hover:bg-slate-700/60 border border-slate-600/30 rounded-md transition-colors"
            title="Add Custom MCP"
          >
            <Plus className="w-3.5 h-3.5 text-slate-300" />
            <span className="text-xs text-slate-300">Custom</span>
          </button>
          <button
            onClick={() => setShowConfigEditor(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700/40 hover:bg-slate-700/60 border border-slate-600/30 rounded-md transition-colors"
            title="Edit MCP Config JSON"
          >
            <FileJson className="w-3.5 h-3.5 text-slate-300" />
            <span className="text-xs text-slate-300">Config</span>
          </button>
          <button onClick={refreshRegistry} disabled={isLoading} className="p-2 hover:bg-white/10 rounded-md transition-colors disabled:opacity-50">
            <RefreshCw className={`w-4 h-4 text-slate-400 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 px-4 py-2 border-b border-white/10">
        <button
          onClick={() => setActiveTab('browse')}
          className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${activeTab === 'browse' ? 'bg-purple-500 text-white' : 'text-white/60 hover:text-white hover:bg-white/10'
            }`}
        >
          Browse ({registryServers.length})
        </button>
        <button
          onClick={() => setActiveTab('installed')}
          className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${activeTab === 'installed' ? 'bg-green-500 text-white' : 'text-white/60 hover:text-white hover:bg-white/10'
            }`}
        >
          Installed ({installedServers.length})
        </button>
        <div className="flex-1" />
        <div className="flex items-center gap-1 bg-white/5 rounded-md p-0.5">
          <button onClick={() => setViewMode('grid')} className={`p-1.5 rounded ${viewMode === 'grid' ? 'bg-white/10' : ''}`}>
            <Grid className="w-3.5 h-3.5 text-white/70" />
          </button>
          <button onClick={() => setViewMode('list')} className={`p-1.5 rounded ${viewMode === 'list' ? 'bg-white/10' : ''}`}>
            <List className="w-3.5 h-3.5 text-white/70" />
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="px-4 py-2 border-b border-white/10 space-y-2">
        <div className="flex items-center gap-2">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
            <input
              type="text"
              placeholder="Search PowerHub servers..."
              value={filters.search}
              onChange={(e) => setFilters(f => ({ ...f, search: e.target.value }))}
              className="w-full pl-9 pr-3 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`p-2 rounded-lg border transition-colors ${showFilters ? 'bg-purple-500/20 border-purple-500/50' : 'bg-white/5 border-white/10 hover:bg-white/10'}`}
          >
            <Filter className="w-4 h-4 text-white/70" />
          </button>
        </div>
        {showFilters && <MCPFilters filters={filters} onChange={setFilters} />}
      </div>

      {/* Server List */}
      <div className="flex-1 overflow-y-auto p-4 scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent hover:scrollbar-thumb-white/30" style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(255,255,255,0.2) transparent' }}>
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <RefreshCw className="w-6 h-6 text-purple-400 animate-spin" />
          </div>
        ) : filteredServers.length === 0 ? (
          <div className="text-center py-12">
            <Package className="w-12 h-12 text-white/20 mx-auto mb-3" />
            <p className="text-white/50">No servers found</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Desktop Apps Section - Show when browsing without search */}
            {activeTab === 'browse' && !filters.search && (
              <DesktopAppsSection
                onAppSelect={(app: DesktopAppRegistryEntry) => {
                  // Find related MCP server and select it
                  if (app.relatedMCPServers && app.relatedMCPServers.length > 0) {
                    const relatedServer = registryServers.find(s =>
                      app.relatedMCPServers?.includes(s.id)
                    );
                    if (relatedServer) {
                      setSelectedServerId(relatedServer.id);
                    }
                  }
                }}
              />
            )}

            {/* Featured/Top MCPs Section - Show only when browsing without search */}
            {activeTab === 'browse' && !filters.search && !filters.showFeatured && (
              <div className="mb-4">
                <div className="flex items-center gap-2 mb-3">
                  <Zap className="w-4 h-4 text-yellow-400" />
                  <h2 className="text-sm font-semibold text-white">Top Test MCPs</h2>
                  <span className="text-xs text-white/40">Popular integrations to get started</span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {/* Priority order: Browser MCP, Chrome DevTools, then other featured */}
                  {[
                    registryServers.find(s => s.id === 'mcp-server-browser'),
                    registryServers.find(s => s.id === 'mcp-server-chrome-devtools'),
                    ...registryServers.filter(s => s.isFeatured && !['mcp-server-browser', 'mcp-server-chrome-devtools'].includes(s.id))
                  ]
                    .filter(Boolean)
                    .slice(0, 5)
                    .map(server => server && (
                      <button
                        key={server.id}
                        onClick={() => setSelectedServerId(server.id)}
                        className="flex flex-col items-center gap-1.5 p-2.5 bg-purple-500/10 hover:bg-purple-500/20 border border-white/10 hover:border-purple-500/30 rounded-lg transition-all group relative"
                      >
                        <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                          {server.id === 'mcp-server-browser' && <img src="/mcp-icons/browser-use.svg" alt="Browser MCP" className="w-5 h-5" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                          {server.id === 'mcp-server-browser' && <span className="text-lg hidden">🌐</span>}
                          {server.id === 'mcp-server-chrome-devtools' && <img src="/mcp-icons/chrome-devtools.svg" alt="Chrome DevTools" className="w-5 h-5" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                          {server.id === 'mcp-server-chrome-devtools' && <span className="text-lg hidden">🔧</span>}
                          {server.id === 'mcp-server-github' && <img src="/mcp-icons/github.svg" alt="GitHub" className="w-5 h-5" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                          {server.id === 'mcp-server-supabase' && <img src="/mcp-icons/supabase.svg" alt="Supabase" className="w-5 h-5" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                          {server.id === 'mcp-server-notion' && <img src="/mcp-icons/notion.svg" alt="Notion" className="w-5 h-5" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                          {server.id === 'mcp-server-figma' && <img src="/mcp-icons/figma.svg" alt="Figma" className="w-5 h-5" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                          {!['mcp-server-github', 'mcp-server-supabase', 'mcp-server-notion', 'mcp-server-figma', 'mcp-server-browser', 'mcp-server-chrome-devtools'].includes(server.id) && (
                            <span className="text-lg">📦</span>
                          )}
                        </div>
                        <span className="text-[10px] text-white/70 group-hover:text-white truncate w-full text-center">{server.name}</span>
                        {getInstalledServer(server.id) && (
                          <div className="w-1.5 h-1.5 rounded-full bg-green-400 absolute top-1 right-1" />
                        )}
                      </button>
                    ))}
                </div>
              </div>
            )}

            {/* All Servers Grid/List */}
            <div className={viewMode === 'grid' ? 'grid grid-cols-2 gap-3' : 'space-y-2'}>
              {filteredServers.map(server => (
                <MCPServerCard
                  key={server.id}
                  server={server}
                  installed={getInstalledServer(server.id)}
                  viewMode={viewMode}
                  onClick={() => setSelectedServerId(server.id)}
                  onInstall={() => handleInstall(server)}
                  onConfigure={() => {
                    const inst = getInstalledServer(server.id);
                    if (inst) setConfigServerId(inst.id);
                  }}
                  onToggle={(enabled: boolean) => {
                    const inst = getInstalledServer(server.id);
                    if (inst) handleToggle(inst.id, enabled);
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2 border-t border-white/10 flex items-center justify-between text-xs text-white/40">
        <span>{filteredServers.length} servers</span>
        {lastSync && <span>Last sync: {new Date(lastSync).toLocaleString()}</span>}
      </div>

      {/* Config Modal */}
      {configServerId && (
        <MCPConfigModal
          server={installedServers.find(s => s.id === configServerId)!}
          registryServer={registryServers.find(s => s.id === installedServers.find(i => i.id === configServerId)?.registryId)}
          onClose={() => setConfigServerId(null)}
          onSave={async (updates: Partial<Pick<MCPInstalledServer, 'enabled' | 'envVars' | 'settings' | 'transport'>>) => {
            await window.electronAPI?.mcpUpdateConfig?.(configServerId, updates);
            loadData();
            setConfigServerId(null);
          }}
        />
      )}

      {/* Custom Install Modal */}
      {showCustomInstall && (
        <MCPCustomInstallModal
          onClose={() => setShowCustomInstall(false)}
          onInstalled={() => {
            loadData();
            showToast('Success', 'Custom MCP installed successfully', 'success');
          }}
        />
      )}

      {/* Config Editor Modal */}
      {showConfigEditor && (
        <MCPConfigEditor
          onClose={() => setShowConfigEditor(false)}
          onSaved={() => {
            loadData();
            showToast('Success', 'MCP configuration saved', 'success');
          }}
        />
      )}
    </div>
  );
};

export default MCPStore;
