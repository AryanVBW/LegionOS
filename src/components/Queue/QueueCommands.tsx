import React, { useState, useEffect, useRef } from "react"
import { MessageSquare, Mic, Settings, HelpCircle, Command, CornerDownLeft, Package, ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Ghost, Eye } from "lucide-react"

interface QueueCommandsProps {
  onTooltipVisibilityChange: (visible: boolean, height: number) => void
  onToggleChat: () => void
  onNavigateToSettings: () => void
  onNavigateToAudio: () => void
  onNavigateToMCPStore?: () => void
  showChat: boolean
  view: string
}

const QueueCommands: React.FC<QueueCommandsProps> = ({
  onTooltipVisibilityChange,
  onToggleChat,
  onNavigateToSettings,
  onNavigateToAudio,
  onNavigateToMCPStore,
  showChat,
  view
}) => {
  const [isTooltipVisible, setIsTooltipVisible] = useState(false)
  const [ghostModeEnabled, setGhostModeEnabled] = useState(false)
  const tooltipRef = useRef<HTMLDivElement>(null)

  // Fetch initial ghost mode state
  useEffect(() => {
    const fetchGhostMode = async () => {
      try {
        const result = await window.electronAPI.getGhostMode()
        if (result.success) {
          setGhostModeEnabled(result.enabled)
        }
      } catch (error) {
        console.error("Error fetching ghost mode:", error)
      }
    }
    fetchGhostMode()
  }, [])

  const handleToggleGhostMode = async () => {
    try {
      const result = await window.electronAPI.toggleGhostMode()
      if (result.success) {
        setGhostModeEnabled(result.enabled ?? !ghostModeEnabled)
      }
    } catch (error) {
      console.error("Error toggling ghost mode:", error)
    }
  }

  useEffect(() => {
    let tooltipHeight = 0
    if (tooltipRef.current && isTooltipVisible) {
      tooltipHeight = tooltipRef.current.offsetHeight + 10 // Adding margin/padding if necessary
    }
    onTooltipVisibilityChange(isTooltipVisible, tooltipHeight)
  }, [isTooltipVisible])

  const handleMouseEnter = () => {
    setIsTooltipVisible(true)
  }

  const handleMouseLeave = () => {
    setIsTooltipVisible(false)
  }

  return (
    <div
      className="relative inline-flex overflow-visible"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="flex items-center gap-1 overflow-visible">
        {/* Chat Button - Premium Style */}
        <button
          onClick={onToggleChat}
          className={`premium-chat-btn relative inline-flex items-center overflow-hidden text-[10px] font-semibold text-white rounded-full px-3 py-1.5 no-drag group ${showChat ? 'ring-2 ring-blue-400/50' : ''}`}
          style={{
            background: 'linear-gradient(135deg, rgb(26, 26, 26) 0%, rgb(10, 10, 10) 100%)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: '0 4px 16px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1), inset 0 -1px 0 rgba(0,0,0,0.5)',
            transition: '0.4s cubic-bezier(0.4, 0, 0.2, 1)',
          }}
          title="Toggle Chat"
        >
          {/* Animated glow loader background */}
          <div
            className="absolute inset-0 z-[1]"
            style={{
              background: 'transparent',
              mask: 'repeating-linear-gradient(90deg, transparent 0, transparent 6px, black 7px, black 8px)',
              WebkitMask: 'repeating-linear-gradient(90deg, transparent 0, transparent 6px, black 7px, black 8px)',
            }}
          >
            <div
              className="chat-glow-effect absolute inset-0"
              style={{
                backgroundImage: `
                  radial-gradient(circle at 50% 50%, #3b82f6 0%, transparent 50%),
                  radial-gradient(circle at 45% 45%, #2563eb 0%, transparent 45%),
                  radial-gradient(circle at 55% 55%, #60a5fa 0%, transparent 45%),
                  radial-gradient(circle at 45% 55%, #3b82f6 0%, transparent 45%),
                  radial-gradient(circle at 55% 45%, #1d4ed8 0%, transparent 45%)
                `,
                mask: 'radial-gradient(circle at 50% 50%, transparent 0%, transparent 10%, black 25%)',
                WebkitMask: 'radial-gradient(circle at 50% 50%, transparent 0%, transparent 10%, black 25%)',
                filter: 'drop-shadow(0 0 8px rgba(59, 130, 246, 0.6))',
              }}
            />
          </div>

          {/* Icon and Text */}
          <span className="relative z-[2] flex items-center gap-1" style={{ userSelect: 'none' }}>
            <MessageSquare className="w-3 h-3" />
            <span className="chat-letter" style={{ animationDelay: '0.1s' }}>C</span>
            <span className="chat-letter" style={{ animationDelay: '0.15s' }}>h</span>
            <span className="chat-letter" style={{ animationDelay: '0.2s' }}>a</span>
            <span className="chat-letter" style={{ animationDelay: '0.25s' }}>t</span>
          </span>

          {/* Premium button styles */}
          <style>{`
            .premium-chat-btn:hover {
              transform: translateY(-2px);
              box-shadow: 0 8px 24px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.15), inset 0 -1px 0 rgba(0,0,0,0.6), 0 0 0 2px rgba(59,130,246,0.3) !important;
            }
            .premium-chat-btn:active {
              transform: translateY(0);
            }
            
            .chat-glow-effect {
              animation: chat-transform 2s infinite alternate, chat-opacity 4s infinite;
              animation-timing-function: cubic-bezier(0.6, 0.8, 0.5, 1);
            }
            
            .chat-letter {
              display: inline-block;
              opacity: 0;
              animation: chat-letter-anim 4s infinite linear;
            }
            
            @keyframes chat-transform {
              0% { transform: translateX(-55%); }
              100% { transform: translateX(55%); }
            }
            
            @keyframes chat-opacity {
              0%, 100% { opacity: 0; }
              15% { opacity: 1; }
              65% { opacity: 0; }
            }
            
            @keyframes chat-letter-anim {
              0% { opacity: 0; }
              5% { 
                opacity: 1; 
                text-shadow: 0 0 8px #3b82f6, 0 0 12px #3b82f6;
                transform: scale(1.1) translateY(-1px);
              }
              20% { opacity: 0.8; }
              100% { opacity: 0.6; }
            }
          `}</style>
        </button>

        {/* Ghost/Visible Mode Toggle Button - Premium Style */}
        {/* When in Visible Mode: Show Ghost icon to switch to Ghost Mode */}
        {/* When in Ghost Mode: Show Eye icon to switch to Visible Mode */}
        <button
          onClick={handleToggleGhostMode}
          className={`premium-ghost-btn relative inline-flex items-center overflow-hidden text-[10px] font-semibold text-white rounded-full px-3 py-1.5 no-drag group ${ghostModeEnabled ? 'ring-2 ring-emerald-400/50' : ''}`}
          style={{
            background: 'linear-gradient(135deg, rgb(26, 26, 26) 0%, rgb(10, 10, 10) 100%)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: '0 4px 16px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1), inset 0 -1px 0 rgba(0,0,0,0.5)',
            transition: '0.4s cubic-bezier(0.4, 0, 0.2, 1)',
          }}
          title={ghostModeEnabled ? "Currently Ghost Mode - Click to become Visible" : "Currently Visible - Click to enable Ghost Mode"}
        >
          {/* Animated glow loader background */}
          <div
            className="absolute inset-0 z-[1]"
            style={{
              background: 'transparent',
              mask: 'repeating-linear-gradient(90deg, transparent 0, transparent 6px, black 7px, black 8px)',
              WebkitMask: 'repeating-linear-gradient(90deg, transparent 0, transparent 6px, black 7px, black 8px)',
            }}
          >
            <div
              className={`ghost-glow-effect absolute inset-0 ${ghostModeEnabled ? 'ghost-glow-emerald' : 'ghost-glow-orange'}`}
              style={{
                backgroundImage: ghostModeEnabled ? `
                  radial-gradient(circle at 50% 50%, #10b981 0%, transparent 50%),
                  radial-gradient(circle at 45% 45%, #059669 0%, transparent 45%),
                  radial-gradient(circle at 55% 55%, #34d399 0%, transparent 45%),
                  radial-gradient(circle at 45% 55%, #10b981 0%, transparent 45%),
                  radial-gradient(circle at 55% 45%, #047857 0%, transparent 45%)
                ` : `
                  radial-gradient(circle at 50% 50%, #f97316 0%, transparent 50%),
                  radial-gradient(circle at 45% 45%, #ea580c 0%, transparent 45%),
                  radial-gradient(circle at 55% 55%, #fb923c 0%, transparent 45%),
                  radial-gradient(circle at 45% 55%, #f97316 0%, transparent 45%),
                  radial-gradient(circle at 55% 45%, #c2410c 0%, transparent 45%)
                `,
                mask: 'radial-gradient(circle at 50% 50%, transparent 0%, transparent 10%, black 25%)',
                WebkitMask: 'radial-gradient(circle at 50% 50%, transparent 0%, transparent 10%, black 25%)',
                filter: ghostModeEnabled
                  ? 'drop-shadow(0 0 8px rgba(16, 185, 129, 0.6))'
                  : 'drop-shadow(0 0 8px rgba(249, 115, 22, 0.6))',
              }}
            />
          </div>

          {/* Icon and Text */}
          <span className="relative z-[2] flex items-center gap-1" style={{ userSelect: 'none' }}>
            {ghostModeEnabled ? <Eye className="w-3 h-3" /> : <Ghost className="w-3 h-3" />}
            {ghostModeEnabled ? (
              <>
                <span className="ghost-letter" style={{ animationDelay: '0.1s' }}>V</span>
                <span className="ghost-letter" style={{ animationDelay: '0.13s' }}>i</span>
                <span className="ghost-letter" style={{ animationDelay: '0.16s' }}>s</span>
                <span className="ghost-letter" style={{ animationDelay: '0.19s' }}>i</span>
                <span className="ghost-letter" style={{ animationDelay: '0.22s' }}>b</span>
                <span className="ghost-letter" style={{ animationDelay: '0.25s' }}>l</span>
                <span className="ghost-letter" style={{ animationDelay: '0.28s' }}>e</span>
              </>
            ) : (
              <>
                <span className="ghost-letter ghost-orange" style={{ animationDelay: '0.1s' }}>G</span>
                <span className="ghost-letter ghost-orange" style={{ animationDelay: '0.14s' }}>h</span>
                <span className="ghost-letter ghost-orange" style={{ animationDelay: '0.18s' }}>o</span>
                <span className="ghost-letter ghost-orange" style={{ animationDelay: '0.22s' }}>s</span>
                <span className="ghost-letter ghost-orange" style={{ animationDelay: '0.26s' }}>t</span>
              </>
            )}
          </span>

          {/* Premium button styles */}
          <style>{`
            .premium-ghost-btn:hover {
              transform: translateY(-2px);
              box-shadow: 0 8px 24px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.15), inset 0 -1px 0 rgba(0,0,0,0.6), 0 0 0 2px ${ghostModeEnabled ? 'rgba(16,185,129,0.3)' : 'rgba(249,115,22,0.3)'} !important;
            }
            .premium-ghost-btn:active {
              transform: translateY(0);
            }
            
            .ghost-glow-effect {
              animation: ghost-transform 2s infinite alternate, ghost-opacity 4s infinite;
              animation-timing-function: cubic-bezier(0.6, 0.8, 0.5, 1);
            }
            
            .ghost-letter {
              display: inline-block;
              opacity: 0;
              animation: ghost-letter-anim-emerald 4s infinite linear;
            }
            
            .ghost-letter.ghost-orange {
              animation: ghost-letter-anim-orange 4s infinite linear;
            }
            
            @keyframes ghost-transform {
              0% { transform: translateX(-55%); }
              100% { transform: translateX(55%); }
            }
            
            @keyframes ghost-opacity {
              0%, 100% { opacity: 0; }
              15% { opacity: 1; }
              65% { opacity: 0; }
            }
            
            @keyframes ghost-letter-anim-emerald {
              0% { opacity: 0; }
              5% { 
                opacity: 1; 
                text-shadow: 0 0 8px #10b981, 0 0 12px #10b981;
                transform: scale(1.1) translateY(-1px);
              }
              20% { opacity: 0.8; }
              100% { opacity: 0.6; }
            }
            
            @keyframes ghost-letter-anim-orange {
              0% { opacity: 0; }
              5% { 
                opacity: 1; 
                text-shadow: 0 0 8px #f97316, 0 0 12px #f97316;
                transform: scale(1.1) translateY(-1px);
              }
              20% { opacity: 0.8; }
              100% { opacity: 0.6; }
            }
          `}</style>
        </button>

        {/* Audio Button */}
        <button
          onClick={onNavigateToAudio}
          className={`p-1 rounded-md transition-all duration-200 ${view === "audio"
            ? "bg-purple-500 text-white shadow-md"
            : "bg-white/8 hover:bg-white/15 text-white/60 hover:text-white/90 border border-white/10"
            }`}
          title="Audio Assistant"
        >
          <Mic className="w-3 h-3" />
        </button>

        {/* Settings Button */}
        <button
          onClick={onNavigateToSettings}
          className={`p-1 rounded-md transition-all duration-200 ${view === "settings"
            ? "bg-white/30 text-white shadow-md"
            : "bg-white/8 hover:bg-white/15 text-white/60 hover:text-white/90 border border-white/10"
            }`}
          title="Settings"
        >
          <Settings className="w-3 h-3" />
        </button>

        {/* MCP Store Button */}
        {onNavigateToMCPStore && (
          <button
            onClick={onNavigateToMCPStore}
            className={`p-1 rounded-md transition-all duration-200 ${view === "mcp-store"
              ? "bg-purple-500 text-white shadow-md"
              : "bg-white/8 hover:bg-white/15 text-white/60 hover:text-white/90 border border-white/10"
              }`}
            title="PowerHub Store"
          >
            <Package className="w-3 h-3" />
          </button>
        )}

        {/* Help button */}
        <button className="p-1 rounded-md bg-white/8 hover:bg-white/15 border border-white/10 transition-all duration-200 cursor-help">
          <HelpCircle className="w-3 h-3 text-white/60" />
        </button>
      </div>

      {/* Tooltip Content */}
      {isTooltipVisible && (
        <div ref={tooltipRef} className="absolute top-full right-0 mt-2 w-72 z-50 max-h-[400px] overflow-y-auto scrollbar-thin scrollbar-thumb-white/20">
          <div className="p-3 text-[11px] bg-black/95 backdrop-blur-xl rounded-lg border border-white/15 text-white/90 shadow-2xl">
            <h3 className="font-semibold text-white text-xs mb-2.5 pb-1.5 border-b border-white/10">Keyboard Shortcuts</h3>

            {/* Core Actions */}
            <div className="mb-3">
              <h4 className="text-[9px] text-white/50 uppercase tracking-wider mb-1.5">Core Actions</h4>
              <div className="space-y-1">
                {/* Toggle Window */}
                <div className="flex items-center justify-between py-1.5 px-2 bg-white/5 rounded-md">
                  <span className="text-white/80 text-[10px]">Toggle Window</span>
                  <div className="flex gap-0.5">
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <Command className="w-2.5 h-2.5" />
                    </kbd>
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70">B</kbd>
                  </div>
                </div>
                {/* Screenshot */}
                <div className="flex items-center justify-between py-1.5 px-2 bg-white/5 rounded-md">
                  <span className="text-white/80 text-[10px]">Take Screenshot</span>
                  <div className="flex gap-0.5">
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <Command className="w-2.5 h-2.5" />
                    </kbd>
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70">H</kbd>
                  </div>
                </div>
                {/* Solve Problem */}
                <div className="flex items-center justify-between py-1.5 px-2 bg-white/5 rounded-md">
                  <span className="text-white/80 text-[10px]">Solve Problem</span>
                  <div className="flex gap-0.5">
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <Command className="w-2.5 h-2.5" />
                    </kbd>
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <CornerDownLeft className="w-2.5 h-2.5" />
                    </kbd>
                  </div>
                </div>
                {/* Reset/Cancel */}
                <div className="flex items-center justify-between py-1.5 px-2 bg-white/5 rounded-md">
                  <span className="text-white/80 text-[10px]">Reset / Cancel</span>
                  <div className="flex gap-0.5">
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <Command className="w-2.5 h-2.5" />
                    </kbd>
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70">R</kbd>
                  </div>
                </div>
              </div>
            </div>

            {/* Navigation */}
            <div className="mb-3">
              <h4 className="text-[9px] text-white/50 uppercase tracking-wider mb-1.5">Navigation</h4>
              <div className="space-y-1">
                {/* Toggle Chat */}
                <div className="flex items-center justify-between py-1.5 px-2 bg-white/5 rounded-md">
                  <span className="text-white/80 text-[10px]">Toggle Chat</span>
                  <div className="flex gap-0.5">
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <Command className="w-2.5 h-2.5" />
                    </kbd>
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70">C</kbd>
                  </div>
                </div>
                {/* Settings */}
                <div className="flex items-center justify-between py-1.5 px-2 bg-white/5 rounded-md">
                  <span className="text-white/80 text-[10px]">Open Settings</span>
                  <div className="flex gap-0.5">
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <Command className="w-2.5 h-2.5" />
                    </kbd>
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70">S</kbd>
                  </div>
                </div>
              </div>
            </div>

            {/* Window Movement */}
            <div className="mb-3">
              <h4 className="text-[9px] text-white/50 uppercase tracking-wider mb-1.5">Window Movement</h4>
              <div className="space-y-1">
                {/* Move Left */}
                <div className="flex items-center justify-between py-1.5 px-2 bg-white/5 rounded-md">
                  <span className="text-white/80 text-[10px]">Move Left</span>
                  <div className="flex gap-0.5">
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <Command className="w-2.5 h-2.5" />
                    </kbd>
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <ArrowLeft className="w-2.5 h-2.5" />
                    </kbd>
                  </div>
                </div>
                {/* Move Right */}
                <div className="flex items-center justify-between py-1.5 px-2 bg-white/5 rounded-md">
                  <span className="text-white/80 text-[10px]">Move Right</span>
                  <div className="flex gap-0.5">
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <Command className="w-2.5 h-2.5" />
                    </kbd>
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <ArrowRight className="w-2.5 h-2.5" />
                    </kbd>
                  </div>
                </div>
                {/* Move Up */}
                <div className="flex items-center justify-between py-1.5 px-2 bg-white/5 rounded-md">
                  <span className="text-white/80 text-[10px]">Move Up</span>
                  <div className="flex gap-0.5">
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <Command className="w-2.5 h-2.5" />
                    </kbd>
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <ArrowUp className="w-2.5 h-2.5" />
                    </kbd>
                  </div>
                </div>
                {/* Move Down */}
                <div className="flex items-center justify-between py-1.5 px-2 bg-white/5 rounded-md">
                  <span className="text-white/80 text-[10px]">Move Down</span>
                  <div className="flex gap-0.5">
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <Command className="w-2.5 h-2.5" />
                    </kbd>
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <ArrowDown className="w-2.5 h-2.5" />
                    </kbd>
                  </div>
                </div>
              </div>
            </div>

            {/* System */}
            <div>
              <h4 className="text-[9px] text-white/50 uppercase tracking-wider mb-1.5">System</h4>
              <div className="space-y-1">
                {/* Quit */}
                <div className="flex items-center justify-between py-1.5 px-2 bg-white/5 rounded-md">
                  <span className="text-white/80 text-[10px]">Quit App</span>
                  <div className="flex gap-0.5">
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70 flex items-center">
                      <Command className="w-2.5 h-2.5" />
                    </kbd>
                    <kbd className="bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono text-white/70">Q</kbd>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default QueueCommands
