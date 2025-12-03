/**
 * AutoUpdateManager - Robust Auto-Update System for Nexus-V
 * 
 * Features:
 * - Differential updates using blockmap files (like VS Code/Cursor)
 * - Only downloads changed parts of the app, not the entire binary
 * - Checks GitHub releases for new versions
 * - Mandatory update enforcement
 * - Download progress tracking
 * - Automatic update on app quit
 * - Update manifest support for additional files
 * 
 * How Differential Updates Work:
 * 1. electron-builder generates .blockmap files alongside .dmg/.zip
 * 2. These files contain checksums for each block of the binary
 * 3. electron-updater compares local and remote blockmaps
 * 4. Only changed blocks are downloaded, reducing update size significantly
 */

import { app, BrowserWindow, ipcMain, shell, dialog } from 'electron'
import { autoUpdater, UpdateInfo, ProgressInfo } from 'electron-updater'
import * as https from 'https'
import * as http from 'http'
import * as fs from 'fs'
import * as path from 'path'

// GitHub repository configuration
const GITHUB_OWNER = 'The-Nexus-V'
const GITHUB_REPO = 'nexus'
const RELEASES_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`
const RELEASES_PAGE_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases`

// Update check intervals
const UPDATE_CHECK_INTERVAL = 30 * 60 * 1000 // 30 minutes
const INITIAL_CHECK_DELAY = 5000 // 5 seconds after app start

export interface UpdateStatus {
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

export interface AdditionalFile {
  name: string
  url: string
  size: number
  required: boolean
  description?: string
}

export interface DownloadProgress {
  percent: number
  bytesPerSecond: number
  transferred: number
  total: number
}

interface GitHubRelease {
  tag_name: string
  name: string
  body: string
  published_at: string
  html_url: string
  assets: GitHubAsset[]
}

interface GitHubAsset {
  name: string
  browser_download_url: string
  size: number
  content_type: string
}

interface UpdateManifest {
  version: string
  mandatory: boolean
  minVersion?: string
  additionalFiles?: AdditionalFile[]
  releaseNotes?: string
}

class AutoUpdateManager {
  private static instance: AutoUpdateManager
  private mainWindow: BrowserWindow | null = null
  private updateStatus: UpdateStatus | null = null
  private isChecking = false
  private isDownloading = false
  private updateCheckInterval: NodeJS.Timeout | null = null
  private userDismissedUpdate = false
  private lastCheckTime = 0

  private constructor() {
    this.setupAutoUpdater()
    this.registerIpcHandlers()
  }

  static getInstance(): AutoUpdateManager {
    if (!AutoUpdateManager.instance) {
      AutoUpdateManager.instance = new AutoUpdateManager()
    }
    return AutoUpdateManager.instance
  }

  /**
   * Initialize the update manager with the main window
   */
  initialize(mainWindow: BrowserWindow): void {
    this.mainWindow = mainWindow
    
    // Check for updates after a short delay on startup
    setTimeout(() => {
      this.checkForUpdates(true)
    }, INITIAL_CHECK_DELAY)

    // Set up periodic update checks
    this.updateCheckInterval = setInterval(() => {
      this.checkForUpdates(false)
    }, UPDATE_CHECK_INTERVAL)

    console.log('[AutoUpdateManager] Initialized')
  }

  /**
   * Configure electron-updater for differential updates
   * 
   * Differential updates work by:
   * 1. Downloading the .blockmap file from the release
   * 2. Comparing it with the local app's blockmap
   * 3. Only downloading the changed blocks
   * 
   * This significantly reduces download size for minor updates
   */
  private setupAutoUpdater(): void {
    // Configure auto updater for differential updates
    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = true
    autoUpdater.allowDowngrade = false
    
    // Enable differential downloads (uses blockmap files)
    // This is the key setting that enables VS Code/Cursor-style updates
    autoUpdater.disableDifferentialDownload = false
    
    // Use the standard update channel
    autoUpdater.channel = 'latest'
    
    // Allow pre-release updates if needed (can be toggled)
    autoUpdater.allowPrerelease = false
    
    // Full changelog for release notes
    autoUpdater.fullChangelog = true

    // Set GitHub as the update provider with proper configuration
    autoUpdater.setFeedURL({
      provider: 'github',
      owner: GITHUB_OWNER,
      repo: GITHUB_REPO,
      releaseType: 'release'
    })

    // Event handlers
    autoUpdater.on('checking-for-update', () => {
      console.log('[AutoUpdateManager] Checking for updates...')
      this.sendToRenderer('update-checking', {})
    })

    autoUpdater.on('update-available', (info: UpdateInfo) => {
      console.log('[AutoUpdateManager] Update available:', info.version)
      this.handleUpdateAvailable(info)
    })

    autoUpdater.on('update-not-available', (info: UpdateInfo) => {
      console.log('[AutoUpdateManager] No update available, current version:', info.version)
      this.sendToRenderer('update-not-available', { version: info.version })
    })

    autoUpdater.on('download-progress', (progress: ProgressInfo) => {
      // Log differential download progress
      const isDifferential = progress.total < (this.updateStatus?.downloadSize || Infinity)
      if (isDifferential) {
        console.log(`[AutoUpdateManager] Differential download: ${progress.percent.toFixed(1)}% (${this.formatBytes(progress.transferred)}/${this.formatBytes(progress.total)})`)
      }
      
      this.sendToRenderer('update-download-progress', {
        percent: progress.percent,
        bytesPerSecond: progress.bytesPerSecond,
        transferred: progress.transferred,
        total: progress.total,
        isDifferential // Let the UI know this is a differential update
      })
    })

    autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
      console.log('[AutoUpdateManager] Update downloaded:', info.version)
      this.sendToRenderer('update-downloaded', {
        version: info.version,
        releaseNotes: info.releaseNotes
      })
    })

    autoUpdater.on('error', (error: Error) => {
      console.error('[AutoUpdateManager] Update error:', error)
      this.sendToRenderer('update-error', { error: error.message })
    })
  }

  /**
   * Register IPC handlers for renderer communication
   */
  private registerIpcHandlers(): void {
    // Check for updates manually
    ipcMain.handle('update-check', async () => {
      return this.checkForUpdates(true)
    })

    // Get current update status
    ipcMain.handle('update-get-status', async () => {
      return this.updateStatus
    })

    // Start downloading update
    ipcMain.handle('update-download', async () => {
      return this.downloadUpdate()
    })

    // Install update and restart
    ipcMain.handle('update-install', async () => {
      return this.installUpdate()
    })

    // Open releases page in browser
    ipcMain.handle('update-open-releases', async () => {
      shell.openExternal(RELEASES_PAGE_URL)
      return { success: true }
    })

    // Dismiss update (for this session only)
    ipcMain.handle('update-dismiss', async () => {
      this.userDismissedUpdate = true
      return { success: true }
    })

    // Get current app version
    ipcMain.handle('update-get-version', async () => {
      return app.getVersion()
    })

    // Download additional files
    ipcMain.handle('update-download-additional', async (_, fileUrl: string, fileName: string) => {
      return this.downloadAdditionalFile(fileUrl, fileName)
    })
  }

  /**
   * Check for updates from GitHub releases
   */
  async checkForUpdates(forceNotify = false): Promise<UpdateStatus> {
    if (this.isChecking) {
      return this.updateStatus || this.createEmptyStatus()
    }

    this.isChecking = true
    this.lastCheckTime = Date.now()

    try {
      // Fetch latest release from GitHub
      const release = await this.fetchLatestRelease()
      
      if (!release) {
        throw new Error('Failed to fetch release information')
      }

      const currentVersion = app.getVersion()
      const latestVersion = release.tag_name.replace(/^v/, '')
      const isNewer = this.compareVersions(latestVersion, currentVersion) > 0

      // Try to fetch update manifest for additional info
      const manifest = await this.fetchUpdateManifest(release)

      // Find the appropriate download asset
      const downloadAsset = this.findDownloadAsset(release.assets)

      // Build update status
      this.updateStatus = {
        available: isNewer,
        mandatory: manifest?.mandatory ?? true, // Default to mandatory
        currentVersion,
        latestVersion,
        releaseNotes: manifest?.releaseNotes || release.body || '',
        releaseDate: release.published_at,
        downloadUrl: downloadAsset?.browser_download_url || release.html_url,
        downloadSize: downloadAsset?.size,
        additionalFiles: manifest?.additionalFiles || this.extractAdditionalFiles(release.assets)
      }

      // Check if update is mandatory based on minimum version
      if (manifest?.minVersion) {
        const isBelowMinimum = this.compareVersions(manifest.minVersion, currentVersion) > 0
        if (isBelowMinimum) {
          this.updateStatus.mandatory = true
        }
      }

      // Notify renderer if update is available
      if (isNewer && (forceNotify || !this.userDismissedUpdate)) {
        this.sendToRenderer('update-available', this.updateStatus)
      }

      console.log('[AutoUpdateManager] Update check complete:', {
        current: currentVersion,
        latest: latestVersion,
        available: isNewer,
        mandatory: this.updateStatus.mandatory
      })

      return this.updateStatus

    } catch (error: any) {
      console.error('[AutoUpdateManager] Update check failed:', error)
      
      this.updateStatus = {
        ...this.createEmptyStatus(),
        error: error.message
      }

      this.sendToRenderer('update-error', { error: error.message })
      return this.updateStatus

    } finally {
      this.isChecking = false
    }
  }

  /**
   * Fetch latest release from GitHub API
   */
  private fetchLatestRelease(): Promise<GitHubRelease | null> {
    return new Promise((resolve, reject) => {
      const options = {
        hostname: 'api.github.com',
        path: `/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`,
        method: 'GET',
        headers: {
          'User-Agent': `Nexus-V/${app.getVersion()}`,
          'Accept': 'application/vnd.github.v3+json'
        }
      }

      const req = https.request(options, (res) => {
        let data = ''

        res.on('data', (chunk) => {
          data += chunk
        })

        res.on('end', () => {
          if (res.statusCode === 200) {
            try {
              const release = JSON.parse(data) as GitHubRelease
              resolve(release)
            } catch (e) {
              reject(new Error('Failed to parse release data'))
            }
          } else if (res.statusCode === 404) {
            resolve(null) // No releases yet
          } else {
            reject(new Error(`GitHub API returned ${res.statusCode}`))
          }
        })
      })

      req.on('error', (error) => {
        reject(error)
      })

      req.setTimeout(30000, () => {
        req.destroy()
        reject(new Error('Request timeout'))
      })

      req.end()
    })
  }

  /**
   * Fetch update manifest from release assets
   */
  private async fetchUpdateManifest(release: GitHubRelease): Promise<UpdateManifest | null> {
    const manifestAsset = release.assets.find(
      asset => asset.name === 'update-manifest.json' || asset.name === 'manifest.json'
    )

    if (!manifestAsset) {
      return null
    }

    return new Promise((resolve) => {
      const url = new URL(manifestAsset.browser_download_url)
      
      const req = https.request({
        hostname: url.hostname,
        path: url.pathname,
        method: 'GET',
        headers: {
          'User-Agent': `Nexus-V/${app.getVersion()}`
        }
      }, (res) => {
        // Handle redirects
        if (res.statusCode === 302 || res.statusCode === 301) {
          const redirectUrl = res.headers.location
          if (redirectUrl) {
            this.fetchUrl(redirectUrl)
              .then(data => {
                try {
                  resolve(JSON.parse(data))
                } catch {
                  resolve(null)
                }
              })
              .catch(() => resolve(null))
          } else {
            resolve(null)
          }
          return
        }

        let data = ''
        res.on('data', chunk => data += chunk)
        res.on('end', () => {
          try {
            resolve(JSON.parse(data))
          } catch {
            resolve(null)
          }
        })
      })

      req.on('error', () => resolve(null))
      req.setTimeout(10000, () => {
        req.destroy()
        resolve(null)
      })
      req.end()
    })
  }

  /**
   * Helper to fetch URL content
   */
  private fetchUrl(urlString: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const url = new URL(urlString)
      const protocol = url.protocol === 'https:' ? https : http

      const req = protocol.request({
        hostname: url.hostname,
        path: url.pathname + url.search,
        method: 'GET',
        headers: {
          'User-Agent': `Nexus-V/${app.getVersion()}`
        }
      }, (res) => {
        if (res.statusCode === 302 || res.statusCode === 301) {
          const redirectUrl = res.headers.location
          if (redirectUrl) {
            this.fetchUrl(redirectUrl).then(resolve).catch(reject)
          } else {
            reject(new Error('Redirect without location'))
          }
          return
        }

        let data = ''
        res.on('data', chunk => data += chunk)
        res.on('end', () => resolve(data))
      })

      req.on('error', reject)
      req.setTimeout(30000, () => {
        req.destroy()
        reject(new Error('Request timeout'))
      })
      req.end()
    })
  }

  /**
   * Find the appropriate download asset for current platform
   */
  private findDownloadAsset(assets: GitHubAsset[]): GitHubAsset | null {
    const platform = process.platform
    const arch = process.arch

    // Platform-specific patterns
    const patterns: Record<string, RegExp[]> = {
      darwin: [
        /\.dmg$/i,
        new RegExp(`arm64.*\\.dmg$`, 'i'),
        new RegExp(`mac.*\\.dmg$`, 'i'),
        /\.zip$/i
      ],
      win32: [
        /\.exe$/i,
        new RegExp(`win.*\\.exe$`, 'i'),
        /\.msi$/i
      ],
      linux: [
        /\.AppImage$/i,
        /\.deb$/i,
        /\.rpm$/i
      ]
    }

    const platformPatterns = patterns[platform] || []

    for (const pattern of platformPatterns) {
      const asset = assets.find(a => pattern.test(a.name))
      if (asset) {
        // Prefer arm64 on Apple Silicon
        if (platform === 'darwin' && arch === 'arm64') {
          const arm64Asset = assets.find(a => 
            pattern.test(a.name) && /arm64/i.test(a.name)
          )
          if (arm64Asset) return arm64Asset
        }
        return asset
      }
    }

    return null
  }

  /**
   * Extract additional files from release assets
   */
  private extractAdditionalFiles(assets: GitHubAsset[]): AdditionalFile[] {
    const additionalFiles: AdditionalFile[] = []
    
    // Look for additional required files
    const additionalPatterns = [
      { pattern: /blackhole/i, required: false, description: 'BlackHole Audio Driver' },
      { pattern: /driver/i, required: false, description: 'Audio Driver' },
      { pattern: /resources/i, required: false, description: 'Additional Resources' }
    ]

    for (const asset of assets) {
      for (const { pattern, required, description } of additionalPatterns) {
        if (pattern.test(asset.name) && !asset.name.endsWith('.dmg') && !asset.name.endsWith('.exe')) {
          additionalFiles.push({
            name: asset.name,
            url: asset.browser_download_url,
            size: asset.size,
            required,
            description
          })
          break
        }
      }
    }

    return additionalFiles
  }

  /**
   * Download the update
   */
  async downloadUpdate(): Promise<{ success: boolean; error?: string }> {
    if (this.isDownloading) {
      return { success: false, error: 'Download already in progress' }
    }

    if (!this.updateStatus?.available) {
      return { success: false, error: 'No update available' }
    }

    this.isDownloading = true

    try {
      // Use electron-updater for the actual download
      await autoUpdater.downloadUpdate()
      return { success: true }
    } catch (error: any) {
      console.error('[AutoUpdateManager] Download failed:', error)
      return { success: false, error: error.message }
    } finally {
      this.isDownloading = false
    }
  }

  /**
   * Download an additional file
   */
  async downloadAdditionalFile(fileUrl: string, fileName: string): Promise<{ success: boolean; path?: string; error?: string }> {
    const downloadPath = path.join(app.getPath('downloads'), fileName)

    return new Promise((resolve) => {
      const url = new URL(fileUrl)
      const protocol = url.protocol === 'https:' ? https : http

      const file = fs.createWriteStream(downloadPath)

      const request = protocol.get(fileUrl, (response) => {
        // Handle redirects
        if (response.statusCode === 302 || response.statusCode === 301) {
          const redirectUrl = response.headers.location
          if (redirectUrl) {
            file.close()
            fs.unlinkSync(downloadPath)
            this.downloadAdditionalFile(redirectUrl, fileName).then(resolve)
          } else {
            resolve({ success: false, error: 'Redirect without location' })
          }
          return
        }

        const totalSize = parseInt(response.headers['content-length'] || '0', 10)
        let downloadedSize = 0

        response.on('data', (chunk) => {
          downloadedSize += chunk.length
          const percent = totalSize > 0 ? (downloadedSize / totalSize) * 100 : 0
          this.sendToRenderer('additional-file-progress', {
            fileName,
            percent,
            transferred: downloadedSize,
            total: totalSize
          })
        })

        response.pipe(file)

        file.on('finish', () => {
          file.close()
          resolve({ success: true, path: downloadPath })
        })
      })

      request.on('error', (error) => {
        file.close()
        fs.unlink(downloadPath, () => {})
        resolve({ success: false, error: error.message })
      })

      request.setTimeout(300000, () => { // 5 minute timeout
        request.destroy()
        file.close()
        fs.unlink(downloadPath, () => {})
        resolve({ success: false, error: 'Download timeout' })
      })
    })
  }

  /**
   * Install the downloaded update
   */
  installUpdate(): void {
    console.log('[AutoUpdateManager] Installing update...')
    autoUpdater.quitAndInstall(false, true)
  }

  /**
   * Compare semantic versions
   * Returns: 1 if v1 > v2, -1 if v1 < v2, 0 if equal
   */
  private compareVersions(v1: string, v2: string): number {
    const parts1 = v1.split('.').map(Number)
    const parts2 = v2.split('.').map(Number)

    for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
      const p1 = parts1[i] || 0
      const p2 = parts2[i] || 0

      if (p1 > p2) return 1
      if (p1 < p2) return -1
    }

    return 0
  }

  /**
   * Create empty update status
   */
  private createEmptyStatus(): UpdateStatus {
    return {
      available: false,
      mandatory: false,
      currentVersion: app.getVersion(),
      latestVersion: app.getVersion(),
      releaseNotes: '',
      releaseDate: '',
      downloadUrl: ''
    }
  }

  /**
   * Send message to renderer process
   */
  private sendToRenderer(channel: string, data: any): void {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send(channel, data)
    }

    // Also send to all windows
    BrowserWindow.getAllWindows().forEach(window => {
      if (!window.isDestroyed()) {
        window.webContents.send(channel, data)
      }
    })
  }

  /**
   * Handle update available event
   */
  private handleUpdateAvailable(info: UpdateInfo): void {
    const status: UpdateStatus = {
      available: true,
      mandatory: true, // Default to mandatory
      currentVersion: app.getVersion(),
      latestVersion: info.version,
      releaseNotes: typeof info.releaseNotes === 'string' 
        ? info.releaseNotes 
        : Array.isArray(info.releaseNotes) 
          ? info.releaseNotes.map(n => n.note).join('\n')
          : '',
      releaseDate: info.releaseDate || new Date().toISOString(),
      downloadUrl: ''
    }

    this.updateStatus = status
    this.sendToRenderer('update-available', status)
  }

  /**
   * Show native dialog for mandatory update
   */
  async showMandatoryUpdateDialog(): Promise<void> {
    if (!this.updateStatus?.available || !this.updateStatus.mandatory) {
      return
    }

    const options = {
      type: 'warning' as const,
      title: 'Update Required',
      message: `A new version (${this.updateStatus.latestVersion}) is available.`,
      detail: 'This update is required to continue using Nexus-V. Please update now.',
      buttons: ['Update Now', 'View Release Notes', 'Quit'],
      defaultId: 0,
      cancelId: 2,
      noLink: true
    }

    // Use the main window if available for proper dialog behavior
    const parentWindow = this.mainWindow && !this.mainWindow.isDestroyed() 
      ? this.mainWindow 
      : BrowserWindow.getFocusedWindow()

    // dialog.showMessageBox returns { response: number, checkboxChecked: boolean }
    // Using any to work around TypeScript type definition issues
    let buttonIndex: number
    if (parentWindow) {
      const dialogResult: any = await dialog.showMessageBox(parentWindow, options)
      buttonIndex = dialogResult.response ?? dialogResult
    } else {
      // When no parent window, create a temporary one for the dialog
      const tempWindow = new BrowserWindow({ show: false })
      const dialogResult: any = await dialog.showMessageBox(tempWindow, options)
      buttonIndex = dialogResult.response ?? dialogResult
      tempWindow.destroy()
    }

    switch (buttonIndex) {
      case 0: // Update Now
        shell.openExternal(this.updateStatus.downloadUrl || RELEASES_PAGE_URL)
        break
      case 1: // View Release Notes
        shell.openExternal(RELEASES_PAGE_URL)
        break
      case 2: // Quit
        app.quit()
        break
    }
  }

  /**
   * Format bytes to human readable string
   */
  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  /**
   * Clean up resources
   */
  destroy(): void {
    if (this.updateCheckInterval) {
      clearInterval(this.updateCheckInterval)
      this.updateCheckInterval = null
    }
  }
}

// Export singleton instance
export const autoUpdateManager = AutoUpdateManager.getInstance()

// Export initialization function
export function initAutoUpdateManager(mainWindow: BrowserWindow): void {
  autoUpdateManager.initialize(mainWindow)
}
