import React, { useState, useEffect } from 'react';
import { 
  X, Download, Package, CheckCircle, Loader2, ExternalLink,
  AlertTriangle, Key, ChevronDown, ChevronUp
} from 'lucide-react';

interface MCPRegistryServer {
  id: string;
  name: string;
  description: string;
  packageName: string;
  installSource: string;
  installCommand: string;
  requiredEnvVars: { name: string; description: string; isSecret?: boolean }[];
  optionalEnvVars?: { name: string; description: string; defaultValue?: string }[];
  isVerified?: boolean;
  isFeatured?: boolean;
  author?: { name: string; verified?: boolean };
}

interface MCPQuickInstallProps {
  mcpName: string;
  onClose: () => void;
  onInstalled: () => void;
}

const MCPQuickInstall: React.FC<MCPQuickInstallProps> = ({
  mcpName,
  onClose,
  onInstalled
}) => {
  const [server, setServer] = useState<MCPRegistryServer | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isInstalling, setIsInstalling] = useState(false);
  const [envVars, setEnvVars] = useState<Record<string, string>>({});
  const [showOptional, setShowOptional] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [installed, setInstalled] = useState(false);

  // Load server info from registry
  useEffect(() => {
    const loadServer = async () => {
      try {
        const registry = await window.electronAPI?.mcpGetRegistry?.() || [];
        const found = registry.find((s: MCPRegistryServer) => 
          s.name.toLowerCase().includes(mcpName.toLowerCase()) ||
          s.id.toLowerCase().includes(mcpName.toLowerCase())
        );
        
        if (found) {
          setServer(found);
          // Initialize env vars with empty values
          const initialEnvVars: Record<string, string> = {};
          found.requiredEnvVars?.forEach((v: { name: string }) => {
            initialEnvVars[v.name] = '';
          });
          setEnvVars(initialEnvVars);
        } else {
          setError(`MCP "${mcpName}" not found in registry`);
        }
      } catch (err) {
        setError('Failed to load MCP information');
      } finally {
        setIsLoading(false);
      }
    };
    loadServer();
  }, [mcpName]);

  const handleInstall = async () => {
    if (!server) return;

    // Validate required env vars
    const missingVars = server.requiredEnvVars?.filter(v => !envVars[v.name]?.trim());
    if (missingVars && missingVars.length > 0) {
      setError(`Missing required: ${missingVars.map(v => v.name).join(', ')}`);
      return;
    }

    setIsInstalling(true);
    setError(null);

    try {
      const result = await window.electronAPI?.mcpInstallServer?.(server, envVars);
      if (result?.success) {
        setInstalled(true);
        setTimeout(() => {
          onInstalled();
          onClose();
        }, 1500);
      } else {
        setError(result?.error || 'Installation failed');
      }
    } catch (err: any) {
      setError(err?.message || 'Installation failed');
    } finally {
      setIsInstalling(false);
    }
  };

  if (isLoading) {
    return (
      <div
        className="fixed inset-0 z-[2147483647] flex items-center justify-center"
        style={{
          background: 'rgba(0, 0, 0, 0.4)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
        }}
      >
        <div
          className="rounded-2xl border border-white/20 p-6 w-80"
          style={{
            background: 'rgba(10, 10, 15, 0.8)',
            backdropFilter: 'blur(40px) saturate(180%)',
            WebkitBackdropFilter: 'blur(40px) saturate(180%)',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.1)'
          }}
        >
          <div className="flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 text-purple-400 animate-spin" />
            <span className="text-white/70 text-sm">Loading MCP info...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!server) {
    return (
      <div
        className="fixed inset-0 z-[2147483647] flex items-center justify-center"
        style={{
          background: 'rgba(0, 0, 0, 0.4)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
        }}
      >
        <div
          className="rounded-2xl border border-white/20 p-6 w-80"
          style={{
            background: 'rgba(10, 10, 15, 0.8)',
            backdropFilter: 'blur(40px) saturate(180%)',
            WebkitBackdropFilter: 'blur(40px) saturate(180%)',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.1)'
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white font-semibold">MCP Not Found</h3>
            <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors">
              <X className="w-4 h-4 text-white/60" />
            </button>
          </div>
          <p className="text-white/60 text-sm">{error}</p>
          <button
            onClick={onClose}
            className="mt-4 w-full py-2.5 text-white text-sm rounded-xl transition-all border border-white/15"
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
            }}
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[2147483647] flex items-center justify-center"
      style={{
        background: 'rgba(0, 0, 0, 0.4)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      }}
    >
      <div
        className="rounded-2xl border border-white/20 w-96 max-h-[80vh] overflow-hidden"
        style={{
          background: 'rgba(10, 10, 15, 0.85)',
          backdropFilter: 'blur(40px) saturate(180%)',
          WebkitBackdropFilter: 'blur(40px) saturate(180%)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 0 60px -15px rgba(139, 92, 246, 0.2)'
        }}
      >
        {/* Header - Glass effect */}
        <div
          className="flex items-center justify-between px-4 py-3 border-b border-white/15"
          style={{
            background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.12) 0%, rgba(59, 130, 246, 0.08) 100%)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
          }}
        >
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-purple-400" />
            <div>
              <h3 className="text-white font-semibold text-sm">{server.name}</h3>
              <p className="text-[10px] text-white/50">Quick Install</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors">
            <X className="w-4 h-4 text-white/60" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto max-h-[60vh] scrollbar-thin scrollbar-thumb-white/10">
          {/* Description */}
          <p className="text-white/70 text-xs mb-4">{server.description}</p>

          {/* Author & Badges */}
          <div className="flex items-center gap-2 mb-4">
            {server.author && (
              <span className="text-[10px] text-white/50">
                by {server.author.name}
                {server.author.verified && (
                  <CheckCircle className="w-3 h-3 text-blue-400 inline ml-1" />
                )}
              </span>
            )}
            {server.isVerified && (
              <span
                className="px-2 py-0.5 text-[9px] text-green-400 rounded-lg border border-green-400/25"
                style={{ background: 'rgba(16, 185, 129, 0.12)' }}
              >
                Verified
              </span>
            )}
            {server.isFeatured && (
              <span
                className="px-2 py-0.5 text-[9px] text-yellow-400 rounded-lg border border-yellow-400/25"
                style={{ background: 'rgba(234, 179, 8, 0.12)' }}
              >
                Featured
              </span>
            )}
          </div>

          {/* Required Environment Variables */}
          {server.requiredEnvVars && server.requiredEnvVars.length > 0 && (
            <div className="mb-4">
              <div className="flex items-center gap-1 mb-2">
                <Key className="w-3 h-3 text-yellow-400" />
                <span className="text-xs text-white/70 font-medium">Required Configuration</span>
              </div>
              <div className="space-y-2">
                {server.requiredEnvVars.map((envVar) => (
                  <div key={envVar.name}>
                    <label className="text-[10px] text-white/50 block mb-1">
                      {envVar.name}
                      <span className="text-red-400 ml-0.5">*</span>
                    </label>
                    <input
                      type={envVar.isSecret ? 'password' : 'text'}
                      value={envVars[envVar.name] || ''}
                      onChange={(e) => setEnvVars(prev => ({ ...prev, [envVar.name]: e.target.value }))}
                      placeholder={envVar.description}
                      className="w-full px-3 py-2 text-xs rounded-xl text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-purple-400/30 transition-all"
                      style={{
                        background: 'rgba(255, 255, 255, 0.06)',
                        border: '1px solid rgba(255, 255, 255, 0.12)',
                        backdropFilter: 'blur(8px)',
                        WebkitBackdropFilter: 'blur(8px)',
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Optional Environment Variables */}
          {server.optionalEnvVars && server.optionalEnvVars.length > 0 && (
            <div className="mb-4">
              <button
                onClick={() => setShowOptional(!showOptional)}
                className="flex items-center gap-1 text-xs text-white/50 hover:text-white/70 transition-colors"
              >
                {showOptional ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                Optional Configuration ({server.optionalEnvVars.length})
              </button>
              {showOptional && (
                <div className="mt-2 space-y-2">
                  {server.optionalEnvVars.map((envVar) => (
                    <div key={envVar.name}>
                      <label className="text-[10px] text-white/40 block mb-1">
                        {envVar.name}
                      </label>
                      <input
                        type="text"
                        value={envVars[envVar.name] || envVar.defaultValue || ''}
                        onChange={(e) => setEnvVars(prev => ({ ...prev, [envVar.name]: e.target.value }))}
                        placeholder={envVar.description}
                        className="w-full px-3 py-2 text-xs rounded-xl text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-purple-400/30 transition-all"
                        style={{
                          background: 'rgba(255, 255, 255, 0.06)',
                          border: '1px solid rgba(255, 255, 255, 0.12)',
                          backdropFilter: 'blur(8px)',
                          WebkitBackdropFilter: 'blur(8px)',
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Error - Glass effect */}
          {error && (
            <div
              className="mb-4 px-3 py-2.5 border border-red-400/25 rounded-xl flex items-start gap-2"
              style={{
                background: 'rgba(239, 68, 68, 0.1)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
              }}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-red-400 mt-0.5 flex-shrink-0" />
              <p className="text-[10px] text-red-300">{error}</p>
            </div>
          )}

          {/* Success - Glass effect */}
          {installed && (
            <div
              className="mb-4 px-3 py-2.5 border border-green-400/25 rounded-xl flex items-center gap-2"
              style={{
                background: 'rgba(16, 185, 129, 0.1)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
              }}
            >
              <CheckCircle className="w-4 h-4 text-green-400" />
              <p className="text-xs text-green-300">Successfully installed!</p>
            </div>
          )}
        </div>

        {/* Footer - Glass effect */}
        <div
          className="px-4 py-3 border-t border-white/15 flex items-center justify-between"
          style={{
            background: 'rgba(0, 0, 0, 0.25)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
          }}
        >
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs text-white/60 hover:text-white rounded-xl transition-all border border-white/10"
            style={{ background: 'rgba(255, 255, 255, 0.05)' }}
          >
            Cancel
          </button>
          <button
            onClick={handleInstall}
            disabled={isInstalling || installed}
            className="px-5 py-2 text-xs text-white rounded-xl flex items-center gap-1.5 disabled:opacity-50 transition-all border border-purple-400/30"
            style={{
              background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.6) 0%, rgba(99, 102, 241, 0.6) 100%)',
              boxShadow: '0 4px 15px rgba(139, 92, 246, 0.3)',
            }}
          >
            {isInstalling ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                Installing...
              </>
            ) : installed ? (
              <>
                <CheckCircle className="w-3 h-3" />
                Installed
              </>
            ) : (
              <>
                <Download className="w-3 h-3" />
                Install
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default MCPQuickInstall;
