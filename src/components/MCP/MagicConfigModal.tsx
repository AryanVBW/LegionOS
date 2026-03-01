import React, { useState } from "react";
import {
    X, Sparkles, Loader2, AlertTriangle, CheckCircle,
    Clipboard, FileJson, Info
} from "lucide-react";

interface ParsedMCPConfig {
    name: string;
    packageName: string;
    installSource: 'npm' | 'npx' | 'github' | 'local';
    installCommand: string;
    transportType: 'stdio' | 'http';
    command: string;
    args: string;
    envVars: { name: string; value: string; isSecret: boolean }[];
}

interface MagicConfigModalProps {
    onClose: () => void;
    onConfigParsed: (config: ParsedMCPConfig) => void;
}

const MagicConfigModal: React.FC<MagicConfigModalProps> = ({ onClose, onConfigParsed }) => {
    const [rawText, setRawText] = useState('');
    const [isParsing, setIsParsing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    const handlePaste = async () => {
        try {
            const text = await navigator.clipboard.readText();
            setRawText(text);
            setError(null);
        } catch (err) {
            // Fallback - user can still manually paste
            console.log('Clipboard access not available, please paste manually');
        }
    };

    const handleParseWithAI = async () => {
        if (!rawText.trim()) {
            setError('Please paste some MCP configuration or documentation first');
            return;
        }

        setIsParsing(true);
        setError(null);

        try {
            const result = await window.electronAPI?.mcpParseConfigWithAI?.(rawText);

            if (!result) {
                setError('AI parsing is not available. Please configure an AI provider in Settings.');
                return;
            }

            if ('error' in result && result.error) {
                setError(result.error as string);
                return;
            }

            // Successfully parsed
            setSuccess(true);
            setTimeout(() => {
                onConfigParsed(result as ParsedMCPConfig);
                onClose();
            }, 500);

        } catch (err: any) {
            setError(err?.message || 'Failed to parse configuration with AI');
        } finally {
            setIsParsing(false);
        }
    };

    const sampleFormats = [
        'MCP JSON config (e.g., from claude_desktop_config.json)',
        'npm package info or README content',
        'GitHub repository description',
        'CLI --help output',
        'Documentation snippets'
    ];

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60]" onClick={onClose}>
            <div
                className="bg-black/95 border border-purple-500/30 rounded-xl shadow-2xl w-[560px] max-h-[80vh] overflow-hidden"
                onClick={e => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-purple-500/20 bg-gradient-to-r from-purple-600/20 via-pink-500/10 to-blue-500/20">
                    <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-purple-500/20 rounded-lg">
                            <Sparkles className="w-5 h-5 text-purple-400" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold text-white">AI Magic Configuration</h2>
                            <p className="text-[10px] text-white/50">Paste any MCP config and let AI configure it for you</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-md transition-colors">
                        <X className="w-4 h-4 text-white/70" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-4 space-y-4">
                    {/* Info box */}
                    <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-lg">
                        <div className="flex items-start gap-2">
                            <Info className="w-4 h-4 text-purple-400 mt-0.5 flex-shrink-0" />
                            <div className="text-[11px] text-purple-200/80">
                                <p className="font-medium text-purple-300 mb-1">Supported Formats:</p>
                                <ul className="space-y-0.5">
                                    {sampleFormats.map((format, i) => (
                                        <li key={i} className="flex items-center gap-1">
                                            <span className="w-1 h-1 rounded-full bg-purple-400/60" />
                                            {format}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </div>

                    {/* Paste area */}
                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <label className="text-xs text-white/70 flex items-center gap-1">
                                <FileJson className="w-3 h-3" />
                                Configuration Text
                            </label>
                            <button
                                onClick={handlePaste}
                                className="flex items-center gap-1 text-[10px] text-purple-400 hover:text-purple-300 transition-colors"
                            >
                                <Clipboard className="w-3 h-3" />
                                Paste from clipboard
                            </button>
                        </div>
                        <textarea
                            value={rawText}
                            onChange={(e) => {
                                setRawText(e.target.value);
                                setError(null);
                            }}
                            placeholder={`Paste MCP configuration here...

Examples:
{
  "mcpServers": {
    "my-server": {
      "command": "npx",
      "args": ["-y", "@example/mcp-server"]
    }
  }
}

Or paste npm package info, README content, etc.`}
                            className="w-full h-48 px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-purple-500/50 font-mono resize-none"
                        />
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
                            <p className="text-xs text-green-300">Configuration parsed successfully! Applying...</p>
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
                        onClick={handleParseWithAI}
                        disabled={isParsing || success || !rawText.trim()}
                        className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 disabled:from-purple-500/50 disabled:to-pink-500/50 text-white text-sm rounded-lg transition-all shadow-lg shadow-purple-500/20"
                    >
                        {isParsing ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                Parsing...
                            </>
                        ) : success ? (
                            <>
                                <CheckCircle className="w-4 h-4" />
                                Done
                            </>
                        ) : (
                            <>
                                <Sparkles className="w-4 h-4" />
                                Parse with AI
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default MagicConfigModal;
