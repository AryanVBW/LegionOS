# 📋 Nexus-V Release Checklist

**Quick reference for creating releases**

> **Built and Produced by The-Nexus-V and AryanVBW**

---

## 🚀 Quick Release (All Platforms)

### 1. Pre-Release Setup
```bash
# Check current status
git status
npm run setup:signing

# Update version in package.json if needed
# Update docs/RELEASE_NOTES.md with new features
```

### 2. Automated Release
```bash
# Full automated release
node scripts/release-all.js

# Or step by step
npm run clean
npm run build:all
node scripts/release-all.js --skip-upload
```

### 3. Manual GitHub Release (if needed)
```bash
# Install GitHub CLI if not installed
brew install gh  # macOS
# or winget install GitHub.cli  # Windows

# Login and create release
gh auth login
gh release create v1.0.0 --title "Nexus-V v1.0.0" --notes-file docs/RELEASE_NOTES.md release/*
```

---

## 🍎 macOS Only Release

### Prerequisites
- [ ] Apple Developer Account ($99/year)
- [ ] Developer ID Application certificate installed
- [ ] App-specific password created
- [ ] Team ID configured in electron-builder.env

### Build Process
```bash
# Quick build
npm run build:mac

# Verify signature
codesign -v release/Nexus-V*.dmg
spctl -a -v release/Nexus-V*.dmg
```

### Expected Files
- `Nexus-V-1.0.0-arm64.dmg` (Apple Silicon)
- `Nexus-V-1.0.0-x64.dmg` (Intel)
- `Nexus-V-1.0.0-arm64-mac.zip`
- `Nexus-V-1.0.0-x64-mac.zip`

---

## 🪟 Windows Only Release

### Prerequisites
- [ ] Code signing certificate (.pfx file)
- [ ] Certificate password
- [ ] Certificate configured in electron-builder.env

### Build Process
```bash
# Quick build
npm run build:windows

# Verify signature (PowerShell)
Get-AuthenticodeSignature "release\Nexus-V Setup 1.0.0.exe"
```

### Expected Files
- `Nexus-V Setup 1.0.0.exe` (x64 installer)
- `Nexus-V Setup 1.0.0-arm64.exe` (ARM64 installer)
- `Nexus-V 1.0.0.exe` (Portable)
- `Nexus-V-1.0.0-win.zip`

---

## 🐧 Linux Only Release

### Build Process
```bash
# Quick build
npm run build:linux

# Verify files
ls -la release/
```

### Expected Files
- `Nexus-V-1.0.0.AppImage` (Universal)
- `nexus-v_1.0.0_amd64.deb` (Debian/Ubuntu)
- `nexus-v-1.0.0.x86_64.rpm` (RedHat/Fedora)
- `Nexus-V-1.0.0.tar.gz`

---

## 📝 Release Checklist

### Before Building
- [ ] All code committed and pushed
- [ ] Version updated in package.json
- [ ] docs/RELEASE_NOTES.md updated
- [ ] All certificates valid and configured
- [ ] Tests passing (if any)

### Building
- [ ] Clean build directory
- [ ] Build for target platforms
- [ ] Verify signatures
- [ ] Test installers locally

### Publishing
- [ ] Create GitHub release
- [ ] Upload all assets
- [ ] Verify download links work
- [ ] Update documentation
- [ ] Announce release

### Post-Release
- [ ] Monitor for issues
- [ ] Respond to user feedback
- [ ] Plan next release

---

## 🔧 Common Commands

```bash
# Setup and verification
npm run setup:signing
npm run clean

# Individual platform builds
npm run build:mac
npm run build:windows
npm run build:linux

# All platforms
npm run build:all

# Automated release
node scripts/release-all.js
node scripts/release-all.js --platform=mac
node scripts/release-all.js --prerelease
node scripts/release-all.js --skip-upload

# GitHub CLI
gh release create v1.0.0 --title "Nexus-V v1.0.0" --notes-file docs/RELEASE_NOTES.md
gh release upload v1.0.0 release/*
gh release list
```

---

## 🆘 Quick Troubleshooting

### macOS Issues
```bash
# Certificate problems
security find-identity -v -p codesigning
sudo xattr -cr /path/to/app

# Notarization problems
xcrun altool --notarization-history 0 -u your-apple-id
```

### Windows Issues
```bash
# Certificate problems
certutil -dump certificate.pfx
Get-AuthenticodeSignature file.exe
```

### Build Issues
```bash
# Clean everything
npm run clean
rm -rf node_modules
npm install

# Check environment
npm run setup:signing
```

---

## 📞 Support

**Email**: app.nexus.v@gmail.com  
**Issues**: https://github.com/The-Nexus-V/nexus-v/issues  
**Documentation**: See RELEASE_PROCESS.md for detailed guide  

---

*Quick reference for efficient releases by The-Nexus-V and AryanVBW* 🚀