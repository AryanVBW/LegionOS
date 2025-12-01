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
      className="relative inline-flex"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="flex items-center gap-1">
        {/* Chat Button */}
        <button
          onClick={onToggleChat}
          className={`px-2 py-1 rounded-md transition-all duration-200 text-[10px] font-medium flex items-center gap-1 ${showChat
            ? "bg-blue-500 text-white shadow-md"
            : "bg-blue-500/20 hover:bg-blue-500/35 text-blue-200 border border-blue-400/30"
            }`}
          title="Toggle Chat"
        >
          <MessageSquare className="w-3 h-3" />
          <span>Chat</span>
        </button>

        {/* Ghost/Visible Mode Toggle Button */}
        {/* When in Visible Mode: Show Ghost icon to switch to Ghost Mode */}
        {/* When in Ghost Mode: Show Eye icon to switch to Visible Mode */}
        <button
          onClick={handleToggleGhostMode}
          className={`px-2 py-1 rounded-md transition-all duration-200 text-[10px] font-medium flex items-center gap-1 ${ghostModeEnabled
            ? "bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-200 border border-emerald-400/30"
            : "bg-orange-500/25 hover:bg-orange-500/40 text-orange-200 border border-orange-400/30"
            }`}
          title={ghostModeEnabled ? "Currently Ghost Mode - Click to become Visible" : "Currently Visible - Click to enable Ghost Mode"}
        >
          {/* Show opposite icon - the action that will happen on click */}
          {ghostModeEnabled ? <Eye className="w-3 h-3" /> : <Ghost className="w-3 h-3" />}
          <span>{ghostModeEnabled ? "Visible" : "Ghost"}</span>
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
