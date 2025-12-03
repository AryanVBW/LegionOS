/**
 * UpdateModal - Mandatory Update Modal Component
 * 
 * Displays when a new version is available and enforces mandatory updates.
 * Shows on every app launch if update is available.
 */

import React, { useState, useEffect, useCallback } from 'react'
import { Download, ExternalLink, RefreshCw, AlertTriangle, CheckCircle, X, Loader2 } from 'lucide-react'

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

export const UpdateModal: React.FC<UpdateModalProps> = ({ onClose, forceShow = false }) => {
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus | null>(null)
  const [isChecking, setIsChecking] = useState(true)
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadProgress, setDownloadProgress] = useState<DownloadProgress | null>(null)
  const [isDownloaded, setIsDownloaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showReleaseNotes, setShowReleaseNotes] = useState(false)

  // Check for updates on mount
  useEffect(() => {
    checkForUpdates()
    
    // Set up event listeners
    const cleanupFunctions: (() => void)[] = []

    // Update available
    const handleUpdateAvailable = (_: any, status: UpdateStatus) => {
      setUpdateStatus(status)
      setIsChecking(false)
    }
    window.electronAPI?.onUpdateAvailable?.(handleUpdateAvailable)

    // Download progress
    const handleProgress = (_: any, progress: DownloadProgress) => {
      setDownloadProgress(progress)
    }
    window.electronAPI?.onUpdateDownloadProgress?.(handleProgress)

    // Update downloaded
    const handleDownloaded = () => {
      setIsDownloading(false)
      setIsDownloaded(true)
    }
    window.electronAPI?.onUpdateDownloaded?.(handleDownloaded)

    // Update error
    const handleError = (_: any, data: { error: string }) => {
      setError(data.error)
      setIsDownloading(false)
      setIsChecking(false)
    }
    window.electronAPI?.onUpdateError?.(handleError)

    // No update available
    const handleNoUpdate = () => {
      setIsChecking(false)
      if (!forceShow) {
        onClose?.()
      }
    }
    window.electronAPI?.onUpdateNotAvailable?.(handleNoUpdate)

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
      // For mandatory updates, show warning but allow temporary dismiss
      // The modal will show again on next launch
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

  // Don't show if no update available and not force showing
  if (!isChecking && !updateStatus?.available && !forceShow) {
    return null
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-md mx-4 bg-gradient-to-b from-zinc-900 to-zinc-950 rounded-2xl border border-zinc-700/50 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="relative px-6 pt-6 pb-4">
          {/* Close button - only for non-mandatory updates */}
          {!updateStatus?.mandatory && onClose && (
            <button
              onClick={handleDismiss}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}

          {/* Icon */}
          <div className="flex justify-center mb-4">
            <div className={`p-4 rounded-2xl ${
              isDownloaded 
                ? 'bg-green-500/20' 
                : updateStatus?.mandatory 
                  ? 'bg-amber-500/20' 
                  : 'bg-blue-500/20'
            }`}>
              {isDownloaded ? (
                <CheckCircle className="w-10 h-10 text-green-400" />
              ) : updateStatus?.mandatory ? (
                <AlertTriangle className="w-10 h-10 text-amber-400" />
              ) : (
                <Download className="w-10 h-10 text-blue-400" />
              )}
            </div>
          </div>

          {/* Title */}
          <h2 className="text-xl font-semibold text-center text-white mb-2">
            {isChecking 
              ? 'Checking for Updates...'
              : isDownloaded
                ? 'Update Ready to Install'
                : updateStatus?.mandatory
                  ? 'Update Required'
                  : 'Update Available'
            }
          </h2>

          {/* Version info */}
          {updateStatus && !isChecking && (
            <div className="flex items-center justify-center gap-2 text-sm text-zinc-400">
              <span className="px-2 py-0.5 bg-zinc-800 rounded">v{updateStatus.currentVersion}</span>
              <span>→</span>
              <span className="px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded font-medium">
                v{updateStatus.latestVersion}
              </span>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="px-6 pb-6">
          {/* Loading state */}
          {isChecking && (
            <div className="flex flex-col items-center py-8">
              <Loader2 className="w-8 h-8 text-blue-400 animate-spin mb-3" />
              <p className="text-zinc-400 text-sm">Checking for updates...</p>
            </div>
          )}

          {/* Error state */}
          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
              <p className="text-red-400 text-sm">{error}</p>
              <button
                onClick={checkForUpdates}
                className="mt-2 text-xs text-red-400 hover:text-red-300 flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                Try again
              </button>
            </div>
          )}

          {/* Update info */}
          {updateStatus?.available && !isChecking && (
            <>
              {/* Mandatory warning */}
              {updateStatus.mandatory && (
                <div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                  <p className="text-amber-400 text-sm">
                    This update is required to continue using Nexus-V. Please update now.
                  </p>
                </div>
              )}

              {/* Download progress */}
              {isDownloading && downloadProgress && (
                <div className="mb-4">
                  <div className="flex justify-between text-xs text-zinc-400 mb-1">
                    <span>Downloading...</span>
                    <span>{Math.round(downloadProgress.percent)}%</span>
                  </div>
                  <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-blue-500 to-blue-400 transition-all duration-300"
                      style={{ width: `${downloadProgress.percent}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-zinc-500 mt-1">
                    <span>{formatBytes(downloadProgress.transferred)} / {formatBytes(downloadProgress.total)}</span>
                    <span>{formatSpeed(downloadProgress.bytesPerSecond)}</span>
                  </div>
                </div>
              )}

              {/* Release notes toggle */}
              {updateStatus.releaseNotes && (
                <div className="mb-4">
                  <button
                    onClick={() => setShowReleaseNotes(!showReleaseNotes)}
                    className="text-sm text-zinc-400 hover:text-white flex items-center gap-1"
                  >
                    {showReleaseNotes ? 'Hide' : 'Show'} release notes
                  </button>
                  {showReleaseNotes && (
                    <div className="mt-2 p-3 bg-zinc-800/50 rounded-lg max-h-32 overflow-y-auto">
                      <p className="text-xs text-zinc-300 whitespace-pre-wrap">
                        {updateStatus.releaseNotes}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Additional files info */}
              {updateStatus.additionalFiles && updateStatus.additionalFiles.length > 0 && (
                <div className="mb-4 p-3 bg-zinc-800/50 rounded-lg">
                  <p className="text-xs text-zinc-400 mb-2">Additional files included:</p>
                  {updateStatus.additionalFiles.map((file, index) => (
                    <div key={index} className="flex items-center justify-between text-xs">
                      <span className="text-zinc-300">{file.description || file.name}</span>
                      <span className="text-zinc-500">{formatBytes(file.size)}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Download size */}
              {updateStatus.downloadSize && !isDownloading && !isDownloaded && (
                <p className="text-xs text-zinc-500 text-center mb-4">
                  Download size: {formatBytes(updateStatus.downloadSize)}
                </p>
              )}
            </>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-2">
            {isDownloaded ? (
              <button
                onClick={handleInstall}
                className="w-full py-3 px-4 bg-green-500 hover:bg-green-600 text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Restart & Install
              </button>
            ) : updateStatus?.available && !isChecking ? (
              <>
                <button
                  onClick={handleDownload}
                  disabled={isDownloading}
                  className="w-full py-3 px-4 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-500/50 text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  {isDownloading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Downloading...
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      Download Update
                    </>
                  )}
                </button>

                <button
                  onClick={handleOpenReleases}
                  className="w-full py-2.5 px-4 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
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
            <p className="mt-4 text-xs text-center text-zinc-500">
              You can continue using the app, but this update popup will appear on every launch.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

export default UpdateModal
