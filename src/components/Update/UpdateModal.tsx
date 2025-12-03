/**
 * UpdateModal - Enhanced Mandatory Update Modal Component
 * 
 * Features stunning WebGL 3D effects and animations for:
 * - Checking for updates (animated scanning effect)
 * - Update available (pulsing glow)
 * - Mandatory update (warning animations)
 * - Download progress (3D progress visualization)
 * - Ready to install (success celebration)
 * 
 * Uses blockmap for delta updates - only downloads changed parts.
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { Download, ExternalLink, RefreshCw, AlertTriangle, CheckCircle, X, Loader2, Sparkles, Zap, Shield, Rocket } from 'lucide-react'
import UpdateBackground3D from './UpdateBackground3D'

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

// Animated gradient text component
const GradientText: React.FC<{ children: React.ReactNode; className?: string; colors?: string }> = ({ 
  children, 
  className = '',
  colors = 'from-blue-400 via-purple-400 to-cyan-400'
}) => (
  <span className={`bg-gradient-to-r ${colors} bg-clip-text text-transparent animate-gradient bg-[length:200%_auto] ${className}`}>
    {children}
  </span>
)

// Animated icon wrapper
const AnimatedIcon: React.FC<{ 
  children: React.ReactNode
  mode: 'checking' | 'available' | 'mandatory' | 'downloading' | 'ready' | 'error'
}> = ({ children, mode }) => {
  const animations = {
    checking: 'animate-pulse',
    available: 'animate-bounce-slow',
    mandatory: 'animate-shake',
    downloading: 'animate-spin-slow',
    ready: 'animate-celebrate',
    error: 'animate-shake'
  }
  
  const glowColors = {
    checking: 'shadow-blue-500/50',
    available: 'shadow-blue-500/50',
    mandatory: 'shadow-amber-500/50',
    downloading: 'shadow-cyan-500/50',
    ready: 'shadow-green-500/50',
    error: 'shadow-red-500/50'
  }
  
  return (
    <div className={`relative ${animations[mode]}`}>
      <div className={`absolute inset-0 blur-xl opacity-60 ${glowColors[mode]} bg-current rounded-full scale-150`} />
      <div className="relative">
        {children}
      </div>
    </div>
  )
}

// Particle effect component
const ParticleField: React.FC<{ count?: number; color?: string }> = ({ count = 20, color = 'bg-blue-400' }) => {
  const particles = useMemo(() => 
    Array.from({ length: count }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: 2 + Math.random() * 4,
      duration: 2 + Math.random() * 3,
      delay: Math.random() * 2
    })), [count]
  )
  
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map(p => (
        <div
          key={p.id}
          className={`absolute rounded-full ${color} opacity-60 animate-float`}
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.size,
            height: p.size,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`
          }}
        />
      ))}
    </div>
  )
}

// Scanning line effect
const ScanningEffect: React.FC = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none">
    <div className="absolute inset-x-0 h-px bg-gradient-to-r from-transparent via-blue-400 to-transparent animate-scan" />
    <div className="absolute inset-x-0 h-8 bg-gradient-to-b from-blue-400/20 to-transparent animate-scan" />
  </div>
)

// Progress ring component
const ProgressRing: React.FC<{ progress: number; size?: number; strokeWidth?: number }> = ({ 
  progress, 
  size = 120, 
  strokeWidth = 4 
}) => {
  const radius = (size - strokeWidth) / 2
  const circumference = radius * 2 * Math.PI
  const offset = circumference - (progress / 100) * circumference
  
  return (
    <svg width={size} height={size} className="transform -rotate-90">
      {/* Background ring */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        className="text-zinc-800"
      />
      {/* Progress ring */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="url(#progressGradient)"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        className="transition-all duration-300 ease-out"
      />
      {/* Gradient definition */}
      <defs>
        <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="50%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export const UpdateModal: React.FC<UpdateModalProps> = ({ onClose, forceShow = false }) => {
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus | null>(null)
  const [isChecking, setIsChecking] = useState(true)
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadProgress, setDownloadProgress] = useState<DownloadProgress | null>(null)
  const [isDownloaded, setIsDownloaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showReleaseNotes, setShowReleaseNotes] = useState(false)

  // Determine current mode for animations
  const currentMode = useMemo(() => {
    if (error) return 'error'
    if (isChecking) return 'checking'
    if (isDownloaded) return 'ready'
    if (isDownloading) return 'downloading'
    if (updateStatus?.mandatory) return 'mandatory'
    return 'available'
  }, [error, isChecking, isDownloaded, isDownloading, updateStatus?.mandatory])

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

  // Don't show if no update available and not force showing
  if (!isChecking && !updateStatus?.available && !forceShow) {
    return null
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center">
      {/* Backdrop with blur */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-md" />
      
      {/* Modal container */}
      <div className="relative w-full max-w-lg mx-4 animate-modal-enter">
        {/* Outer glow effect */}
        <div className={`absolute -inset-1 rounded-3xl blur-xl opacity-30 transition-colors duration-500 ${
          currentMode === 'mandatory' || currentMode === 'error' ? 'bg-amber-500' :
          currentMode === 'ready' ? 'bg-green-500' :
          currentMode === 'downloading' ? 'bg-cyan-500' :
          'bg-blue-500'
        }`} />
        
        {/* Main modal */}
        <div className="relative bg-gradient-to-b from-zinc-900/95 to-zinc-950/95 rounded-2xl border border-zinc-700/50 shadow-2xl overflow-hidden">
          {/* WebGL Background */}
          <UpdateBackground3D 
            mode={currentMode} 
            progress={downloadProgress?.percent || 0} 
          />
          
          {/* Particle effects */}
          <ParticleField 
            count={15} 
            color={
              currentMode === 'mandatory' ? 'bg-amber-400' :
              currentMode === 'ready' ? 'bg-green-400' :
              currentMode === 'downloading' ? 'bg-cyan-400' :
              'bg-blue-400'
            } 
          />
          
          {/* Scanning effect for checking state */}
          {isChecking && <ScanningEffect />}
          
          {/* Header */}
          <div className="relative px-6 pt-8 pb-4">
            {/* Close button - only for non-mandatory updates */}
            {!updateStatus?.mandatory && onClose && !isChecking && (
              <button
                onClick={handleDismiss}
                className="absolute top-4 right-4 p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800/50 transition-all duration-200 hover:scale-110"
              >
                <X className="w-5 h-5" />
              </button>
            )}

            {/* Animated Icon */}
            <div className="flex justify-center mb-6">
              <AnimatedIcon mode={currentMode}>
                <div className={`p-5 rounded-2xl backdrop-blur-sm ${
                  currentMode === 'ready' 
                    ? 'bg-green-500/20 border border-green-500/30' 
                    : currentMode === 'mandatory' || currentMode === 'error'
                      ? 'bg-amber-500/20 border border-amber-500/30' 
                      : currentMode === 'downloading'
                        ? 'bg-cyan-500/20 border border-cyan-500/30'
                        : 'bg-blue-500/20 border border-blue-500/30'
                }`}>
                  {isChecking ? (
                    <div className="relative">
                      <Sparkles className="w-12 h-12 text-blue-400" />
                      <div className="absolute inset-0 animate-ping">
                        <Sparkles className="w-12 h-12 text-blue-400 opacity-50" />
                      </div>
                    </div>
                  ) : isDownloaded ? (
                    <Rocket className="w-12 h-12 text-green-400" />
                  ) : currentMode === 'mandatory' || currentMode === 'error' ? (
                    <Shield className="w-12 h-12 text-amber-400" />
                  ) : isDownloading ? (
                    <Zap className="w-12 h-12 text-cyan-400" />
                  ) : (
                    <Download className="w-12 h-12 text-blue-400" />
                  )}
                </div>
              </AnimatedIcon>
            </div>

            {/* Title with gradient */}
            <h2 className="text-2xl font-bold text-center mb-3">
              {isChecking ? (
                <GradientText colors="from-blue-400 via-purple-400 to-cyan-400">
                  Checking for Updates
                </GradientText>
              ) : isDownloaded ? (
                <GradientText colors="from-green-400 via-emerald-400 to-teal-400">
                  Ready to Launch!
                </GradientText>
              ) : currentMode === 'mandatory' ? (
                <GradientText colors="from-amber-400 via-orange-400 to-red-400">
                  Update Required
                </GradientText>
              ) : isDownloading ? (
                <GradientText colors="from-cyan-400 via-blue-400 to-purple-400">
                  Downloading Update
                </GradientText>
              ) : (
                <GradientText colors="from-blue-400 via-purple-400 to-pink-400">
                  New Version Available
                </GradientText>
              )}
            </h2>

            {/* Subtitle */}
            <p className="text-center text-zinc-400 text-sm">
              {isChecking 
                ? 'Scanning for the latest version...'
                : isDownloaded
                  ? 'Your update is ready. Restart to apply changes.'
                  : isDownloading
                    ? 'Using delta updates for faster download...'
                    : updateStatus?.mandatory
                      ? 'This update is required to continue using Nexus-V'
                      : 'A new version of Nexus-V is available'
              }
            </p>

            {/* Version info */}
            {updateStatus && !isChecking && (
              <div className="flex items-center justify-center gap-3 mt-4">
                <span className="px-3 py-1.5 bg-zinc-800/80 rounded-lg text-sm text-zinc-300 font-mono">
                  v{updateStatus.currentVersion}
                </span>
                <div className="flex items-center gap-1 text-zinc-500">
                  <div className="w-6 h-px bg-gradient-to-r from-zinc-600 to-transparent" />
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  <div className="w-6 h-px bg-gradient-to-l from-zinc-600 to-transparent" />
                </div>
                <span className="px-3 py-1.5 bg-gradient-to-r from-blue-500/20 to-purple-500/20 border border-blue-500/30 rounded-lg text-sm text-blue-300 font-mono font-medium">
                  v{updateStatus.latestVersion}
                </span>
              </div>
            )}
          </div>

          {/* Content */}
          <div className="relative px-6 pb-6">
            {/* Loading state with animated dots */}
            {isChecking && (
              <div className="flex flex-col items-center py-8">
                <div className="flex gap-2 mb-4">
                  {[0, 1, 2].map(i => (
                    <div
                      key={i}
                      className="w-3 h-3 rounded-full bg-blue-400 animate-bounce"
                      style={{ animationDelay: `${i * 0.15}s` }}
                    />
                  ))}
                </div>
                <p className="text-zinc-400 text-sm">Connecting to update server...</p>
              </div>
            )}

            {/* Error state */}
            {error && (
              <div className="mb-4 p-4 bg-red-500/10 border border-red-500/30 rounded-xl backdrop-blur-sm">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-red-400 text-sm font-medium">Update Error</p>
                    <p className="text-red-400/80 text-xs mt-1">{error}</p>
                  </div>
                </div>
                <button
                  onClick={checkForUpdates}
                  className="mt-3 text-xs text-red-400 hover:text-red-300 flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Try again
                </button>
              </div>
            )}

            {/* Update info */}
            {updateStatus?.available && !isChecking && (
              <>
                {/* Mandatory warning with animation */}
                {updateStatus.mandatory && !isDownloading && !isDownloaded && (
                  <div className="mb-4 p-4 bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/30 rounded-xl backdrop-blur-sm animate-pulse-slow">
                    <div className="flex items-start gap-3">
                      <Shield className="w-5 h-5 text-amber-400 flex-shrink-0" />
                      <div>
                        <p className="text-amber-300 text-sm font-medium">Security Update</p>
                        <p className="text-amber-400/80 text-xs mt-1">
                          This update contains important security fixes and improvements.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Download progress with 3D ring */}
                {isDownloading && downloadProgress && (
                  <div className="mb-6">
                    <div className="flex items-center justify-center mb-4">
                      <div className="relative">
                        <ProgressRing progress={downloadProgress.percent} size={100} strokeWidth={6} />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-2xl font-bold text-white">
                            {Math.round(downloadProgress.percent)}%
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    {/* Progress details */}
                    <div className="bg-zinc-800/50 rounded-xl p-3 backdrop-blur-sm">
                      <div className="flex justify-between text-xs text-zinc-400 mb-2">
                        <span className="flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5 text-cyan-400" />
                          {formatSpeed(downloadProgress.bytesPerSecond)}
                        </span>
                        <span>
                          ETA: {formatETA(downloadProgress.bytesPerSecond, downloadProgress.total - downloadProgress.transferred)}
                        </span>
                      </div>
                      <div className="h-1.5 bg-zinc-700 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-blue-500 via-purple-500 to-cyan-500 transition-all duration-300 relative"
                          style={{ width: `${downloadProgress.percent}%` }}
                        >
                          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
                        </div>
                      </div>
                      <div className="flex justify-between text-xs text-zinc-500 mt-2">
                        <span>{formatBytes(downloadProgress.transferred)}</span>
                        <span>{formatBytes(downloadProgress.total)}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Release notes toggle */}
                {updateStatus.releaseNotes && !isDownloading && (
                  <div className="mb-4">
                    <button
                      onClick={() => setShowReleaseNotes(!showReleaseNotes)}
                      className="text-sm text-zinc-400 hover:text-white flex items-center gap-2 transition-colors group"
                    >
                      <span className={`transform transition-transform ${showReleaseNotes ? 'rotate-90' : ''}`}>▶</span>
                      <span>Release Notes</span>
                      <span className="text-xs text-zinc-600 group-hover:text-zinc-500">
                        {updateStatus.releaseDate && new Date(updateStatus.releaseDate).toLocaleDateString()}
                      </span>
                    </button>
                    {showReleaseNotes && (
                      <div className="mt-3 p-4 bg-zinc-800/50 rounded-xl max-h-32 overflow-y-auto backdrop-blur-sm border border-zinc-700/50">
                        <p className="text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed">
                          {updateStatus.releaseNotes}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Additional files info */}
                {updateStatus.additionalFiles && updateStatus.additionalFiles.length > 0 && !isDownloading && (
                  <div className="mb-4 p-3 bg-zinc-800/50 rounded-xl backdrop-blur-sm border border-zinc-700/50">
                    <p className="text-xs text-zinc-400 mb-2 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Additional components included:
                    </p>
                    {updateStatus.additionalFiles.map((file, index) => (
                      <div key={index} className="flex items-center justify-between text-xs py-1">
                        <span className="text-zinc-300">{file.description || file.name}</span>
                        <span className="text-zinc-500">{formatBytes(file.size)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Download size */}
                {updateStatus.downloadSize && !isDownloading && !isDownloaded && (
                  <p className="text-xs text-zinc-500 text-center mb-4 flex items-center justify-center gap-1.5">
                    <Download className="w-3.5 h-3.5" />
                    Delta update: ~{formatBytes(updateStatus.downloadSize)}
                  </p>
                )}
              </>
            )}

            {/* Actions */}
            <div className="flex flex-col gap-3">
              {isDownloaded ? (
                <button
                  onClick={handleInstall}
                  className="group relative w-full py-4 px-6 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-400 hover:to-emerald-400 text-white font-semibold rounded-xl transition-all duration-300 flex items-center justify-center gap-2 shadow-lg shadow-green-500/25 hover:shadow-green-500/40 hover:scale-[1.02]"
                >
                  <Rocket className="w-5 h-5 group-hover:animate-bounce" />
                  Restart & Install
                  <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-0 group-hover:opacity-100 group-hover:animate-shimmer" />
                </button>
              ) : updateStatus?.available && !isChecking ? (
                <>
                  <button
                    onClick={handleDownload}
                    disabled={isDownloading}
                    className="group relative w-full py-4 px-6 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-400 hover:to-purple-400 disabled:from-blue-500/50 disabled:to-purple-500/50 text-white font-semibold rounded-xl transition-all duration-300 flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 hover:scale-[1.02] disabled:hover:scale-100"
                  >
                    {isDownloading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Downloading...
                      </>
                    ) : (
                      <>
                        <Download className="w-5 h-5 group-hover:animate-bounce" />
                        Download Update
                      </>
                    )}
                    <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-0 group-hover:opacity-100 group-hover:animate-shimmer" />
                  </button>

                  <button
                    onClick={handleOpenReleases}
                    className="w-full py-3 px-4 bg-zinc-800/80 hover:bg-zinc-700/80 text-zinc-300 font-medium rounded-xl transition-all duration-200 flex items-center justify-center gap-2 border border-zinc-700/50 hover:border-zinc-600/50"
                  >
                    <ExternalLink className="w-4 h-4" />
                    View on GitHub
                  </button>

                  {!updateStatus.mandatory && (
                    <button
                      onClick={handleDismiss}
                      className="w-full py-2 text-zinc-500 hover:text-zinc-300 text-sm transition-colors"
                    >
                      Remind me later
                    </button>
                  )}
                </>
              ) : null}
            </div>

            {/* Mandatory update footer */}
            {updateStatus?.mandatory && !isDownloaded && (
              <p className="mt-4 text-xs text-center text-zinc-500 flex items-center justify-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                This popup will appear on every launch until updated
              </p>
            )}
          </div>
        </div>
      </div>
      
      {/* Custom styles */}
      <style>{`
        @keyframes gradient {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        
        @keyframes float {
          0%, 100% { transform: translateY(0) scale(1); opacity: 0.6; }
          50% { transform: translateY(-20px) scale(1.1); opacity: 0.3; }
        }
        
        @keyframes scan {
          0% { transform: translateY(-100%); }
          100% { transform: translateY(400%); }
        }
        
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        
        @keyframes modal-enter {
          0% { opacity: 0; transform: scale(0.95) translateY(10px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        
        @keyframes bounce-slow {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }
        
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-2px); }
          75% { transform: translateX(2px); }
        }
        
        @keyframes celebrate {
          0%, 100% { transform: scale(1) rotate(0deg); }
          25% { transform: scale(1.1) rotate(-5deg); }
          75% { transform: scale(1.1) rotate(5deg); }
        }
        
        @keyframes pulse-slow {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }
        
        .animate-gradient { animation: gradient 3s ease infinite; }
        .animate-float { animation: float 3s ease-in-out infinite; }
        .animate-scan { animation: scan 2s linear infinite; }
        .animate-shimmer { animation: shimmer 2s infinite; }
        .animate-modal-enter { animation: modal-enter 0.3s ease-out; }
        .animate-bounce-slow { animation: bounce-slow 2s ease-in-out infinite; }
        .animate-spin-slow { animation: spin-slow 8s linear infinite; }
        .animate-shake { animation: shake 0.5s ease-in-out infinite; }
        .animate-celebrate { animation: celebrate 1s ease-in-out infinite; }
        .animate-pulse-slow { animation: pulse-slow 2s ease-in-out infinite; }
      `}</style>
    </div>
  )
}

export default UpdateModal
