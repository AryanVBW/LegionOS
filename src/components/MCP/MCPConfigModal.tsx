import React, { useState } from "react";
import { X, Save, Eye, EyeOff, AlertTriangle, ExternalLink, Key, ChevronDown, ChevronRight, Settings2 } from "lucide-react";
import { MCPInstalledServer, MCPRegistryServer, MCPServerSettings, MCPTransportConfig, LOCAL_SERVER_SETTINGS_METADATA } from "../../types/mcp";

interface MCPConfigModalProps {
  server: MCPInstalledServer;
  registryServer?: MCPRegistryServer;
  onClose: () => void;
  onSave: (updates: Partial<Pick<MCPInstalledServer, 'enabled' | 'envVars' | 'settings' | 'transport'>>) => Promise<void>;
}

const MCPConfigModal: React.FC<MCPConfigModalProps> = ({ server, registryServer, onClose, onSave }) => {
  const [envVars, setEnvVars] = useState<Record<string, string>>({ ...server.envVars });
  const [settings, setSettings] = useState<MCPServerSettings>({ ...server.settings });
  const [transport, setTransport] = useState<MCPTransportConfig>({ ...server.transport });
  const [enabled, setEnabled] = useState(server.enabled);
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);
  const [showAdvancedEnvVars, setShowAdvancedEnvVars] = useState(false);

  const requiredEnvVars = registryServer?.requiredEnvVars || [];
  const optionalEnvVars = registryServer?.optionalEnvVars || [];
  const allEnvVars = [...requiredEnvVars, ...optionalEnvVars];

  // Separate essential and advanced env vars
  const essentialEnvVars = allEnvVars.filter(e => e.settingTier !== 'advanced');
  const advancedEnvVars = allEnvVars.filter(e => e.settingTier === 'advanced');

  // Get essential and advanced settings metadata
  const essentialSettings = LOCAL_SERVER_SETTINGS_METADATA.filter(s => s.tier === 'essential');
  const advancedSettings = LOCAL_SERVER_SETTINGS_METADATA.filter(s => s.tier === 'advanced');

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSave({ enabled, envVars, settings, transport });
    } finally {
      setIsSaving(false);
    }
  };

  const toggleSecret = (name: string) => {
    setShowSecrets(prev => ({ ...prev, [name]: !prev[name] }));
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-black/95 border border-white/20 rounded-xl shadow-2xl w-[500px] max-h-[80vh] overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 gap-2">
          <h2 className="text-lg font-semibold text-white truncate flex-1 min-w-0" title={`Configure ${server.name}`}>
            Configure <span className="text-purple-300">{server.name}</span>
          </h2>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-md transition-colors flex-shrink-0">
            <X className="w-4 h-4 text-white/70" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4 max-h-[60vh] overflow-y-auto">
          {/* Enable/Disable */}
          <div className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-white/10">
            <div>
              <h3 className="text-sm font-medium text-white">Server Enabled</h3>
              <p className="text-xs text-white/50">Enable or disable this MCP server</p>
            </div>
            <button
              onClick={() => setEnabled(!enabled)}
              className={`relative w-12 h-6 rounded-full transition-colors ${enabled ? 'bg-green-500' : 'bg-gray-600'}`}
            >
              <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${enabled ? 'left-7' : 'left-1'}`} />
            </button>
          </div>

          {/* Environment Variables - Essential */}
          {essentialEnvVars.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-white mb-2">Configuration</h3>
              <div className="space-y-2">
                {essentialEnvVars.map(envDef => {
                  const isRequired = requiredEnvVars.some(e => e.name === envDef.name);
                  const isSecret = envDef.isSecret;
                  const value = envVars[envDef.name] || '';
                  const showValue = showSecrets[envDef.name];

                  return (
                    <div key={envDef.name} className="p-3 bg-white/5 rounded-lg border border-white/10">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <code className="text-xs text-purple-300">{envDef.name}</code>
                          {isRequired && <span className="px-1.5 py-0.5 bg-red-500/20 text-red-300 text-[10px] rounded">Required</span>}
                          {isSecret && <span className="px-1.5 py-0.5 bg-yellow-500/20 text-yellow-300 text-[10px] rounded">Secret</span>}
                        </div>
                        {envDef.tokenUrl && (
                          <button
                            onClick={() => window.electronAPI?.openExternal?.(envDef.tokenUrl!)}
                            className="flex items-center gap-1 px-2 py-1 bg-slate-700/40 hover:bg-slate-700/60 text-slate-300 text-[10px] rounded transition-colors border border-slate-600/30"
                            title={`Get ${envDef.tokenUrlLabel || 'token'}`}
                          >
                            <Key className="w-3 h-3" />
                            {envDef.tokenUrlLabel || 'Get Token'}
                            <ExternalLink className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-white/50 mb-2">{envDef.description}</p>
                      <div className="flex items-center gap-2">
                        <input
                          type={isSecret && !showValue ? 'password' : 'text'}
                          value={value}
                          onChange={(e) => setEnvVars(prev => ({ ...prev, [envDef.name]: e.target.value }))}
                          placeholder={envDef.example || envDef.defaultValue || `Enter ${envDef.name}`}
                          className="flex-1 px-2 py-1.5 bg-black/40 border border-white/15 rounded-md text-white text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                        />
                        {isSecret && (
                          <button onClick={() => toggleSecret(envDef.name)} className="p-1.5 hover:bg-white/10 rounded-md">
                            {showValue ? <EyeOff className="w-4 h-4 text-white/50" /> : <Eye className="w-4 h-4 text-white/50" />}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Advanced Environment Variables */}
          {advancedEnvVars.length > 0 && (
            <div className="border border-white/10 rounded-lg overflow-hidden">
              <button
                onClick={() => setShowAdvancedEnvVars(!showAdvancedEnvVars)}
                className="w-full flex items-center justify-between p-3 bg-white/5 hover:bg-white/10 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Key className="w-4 h-4 text-purple-400" />
                  <span className="text-sm text-white/80">Advanced Configuration</span>
                  <span className="px-1.5 py-0.5 bg-purple-500/20 text-purple-300 text-[10px] rounded">
                    {advancedEnvVars.length} options
                  </span>
                </div>
                {showAdvancedEnvVars ? (
                  <ChevronDown className="w-4 h-4 text-white/50" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-white/50" />
                )}
              </button>

              {showAdvancedEnvVars && (
                <div className="p-3 space-y-2 bg-black/20 border-t border-white/10">
                  {advancedEnvVars.map(envDef => {
                    const isSecret = envDef.isSecret;
                    const value = envVars[envDef.name] || '';
                    const showValue = showSecrets[envDef.name];

                    return (
                      <div key={envDef.name} className="p-2 bg-white/5 rounded-lg border border-white/10">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            <code className="text-xs text-purple-300">{envDef.name}</code>
                            {isSecret && <span className="px-1.5 py-0.5 bg-yellow-500/20 text-yellow-300 text-[10px] rounded">Secret</span>}
                          </div>
                          {envDef.tokenUrl && (
                            <button
                              onClick={() => window.electronAPI?.openExternal?.(envDef.tokenUrl!)}
                              className="flex items-center gap-1 px-2 py-1 bg-slate-700/40 hover:bg-slate-700/60 text-slate-300 text-[10px] rounded transition-colors border border-slate-600/30"
                              title={`Get ${envDef.tokenUrlLabel || 'token'}`}
                            >
                              <Key className="w-3 h-3" />
                              {envDef.tokenUrlLabel || 'Get Token'}
                              <ExternalLink className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-white/50 mb-2">{envDef.description}</p>
                        <div className="flex items-center gap-2">
                          <input
                            type={isSecret && !showValue ? 'password' : 'text'}
                            value={value}
                            onChange={(e) => setEnvVars(prev => ({ ...prev, [envDef.name]: e.target.value }))}
                            placeholder={envDef.example || envDef.defaultValue || `Enter ${envDef.name}`}
                            className="flex-1 px-2 py-1.5 bg-black/40 border border-white/15 rounded-md text-white text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                          />
                          {isSecret && (
                            <button onClick={() => toggleSecret(envDef.name)} className="p-1.5 hover:bg-white/10 rounded-md">
                              {showValue ? <EyeOff className="w-4 h-4 text-white/50" /> : <Eye className="w-4 h-4 text-white/50" />}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Runtime Settings - Essential */}
          <div>
            <h3 className="text-sm font-medium text-white mb-2">Runtime Settings</h3>
            <div className="space-y-3">
              {/* Essential Settings */}
              {essentialSettings.map(setting => (
                <label key={setting.key} className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-white/10">
                  <div>
                    <span className="text-sm text-white">{setting.label}</span>
                    <p className="text-xs text-white/50">{setting.description}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings[setting.key as keyof MCPServerSettings] as boolean}
                    onChange={(e) => setSettings(prev => ({ ...prev, [setting.key]: e.target.checked }))}
                    className="w-4 h-4 rounded border-white/30 bg-white/10 text-purple-500"
                  />
                </label>
              ))}

              {/* Advanced Settings Toggle */}
              {advancedSettings.length > 0 && (
                <div className="border border-white/10 rounded-lg overflow-hidden">
                  <button
                    onClick={() => setShowAdvancedSettings(!showAdvancedSettings)}
                    className="w-full flex items-center justify-between p-3 bg-white/5 hover:bg-white/10 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <Settings2 className="w-4 h-4 text-purple-400" />
                      <span className="text-sm text-white/80">Advanced Settings</span>
                      <span className="px-1.5 py-0.5 bg-purple-500/20 text-purple-300 text-[10px] rounded">
                        {advancedSettings.length} options
                      </span>
                    </div>
                    {showAdvancedSettings ? (
                      <ChevronDown className="w-4 h-4 text-white/50" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-white/50" />
                    )}
                  </button>

                  {showAdvancedSettings && (
                    <div className="p-3 space-y-3 bg-black/20 border-t border-white/10">
                      {/* Boolean settings */}
                      {advancedSettings.filter(s => ['restartOnCrash', 'verboseLogging'].includes(s.key)).map(setting => (
                        <label key={setting.key} className="flex items-center justify-between p-2 bg-white/5 rounded-lg border border-white/10">
                          <div>
                            <span className="text-sm text-white">{setting.label}</span>
                            <p className="text-xs text-white/50">{setting.description}</p>
                          </div>
                          <input
                            type="checkbox"
                            checked={settings[setting.key as keyof MCPServerSettings] as boolean}
                            onChange={(e) => setSettings(prev => ({ ...prev, [setting.key]: e.target.checked }))}
                            className="w-4 h-4 rounded border-white/30 bg-white/10 text-purple-500"
                          />
                        </label>
                      ))}

                      {/* Numeric settings */}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="p-2 bg-white/5 rounded-lg border border-white/10">
                          <label className="text-xs text-white/70 mb-1 block">Max Restart Attempts</label>
                          <input
                            type="number"
                            value={settings.maxRestartAttempts}
                            onChange={(e) => setSettings(prev => ({ ...prev, maxRestartAttempts: parseInt(e.target.value) || 3 }))}
                            className="w-full px-2 py-1.5 bg-black/40 border border-white/15 rounded-md text-white text-xs"
                          />
                        </div>
                        <div className="p-2 bg-white/5 rounded-lg border border-white/10">
                          <label className="text-xs text-white/70 mb-1 block">Restart Delay (ms)</label>
                          <input
                            type="number"
                            value={settings.restartDelay}
                            onChange={(e) => setSettings(prev => ({ ...prev, restartDelay: parseInt(e.target.value) || 1000 }))}
                            className="w-full px-2 py-1.5 bg-black/40 border border-white/15 rounded-md text-white text-xs"
                          />
                        </div>
                        <div className="p-2 bg-white/5 rounded-lg border border-white/10">
                          <label className="text-xs text-white/70 mb-1 block">Connection Timeout (ms)</label>
                          <input
                            type="number"
                            value={settings.connectionTimeout}
                            onChange={(e) => setSettings(prev => ({ ...prev, connectionTimeout: parseInt(e.target.value) || 30000 }))}
                            className="w-full px-2 py-1.5 bg-black/40 border border-white/15 rounded-md text-white text-xs"
                          />
                        </div>
                        <div className="p-2 bg-white/5 rounded-lg border border-white/10">
                          <label className="text-xs text-white/70 mb-1 block">Request Timeout (ms)</label>
                          <input
                            type="number"
                            value={settings.requestTimeout}
                            onChange={(e) => setSettings(prev => ({ ...prev, requestTimeout: parseInt(e.target.value) || 60000 }))}
                            className="w-full px-2 py-1.5 bg-black/40 border border-white/15 rounded-md text-white text-xs"
                          />
                        </div>
                      </div>

                      {/* Log level dropdown */}
                      <div className="p-2 bg-white/5 rounded-lg border border-white/10">
                        <label className="text-xs text-white/70 mb-1 block">Log Level</label>
                        <select
                          value={settings.logLevel}
                          onChange={(e) => setSettings(prev => ({ ...prev, logLevel: e.target.value as MCPServerSettings['logLevel'] }))}
                          className="w-full px-2 py-1.5 bg-black/40 border border-white/15 rounded-md text-white text-xs"
                        >
                          <option value="debug">Debug</option>
                          <option value="info">Info</option>
                          <option value="warn">Warning</option>
                          <option value="error">Error</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Transport Settings */}
          <div>
            <h3 className="text-sm font-medium text-white mb-2">Transport Configuration</h3>
            <div className="space-y-2">
              <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                <label className="text-xs text-white/70 mb-1 block">Command</label>
                <input
                  type="text"
                  value={transport.command || ''}
                  onChange={(e) => setTransport(prev => ({ ...prev, command: e.target.value }))}
                  placeholder="npx"
                  className="w-full px-2 py-1.5 bg-black/40 border border-white/15 rounded-md text-white text-xs font-mono"
                />
              </div>
              <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                <label className="text-xs text-white/70 mb-1 block">Arguments (comma-separated)</label>
                <input
                  type="text"
                  value={transport.args?.join(', ') || ''}
                  onChange={(e) => setTransport(prev => ({ ...prev, args: e.target.value.split(',').map(s => s.trim()).filter(Boolean) }))}
                  placeholder="-y, @modelcontextprotocol/server-filesystem"
                  className="w-full px-2 py-1.5 bg-black/40 border border-white/15 rounded-md text-white text-xs font-mono"
                />
              </div>
              <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                <label className="text-xs text-white/70 mb-1 block">Working Directory</label>
                <input
                  type="text"
                  value={transport.cwd || ''}
                  onChange={(e) => setTransport(prev => ({ ...prev, cwd: e.target.value }))}
                  placeholder="/path/to/directory"
                  className="w-full px-2 py-1.5 bg-black/40 border border-white/15 rounded-md text-white text-xs font-mono"
                />
              </div>
            </div>
          </div>

          {/* Validation Warning */}
          {requiredEnvVars.some(e => !envVars[e.name]) && (
            <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-yellow-400 mt-0.5" />
              <div>
                <p className="text-sm text-yellow-300">Missing required configuration</p>
                <p className="text-xs text-yellow-200/70">
                  Please fill in all required environment variables before enabling this server.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-white/10">
          <button onClick={onClose} className="px-4 py-2 text-sm text-white/70 hover:text-white transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-2 px-4 py-2 bg-purple-500 hover:bg-purple-600 disabled:bg-purple-500/50 text-white text-sm rounded-md transition-colors"
          >
            <Save className="w-4 h-4" />
            {isSaving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default MCPConfigModal;
