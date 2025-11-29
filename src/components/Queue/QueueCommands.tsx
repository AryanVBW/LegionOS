import React, { useState, useEffect, useRef } from "react"
import { MessageSquare, Mic, Settings, HelpCircle, Command, CornerDownLeft } from "lucide-react"

interface QueueCommandsProps {
  onTooltipVisibilityChange: (visible: boolean, height: number) => void
  onToggleChat: () => void
  onNavigateToSettings: () => void
  onNavigateToAudio: () => void
  showChat: boolean
  view: string
}

const QueueCommands: React.FC<QueueCommandsProps> = ({
  onTooltipVisibilityChange,
  onToggleChat,
  onNavigateToSettings,
  onNavigateToAudio,
  showChat,
  view
}) => {
  const [isTooltipVisible, setIsTooltipVisible] = useState(false)
  const tooltipRef = useRef<HTMLDivElement>(null)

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
      className="relative inline-block"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="flex space-x-1.5">
        {/* Chat Button */}
        <button
          onClick={onToggleChat}
          className={`px-2 py-1 rounded-md transition-all duration-200 text-[10px] font-medium flex items-center space-x-1 ${showChat
            ? "bg-blue-500/80 text-white shadow-lg shadow-blue-500/25"
            : "bg-blue-500/30 hover:bg-blue-500/50 text-white/90"
            }`}
          title="Toggle Chat"
        >
          <MessageSquare className="w-3 h-3" />
          <span>Chat</span>
        </button>

        {/* Audio Button */}
        <button
          onClick={onNavigateToAudio}
          className={`p-1 rounded-md transition-all duration-200 ${view === "audio"
            ? "bg-purple-500/80 text-white shadow-lg shadow-purple-500/25"
            : "bg-white/10 hover:bg-white/20 text-white/70"
            }`}
          title="Audio Assistant"
        >
          <Mic className="w-3 h-3" />
        </button>

        {/* Settings Button */}
        <button
          onClick={onNavigateToSettings}
          className={`p-1 rounded-md transition-all duration-200 ${view === "settings"
            ? "bg-gray-500/80 text-white shadow-lg shadow-gray-500/25"
            : "bg-white/10 hover:bg-white/20 text-white/70"
            }`}
          title="Settings"
        >
          <Settings className="w-3 h-3" />
        </button>

        {/* Help button */}
        <div className="w-5 h-5 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-colors flex items-center justify-center cursor-help z-10">
          <HelpCircle className="w-3 h-3 text-white/70" />
        </div>
      </div>

      {/* Tooltip Content */}
      {isTooltipVisible && (
        <div ref={tooltipRef} className="absolute top-full right-0 mt-2 w-80">
          <div className="p-3 text-xs bg-black/80 backdrop-blur-md rounded-lg border border-white/10 text-white/90 shadow-lg">
            <div className="space-y-4">
              <h3 className="font-medium truncate">Keyboard Shortcuts</h3>
              <div className="space-y-3">
                {/* Toggle Command */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="truncate">Toggle Window</span>
                    <div className="flex gap-1 flex-shrink-0">
                      <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none flex items-center justify-center">
                        <Command className="w-2.5 h-2.5" />
                      </span>
                      <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none">
                        B
                      </span>
                    </div>
                  </div>
                  <p className="text-[10px] leading-relaxed text-white/70 truncate">
                    Show or hide this window.
                  </p>
                </div>
                {/* Screenshot Command */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="truncate">Take Screenshot</span>
                    <div className="flex gap-1 flex-shrink-0">
                      <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none flex items-center justify-center">
                        <Command className="w-2.5 h-2.5" />
                      </span>
                      <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none">
                        H
                      </span>
                    </div>
                  </div>
                  <p className="text-[10px] leading-relaxed text-white/70 truncate">
                    Take a screenshot of the problem description. The tool will
                    extract and analyze the problem. The 5 latest screenshots
                    are saved.
                  </p>
                </div>

                {/* Solve Command */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="truncate">Solve Problem</span>
                    <div className="flex gap-1 flex-shrink-0">
                      <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none flex items-center justify-center">
                        <Command className="w-2.5 h-2.5" />
                      </span>
                      <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none flex items-center justify-center">
                        <CornerDownLeft className="w-2.5 h-2.5" />
                      </span>
                    </div>
                  </div>
                  <p className="text-[10px] leading-relaxed text-white/70 truncate">
                    Generate a solution based on the current problem.
                  </p>
                </div>

                {/* Chat Command */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="truncate">Open/Close Chat</span>
                    <div className="flex gap-1 flex-shrink-0">
                      <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none flex items-center justify-center">
                        <Command className="w-2.5 h-2.5" />
                      </span>
                      <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none">
                        /
                      </span>
                    </div>
                  </div>
                  <p className="text-[10px] leading-relaxed text-white/70 truncate">
                    Use the Chat button in the top navigation bar to toggle the chat assistant.
                  </p>
                </div>

                {/* Settings Command */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="truncate">Settings</span>
                    <div className="flex gap-1 flex-shrink-0">
                      <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none flex items-center justify-center">
                        <Command className="w-2.5 h-2.5" />
                      </span>
                      <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none">
                        ,
                      </span>
                    </div>
                  </div>
                  <p className="text-[10px] leading-relaxed text-white/70 truncate">
                    Open the settings panel to configure your preferences.
                  </p>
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
