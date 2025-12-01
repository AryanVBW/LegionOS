import React, { useState, useEffect } from "react";
import { 
  X, Save, AlertTriangle, CheckCircle, 
  Loader2, FileJson, RefreshCw, Copy, FolderOpen
} from "lucide-react";

interface MCPConfigEditorProps {
  onClose: () => void;
  onSaved?: () => void;
}

const MCPConfigEditor: React.FC<MCPConfigEditorProps> = ({ onClose, onSaved }) => {
  const [configJson, setConfigJson] = useState<string>('');
  const [configPath, setConfigPath] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [jsonError, setJsonError] = useState<string | null>(null);

  // Load config on mount
  useEffect(() => {
    loadConfig();
  }, []);

  const loadConfig = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [config, path] = await Promise.all([
        (window.electronAPI as any)?.mcpGetConfig?.(),
        (window.electronAPI as any)?.mcpGetConfigPath?.()
      ]);
      
      if (config) {
        setConfigJson(JSON.stringify(config, null, 2));
      } else {
        setConfigJson(JSON.stringify({ mcpServers: {} }, null, 2));
      }
      
      if (path) {
        setConfigPath(path);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load config');
      setConfigJson(JSON.stringify({ mcpServers: {} }, null, 2));
    } finally {
      setIsLoading(false);
    }
  };

  const validateJson = (json: string): boolean => {
    try {
      const parsed = JSON.parse(json);
      if (typeof parsed !== 'object' || parsed === null) {
        setJsonError('Config must be a JSON object');
        return false;
      }
      if (!parsed.mcpServers || typeof parsed.mcpServers !== 'object') {
        setJsonError('Config must have an "mcpServers" object');
        return false;
      }
      setJsonError(null);
      return true;
    } catch (e: any) {
      setJsonError(`Invalid JSON: ${e.message}`);
      return false;
    }
  };

  const handleJsonChange = (value: string) => {
    setConfigJson(value);
    setSuccess(false);
    validateJson(value);
  };

  const handleSave = async () => {
    if (!validateJson(configJson)) {
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const config = JSON.parse(configJson);
      const result = await (window.electronAPI as any)?.mcpSaveConfig?.(config);
      
      if (result?.success) {
        setSuccess(true);
        if (onSaved) {
          setTimeout(onSaved, 500);
        }
      } else {
        setError(result?.error || 'Failed to save config');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to save config');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFormat = () => {
    try {
      const parsed = JSON.parse(configJson);
      setConfigJson(JSON.stringify(parsed, null, 2));
      setJsonError(null);
    } catch (e: any) {
      setJsonError(`Cannot format: ${e.message}`);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(configJson);
  };

  // Example config template
  const exampleConfig = {
    mcpServers: {
      "example-server": {
        command: "npx",
        args: ["-y", "@example/mcp-server@latest"],
        env: {
          "API_KEY": "your-api-key-here"
        }
      }
    }
  };

  const insertExample = () => {
    try {
      const current = JSON.parse(configJson);
      const merged = {
        ...current,
        mcpServers: {
          ...current.mcpServers,
          ...exampleConfig.mcpServers
        }
      };
      setConfigJson(JSON.stringify(merged, null, 2));
      setJsonError(null);
    } catch {
      setConfigJson(JSON.stringify(exampleConfig, null, 2));
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div 
        className="bg-black/95 border border-white/20 rounded-xl shadow-2xl w-[640px] max-h-[85vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-gradient-to-r from-blue-500/10 to-purple-500/10">
          <div className="flex items-center gap-2">
            <FileJson className="w-5 h-5 text-blue-400" />
            <div>
              <h2 className="text-lg font-semibold text-white">MCP Configuration Editor</h2>
              <p className="text-[10px] text-white/50 font-mono truncate max-w-[400px]">{configPath}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-md transition-colors">
            <X className="w-4 h-4 text-white/70" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex items-center gap-2 px-4 py-2 border-b border-white/10 bg-white/5">
          <button
            onClick={loadConfig}
            disabled={isLoading}
            className="flex items-center gap-1 px-2 py-1 text-xs text-white/70 hover:text-white hover:bg-white/10 rounded transition-colors"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            Reload
          </button>
          <button
            onClick={handleFormat}
            className="flex items-center gap-1 px-2 py-1 text-xs text-white/70 hover:text-white hover:bg-white/10 rounded transition-colors"
          >
            Format
          </button>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 px-2 py-1 text-xs text-white/70 hover:text-white hover:bg-white/10 rounded transition-colors"
          >
            <Copy className="w-3 h-3" />
            Copy
          </button>
          <div className="flex-1" />
          <button
            onClick={insertExample}
            className="text-[10px] text-blue-400 hover:text-blue-300"
          >
            Insert Example
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
            </div>
          ) : (
            <>
              {/* JSON Editor */}
              <div className="relative">
                <textarea
                  value={configJson}
                  onChange={(e) => handleJsonChange(e.target.value)}
                  className={`w-full h-[300px] px-3 py-2 bg-black/60 border rounded-lg text-sm text-white font-mono resize-none focus:outline-none focus:ring-2 ${
                    jsonError 
                      ? 'border-red-500/50 focus:ring-red-500/50' 
                      : 'border-white/10 focus:ring-blue-500/50'
                  }`}
                  spellCheck={false}
                  placeholder='{"mcpServers": {}}'
                />
                {jsonError && (
                  <p className="absolute bottom-2 left-3 text-[10px] text-red-400 bg-black/80 px-1 rounded">
                    {jsonError}
                  </p>
                )}
              </div>

              {/* Help Text */}
              <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                <p className="text-[10px] text-blue-200/80">
                  <strong className="text-blue-300">Format:</strong> Each MCP server needs a <code className="bg-black/40 px-1 rounded">command</code> (e.g., "npx"), 
                  <code className="bg-black/40 px-1 rounded">args</code> array, and optional <code className="bg-black/40 px-1 rounded">env</code> object for environment variables.
                </p>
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
                  <p className="text-xs text-green-300">Configuration saved successfully!</p>
                </div>
              )}
            </>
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
            onClick={handleSave}
            disabled={isSaving || !!jsonError || isLoading}
            className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-500/50 text-white text-sm rounded-lg transition-colors"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Save Config
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default MCPConfigEditor;
