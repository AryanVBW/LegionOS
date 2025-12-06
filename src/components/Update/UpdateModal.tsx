/**
 * UpdateModal - Premium Update Modal Component
 * 
 * Features ForgeUI-inspired design with:
 * - Smooth motion animations
 * - Radar scanning effect for checking state
 * - Premium progress bar with shimmer
 * - Clean, professional dark theme
 * 
 * Uses blockmap for delta updates - only downloads changed parts.
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Download, ExternalLink, RefreshCw, AlertTriangle, X, Loader2, Shield, Rocket, ArrowRight, Check } from 'lucide-react'
import { cn } from '@/lib/utils'

interface UpdateStatus {
  available: boolean
  mandatory: boolean
  currentVersion: string
  latestVersion: string
  releaseNotes: string
  releaseDate: string
  downloadUrl: string
  downloadSize?: number
  additionalFiles?: AdditionalFile[]
  error?: string
}

interface AdditionalFile {
  name: string
  url: string
  size: number
  required: boolean
  description?: string
}

interface DownloadProgress {
  percent: number
  bytesPerSecond: number
  transferred: number
  total: number
}

interface UpdateModalProps {
  onClose?: () => void
  forceShow?: boolean
}

// Radar scanning positions for the detection animation
const radarPositions = [
  { top: "60px", left: "40px" },
  { top: "120px", left: "85px" },
  { top: "90px", left: "180px" },
  { top: "150px", left: "130px" },
  { top: "80px", left: "100px" },
  { top: "130px", left: "25px" },
  { top: "170px", left: "70px" },
  { top: "140px", left: "190px" },
  { top: "50px", left: "160px" },
]

// Radar Detection Animation Component (ForgeUI-inspired)
const RadarDetection: React.FC<{
  isActive: boolean
  mode: 'checking' | 'downloading' | 'ready' | 'error'
  progress?: number
}> = ({ isActive, mode, progress = 0 }) => {
  const [currentIndex, setCurrentIndex] = useState(0)

  useEffect(() => {
    if (!isActive || mode !== 'checking') return
    setCurrentIndex(1)
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % radarPositions.length)
    }, 2500)
    return () => clearInterval(interval)
  }, [isActive, mode])

  const dotColor = mode === 'error' ? 'bg-red-500' : mode === 'ready' ? 'bg-emerald-500' : 'bg-indigo-500'
  const glowColor = mode === 'error' ? 'rgba(239,68,68,0.9)' : mode === 'ready' ? 'rgba(16,185,129,0.9)' : 'rgba(99,102,241,0.9)'

  return (
    <div className="relative h-[320px] w-full max-w-[300px] mx-auto">
      {/* Radar sweep light */}
      <motion.div
        className="pointer-events-none absolute bottom-[10px] left-[148px] h-[280px] w-[280px] origin-bottom-left"
        style={{
          background: `radial-gradient(circle at 0% 100%, rgba(99, 102, 241, 0.25) 5%, transparent 55%)`,
        }}
        initial={{ opacity: 0.6, rotate: -55 }}
        animate={{
          opacity: [0.6, 0.9, 0.6],
          rotate: [-55, -35, -50, -40, -55, -45, -40, -50, -45, -55],
        }}
        transition={{
          duration: 16,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Concentric radar rings */}
      <div className="absolute left-1/2 top-[45px] h-full w-[140%] -translate-x-1/2 rounded-full border-t border-dashed border-neutral-700/60" />
      <div className="absolute left-1/2 top-[95px] h-full w-[120%] -translate-x-1/2 rounded-full border-t border-dashed border-neutral-700/60" />
      <div className="absolute left-1/2 top-[145px] h-full w-[100%] -translate-x-1/2 rounded-full border-t border-dashed border-neutral-700/60" />
      <div className="absolute left-1/2 top-[195px] h-full w-[80%] -translate-x-1/2 rounded-full border-t border-dashed border-neutral-700/60" />
      <div className="absolute left-1/2 top-[245px] h-full w-[60%] -translate-x-1/2 rounded-full border-t border-dashed border-neutral-700/60" />

      {/* Static detection points */}
      <svg width="100%" height="100%" className="pointer-events-none absolute left-0 top-0 opacity-60">
        {radarPositions.map((pos, i) => (
          <g key={i}>
            <rect
              x={pos.left}
              y={pos.top}
              width={4}
              height={4}
              rx={1}
              ry={1}
              fill="#404040"
            />
          </g>
        ))}
      </svg>

      {/* Animated highlight dot */}
      {mode === 'checking' && (
        <motion.div
          layoutId="radar-highlight"
          className={cn(
            "absolute flex h-[5px] w-[5px] items-center justify-center rounded-[1px]",
            "border-t border-indigo-400",
            dotColor
          )}
          style={{
            ...radarPositions[currentIndex],
            boxShadow: `0 0 10px 4px ${glowColor}`,
          }}
          transition={{
            type: "spring",
            stiffness: 280,
            damping: 65,
          }}
        >
          <motion.div
            key={`pulse-${currentIndex}`}
            className="absolute -left-1.5 -top-1.5 h-[300%] w-[270%] rounded-full border border-indigo-500"
            initial={{ scale: 1, opacity: 0.6 }}
            animate={{ scale: 1.8, opacity: [0.6, 0.9, 0] }}
            transition={{
              duration: 1.1,
              ease: "easeOut",
              delay: 1.2,
            }}
          />
          <motion.div
            key={`glow-${currentIndex}`}
            initial={{ scale: 1 }}
            animate={{ scale: [1, 1.25, 1] }}
            transition={{
              duration: 0.9,
              ease: "easeInOut",
              delay: 1.2,
            }}
            className="absolute -left-1.5 -top-1.5 h-[300%] w-[270%] scale-[1.3] rounded-full border border-indigo-500"
            style={{ boxShadow: `0 0 18px 4px rgba(99,102,241,0.5)` }}
          />
        </motion.div>
      )}

      {/* Progress indicator for downloading state */}
      {mode === 'downloading' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative">
            <svg width="100" height="100" className="transform -rotate-90">
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="#262626"
                strokeWidth="4"
              />
              <motion.circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="url(#progressGradientRadar)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={264}
                initial={{ strokeDashoffset: 264 }}
                animate={{ strokeDashoffset: 264 - (progress / 100) * 264 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              />
              <defs>
                <linearGradient id="progressGradientRadar" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#6366f1" />
                  <stop offset="100%" stopColor="#a5b4fc" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-xl font-semibold text-neutral-100">{Math.round(progress)}%</span>
            </div>
          </div>
        </div>
      )}

      {/* Success checkmark for ready state */}
      {mode === 'ready' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-500/40"
          >
            <Check className="h-10 w-10 text-emerald-400" />
          </motion.div>
        </div>
      )}

      {/* Center hub */}
      <div className="absolute bottom-0 left-1/2 h-24 w-24 -translate-x-1/2 rounded-full border border-neutral-800 bg-black" />
    </div>
  )
}

// Premium Progress Bar Component
const ProgressBar: React.FC<{ progress: number; className?: string }> = ({ progress, className }) => (
  <div className={cn("relative h-1.5 w-full overflow-hidden rounded-full bg-neutral-800", className)}>
    <motion.div
      className="absolute inset-y-0 left-0 bg-gradient-to-r from-indigo-600 via-indigo-500 to-indigo-400 rounded-full"
      initial={{ width: 0 }}
      animate={{ width: `${progress}%` }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    />
    {/* Shimmer effect */}
    <motion.div
      className="absolute inset-y-0 w-20 bg-gradient-to-r from-transparent via-white/25 to-transparent"
      animate={{ x: ["-100%", "400%"] }}
      transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
      style={{ width: `${Math.min(progress, 100)}%` }}
    />
  </div>
)

// Store previous dimensions to restore when modal closes
const MODAL_DIMENSIONS = { width: 520, height: 780 }

export const UpdateModal: React.FC<UpdateModalProps> = ({ onClose, forceShow = false }) => {
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus | null>(null)
  const [isChecking, setIsChecking] = useState(true)
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadProgress, setDownloadProgress] = useState<DownloadProgress | null>(null)
  const [isDownloaded, setIsDownloaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showReleaseNotes, setShowReleaseNotes] = useState(false)

  // Use ref to store previous dimensions so cleanup can access them
  const previousDimensionsRef = useRef<{ width: number; height: number } | null>(null)

  // Save current dimensions and set modal dimensions on mount
  // Restore previous dimensions on unmount
  useEffect(() => {
    // Get current window bounds before changing
    const getCurrentBounds = async () => {
      try {
        const bounds = await window.electronAPI?.getWindowBounds?.()
        if (bounds) {
          previousDimensionsRef.current = { width: bounds.width, height: bounds.height }
        }
      } catch (e) {
        // Fallback - just set modal dimensions
      }
    }
    getCurrentBounds()

    // Set modal dimensions after a small delay to ensure bounds are captured
    const timer = setTimeout(() => {
      window.electronAPI?.updateContentDimensions?.(MODAL_DIMENSIONS)
    }, 50)

    // Cleanup: restore previous dimensions when modal closes
    return () => {
      clearTimeout(timer)
      if (previousDimensionsRef.current) {
        window.electronAPI?.updateContentDimensions?.(previousDimensionsRef.current)
      }
    }
  }, [])

  // Check for updates on mount
  useEffect(() => {
    checkForUpdates()

    // Set up event listeners
    const cleanupFunctions: (() => void)[] = []

    // Update available
    const handleUpdateAvailable = (status: UpdateStatus) => {
      setUpdateStatus(status)
      setIsChecking(false)
    }
    const cleanup1 = window.electronAPI?.onUpdateAvailable?.(handleUpdateAvailable)
    if (cleanup1) cleanupFunctions.push(cleanup1)

    // Download progress
    const handleProgress = (progress: DownloadProgress) => {
      setDownloadProgress(progress)
    }
    const cleanup2 = window.electronAPI?.onUpdateDownloadProgress?.(handleProgress)
    if (cleanup2) cleanupFunctions.push(cleanup2)

    // Update downloaded
    const handleDownloaded = () => {
      setIsDownloading(false)
      setIsDownloaded(true)
    }
    const cleanup3 = window.electronAPI?.onUpdateDownloaded?.(handleDownloaded)
    if (cleanup3) cleanupFunctions.push(cleanup3)

    // Update error
    const handleError = (data: { error: string }) => {
      setError(data.error)
      setIsDownloading(false)
      setIsChecking(false)
    }
    const cleanup4 = window.electronAPI?.onUpdateError?.(handleError)
    if (cleanup4) cleanupFunctions.push(cleanup4)

    // No update available
    const handleNoUpdate = () => {
      setIsChecking(false)
      if (!forceShow) {
        onClose?.()
      }
    }
    const cleanup5 = window.electronAPI?.onUpdateNotAvailable?.(handleNoUpdate)
    if (cleanup5) cleanupFunctions.push(cleanup5)

    return () => {
      cleanupFunctions.forEach(fn => fn())
    }
  }, [forceShow, onClose])

  const checkForUpdates = useCallback(async () => {
    setIsChecking(true)
    setError(null)

    try {
      const status = await window.electronAPI?.updateCheck?.()
      if (status) {
        setUpdateStatus(status)
      }
    } catch (err: any) {
      setError(err.message || 'Failed to check for updates')
    } finally {
      setIsChecking(false)
    }
  }, [])

  const handleDownload = useCallback(async () => {
    setIsDownloading(true)
    setError(null)
    setDownloadProgress(null)

    try {
      const result = await window.electronAPI?.updateDownload?.()
      if (!result?.success) {
        setError(result?.error || 'Download failed')
        setIsDownloading(false)
      }
    } catch (err: any) {
      setError(err.message || 'Download failed')
      setIsDownloading(false)
    }
  }, [])

  const handleInstall = useCallback(() => {
    window.electronAPI?.updateInstall?.()
  }, [])

  const handleOpenReleases = useCallback(() => {
    window.electronAPI?.updateOpenReleases?.()
  }, [])

  const handleDismiss = useCallback(() => {
    if (updateStatus?.mandatory) {
      window.electronAPI?.updateDismiss?.()
    }
    onClose?.()
  }, [updateStatus?.mandatory, onClose])

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const formatSpeed = (bytesPerSecond: number): string => {
    return formatBytes(bytesPerSecond) + '/s'
  }

  const formatETA = (bytesPerSecond: number, remaining: number): string => {
    if (bytesPerSecond === 0) return '...'
    const seconds = Math.ceil(remaining / bytesPerSecond)
    if (seconds < 60) return `${seconds}s`
    const minutes = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${minutes}m ${secs}s`
  }

  // Determine radar mode for the animation
  const radarMode = useMemo(() => {
    if (error) return 'error'
    if (isChecking) return 'checking'
    if (isDownloaded) return 'ready'
    if (isDownloading) return 'downloading'
    return 'checking'
  }, [error, isChecking, isDownloaded, isDownloading]) as 'checking' | 'downloading' | 'ready' | 'error'

  // Don't show if no update available and not force showing
  if (!isChecking && !updateStatus?.available && !forceShow) {
    return null
  }

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        />

        {/* Modal Card - ForgeUI inspired */}
        <motion.div
          className={cn(
            "relative overflow-hidden",
            "w-full max-w-[460px]",
            "rounded-xl border border-neutral-800 bg-black",
            "shadow-2xl shadow-black/50"
          )}
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        >
          {/* Close button - only for non-mandatory updates */}
          {!updateStatus?.mandatory && onClose && !isChecking && (
            <button
              onClick={handleDismiss}
              className="absolute top-3 right-3 z-10 p-1.5 rounded-lg text-neutral-500 hover:text-neutral-300 hover:bg-neutral-800/50 transition-all duration-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Radar Animation Area */}
          <div className="relative pt-6 pb-2">
            <RadarDetection
              isActive={isChecking || isDownloading}
              mode={radarMode}
              progress={downloadProgress?.percent || 0}
            />
          </div>

          {/* Content Area */}
          <div className="px-5 pb-6">
            {/* Title */}
            <motion.h3
              className="text-base font-semibold text-neutral-100 text-center"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              {isChecking
                ? 'Checking for Updates'
                : isDownloaded
                  ? 'Ready to Install'
                  : isDownloading
                    ? 'Downloading Update'
                    : updateStatus?.mandatory
                      ? 'Update Required'
                      : 'New Version Available'
              }
            </motion.h3>

            {/* Description */}
            <motion.p
              className="mt-2 text-xs text-neutral-400 text-center leading-relaxed"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
            >
              {isChecking
                ? 'Scanning for the latest version of Nexus-V...'
                : isDownloaded
                  ? 'Your update is ready. Restart to apply the latest improvements.'
                  : isDownloading
                    ? 'Using delta updates for faster download...'
                    : updateStatus?.mandatory
                      ? 'This security update is required to continue using Nexus-V.'
                      : 'A newer version of Nexus-V is available with improvements and fixes.'
              }
            </motion.p>

            {/* Version badges */}
            {updateStatus && !isChecking && (
              <motion.div
                className="flex items-center justify-center gap-2 mt-4"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <span className="px-2.5 py-1 bg-neutral-900 border border-neutral-800 rounded-md text-xs text-neutral-400 font-mono">
                  v{updateStatus.currentVersion}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-neutral-600" />
                <span className="px-2.5 py-1 bg-indigo-500/10 border border-indigo-500/30 rounded-md text-xs text-indigo-300 font-mono font-medium">
                  v{updateStatus.latestVersion}
                </span>
              </motion.div>
            )}

            {/* Error state */}
            {error && (
              <motion.div
                className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-red-400 font-medium">Update Error</p>
                    <p className="text-xs text-red-400/70 mt-0.5">{error}</p>
                  </div>
                </div>
                <button
                  onClick={checkForUpdates}
                  className="mt-2 text-xs text-red-400 hover:text-red-300 flex items-center gap-1 transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  Retry
                </button>
              </motion.div>
            )}

            {/* Download Progress */}
            {isDownloading && downloadProgress && (
              <motion.div
                className="mt-4 space-y-3"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <ProgressBar progress={downloadProgress.percent} />
                <div className="flex justify-between text-xs text-neutral-500">
                  <span>{formatBytes(downloadProgress.transferred)} / {formatBytes(downloadProgress.total)}</span>
                  <span>{formatSpeed(downloadProgress.bytesPerSecond)}</span>
                </div>
              </motion.div>
            )}

            {/* Mandatory warning */}
            {updateStatus?.mandatory && !isDownloading && !isDownloaded && (
              <motion.div
                className="mt-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                <div className="flex items-start gap-2">
                  <Shield className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-400/90">
                    This update contains important security fixes.
                  </p>
                </div>
              </motion.div>
            )}

            {/* Release notes toggle */}
            {updateStatus?.releaseNotes && !isDownloading && !isChecking && (
              <motion.div
                className="mt-4"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25 }}
              >
                <button
                  onClick={() => setShowReleaseNotes(!showReleaseNotes)}
                  className="text-xs text-neutral-500 hover:text-neutral-300 flex items-center gap-1.5 transition-colors"
                >
                  <motion.span
                    animate={{ rotate: showReleaseNotes ? 90 : 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    ▶
                  </motion.span>
                  Release Notes
                  {updateStatus.releaseDate && (
                    <span className="text-neutral-600">
                      • {new Date(updateStatus.releaseDate).toLocaleDateString()}
                    </span>
                  )}
                </button>
                <AnimatePresence>
                  {showReleaseNotes && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-2 p-3 bg-neutral-900/50 border border-neutral-800 rounded-lg max-h-24 overflow-y-auto">
                        <p className="text-xs text-neutral-400 whitespace-pre-wrap leading-relaxed">
                          {updateStatus.releaseNotes}
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}

            {/* Download size info */}
            {updateStatus?.downloadSize && !isDownloading && !isDownloaded && !isChecking && (
              <motion.p
                className="mt-3 text-xs text-neutral-600 text-center flex items-center justify-center gap-1"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
              >
                <Download className="w-3 h-3" />
                Delta update: ~{formatBytes(updateStatus.downloadSize)}
              </motion.p>
            )}

            {/* Action Buttons */}
            <motion.div
              className="mt-5 space-y-2"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              {isDownloaded ? (
                <button
                  onClick={handleInstall}
                  className={cn(
                    "group relative w-full py-3 px-4 rounded-lg font-medium text-sm",
                    "bg-gradient-to-r from-indigo-600 to-indigo-500",
                    "text-white shadow-lg shadow-indigo-500/20",
                    "hover:from-indigo-500 hover:to-indigo-400",
                    "hover:shadow-indigo-500/30 hover:scale-[1.02]",
                    "active:scale-[0.98]",
                    "transition-all duration-200",
                    "flex items-center justify-center gap-2"
                  )}
                >
                  <Rocket className="w-4 h-4" />
                  Restart & Install
                  {/* Shimmer effect */}
                  <div className="absolute inset-0 rounded-lg overflow-hidden">
                    <motion.div
                      className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                      animate={{ x: ["-100%", "400%"] }}
                      transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                    />
                  </div>
                </button>
              ) : updateStatus?.available && !isChecking ? (
                <>
                  {/* Premium Update Now Button with Sign-in style animation */}
                  <button
                    onClick={handleDownload}
                    disabled={isDownloading}
                    className={cn(
                      "premium-update-btn group relative w-full py-3 px-4 rounded-full font-semibold text-sm",
                      "text-white overflow-hidden",
                      "disabled:opacity-50 disabled:cursor-not-allowed",
                      "transition-all duration-[400ms]"
                    )}
                    style={{
                      background: 'linear-gradient(135deg, rgb(26, 26, 26) 0%, rgb(10, 10, 10) 100%)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      boxShadow: '0 4px 16px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1), inset 0 -1px 0 rgba(0,0,0,0.5)',
                    }}
                  >
                    {/* Animated glow loader background */}
                    {!isDownloading && (
                      <div
                        className="absolute inset-0 z-[1]"
                        style={{
                          background: 'transparent',
                          mask: 'repeating-linear-gradient(90deg, transparent 0, transparent 6px, black 7px, black 8px)',
                          WebkitMask: 'repeating-linear-gradient(90deg, transparent 0, transparent 6px, black 7px, black 8px)',
                        }}
                      >
                        <div
                          className="update-glow-effect absolute inset-0"
                          style={{
                            backgroundImage: `
                              radial-gradient(circle at 50% 50%, #6366f1 0%, transparent 50%),
                              radial-gradient(circle at 45% 45%, #4f46e5 0%, transparent 45%),
                              radial-gradient(circle at 55% 55%, #818cf8 0%, transparent 45%),
                              radial-gradient(circle at 45% 55%, #6366f1 0%, transparent 45%),
                              radial-gradient(circle at 55% 45%, #4338ca 0%, transparent 45%)
                            `,
                            mask: 'radial-gradient(circle at 50% 50%, transparent 0%, transparent 10%, black 25%)',
                            WebkitMask: 'radial-gradient(circle at 50% 50%, transparent 0%, transparent 10%, black 25%)',
                            filter: 'drop-shadow(0 0 8px rgba(99, 102, 241, 0.6))',
                          }}
                        />
                      </div>
                    )}

                    {/* Button content */}
                    <span className="relative z-[2] flex items-center justify-center gap-2">
                      {isDownloading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Downloading...</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-4 h-4" />
                          <span className="flex gap-[2px]" style={{ userSelect: 'none' }}>
                            <span className="update-letter" style={{ animationDelay: '0.1s' }}>U</span>
                            <span className="update-letter" style={{ animationDelay: '0.15s' }}>p</span>
                            <span className="update-letter" style={{ animationDelay: '0.2s' }}>d</span>
                            <span className="update-letter" style={{ animationDelay: '0.25s' }}>a</span>
                            <span className="update-letter" style={{ animationDelay: '0.3s' }}>t</span>
                            <span className="update-letter" style={{ animationDelay: '0.35s' }}>e</span>
                            <span style={{ width: '3px' }}></span>
                            <span className="update-letter" style={{ animationDelay: '0.45s' }}>n</span>
                            <span className="update-letter" style={{ animationDelay: '0.5s' }}>o</span>
                            <span className="update-letter" style={{ animationDelay: '0.55s' }}>w</span>
                          </span>
                        </>
                      )}
                    </span>

                    {/* Premium button styles */}
                    <style>{`
                      .premium-update-btn:hover:not(:disabled) {
                        transform: translateY(-2px);
                        box-shadow: 0 8px 24px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.15), inset 0 -1px 0 rgba(0,0,0,0.6), 0 0 0 2px rgba(99,102,241,0.3) !important;
                      }
                      .premium-update-btn:active:not(:disabled) {
                        transform: translateY(0);
                      }
                      
                      .update-glow-effect {
                        animation: update-transform 2s infinite alternate, update-opacity 4s infinite;
                        animation-timing-function: cubic-bezier(0.6, 0.8, 0.5, 1);
                      }
                      
                      .update-letter {
                        display: inline-block;
                        opacity: 0;
                        animation: update-letter-anim 4s infinite linear;
                      }
                      
                      @keyframes update-transform {
                        0% { transform: translateX(-55%); }
                        100% { transform: translateX(55%); }
                      }
                      
                      @keyframes update-opacity {
                        0%, 100% { opacity: 0; }
                        15% { opacity: 1; }
                        65% { opacity: 0; }
                      }
                      
                      @keyframes update-letter-anim {
                        0% { opacity: 0; }
                        5% { 
                          opacity: 1; 
                          text-shadow: 0 0 8px #6366f1, 0 0 12px #6366f1;
                          transform: scale(1.1) translateY(-1px);
                        }
                        20% { opacity: 0.8; }
                        100% { opacity: 0.6; }
                      }
                    `}</style>
                  </button>

                  {/* Small Beta Button centered */}
                  <div className="flex justify-center mt-4">
                    <button
                      onClick={handleOpenReleases}
                      className={cn(
                        "inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-medium",
                        "bg-amber-500/10 border border-amber-500/30",
                        "text-amber-300 hover:text-amber-200",
                        "hover:bg-amber-500/20 hover:border-amber-500/40",
                        "transition-all duration-200"
                      )}
                    >
                      <Rocket className="w-3 h-3" />
                      Beta
                    </button>
                  </div>

                  {!updateStatus.mandatory && (
                    <button
                      onClick={handleDismiss}
                      className="w-full py-2 text-xs text-neutral-600 hover:text-neutral-400 transition-colors"
                    >
                      Remind me later
                    </button>
                  )}
                </>
              ) : null}
            </motion.div>

            {/* Mandatory footer */}
            {updateStatus?.mandatory && !isDownloaded && (
              <motion.p
                className="mt-4 text-xs text-center text-neutral-600 flex items-center justify-center gap-1"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
              >
                <Shield className="w-3 h-3" />
                Required on every launch until updated
              </motion.p>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}

export default UpdateModal
