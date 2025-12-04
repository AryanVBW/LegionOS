import React, { useState, useEffect } from "react";
import { X, Globe, Key, Shield, ExternalLink, Eye, EyeOff, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { MCPRemoteRegistryServer, MCPRemoteAuthConfig, MCPRemoteAuthType } from "../../types/mcp";

interface RemoteMCPConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  server: MCPRemoteRegistryServer | null;
  onInstall: (auth: MCPRemoteAuthConfig, headers?: Record<string, string>) => Promise<void>;
  isCustom?: boolean;
}

const RemoteMCPConfigModal: React.FC<RemoteMCPConfigModalProps> = ({
  isOpen,
  onClose,
  server,
  onInstall,
  isCustom = false
}) => {
  const [authType, setAuthType] = useState<MCPRemoteAuthType>('api_key');
  const [apiKey, setApiKey] = useState('');
  const [apiKeyHeader, setApiKeyHeader] = useState('Authorization');
  const [apiKeyPrefix, setApiKeyPrefix] = useState('Bearer');
  const [accessToken, setAccessToken] = useState('');
  const [customHeaders, setCustomHeaders] = useState<{ key: string; value: string }[]>([]);
  const [showApiKey, setShowApiKey] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Custom server fields
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');

  useEffect(() => {
    if (server) {
      setAuthType(server.authType);
    }
    // Reset state when modal opens
    setApiKey('');
    setAccessToken('');
    setTestResult(null);
    setError(null);
  }, [server, isOpen]);

  if (!isOpen) return null;

  const handleAddHeader = () => {
    setCustomHeaders([...customHeaders, { key: '', value: '' }]);
  };

  const handleRemoveHeader = (index: number) => {
    setCustomHeaders(customHeaders.filter((_, i) => i !== index));
  };

  const handleHeaderChange = (index: number, field: 'key' | 'value', value: string) => {
    const updated = [...customHeaders];
    updated[index][field] = value;
    setCustomHeaders(updated);
  };

  const buildAuthConfig = (): MCPRemoteAuthConfig => {
    const config: MCPRemoteAuthConfig = { type: authType };

    switch (authType) {
      case 'api_key':
        config.apiKey = apiKey;
        config.apiKeyHeader = apiKeyHeader;
        config.apiKeyPrefix = apiKeyPrefix;
        break;
      case 'bearer':
        config.accessToken = accessToken || apiKey;
        break;
      case 'oauth':
        config.accessToken = accessToken;
        break;
      case 'none':
      default:
        break;
    }

    return config;
  };

  const buildHeaders = (): Record<string, string> | undefined => {
    const headers: Record<string, string> = {};
    for (const h of customHeaders) {
      if (h.key && h.value) {
        headers[h.key] = h.value;
      }
    }
    return Object.keys(headers).length > 0 ? headers : undefined;
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    setError(null);

    try {
      const auth = buildAuthConfig();
      const headers = buildHeaders();
      
      // Build a test server config
      const testServer = {
        id: 'test-connection',
        name: isCustom ? customName : server?.name || 'Test',
        url: isCustom ? customUrl : server?.url || '',
        auth,
        headers,
        settings: {
          autoConnect: false,
          reconnectOnDisconnect: false,
          maxReconnectAttempts: 1,
          reconnectDelay: 1000,
          connectionTimeout: 10000,
          requestTimeout: 30000,
          verboseLogging: false,
          protocolVersion: '2025-03-26',
        },
        status: 'stopped' as const,
        enabled: true,
        installedAt: new Date().toISOString(),
        registryId: server?.id || 'custom',
      };

      const result = await window.electronAPI?.remoteMcpTestConnection?.(testServer);
      
      if (result?.success) {
        setTestResult({ success: true, message: 'Connection successful! Server is reachable.' });
      } else {
        setTestResult({ success: false, message: result?.error || 'Connection failed' });
      }
    } catch (err) {
      setTestResult({ success: false, message: err instanceof Error ? err.message : 'Test failed' });
    } finally {
      setIsTesting(false);
    }
  };

  const handleInstall = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const auth = buildAuthConfig();
      const headers = buildHeaders();
      await onInstall(auth, headers);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Installation failed');
    } finally {
      setIsLoading(false);
    }
  };

  const isValid = () => {
    if (isCustom) {
      if (!customName.trim() || !customUrl.trim()) return false;
    }
    
    switch (authType) {
      case 'api_key':
        return apiKey.trim().length > 0;
      case 'bearer':
        return (accessToken || apiKey).trim().length > 0;
      case 'oauth':
        return accessToken.trim().length > 0;
      case 'none':
        return true;
      default:
        return false;
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-[#1a1a2e] border border-white/10 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/15 flex items-center justify-center">
              <Globe className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">
                {isCustom ? 'Add Custom Remote Server' : `Configure ${server?.name}`}
              </h2>
              <p className="text-sm text-gray-400">
                {isCustom ? 'Connect to any MCP server via HTTP' : 'Set up authentication for this remote server'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {/* Custom server fields */}
          {isCustom && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Server Name</label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="My Remote MCP Server"
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">MCP Endpoint URL</label>
                <input
                  type="url"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://mcp.example.com/mcp"
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">
                  The URL should point to the MCP endpoint (e.g., /mcp or /sse)
                </p>
              </div>
            </>
          )}

          {/* Auth instructions */}
          {server?.authInstructions && (
            <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <Shield className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm text-slate-300">{server.authInstructions}</p>
                  {server.authUrl && (
                    <button
                      onClick={() => window.electronAPI?.openExternal?.(server.authUrl!)}
                      className="text-sm text-slate-400 hover:text-slate-200 flex items-center gap-1 mt-1 transition-colors"
                    >
                      Get your credentials <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Auth type selector */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Authentication Type</label>
            <div className="grid grid-cols-4 gap-2">
              {(['none', 'api_key', 'bearer', 'oauth'] as MCPRemoteAuthType[]).map((type) => (
                <button
                  key={type}
                  onClick={() => setAuthType(type)}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    authType === type
                      ? 'bg-blue-500 text-white'
                      : 'bg-white/5 text-gray-400 hover:bg-white/10'
                  }`}
                >
                  {type === 'none' ? 'None' : type === 'api_key' ? 'API Key' : type === 'bearer' ? 'Bearer' : 'OAuth'}
                </button>
              ))}
            </div>
          </div>

          {/* API Key fields */}
          {authType === 'api_key' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">API Key</label>
                <div className="relative">
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="Enter your API key"
                    className="w-full px-3 py-2 pr-10 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-white"
                  >
                    {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Header Name</label>
                  <input
                    type="text"
                    value={apiKeyHeader}
                    onChange={(e) => setApiKeyHeader(e.target.value)}
                    placeholder="Authorization"
                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Prefix</label>
                  <input
                    type="text"
                    value={apiKeyPrefix}
                    onChange={(e) => setApiKeyPrefix(e.target.value)}
                    placeholder="Bearer"
                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </>
          )}

          {/* Bearer token field */}
          {authType === 'bearer' && (
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Access Token</label>
              <div className="relative">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={accessToken || apiKey}
                  onChange={(e) => setAccessToken(e.target.value)}
                  placeholder="Enter your access token"
                  className="w-full px-3 py-2 pr-10 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-white"
                >
                  {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {/* OAuth notice */}
          {authType === 'oauth' && (
            <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3">
              <p className="text-sm text-yellow-300">
                OAuth authentication requires a browser-based flow. After clicking "Connect", you'll be redirected to authenticate.
              </p>
            </div>
          )}

          {/* Custom headers */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-300">Custom Headers (Optional)</label>
              <button
                onClick={handleAddHeader}
                className="text-xs text-blue-400 hover:text-blue-300"
              >
                + Add Header
              </button>
            </div>
            {customHeaders.map((header, index) => (
              <div key={index} className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={header.key}
                  onChange={(e) => handleHeaderChange(index, 'key', e.target.value)}
                  placeholder="Header name"
                  className="flex-1 px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 text-sm"
                />
                <input
                  type="text"
                  value={header.value}
                  onChange={(e) => handleHeaderChange(index, 'value', e.target.value)}
                  placeholder="Value"
                  className="flex-1 px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 text-sm"
                />
                <button
                  onClick={() => handleRemoveHeader(index)}
                  className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Test result */}
          {testResult && (
            <div className={`flex items-center gap-2 p-3 rounded-lg ${
              testResult.success ? 'bg-green-500/10 border border-green-500/20' : 'bg-red-500/10 border border-red-500/20'
            }`}>
              {testResult.success ? (
                <CheckCircle className="w-4 h-4 text-green-400" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-400" />
              )}
              <span className={`text-sm ${testResult.success ? 'text-green-300' : 'text-red-300'}`}>
                {testResult.message}
              </span>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
              <AlertCircle className="w-4 h-4 text-red-400" />
              <span className="text-sm text-red-300">{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-white/10">
          <button
            onClick={handleTestConnection}
            disabled={!isValid() || isTesting}
            className="px-4 py-2 bg-white/5 hover:bg-white/10 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg text-gray-300 text-sm font-medium flex items-center gap-2"
          >
            {isTesting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Testing...
              </>
            ) : (
              <>
                <Key className="w-4 h-4" />
                Test Connection
              </>
            )}
          </button>
          
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-400 hover:text-white text-sm font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleInstall}
              disabled={!isValid() || isLoading}
              className="px-4 py-2 bg-blue-500 hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg text-white text-sm font-medium flex items-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <Globe className="w-4 h-4" />
                  Connect Server
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RemoteMCPConfigModal;
