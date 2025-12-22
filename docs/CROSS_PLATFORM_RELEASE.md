# Cross-Platform Release Setup Guide

Guide for configuring and using the cross-platform release workflow.

## Required GitHub Secrets

Configure these secrets in your repository settings (`Settings > Secrets and variables > Actions`):

### Essential
| Secret | Description |
|--------|-------------|
| `RELEASE_TOKEN` | GitHub PAT with `repo` scope for creating releases |

### macOS Signing (Optional)
| Secret | Description |
|--------|-------------|
| `APPLE_ID` | Apple Developer account email |
| `APPLE_ID_PASSWORD` | App-specific password (not account password) |
| `APPLE_TEAM_ID` | 10-character Team ID from developer portal |

### Windows Signing (Optional)
| Secret | Description |
|--------|-------------|
| `WIN_CSC_LINK` | Base64-encoded certificate or path to .p12 file |
| `WIN_CSC_KEY_PASSWORD` | Certificate password |

---

## Usage

### Manual Release (Recommended)

1. Go to **Actions** → **Cross-Platform Release**
2. Click **Run workflow**
3. Select platforms via checkboxes:
   - ☑️ Build for Windows
   - ☑️ Build for macOS
   - ☑️ Build for Linux
4. Choose **Build Type**:
   - `production` - Optimized, protected builds (default)
   - `debug` - Fully debuggable, no restrictions
5. Optionally add **Release Notes** (supports Markdown)
6. Click **Run workflow**

### Edit Release Notes (Without Rebuilding)

Use **Actions** → **Edit Release Notes** to update notes on existing releases:
1. Enter the release tag (e.g., `v1.0.20`)
2. Enter new release notes (Markdown)
3. Choose to append or replace existing notes

### Tag-Based Release

Push a tag to build all platforms:
```bash
git tag v1.0.20
git push origin v1.0.20
```

---

## Version Management

### Commands

```bash
# View all versions
npm run version:get

# Set version for specific platform
npm run version:set -- windows 1.1.0
npm run version:set -- macos 1.0.21
npm run version:set -- linux 1.0.20

# Bump version
npm run version:bump -- windows patch  # 1.0.19 → 1.0.20
npm run version:bump -- all minor      # All platforms

# Sync all platforms to global version
npm run version:sync

# View history
npm run version:history
```

### Independent Versioning

This enables scenarios like:
- Windows: v1.1.0 (major feature update)
- macOS: v1.0.20 (bug fix only)
- Linux: v1.0.19 (stable, no changes)

---

## Generated Files

| Platform | Files |
|----------|-------|
| **Windows** | `.exe` (NSIS), `.exe` (portable), `.zip`, `.blockmap` |
| **macOS** | `.dmg`, `.zip`, `.blockmap` (x64 + arm64) |
| **Linux** | `.AppImage`, `.deb`, `.rpm`, `.tar.gz` (x64 + arm64) |

---

## Build Types

| Type | Description | Features |
|------|-------------|----------|
| `production` | Optimized, protected | ASAR packed, minified, anti-tamper |
| `debug` | Fully debuggable | ASAR unpacked, DevTools enabled, source maps |

### Production Builds
- ASAR packaging protects source code
- Maximum compression for smaller file size
- Code signing verification (when configured)
- Anti-tamper protections enabled

### Debug Builds
- No ASAR packaging - files are accessible
- Fast compilation (no compression)
- Full DevTools access
- No debugging restrictions
- Source maps included

---

## Workflow Architecture

```
workflow_dispatch (with checkboxes)
         │
    ┌────┴────┐
    │ prepare │ (read versions, determine builds)
    └────┬────┘
         │
    ┌────┼────┬────────────┐
    ▼    ▼    ▼            │
  win  mac  linux          │ (parallel, native runners)
    │    │    │            │
    └────┴────┴────────────┘
              │
         ┌────┴────┐
         │ release │ (combine artifacts, create release)
         └─────────┘
```

---

Built and Produced by The-Nexus-V and AryanVBW
