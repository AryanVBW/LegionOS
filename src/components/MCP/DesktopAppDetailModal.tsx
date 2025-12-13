import React, { useState, useEffect } from "react";
import {
    Monitor, Download, ExternalLink, CheckCircle, XCircle,
    Play, RefreshCw, Shield, Zap, Info, Settings, X, ChevronRight,
    Keyboard, Link, Copy, HelpCircle, BookOpen
} from "lucide-react";
import { DesktopAppRegistryEntry, DesktopAppInstalledState } from "../../types/mcp";
import FigmaDevModeStatus from "./FigmaDevModeStatus";

interface DesktopAppDetailModalProps {
    app: DesktopAppRegistryEntry;
    installedState?: DesktopAppInstalledState;
    onClose: () => void;
    onDownload: () => void;
    onOpenApp?: () => void;
}

const DesktopAppDetailModal: React.FC<DesktopAppDetailModalProps> = ({
    app,
    installedState,
    onClose,
    onDownload,
    onOpenApp,
}) => {
    const [copied, setCopied] = useState(false);
    const isInstalled = installedState?.status === 'installed' || installedState?.status === 'running';
    const isRunning = installedState?.status === 'running';
    const mcpEnabled = installedState?.mcpEnabled;

    const handleCopyEndpoint = () => {
        if (app.mcpServerConfig?.localEndpoint) {
            navigator.clipboard.writeText(app.mcpServerConfig.localEndpoint);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    const getStatusBadge = () => {
        if (isRunning && mcpEnabled) {
            return (
                <span className="flex items-center gap-1.5 text-sm text-green-400 bg-green-500/15 px-3 py-1 rounded-full border border-green-500/30">
                    <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                    MCP Server Active
                </span>
            );
        }
        if (isRunning) {
            return (
                <span className="flex items-center gap-1.5 text-sm text-blue-400 bg-blue-500/15 px-3 py-1 rounded-full border border-blue-500/30">
                    <Play className="w-3.5 h-3.5" />
                    App Running
                </span>
            );
        }
        if (isInstalled) {
            return (
                <span className="flex items-center gap-1.5 text-sm text-purple-400 bg-purple-500/15 px-3 py-1 rounded-full border border-purple-500/30">
                    <CheckCircle className="w-3.5 h-3.5" />
                    Installed
                </span>
            );
        }
        return (
            <span className="flex items-center gap-1.5 text-sm text-gray-400 bg-white/10 px-3 py-1 rounded-full border border-white/20">
                <XCircle className="w-3.5 h-3.5" />
                Not Installed
            </span>
        );
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <div className="bg-slate-900/95 border border-white/15 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-white/10">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center border border-white/10">
                            {app.icon ? (
                                <img
                                    src={app.icon}
                                    alt={app.name}
                                    className="w-10 h-10"
                                    onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                    }}
                                />
                            ) : (
                                <Monitor className="w-8 h-8 text-purple-400" />
                            )}
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-xl font-bold text-white">{app.name}</h2>
                                {app.isVerified && <Shield className="w-4 h-4 text-purple-400" />}
                                <span className="text-xs text-purple-400 bg-purple-500/20 px-2 py-0.5 rounded">
                                    Desktop App
                                </span>
                            </div>
                            <p className="text-sm text-gray-400">{app.author.name}</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                    >
                        <X className="w-5 h-5 text-gray-400" />
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {/* Status & Actions */}
                    <div className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/10">
                        <div className="flex items-center gap-3">
                            {getStatusBadge()}
                            {installedState?.version && (
                                <span className="text-xs text-gray-500">v{installedState.version}</span>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            {!isInstalled ? (
                                <button
                                    onClick={onDownload}
                                    className="flex items-center gap-2 px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white rounded-lg text-sm font-medium transition-colors"
                                >
                                    <Download className="w-4 h-4" />
                                    Download
                                </button>
                            ) : onOpenApp && (
                                <button
                                    onClick={onOpenApp}
                                    className="flex items-center gap-2 px-4 py-2 bg-green-500/20 hover:bg-green-500/30 text-green-300 rounded-lg text-sm font-medium transition-colors border border-green-500/30"
                                >
                                    <Play className="w-4 h-4" />
                                    Open App
                                </button>
                            )}
                            <button
                                onClick={() => window.electronAPI?.openExternal?.(app.homepageUrl)}
                                className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 text-gray-300 rounded-lg text-sm transition-colors"
                            >
                                <ExternalLink className="w-4 h-4" />
                                Website
                            </button>
                        </div>
                    </div>

                    {/* Figma-specific: Dev Mode Status */}
                    {app.id === 'figma-desktop' && (
                        <FigmaDevModeStatus />
                    )}

                    {/* MCP Server Configuration */}
                    {app.mcpServerConfig && (
                        <div className="p-4 bg-gradient-to-r from-purple-500/10 to-pink-500/10 rounded-xl border border-purple-500/20">
                            <div className="flex items-center gap-2 mb-3">
                                <Zap className="w-5 h-5 text-purple-400" />
                                <h3 className="font-semibold text-white">MCP Server Configuration</h3>
                            </div>

                            <div className="space-y-3">
                                {/* Endpoint */}
                                <div className="flex items-center justify-between p-3 bg-black/30 rounded-lg">
                                    <div>
                                        <p className="text-xs text-gray-400 mb-1">Local Endpoint</p>
                                        <code className="text-sm text-purple-300 font-mono">
                                            {app.mcpServerConfig.localEndpoint}
                                        </code>
                                    </div>
                                    <button
                                        onClick={handleCopyEndpoint}
                                        className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                                        title="Copy endpoint"
                                    >
                                        {copied ? (
                                            <CheckCircle className="w-4 h-4 text-green-400" />
                                        ) : (
                                            <Copy className="w-4 h-4 text-gray-400" />
                                        )}
                                    </button>
                                </div>

                                {/* Transport Type */}
                                <div className="flex items-center gap-4 text-sm">
                                    <span className="text-gray-400">Transport:</span>
                                    <span className="text-white bg-white/10 px-2 py-0.5 rounded">
                                        {app.mcpServerConfig.transportType.toUpperCase()}
                                    </span>
                                </div>

                                {/* Required Features */}
                                {app.mcpServerConfig.requiredFeatures && (
                                    <div className="text-sm">
                                        <span className="text-gray-400">Required Features: </span>
                                        {app.mcpServerConfig.requiredFeatures.map((feature, i) => (
                                            <span key={i} className="inline-flex items-center gap-1 text-yellow-400 bg-yellow-500/10 px-2 py-0.5 rounded ml-1">
                                                <Keyboard className="w-3 h-3" />
                                                {feature}
                                            </span>
                                        ))}
                                    </div>
                                )}

                                {/* Enable Instructions */}
                                {app.mcpServerConfig.enableInstructions && (
                                    <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
                                        <div className="flex items-start gap-2">
                                            <Info className="w-4 h-4 text-yellow-400 mt-0.5" />
                                            <p className="text-xs text-yellow-200">
                                                {app.mcpServerConfig.enableInstructions}
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Description */}
                    <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                        <h3 className="font-semibold text-white mb-3">About</h3>
                        <p className="text-sm text-gray-300 leading-relaxed">{app.description}</p>

                        {app.longDescription && (
                            <div className="mt-4 pt-4 border-t border-white/10">
                                <div className="prose prose-invert prose-sm max-w-none">
                                    {app.longDescription.split('\n\n').map((paragraph, i) => {
                                        if (paragraph.startsWith('##')) {
                                            return (
                                                <h4 key={i} className="text-white font-medium mt-4 mb-2">
                                                    {paragraph.replace('## ', '')}
                                                </h4>
                                            );
                                        }
                                        if (paragraph.startsWith('- ')) {
                                            return (
                                                <ul key={i} className="list-disc list-inside text-gray-300 space-y-1">
                                                    {paragraph.split('\n').map((item, j) => (
                                                        <li key={j} className="text-sm">{item.replace('- ', '')}</li>
                                                    ))}
                                                </ul>
                                            );
                                        }
                                        if (paragraph.match(/^\d\./)) {
                                            return (
                                                <ol key={i} className="list-decimal list-inside text-gray-300 space-y-1">
                                                    {paragraph.split('\n').map((item, j) => (
                                                        <li key={j} className="text-sm">{item.replace(/^\d\.\s*/, '')}</li>
                                                    ))}
                                                </ol>
                                            );
                                        }
                                        return (
                                            <p key={i} className="text-sm text-gray-300 mb-2">{paragraph}</p>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Tags */}
                    {app.tags.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {app.tags.map((tag) => (
                                <span
                                    key={tag}
                                    className="text-xs text-gray-400 bg-white/5 px-2 py-1 rounded-full border border-white/10"
                                >
                                    #{tag}
                                </span>
                            ))}
                        </div>
                    )}

                    {/* Documentation Link */}
                    {app.documentationUrl && (
                        <button
                            onClick={() => window.electronAPI?.openExternal?.(app.documentationUrl!)}
                            className="w-full flex items-center justify-between p-3 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 transition-colors group"
                        >
                            <div className="flex items-center gap-3">
                                <BookOpen className="w-5 h-5 text-purple-400" />
                                <span className="text-sm text-white">Official Documentation</span>
                            </div>
                            <ChevronRight className="w-4 h-4 text-gray-400 group-hover:translate-x-1 transition-transform" />
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default DesktopAppDetailModal;
