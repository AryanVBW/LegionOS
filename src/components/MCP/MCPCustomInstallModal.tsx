import React, { useState } from "react";
import { 
  X, Download, Package, Plus, AlertTriangle, CheckCircle, 
  Loader2, Terminal, Key, ChevronDown, ChevronUp, Info
} from "lucide-react";

interface MCPCustomInstallModalProps {
  onClose: () => void;
  onInstalled: () => void;
}

interface CustomMCPConfig {
  name: string;
  packageName: string;
  installSource: 'npm' | 'npx' | 'github' | 'local';
  installCommand: string;
  transportType: 'stdio' | 'http';
  command: string;
  args: string;
  envVars: { name: string; value: string; isSecret: boolean }[];
}

const MCPCustomInstallModal: React.FC<MCPCustomInstallModalProps> = ({ onClose, onInstalled }) => {
  const [config, setConfig] = useState<CustomMCPConfig>({
    name: '',
    packageName: '',
    installSource: 'npx',
    installCommand: '',
    transportType: 'stdio',
    command: 'npx',
    args: '',
    envVars: []
  });
  const [isInstalling, setIsInstalling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const addEnvVar = () => {
    setConfig(prev => ({
      ...prev,
      envVars: [...prev.envVars, { name: '', value: '', isSecret: false }]
    }));
  };

  const removeEnvVar = (index: number) => {
    setConfig(prev => ({
      ...prev,
      envVars: prev.envVars.filter((_, i) => i !== index)
    }));
  };

  const updateEnvVar = (index: number, field: 'name' | 'value' | 'isSecret', value: string | boolean) => {
    setConfig(prev => ({
      ...prev,
      envVars: prev.envVars.map((env, i) => 
        i === index ? { ...env, [field]: value } : env
      )
    }));
  };

  const handleInstall = async () => {
    // Validation
    if (!config.name.trim()) {
      setError('Please enter a name for the MCP');
      return;
    }
    if (!config.installCommand.trim()) {
      setError('Please enter the package/command to install');
      return;
    }

    setIsInstalling(true);
    setError(null);

    try {
      // Create a custom server config
      const customServer = {
        id: `custom-${Date.now()}`,
        packageName: config.packageName || config.installCommand,
        name: config.name,
        description: `Custom MCP: ${config.name}`,
        author: { name: 'Custom', verified: false },
        version: 'latest',
        versions: [{ version: 'latest', releaseDate: new Date().toISOString(), minProtocolVersion: '2024-11-05' as const }],
        category: 'other' as const,
        tags: ['custom'],
        license: 'Unknown',
        installSource: config.installSource,
        installCommand: config.installCommand,
        transportType: config.transportType,
        permissions: [],
        capabilities: { tools: { listChanged: true } },
        tools: [],
        resources: [],
        prompts: [],
        requiredEnvVars: config.envVars.filter(e => e.name).map(e => ({
          name: e.name,
          description: `Custom environment variable`,
          isSecret: e.isSecret
        })),
        optionalEnvVars: [],
        minProtocolVersion: '2024-11-05' as const,
        downloads: 0,
        rating: 0,
        ratingCount: 0,
        reviews: [],
        lastUpdated: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        isVerified: false,
        isFeatured: false,
      };

      // Create env vars object
      const envVarsObj: Record<string, string> = {};
      config.envVars.forEach(env => {
        if (env.name && env.value) {
          envVarsObj[env.name] = env.value;
        }
      });

      const result = await window.electronAPI?.mcpInstallServer?.(customServer, envVarsObj);
      
      if (result?.success) {
        setSuccess(true);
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

  // Preset templates
  const presets = [
    { name: 'NPX Package', source: 'npx', command: 'npx', placeholder: '@package/name@latest' },
    { name: 'NPM Package', source: 'npm', command: 'node', placeholder: '@package/name' },
    { name: 'GitHub Repo', source: 'github', command: 'npx', placeholder: 'github:user/repo' },
  ];

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div 
        className="bg-black/95 border border-white/20 rounded-xl shadow-2xl w-[520px] max-h-[85vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-gradient-to-r from-purple-500/10 to-blue-500/10">
          <div className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-purple-400" />
            <div>
              <h2 className="text-lg font-semibold text-white">Add Custom MCP</h2>
              <p className="text-[10px] text-white/50">Install any MCP server from npm, npx, or GitHub</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-md transition-colors">
            <X className="w-4 h-4 text-white/70" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4 max-h-[60vh] overflow-y-auto">
          {/* Quick Presets */}
          <div>
            <label className="text-xs text-white/70 mb-2 block">Quick Setup</label>
            <div className="flex gap-2">
              {presets.map(preset => (
                <button
                  key={preset.source}
                  onClick={() => setConfig(prev => ({
                    ...prev,
                    installSource: preset.source as any,
                    command: preset.command
                  }))}
                  className={`px-3 py-1.5 text-xs rounded-md border transition-colors ${
                    config.installSource === preset.source
                      ? 'bg-purple-500/20 border-purple-500/50 text-purple-300'
                      : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
                  }`}
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          {/* Name */}
          <div>
            <label className="text-xs text-white/70 mb-1 block">
              Display Name <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={config.name}
              onChange={(e) => setConfig(prev => ({ ...prev, name: e.target.value }))}
              placeholder="My Custom MCP"
              className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
            />
          </div>

          {/* Install Command */}
          <div>
            <label className="text-xs text-white/70 mb-1 block">
              Package / Command <span className="text-red-400">*</span>
            </label>
            <div className="flex gap-2">
              <div className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white/60 font-mono">
                {config.command}
              </div>
              <input
                type="text"
                value={config.installCommand}
                onChange={(e) => setConfig(prev => ({ ...prev, installCommand: e.target.value }))}
                placeholder={presets.find(p => p.source === config.installSource)?.placeholder || '@package/name'}
                className="flex-1 px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-purple-500/50 font-mono"
              />
            </div>
            <p className="text-[10px] text-white/40 mt-1">
              Example: @supabase/mcp-server-supabase@latest
            </p>
          </div>

          {/* Environment Variables */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs text-white/70 flex items-center gap-1">
                <Key className="w-3 h-3" />
                Environment Variables
              </label>
              <button
                onClick={addEnvVar}
                className="text-[10px] text-purple-400 hover:text-purple-300 flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" /> Add Variable
              </button>
            </div>
            {config.envVars.length === 0 ? (
              <p className="text-[10px] text-white/40 py-2">No environment variables configured</p>
            ) : (
              <div className="space-y-2">
                {config.envVars.map((env, index) => (
                  <div key={index} className="flex gap-2 items-start">
                    <input
                      type="text"
                      value={env.name}
                      onChange={(e) => updateEnvVar(index, 'name', e.target.value)}
                      placeholder="VARIABLE_NAME"
                      className="w-1/3 px-2 py-1.5 bg-white/5 border border-white/10 rounded text-xs text-white placeholder:text-white/30 font-mono"
                    />
                    <input
                      type={env.isSecret ? 'password' : 'text'}
                      value={env.value}
                      onChange={(e) => updateEnvVar(index, 'value', e.target.value)}
                      placeholder="value"
                      className="flex-1 px-2 py-1.5 bg-white/5 border border-white/10 rounded text-xs text-white placeholder:text-white/30"
                    />
                    <label className="flex items-center gap-1 text-[10px] text-white/50">
                      <input
                        type="checkbox"
                        checked={env.isSecret}
                        onChange={(e) => updateEnvVar(index, 'isSecret', e.target.checked)}
                        className="w-3 h-3"
                      />
                      Secret
                    </label>
                    <button
                      onClick={() => removeEnvVar(index)}
                      className="p-1 text-red-400 hover:text-red-300"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Advanced Settings */}
          <div>
            <button
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="flex items-center gap-1 text-xs text-white/50 hover:text-white/70"
            >
              {showAdvanced ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              Advanced Settings
            </button>
            {showAdvanced && (
              <div className="mt-2 space-y-3 p-3 bg-white/5 rounded-lg border border-white/10">
                <div>
                  <label className="text-[10px] text-white/50 mb-1 block">Package Name (optional)</label>
                  <input
                    type="text"
                    value={config.packageName}
                    onChange={(e) => setConfig(prev => ({ ...prev, packageName: e.target.value }))}
                    placeholder="@scope/package-name"
                    className="w-full px-2 py-1.5 bg-black/40 border border-white/10 rounded text-xs text-white placeholder:text-white/30 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-white/50 mb-1 block">Arguments (space-separated)</label>
                  <input
                    type="text"
                    value={config.args}
                    onChange={(e) => setConfig(prev => ({ ...prev, args: e.target.value }))}
                    placeholder="-y --flag value"
                    className="w-full px-2 py-1.5 bg-black/40 border border-white/10 rounded text-xs text-white placeholder:text-white/30 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-white/50 mb-1 block">Transport Type</label>
                  <select
                    value={config.transportType}
                    onChange={(e) => setConfig(prev => ({ ...prev, transportType: e.target.value as any }))}
                    className="w-full px-2 py-1.5 bg-black/40 border border-white/10 rounded text-xs text-white"
                  >
                    <option value="stdio">stdio (Standard I/O)</option>
                    <option value="http">HTTP</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Info */}
          <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-start gap-2">
            <Info className="w-4 h-4 text-blue-400 mt-0.5 flex-shrink-0" />
            <div className="text-[10px] text-blue-200/80">
              <p className="font-medium text-blue-300 mb-1">Tips for custom MCPs:</p>
              <ul className="list-disc list-inside space-y-0.5">
                <li>Most MCPs use npx for installation</li>
                <li>Check the MCP's documentation for required environment variables</li>
                <li>API keys should be marked as "Secret"</li>
              </ul>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-red-300">{error}</p>
            </div>
          )}

          {/* Success */}
          {success && (
            <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-lg flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-400" />
              <p className="text-xs text-green-300">Custom MCP installed successfully!</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-white/10 bg-black/40">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-white/70 hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleInstall}
            disabled={isInstalling || success}
            className="flex items-center gap-2 px-4 py-2 bg-purple-500 hover:bg-purple-600 disabled:bg-purple-500/50 text-white text-sm rounded-lg transition-colors"
          >
            {isInstalling ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Installing...
              </>
            ) : success ? (
              <>
                <CheckCircle className="w-4 h-4" />
                Installed
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Install MCP
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default MCPCustomInstallModal;
