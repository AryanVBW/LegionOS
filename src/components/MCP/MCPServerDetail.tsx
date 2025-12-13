import React, { useState } from "react";
import {
  ArrowLeft, Download, Star, Shield, Zap, ExternalLink, Clock, Tag,
  Play, Square, Settings, Trash2, AlertTriangle, CheckCircle, Info,
  Code, FileText, Terminal, GitBranch, Users, RefreshCw, Key, Monitor
} from "lucide-react";
import { MCPRegistryServer, MCPInstalledServer, MCPToolSummary } from "../../types/mcp";
import FigmaDevModeStatus from "./FigmaDevModeStatus";

// Icon mapping for popular MCP servers
const SERVER_ICONS: Record<string, string> = {
  'mcp-server-github': '/mcp-icons/github.svg',
  'mcp-server-supabase': '/mcp-icons/supabase.svg',
  'mcp-server-notion': '/mcp-icons/notion.svg',
  'mcp-server-figma': '/mcp-icons/figma.svg',
  'mcp-server-figma-desktop': '/mcp-icons/figma.svg',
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
      <div className="px-4 py-3 border-b border-white/10 bg-purple-500/10">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={onBack} className="p-1.5 hover:bg-white/10 rounded-md transition-colors">
            <ArrowLeft className="w-4 h-4 text-white/70" />
          </button>
          <div className="w-12 h-12 rounded-lg bg-purple-500/20 flex items-center justify-center">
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
              <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2">
                <FileText className="w-4 h-4 text-purple-400" />
                Description
              </h3>
              <div className="bg-white/5 rounded-lg border border-white/10 p-4">
                {/* Render markdown-like content with proper formatting */}
                {(server.longDescription || server.description).split('\n').map((line, idx) => {
                  // Handle ## headers - Section headers
                  if (line.startsWith('## ')) {
                    return (
                      <div key={idx} className="mt-4 mb-2 first:mt-0">
                        <h4 className="text-white font-semibold text-sm flex items-center gap-2 border-b border-white/10 pb-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
                          {line.replace('## ', '')}
                        </h4>
                      </div>
                    );
                  }
                  // Handle # headers - Main headers
                  if (line.startsWith('# ')) {
                    return (
                      <div key={idx} className="mt-4 mb-2 first:mt-0">
                        <h3 className="text-white font-bold text-base border-b border-purple-500/30 pb-1">
                          {line.replace('# ', '')}
                        </h3>
                      </div>
                    );
                  }
                  // Handle list items
                  if (line.startsWith('- ')) {
                    const content = line.replace('- ', '');
                    // Check for inline code in list items
                    if (content.includes('`')) {
                      const parts = content.split(/(`[^`]+`)/g);
                      return (
                        <div key={idx} className="flex items-start gap-2 ml-2 mb-1">
                          <span className="text-purple-400 mt-1.5">•</span>
                          <span className="text-white/70 text-sm">
                            {parts.map((part, i) => 
                              part.startsWith('`') && part.endsWith('`') 
                                ? <code key={i} className="px-1.5 py-0.5 bg-purple-500/20 rounded text-purple-300 text-xs font-mono border border-purple-500/30">{part.slice(1, -1)}</code>
                                : part
                            )}
                          </span>
                        </div>
                      );
                    }
                    return (
                      <div key={idx} className="flex items-start gap-2 ml-2 mb-1">
                        <span className="text-purple-400 mt-1.5">•</span>
                        <span className="text-white/70 text-sm">{content}</span>
                      </div>
                    );
                  }
                  // Handle numbered list items (1. 2. 3. etc)
                  const numberedMatch = line.match(/^(\d+)\.\s+(.*)$/);
                  if (numberedMatch) {
                    return (
                      <div key={idx} className="flex items-start gap-2 ml-2 mb-1">
                        <span className="text-purple-400 font-medium text-sm min-w-[1.2rem]">{numberedMatch[1]}.</span>
                        <span className="text-white/70 text-sm">{numberedMatch[2]}</span>
                      </div>
                    );
                  }
                  // Handle code blocks (inline)
                  if (line.includes('`')) {
                    const parts = line.split(/(`[^`]+`)/g);
                    return (
                      <p key={idx} className="text-white/70 text-sm mb-1.5 leading-relaxed">
                        {parts.map((part, i) => 
                          part.startsWith('`') && part.endsWith('`') 
                            ? <code key={i} className="px-1.5 py-0.5 bg-purple-500/20 rounded text-purple-300 text-xs font-mono border border-purple-500/30">{part.slice(1, -1)}</code>
                            : part
                        )}
                      </p>
                    );
                  }
                  // Empty lines become spacing
                  if (line.trim() === '') {
                    return <div key={idx} className="h-3" />;
                  }
                  // Regular paragraphs
                  return <p key={idx} className="text-white/70 text-sm mb-1.5 leading-relaxed">{line}</p>;
                })}
              </div>
            </div>

            {/* Tags */}
            <div>
              <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2">
                <Tag className="w-4 h-4 text-blue-400" />
                Tags
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {server.tags.map(tag => (
                  <span key={tag} className="px-2.5 py-1 bg-purple-500/10 border border-white/10 rounded-full text-xs text-white/70 hover:text-white hover:border-purple-500/30 transition-colors">{tag}</span>
                ))}
              </div>
            </div>

            {/* Figma Desktop MCP - Dev Mode Instructions */}
            {server.id === 'mcp-server-figma-desktop' && (
              <div>
                <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-purple-400" />
                  Figma Dev Mode Setup
                </h3>
                <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-lg space-y-3">
                  <p className="text-xs text-white/70">
                    This MCP server runs locally through the Figma desktop app. Follow these steps to enable it:
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-start gap-2">
                      <span className="text-purple-400 font-medium text-sm min-w-[1.2rem]">1.</span>
                      <span className="text-white/70 text-sm">Download and install the <button onClick={() => window.electronAPI?.openExternal?.('https://www.figma.com/downloads/')} className="text-purple-400 hover:underline">Figma desktop app</button></span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="text-purple-400 font-medium text-sm min-w-[1.2rem]">2.</span>
                      <span className="text-white/70 text-sm">Open Figma and enable <strong className="text-white">Dev Mode</strong> by pressing <code className="px-1.5 py-0.5 bg-purple-500/20 rounded text-purple-300 text-xs font-mono">Shift+D</code></span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="text-purple-400 font-medium text-sm min-w-[1.2rem]">3.</span>
                      <span className="text-white/70 text-sm">The MCP server will be available at <code className="px-1.5 py-0.5 bg-purple-500/20 rounded text-purple-300 text-xs font-mono">http://127.0.0.1:3845/mcp</code></span>
                    </div>
                  </div>
                  <div className="mt-3 p-2 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                    <p className="text-xs text-blue-300 flex items-center gap-2">
                      <Zap className="w-3.5 h-3.5" />
                      <strong>Tip:</strong> Use selection-based workflow - select frames in Figma, then prompt your AI!
                    </p>
                  </div>
                  <button
                    onClick={() => window.electronAPI?.openExternal?.('https://developers.figma.com/docs/figma-mcp-server/local-server-installation/')}
                    className="flex items-center gap-2 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs rounded-lg transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    View Full Documentation
                  </button>
                </div>
              </div>
            )}

            {/* Figma OAuth Section - Only show for Figma servers with OAuth */}
            {(server.id === 'mcp-server-figma' || server.id === 'remote-figma-mcp') && server.oauthConfig && (
              <div>
                <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-green-400" />
                  OAuth Authentication (Recommended)
                </h3>
                <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-lg">
                  <p className="text-xs text-white/70 mb-3">
                    Connect with your Figma account using OAuth for secure, token-free authentication.
                    This is the recommended method for better security.
                  </p>
                  <button
                    onClick={() => window.electronAPI?.figmaOAuthStartFlow?.()}
                    className="flex items-center gap-2 px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white text-sm rounded-lg transition-colors"
                  >
                    <Zap className="w-4 h-4" />
                    Connect with Figma
                  </button>
                </div>
              </div>
            )}

            {/* Required Env Vars */}
            {server.requiredEnvVars.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-yellow-400" />
                  {(server.id === 'mcp-server-figma' || server.id === 'remote-figma-mcp') && server.oauthConfig
                    ? 'Alternative: API Key Authentication'
                    : 'Required Configuration'}
                </h3>
                <div className="space-y-2">
                  {server.requiredEnvVars.map(env => (
                    <div key={env.name} className="p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <code className="px-2 py-0.5 bg-yellow-500/20 rounded text-xs text-yellow-300 font-mono">{env.name}</code>
                          <span className="px-1.5 py-0.5 bg-red-500/20 text-red-300 text-[10px] rounded">Required</span>
                        </div>
                        {env.tokenUrl && (
                          <button
                            onClick={() => window.electronAPI?.openExternal?.(env.tokenUrl!)}
                            className="flex items-center gap-1 px-2 py-1 bg-slate-700/40 hover:bg-slate-700/60 text-slate-300 text-[10px] rounded transition-colors border border-slate-600/30"
                            title={`Get ${env.tokenUrlLabel || 'token'}`}
                          >
                            <Key className="w-3 h-3" />
                            {env.tokenUrlLabel || 'Get Token'}
                            <ExternalLink className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-white/60 leading-relaxed">{env.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Links */}
            <div>
              <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2">
                <ExternalLink className="w-4 h-4 text-green-400" />
                Links
              </h3>
              <div className="flex flex-wrap gap-2">
                {server.repositoryUrl && (
                  <button onClick={() => window.electronAPI?.openExternal?.(server.repositoryUrl!)} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700/30 border border-slate-600/30 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-700/50 transition-all">
                    <GitBranch className="w-3.5 h-3.5" /> Repository
                  </button>
                )}
                {server.documentationUrl && (
                  <button onClick={() => window.electronAPI?.openExternal?.(server.documentationUrl!)} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700/30 border border-slate-600/30 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-700/50 transition-all">
                    <FileText className="w-3.5 h-3.5" /> Documentation
                  </button>
                )}
                {server.homepageUrl && (
                  <button onClick={() => window.electronAPI?.openExternal?.(server.homepageUrl!)} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700/30 border border-slate-600/30 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-700/50 transition-all">
                    <ExternalLink className="w-3.5 h-3.5" /> Homepage
                  </button>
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
