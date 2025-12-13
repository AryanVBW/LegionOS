import React, { useState, useEffect } from "react";
import {
    Settings, Monitor, Cloud, Zap, ChevronDown, ChevronUp,
    CheckCircle, XCircle, RefreshCw, ExternalLink, Key,
    Image, Code, HelpCircle, AlertCircle, Link2
} from "lucide-react";
import FigmaDevModeStatus from "./FigmaDevModeStatus";

interface FigmaMCPConfigPanelProps {
    // Props for future expansion
}

type FigmaServerMode = 'desktop' | 'remote';
type ImageSettingMode = 'local_server' | 'download_assets';

interface FigmaSettings {
    serverMode: FigmaServerMode;
    imageMode: ImageSettingMode;
    codeConnectEnabled: boolean;
}

const FigmaMCPConfigPanel: React.FC<FigmaMCPConfigPanelProps> = () => {
    const [settings, setSettings] = useState<FigmaSettings>({
        serverMode: 'desktop',
        imageMode: 'local_server',
        codeConnectEnabled: false,
    });
    const [isOAuthConfigured, setIsOAuthConfigured] = useState(false);
    const [isCheckingOAuth, setIsCheckingOAuth] = useState(false);
    const [showAdvanced, setShowAdvanced] = useState(false);

    // Check OAuth status on mount
    useEffect(() => {
        checkOAuthStatus();
    }, []);

    const checkOAuthStatus = async () => {
        setIsCheckingOAuth(true);
        try {
            const state = await window.electronAPI?.figmaOAuthGetState?.();
            setIsOAuthConfigured(state?.isAuthenticated || false);
        } catch {
            setIsOAuthConfigured(false);
        }
        setIsCheckingOAuth(false);
    };

    const handleOAuthLogin = async () => {
        try {
            const result = await window.electronAPI?.figmaOAuthStartFlow?.();
            if (result?.success) {
                // OAuth flow started, wait for callback
            }
        } catch (error) {
            console.error('OAuth start failed:', error);
        }
    };

    const handleOAuthLogout = async () => {
        try {
            await window.electronAPI?.figmaOAuthLogout?.();
            setIsOAuthConfigured(false);
        } catch (error) {
            console.error('OAuth clear failed:', error);
        }
    };

    const updateSetting = <K extends keyof FigmaSettings>(key: K, value: FigmaSettings[K]) => {
        setSettings(prev => ({ ...prev, [key]: value }));
        // Settings are persisted locally - could be extended to use electron-store
    };

    return (
        <div className="p-4 bg-white/5 border border-white/10 rounded-xl space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center border border-purple-500/30">
                        <img src="/mcp-icons/figma.svg" alt="Figma" className="w-6 h-6" />
                    </div>
                    <div>
                        <h3 className="font-semibold text-white">Figma MCP Configuration</h3>
                        <p className="text-xs text-gray-400">Configure how to connect to Figma</p>
                    </div>
                </div>
            </div>

            {/* Server Mode Selection */}
            <div className="space-y-2">
                <label className="text-sm font-medium text-white">Connection Mode</label>
                <div className="grid grid-cols-2 gap-2">
                    {/* Desktop Mode */}
                    <button
                        onClick={() => updateSetting('serverMode', 'desktop')}
                        className={`p-3 rounded-lg border transition-all text-left ${settings.serverMode === 'desktop'
                            ? 'bg-purple-500/20 border-purple-500/50'
                            : 'bg-white/5 border-white/10 hover:bg-white/10'
                            }`}
                    >
                        <div className="flex items-center gap-2 mb-2">
                            <Monitor className={`w-4 h-4 ${settings.serverMode === 'desktop' ? 'text-purple-400' : 'text-gray-400'}`} />
                            <span className={`text-sm font-medium ${settings.serverMode === 'desktop' ? 'text-white' : 'text-gray-300'}`}>
                                Desktop App
                            </span>
                        </div>
                        <p className="text-xs text-gray-400">
                            Use Figma desktop with Dev Mode for selection-based workflows
                        </p>
                        <code className="text-[10px] text-purple-300 mt-1 block">
                            http://127.0.0.1:3845/mcp
                        </code>
                    </button>

                    {/* Remote Mode */}
                    <button
                        onClick={() => updateSetting('serverMode', 'remote')}
                        className={`p-3 rounded-lg border transition-all text-left ${settings.serverMode === 'remote'
                            ? 'bg-blue-500/20 border-blue-500/50'
                            : 'bg-white/5 border-white/10 hover:bg-white/10'
                            }`}
                    >
                        <div className="flex items-center gap-2 mb-2">
                            <Cloud className={`w-4 h-4 ${settings.serverMode === 'remote' ? 'text-blue-400' : 'text-gray-400'}`} />
                            <span className={`text-sm font-medium ${settings.serverMode === 'remote' ? 'text-white' : 'text-gray-300'}`}>
                                Remote Server
                            </span>
                        </div>
                        <p className="text-xs text-gray-400">
                            Connect via OAuth without desktop app
                        </p>
                        <code className="text-[10px] text-blue-300 mt-1 block">
                            https://mcp.figma.com/mcp
                        </code>
                    </button>
                </div>
            </div>

            {/* Desktop Mode: Dev Mode Status */}
            {settings.serverMode === 'desktop' && (
                <div className="space-y-3">
                    <FigmaDevModeStatus />

                    {/* Image Settings */}
                    <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                        <div className="flex items-center gap-2 mb-3">
                            <Image className="w-4 h-4 text-gray-400" />
                            <span className="text-sm font-medium text-white">Image Settings</span>
                        </div>
                        <div className="space-y-2">
                            <label className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 cursor-pointer">
                                <input
                                    type="radio"
                                    name="imageMode"
                                    checked={settings.imageMode === 'local_server'}
                                    onChange={() => updateSetting('imageMode', 'local_server')}
                                    className="text-purple-500 focus:ring-purple-500"
                                />
                                <div>
                                    <span className="text-sm text-white">Local Server</span>
                                    <p className="text-xs text-gray-400">Serve images via localhost links</p>
                                </div>
                            </label>
                            <label className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 cursor-pointer">
                                <input
                                    type="radio"
                                    name="imageMode"
                                    checked={settings.imageMode === 'download_assets'}
                                    onChange={() => updateSetting('imageMode', 'download_assets')}
                                    className="text-purple-500 focus:ring-purple-500"
                                />
                                <div>
                                    <span className="text-sm text-white">Download Assets</span>
                                    <p className="text-xs text-gray-400">Download images to your project</p>
                                </div>
                            </label>
                        </div>
                    </div>

                    {/* Code Connect Toggle */}
                    <div className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-white/10">
                        <div className="flex items-center gap-2">
                            <Code className="w-4 h-4 text-gray-400" />
                            <div>
                                <span className="text-sm font-medium text-white">Code Connect</span>
                                <p className="text-xs text-gray-400">Map design components to code</p>
                            </div>
                        </div>
                        <button
                            onClick={() => updateSetting('codeConnectEnabled', !settings.codeConnectEnabled)}
                            className={`relative w-11 h-6 rounded-full transition-colors ${settings.codeConnectEnabled ? 'bg-purple-500' : 'bg-gray-600'
                                }`}
                        >
                            <span
                                className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${settings.codeConnectEnabled ? 'translate-x-5' : ''
                                    }`}
                            />
                        </button>
                    </div>
                </div>
            )}

            {/* Remote Mode: OAuth Configuration */}
            {settings.serverMode === 'remote' && (
                <div className="space-y-3">
                    <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                        <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                                <Key className="w-4 h-4 text-gray-400" />
                                <span className="text-sm font-medium text-white">Authentication</span>
                            </div>
                            {isCheckingOAuth ? (
                                <RefreshCw className="w-4 h-4 text-gray-400 animate-spin" />
                            ) : isOAuthConfigured ? (
                                <span className="flex items-center gap-1 text-xs text-green-400 bg-green-500/10 px-2 py-0.5 rounded-full">
                                    <CheckCircle className="w-3 h-3" />
                                    Connected
                                </span>
                            ) : (
                                <span className="flex items-center gap-1 text-xs text-gray-400 bg-white/5 px-2 py-0.5 rounded-full">
                                    <XCircle className="w-3 h-3" />
                                    Not Connected
                                </span>
                            )}
                        </div>

                        {isOAuthConfigured ? (
                            <button
                                onClick={handleOAuthLogout}
                                className="w-full py-2 text-sm text-red-400 bg-red-500/10 hover:bg-red-500/20 rounded-lg border border-red-500/20 transition-colors"
                            >
                                Disconnect from Figma
                            </button>
                        ) : (
                            <button
                                onClick={handleOAuthLogin}
                                className="w-full py-2 text-sm text-white bg-purple-500 hover:bg-purple-600 rounded-lg transition-colors flex items-center justify-center gap-2"
                            >
                                <Link2 className="w-4 h-4" />
                                Connect to Figma
                            </button>
                        )}
                    </div>

                    <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                        <div className="flex items-start gap-2">
                            <HelpCircle className="w-4 h-4 text-blue-400 mt-0.5" />
                            <div className="text-xs text-blue-200">
                                <p className="font-medium mb-1">Remote Server Mode</p>
                                <p className="text-blue-200/80">
                                    Use Figma links in your prompts to access designs. The remote server connects
                                    directly to Figma's API via OAuth without needing the desktop app.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Documentation Link */}
            <button
                onClick={() => window.electronAPI?.openExternal?.(
                    settings.serverMode === 'desktop'
                        ? 'https://developers.figma.com/docs/figma-mcp-server/local-server-installation/'
                        : 'https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/'
                )}
                className="w-full flex items-center justify-center gap-2 py-2 text-sm text-purple-400 hover:text-purple-300 transition-colors"
            >
                <ExternalLink className="w-4 h-4" />
                View Official Documentation
            </button>
        </div>
    );
};

export default FigmaMCPConfigPanel;
