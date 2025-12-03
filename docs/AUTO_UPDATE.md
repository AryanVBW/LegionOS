# Auto-Update System

Nexus-V includes a robust auto-update system that checks for new versions from GitHub releases and enforces mandatory updates when required.

## Features

- **Automatic Update Detection**: Checks for updates on app launch and periodically (every 30 minutes)
- **Mandatory Update Enforcement**: Updates can be marked as mandatory, requiring users to update before using the app
- **GitHub Releases Integration**: Fetches update information directly from `https://github.com/The-Nexus-V/nexus/releases`
- **Delta/Blockmap Updates**: Only downloads changed parts of the app, not the entire package
- **Update Manifest Support**: Supports additional metadata via `update-manifest.json` in releases
- **Download Progress Tracking**: Shows real-time download progress with speed and ETA
- **Additional Files Support**: Can include additional required files (e.g., audio drivers) in releases
- **Stunning 3D UI**: WebGL-powered animations with particle effects, progress rings, and dynamic backgrounds

## UI Features

The update modal includes:
- **WebGL 3D Background**: Animated particles and rings that respond to update state
- **Animated Icons**: Different animations for checking, downloading, ready states
- **Progress Ring**: Circular progress indicator with gradient colors
- **Particle Effects**: Floating particles that match the current mode
- **Scanning Effect**: Visual scanning animation during update check
- **Gradient Text**: Animated gradient text for titles
- **Mode-based Colors**: Blue (checking), Amber (mandatory), Cyan (downloading), Green (ready)

## How It Works

### Update Check Flow

1. On app launch, the `AutoUpdateManager` waits 5 seconds then checks for updates
2. It fetches the latest release from GitHub's API
3. Compares the release version with the current app version
4. If a newer version is available, it notifies the renderer process
5. The `UpdateModal` component displays the update information to the user

### Mandatory Updates

When an update is marked as mandatory:
- The update modal appears on every app launch
- Users can dismiss it temporarily but it will reappear on next launch
- The app remains functional but users are strongly encouraged to update
- If a `minVersion` is specified, users below that version MUST update

## Architecture

### Backend (Electron)

#### `electron/AutoUpdateManager.ts`
The main update manager that handles:
- Checking GitHub releases API for new versions
- Parsing update manifests
- Managing download progress
- IPC communication with renderer

#### `electron/autoUpdater.ts`
A wrapper that initializes the `AutoUpdateManager` on app startup.

### Frontend (React)

#### `src/components/Update/UpdateModal.tsx`
A modal component that:
- Shows update availability status
- Displays version comparison
- Shows download progress
- Provides update/dismiss actions

### IPC Channels

| Channel | Direction | Description |
|---------|-----------|-------------|
| `update-check` | Renderer → Main | Trigger manual update check |
| `update-get-status` | Renderer → Main | Get current update status |
| `update-download` | Renderer → Main | Start downloading update |
| `update-install` | Renderer → Main | Install downloaded update |
| `update-open-releases` | Renderer → Main | Open GitHub releases page |
| `update-dismiss` | Renderer → Main | Dismiss update for this session |
| `update-available` | Main → Renderer | Notify that update is available |
| `update-download-progress` | Main → Renderer | Download progress updates |
| `update-downloaded` | Main → Renderer | Update download complete |
| `update-error` | Main → Renderer | Update error occurred |

## Release Workflow

The GitHub Actions workflow (`.github/workflows/release.yml`) automatically:

1. Builds the app for macOS (ARM64)
2. Creates an `update-manifest.json` with version and mandatory flag
3. Uploads all artifacts to the GitHub release
4. Creates release notes

### Workflow Inputs

When triggering a manual release via `workflow_dispatch`:

| Input | Description | Default |
|-------|-------------|---------|
| `version` | Version number (e.g., 1.0.0) | 1.0.0 |
| `mandatory` | Whether this is a mandatory update | true |
| `min_version` | Minimum required version (optional) | - |

### Update Manifest Format

```json
{
  "version": "1.2.0",
  "mandatory": true,
  "minVersion": "1.0.0",
  "releaseDate": "2024-01-15T10:30:00Z",
  "releaseNotes": "Bug fixes and improvements",
  "additionalFiles": [
    {
      "name": "BlackHole-2ch.pkg",
      "url": "https://...",
      "size": 1234567,
      "required": false,
      "description": "BlackHole Audio Driver"
    }
  ]
}
```

## API Reference

### Renderer API (`window.electronAPI`)

```typescript
// Check for updates
const status = await window.electronAPI.updateCheck()

// Get current update status
const status = await window.electronAPI.updateGetStatus()

// Download the update
const result = await window.electronAPI.updateDownload()

// Install the update (restarts app)
window.electronAPI.updateInstall()

// Open releases page in browser
await window.electronAPI.updateOpenReleases()

// Dismiss update for this session
await window.electronAPI.updateDismiss()

// Get current app version
const version = await window.electronAPI.updateGetVersion()

// Download additional file
const result = await window.electronAPI.updateDownloadAdditional(url, filename)
```

### Event Listeners

```typescript
// Listen for update available
window.electronAPI.onUpdateAvailable((status) => {
  console.log('Update available:', status.latestVersion)
})

// Listen for download progress
window.electronAPI.onUpdateDownloadProgress((progress) => {
  console.log(`Download: ${progress.percent}%`)
})

// Listen for download complete
window.electronAPI.onUpdateDownloaded((info) => {
  console.log('Update ready to install')
})

// Listen for errors
window.electronAPI.onUpdateError((data) => {
  console.error('Update error:', data.error)
})
```

## Configuration

### GitHub Repository

The update system is configured to check releases from:
- **Owner**: `The-Nexus-V`
- **Repository**: `nexus`

To change this, update the constants in `electron/AutoUpdateManager.ts`:

```typescript
const GITHUB_OWNER = 'The-Nexus-V'
const GITHUB_REPO = 'nexus'
```

### Update Check Intervals

```typescript
const UPDATE_CHECK_INTERVAL = 30 * 60 * 1000  // 30 minutes
const INITIAL_CHECK_DELAY = 5000               // 5 seconds after launch
```

## Troubleshooting

### Update Not Detected

1. Check if the release is published (not draft)
2. Verify the version in the release tag is higher than current
3. Check network connectivity to GitHub API
4. Look for errors in the console logs

### Download Fails

1. Check available disk space
2. Verify network connectivity
3. Check if the release assets are accessible
4. Look for errors in `update-error` events

### Update Modal Not Showing

1. Verify `showUpdateModal` state in App.tsx
2. Check if update check is completing successfully
3. Look for errors in browser console

## Security Considerations

- Updates are fetched over HTTPS from GitHub
- The app verifies version numbers before prompting updates
- Users can view release notes before updating
- The update modal cannot be permanently dismissed for mandatory updates
