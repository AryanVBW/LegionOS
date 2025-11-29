import React, { useState, useEffect, useRef } from "react"
import { Eye, EyeOff, Camera, Bug, RotateCcw, Command, CornerDownLeft, HelpCircle } from "lucide-react"

interface ExtraScreenshotsQueueCommandsProps {
  extraScreenshots: any[]
  onTooltipVisibilityChange?: (visible: boolean, height: number) => void
}

const ExtraScreenshotsQueueCommands: React.FC<
  ExtraScreenshotsQueueCommandsProps
> = ({ extraScreenshots, onTooltipVisibilityChange }) => {
  const [isTooltipVisible, setIsTooltipVisible] = useState(false)
  const tooltipRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (onTooltipVisibilityChange) {
      let tooltipHeight = 0
      if (tooltipRef.current && isTooltipVisible) {
        tooltipHeight = tooltipRef.current.offsetHeight + 10 // Adjust if necessary
      }
      onTooltipVisibilityChange(isTooltipVisible, tooltipHeight)
    }
  }, [isTooltipVisible, onTooltipVisibilityChange])

  const handleMouseEnter = () => {
    setIsTooltipVisible(true)
  }

  const handleMouseLeave = () => {
    setIsTooltipVisible(false)
  }

  return (
    <div className="inline-flex">
      <div className="text-[11px] text-white/90 backdrop-blur-xl bg-black/75 py-1.5 px-2.5 flex items-center gap-2 rounded-full border border-white/15 shadow-2xl">
        {/* Show/Hide */}
        <div className="flex items-center gap-1 bg-white/8 rounded-md px-1.5 py-0.5 border border-white/10">
          <span className="text-[10px] font-medium text-white/60">Hide</span>
          <div className="flex gap-0.5">
            <kbd className="bg-white/10 rounded px-1 py-0.5 text-[9px] text-white/80 font-mono flex items-center">
              <Command className="w-2.5 h-2.5" />
            </kbd>
            <kbd className="bg-white/10 rounded px-1 py-0.5 text-[9px] text-white/80 font-mono">B</kbd>
          </div>
        </div>

        {/* Screenshot */}
        <div className="flex items-center gap-1 bg-white/8 rounded-md px-1.5 py-0.5 border border-white/10">
          <span className="text-[10px] font-medium text-white/60">
            {extraScreenshots.length === 0 ? "Capture" : `Shot (${extraScreenshots.length})`}
          </span>
          <div className="flex gap-0.5">
            <kbd className="bg-white/10 rounded px-1 py-0.5 text-[9px] text-white/80 font-mono flex items-center">
              <Command className="w-2.5 h-2.5" />
            </kbd>
            <kbd className="bg-white/10 rounded px-1 py-0.5 text-[9px] text-white/80 font-mono">H</kbd>
          </div>
        </div>

        {/* Debug */}
        {extraScreenshots.length > 0 && (
          <div className="flex items-center gap-1 px-2 py-0.5 bg-orange-500/25 hover:bg-orange-500/40 border border-orange-400/30 rounded-md">
            <span className="text-[10px] font-semibold text-orange-200">Debug</span>
            <div className="flex gap-0.5">
              <kbd className="bg-orange-500/30 rounded px-1 py-0.5 text-[9px] text-orange-100 font-mono flex items-center">
                <Command className="w-2.5 h-2.5" />
              </kbd>
              <kbd className="bg-orange-500/30 rounded px-1 py-0.5 text-[9px] text-orange-100 font-mono flex items-center">
                <CornerDownLeft className="w-2.5 h-2.5" />
              </kbd>
            </div>
          </div>
        )}

          {/* Start Over */}
        <div className="flex items-center gap-1 bg-white/8 rounded-md px-1.5 py-0.5 border border-white/10">
          <span className="text-[10px] font-medium text-white/60">Reset</span>
          <div className="flex gap-0.5">
            <kbd className="bg-white/10 rounded px-1 py-0.5 text-[9px] text-white/80 font-mono flex items-center">
              <Command className="w-2.5 h-2.5" />
            </kbd>
            <kbd className="bg-white/10 rounded px-1 py-0.5 text-[9px] text-white/80 font-mono">R</kbd>
          </div>
        </div>

        {/* Divider */}
        <div className="h-3.5 w-px bg-white/20" />

        {/* Help */}
        <div
          className="relative"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <button className="p-1 rounded-md bg-white/8 hover:bg-white/15 border border-white/10 transition-all duration-200 cursor-help">
            <HelpCircle className="w-3 h-3 text-white/60" />
          </button>

          {/* Tooltip */}
          {isTooltipVisible && (
            <div ref={tooltipRef} className="absolute top-full right-0 mt-2 w-56 z-50">
              <div className="p-2.5 text-[11px] bg-black/90 backdrop-blur-xl rounded-lg border border-white/15 text-white/90 shadow-2xl">
                <h3 className="font-semibold text-white text-xs mb-2">Shortcuts</h3>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between py-0.5">
                    <span className="text-white/70">Toggle</span>
                    <div className="flex gap-0.5">
                      <kbd className="bg-white/15 px-1 py-0.5 rounded text-[9px] font-mono"><Command className="w-2 h-2 inline" /></kbd>
                      <kbd className="bg-white/15 px-1 py-0.5 rounded text-[9px] font-mono">B</kbd>
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <span className="text-white/70">Screenshot</span>
                    <div className="flex gap-0.5">
                      <kbd className="bg-white/15 px-1 py-0.5 rounded text-[9px] font-mono"><Command className="w-2 h-2 inline" /></kbd>
                      <kbd className="bg-white/15 px-1 py-0.5 rounded text-[9px] font-mono">H</kbd>
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <span className="text-white/70">Debug</span>
                    <div className="flex gap-0.5">
                      <kbd className="bg-white/15 px-1 py-0.5 rounded text-[9px] font-mono"><Command className="w-2 h-2 inline" /></kbd>
                      <kbd className="bg-white/15 px-1 py-0.5 rounded text-[9px] font-mono"><CornerDownLeft className="w-2 h-2 inline" /></kbd>
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <span className="text-white/70">Reset</span>
                    <div className="flex gap-0.5">
                      <kbd className="bg-white/15 px-1 py-0.5 rounded text-[9px] font-mono"><Command className="w-2 h-2 inline" /></kbd>
                      <kbd className="bg-white/15 px-1 py-0.5 rounded text-[9px] font-mono">R</kbd>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default ExtraScreenshotsQueueCommands
