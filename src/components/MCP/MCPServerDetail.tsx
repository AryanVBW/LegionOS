import React, { useState } from "react";
import {
  ArrowLeft, Download, Star, Shield, Zap, ExternalLink, Clock, Tag,
  Play, Square, Settings, Trash2, AlertTriangle, CheckCircle, Info,
  Code, FileText, Terminal, GitBranch, Users, RefreshCw
} from "lucide-react";
import { MCPRegistryServer, MCPInstalledServer, MCPToolSummary } from "../../types/mcp";

// Icon mapping for popular MCP servers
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
};

interface MCPServerDetailProps {
  server: MCPRegistryServer;
  installed?: MCPInstalledServer;
  onBack: () => void;
  onInstall: () => void;
  onUninstall: () => void;
  onConfigure: () => void;
  onStart: () => void;
  onStop: () => void;
  onToggle: (enabled: boolean) => void;
}

const MCPServerDetail: React.FC<MCPServerDetailProps> = ({
  server, installed, onBack, onInstall, onUninstall, onConfigure, onStart, onStop, onToggle: _onToggle
}) => {
  void _onToggle; // Suppress unused warning - will be used for enable/disable toggle
  const [activeTab, setActiveTab] = useState<'overview' | 'tools' | 'permissions' | 'versions'>('overview');
  const isInstalled = !!installed;
  const isRunning = installed?.status === 'running';

  const formatDownloads = (n: number) => {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return n.toString();
  };

  const formatDate = (date: string) => new Date(date).toLocaleDateString();

  // Get server icon
  const iconPath = SERVER_ICONS[server.id];

  return (
    <div className="bg-black/90 backdrop-blur-xl rounded-lg border border-white/15 shadow-2xl pointer-events-auto w-[680px] h-[85vh] min-h-[600px] overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/10 bg-gradient-to-r from-purple-500/10 to-blue-500/10">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={onBack} className="p-1.5 hover:bg-white/10 rounded-md transition-colors">
            <ArrowLeft className="w-4 h-4 text-white/70" />
          </button>
          <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-500/30 to-blue-500/30 flex items-center justify-center">
            {iconPath ? (
              <img src={iconPath} alt={server.name} className="w-7 h-7 object-contain" />
            ) : (
              <span className="text-2xl">📦</span>
            )}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-white">{server.name}</h1>
              {server.isVerified && <span title="Verified"><Shield className="w-4 h-4 text-blue-400" /></span>}
              {server.isFeatured && <span title="Featured"><Zap className="w-4 h-4 text-yellow-400" /></span>}
            </div>
            <p className="text-xs text-white/50">{server.packageName}</p>
          </div>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-4 text-xs text-white/60">
          <span className="flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> {formatDownloads(server.downloads)}
          </span>
          <span className="flex items-center gap-1">
            <Star className="w-3.5 h-3.5 text-yellow-400" /> {server.rating.toFixed(1)} ({server.ratingCount})
          </span>
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> v{server.version}
          </span>
          <span className="flex items-center gap-1">
            <Users className="w-3.5 h-3.5" /> {server.author.name}
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="px-4 py-2 border-b border-white/10 flex items-center gap-2">
        {isInstalled ? (
          <>
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-md ${isRunning ? 'bg-green-500/20 text-green-300' : 'bg-gray-500/20 text-gray-300'}`}>
              <div className={`w-2 h-2 rounded-full ${isRunning ? 'bg-green-400' : 'bg-gray-400'}`} />
              <span className="text-xs font-medium">{isRunning ? 'Running' : 'Stopped'}</span>
            </div>
            {isRunning ? (
              <button onClick={onStop} className="flex items-center gap-1 px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-300 rounded-md text-xs">
                <Square className="w-3 h-3" /> Stop
              </button>
            ) : (
              <button onClick={onStart} className="flex items-center gap-1 px-3 py-1.5 bg-green-500/20 hover:bg-green-500/30 text-green-300 rounded-md text-xs">
                <Play className="w-3 h-3" /> Start
              </button>
            )}
            <button onClick={onConfigure} className="flex items-center gap-1 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white/80 rounded-md text-xs">
              <Settings className="w-3 h-3" /> Configure
            </button>
            <div className="flex-1" />
            <button onClick={onUninstall} className="flex items-center gap-1 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-md text-xs">
              <Trash2 className="w-3 h-3" /> Uninstall
            </button>
          </>
        ) : (
          <button onClick={onInstall} className="flex items-center gap-1 px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white rounded-md text-sm font-medium">
            <Download className="w-4 h-4" /> Install
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 px-4 py-2 border-b border-white/10">
        {(['overview', 'tools', 'permissions', 'versions'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
              activeTab === tab ? 'bg-purple-500/20 text-purple-300' : 'text-white/60 hover:text-white hover:bg-white/10'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent hover:scrollbar-thumb-white/30" style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(255,255,255,0.2) transparent' }}>
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-medium text-white mb-2">Description</h3>
              <p className="text-sm text-white/70 whitespace-pre-wrap">{server.longDescription || server.description}</p>
            </div>

            {/* Tags */}
            <div>
              <h3 className="text-sm font-medium text-white mb-2">Tags</h3>
              <div className="flex flex-wrap gap-1">
                {server.tags.map(tag => (
                  <span key={tag} className="px-2 py-0.5 bg-white/10 rounded text-xs text-white/60">{tag}</span>
                ))}
              </div>
            </div>

            {/* Required Env Vars */}
            {server.requiredEnvVars.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-white mb-2 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-yellow-400" /> Required Configuration
                </h3>
                <div className="space-y-2">
                  {server.requiredEnvVars.map(env => (
                    <div key={env.name} className="p-2 bg-yellow-500/10 border border-yellow-500/20 rounded-md">
                      <code className="text-xs text-yellow-300">{env.name}</code>
                      <p className="text-xs text-white/60 mt-1">{env.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Links */}
            <div>
              <h3 className="text-sm font-medium text-white mb-2">Links</h3>
              <div className="flex flex-wrap gap-2">
                {server.repositoryUrl && (
                  <a href={server.repositoryUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 px-2 py-1 bg-white/10 rounded text-xs text-white/70 hover:text-white">
                    <GitBranch className="w-3 h-3" /> Repository
                  </a>
                )}
                {server.documentationUrl && (
                  <a href={server.documentationUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 px-2 py-1 bg-white/10 rounded text-xs text-white/70 hover:text-white">
                    <FileText className="w-3 h-3" /> Docs
                  </a>
                )}
                {server.homepageUrl && (
                  <a href={server.homepageUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 px-2 py-1 bg-white/10 rounded text-xs text-white/70 hover:text-white">
                    <ExternalLink className="w-3 h-3" /> Homepage
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'tools' && (
          <div className="space-y-2">
            {server.tools.length === 0 ? (
              <p className="text-sm text-white/50">No tools available</p>
            ) : (
              server.tools.map((tool: MCPToolSummary) => (
                <div key={tool.name} className="p-3 bg-white/5 border border-white/10 rounded-lg">
                  <div className="flex items-center gap-2 mb-1">
                    <Terminal className="w-4 h-4 text-purple-400" />
                    <code className="text-sm text-white font-mono">{tool.name}</code>
                    {tool.isReadOnly && <span className="px-1.5 py-0.5 bg-blue-500/20 text-blue-300 text-[10px] rounded">Read-only</span>}
                    {tool.isDestructive && <span className="px-1.5 py-0.5 bg-red-500/20 text-red-300 text-[10px] rounded">Destructive</span>}
                  </div>
                  <p className="text-xs text-white/60">{tool.description}</p>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'permissions' && (
          <div className="space-y-2">
            {server.permissions.length === 0 ? (
              <p className="text-sm text-white/50">No special permissions required</p>
            ) : (
              server.permissions.map((perm, i) => (
                <div key={i} className={`p-3 border rounded-lg ${perm.warning ? 'bg-yellow-500/10 border-yellow-500/20' : 'bg-white/5 border-white/10'}`}>
                  <div className="flex items-center gap-2 mb-1">
                    <Shield className={`w-4 h-4 ${perm.warning ? 'text-yellow-400' : 'text-blue-400'}`} />
                    <span className="text-sm text-white font-medium capitalize">{perm.type}</span>
                    <span className="text-xs text-white/50">({perm.scope})</span>
                    {perm.required && <span className="px-1.5 py-0.5 bg-red-500/20 text-red-300 text-[10px] rounded">Required</span>}
                  </div>
                  <p className="text-xs text-white/60">{perm.description}</p>
                  {perm.warning && (
                    <p className="text-xs text-yellow-300 mt-1 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> {perm.warning}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'versions' && (
          <div className="space-y-2">
            {server.versions.map((ver, i) => (
              <div key={ver.version} className={`p-3 border rounded-lg ${i === 0 ? 'bg-purple-500/10 border-purple-500/20' : 'bg-white/5 border-white/10'}`}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-white font-medium">v{ver.version}</span>
                    {i === 0 && <span className="px-1.5 py-0.5 bg-purple-500/30 text-purple-200 text-[10px] rounded">Latest</span>}
                    {ver.isPrerelease && <span className="px-1.5 py-0.5 bg-yellow-500/20 text-yellow-300 text-[10px] rounded">Pre-release</span>}
                    {ver.deprecated && <span className="px-1.5 py-0.5 bg-red-500/20 text-red-300 text-[10px] rounded">Deprecated</span>}
                  </div>
                  <span className="text-xs text-white/50">{formatDate(ver.releaseDate)}</span>
                </div>
                {ver.changelog && <p className="text-xs text-white/60">{ver.changelog}</p>}
                {ver.deprecationMessage && <p className="text-xs text-red-300 mt-1">{ver.deprecationMessage}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MCPServerDetail;
