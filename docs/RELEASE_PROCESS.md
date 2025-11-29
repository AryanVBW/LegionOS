# 🚀 Nexus-V Complete Release Process

**Step-by-Step Guide for Creating Signed Releases for All Platforms**

> **Built and Produced by The-Nexus-V and AryanVBW**
> 
> This guide will walk you through creating properly signed releases for macOS, Windows, and Linux.

---

## 📋 Prerequisites

### 🛠️ Required Tools

**For macOS Development:**
```bash
# Install Xcode Command Line Tools
xcode-select --install

# Install Node.js and npm
brew install node

# Install electron-builder
npm install -g electron-builder
```

**For Windows Development:**
```bash
# Install Node.js from nodejs.org
# Install Windows SDK for signing
# Install Visual Studio Build Tools
```

**For Linux Development:**
```bash
# Install Node.js
sudo apt install nodejs npm

# Install build dependencies
sudo apt install build-essential libnss3-dev libatk-bridge2.0-dev libdrm2
```

### 🔐 Code Signing Requirements

**macOS (Required for distribution):**
- Apple Developer Account ($99/year)
- Developer ID Application certificate
- App-specific password
- Team ID

**Windows (Recommended):**
- Code signing certificate from trusted CA
- Or self-signed certificate for testing

**Linux (Optional):**
- GPG key for package signing

---

## 🍎 macOS Release Process

### Step 1: Apple Developer Setup

1. **Create Apple Developer Account**
   ```bash
   # Go to https://developer.apple.com
   # Sign up for Apple Developer Program ($99/year)
   ```

2. **Get Your Team ID**
   ```bash
   # Login to https://developer.apple.com/account
   # Your Team ID is displayed (10 characters like ABC123DEFG)
   ```

3. **Download Certificates**
   ```bash
   # In Apple Developer portal:
   # Certificates, Identifiers & Profiles → Certificates
   # Create "Developer ID Application" certificate
   # Download and install in Keychain Access
   ```

4. **Create App-Specific Password**
   ```bash
   # Go to https://appleid.apple.com
   # Sign in → Security → App-Specific Passwords
   # Generate password for "Nexus-V Notarization"
   ```

### Step 2: Configure Environment

1. **Update electron-builder.env**
   ```bash
   # macOS Code Signing
   APPLE_ID=your-apple-id@email.com
   APPLE_ID_PASSWORD=xxxx-xxxx-xxxx-xxxx
   APPLE_TEAM_ID=ABC123DEFG
   CSC_IDENTITY_AUTO_DISCOVERY=true
   NOTARIZE=true
   ```

2. **Verify Certificate Installation**
   ```bash
   # Check if certificate is installed
   security find-identity -v -p codesigning
   
   # Should show "Developer ID Application: Your Name (TEAM_ID)"
   ```

### Step 3: Build macOS Release

1. **Test Signing Setup**
   ```bash
   npm run setup:signing
   ```

2. **Build Signed Release**
   ```bash
   # Clean previous builds
   npm run clean
   
   # Build signed macOS app
   npm run build:mac
   ```

3. **Verify Signature**
   ```bash
   # Check code signature
   codesign -v release/mac/Nexus-V.app
   
   # Check notarization
   spctl -a -v release/mac/Nexus-V.app
   ```

### Step 4: Expected Output
```
release/
├── Nexus-V-1.0.0-arm64.dmg          # Apple Silicon installer
├── Nexus-V-1.0.0-x64.dmg            # Intel installer  
├── Nexus-V-1.0.0-arm64-mac.zip      # Apple Silicon zip
├── Nexus-V-1.0.0-x64-mac.zip        # Intel zip
└── latest-mac.yml                    # Auto-updater metadata
```

---

## 🪟 Windows Release Process

### Step 1: Get Code Signing Certificate

**Option A: Purchase from CA (Recommended)**
```bash
# Popular Certificate Authorities:
# - DigiCert (digicert.com)
# - Sectigo (sectigo.com) 
# - GlobalSign (globalsign.com)

# Certificate types:
# - Standard Code Signing Certificate
# - EV (Extended Validation) Code Signing Certificate
```

**Option B: Self-Signed for Testing**
```powershell
# Create self-signed certificate (PowerShell as Admin)
New-SelfSignedCertificate -DnsName "Nexus-V" -Type CodeSigning -CertStoreLocation Cert:\CurrentUser\My

# Export certificate
$cert = Get-ChildItem -Path Cert:\CurrentUser\My -CodeSigningCert
Export-PfxCertificate -Cert $cert -FilePath "nexus-v-cert.pfx" -Password (ConvertTo-SecureString -String "YourPassword" -Force -AsPlainText)
```

### Step 2: Configure Windows Signing

1. **Place Certificate**
   ```bash
   # Put certificate file in secure location
   mkdir certificates
   # Copy your certificate.pfx to certificates/
   ```

2. **Update electron-builder.env**
   ```bash
   # Windows Code Signing
   WIN_CSC_LINK=certificates/nexus-v-cert.pfx
   WIN_CSC_KEY_PASSWORD=your-certificate-password
   ```

### Step 3: Build Windows Release

1. **Build Signed Release**
   ```bash
   # Clean previous builds
   npm run clean
   
   # Build signed Windows app
   npm run build:windows
   ```

2. **Verify Signature**
   ```powershell
   # Check digital signature
   Get-AuthenticodeSignature "release\Nexus-V Setup 1.0.0.exe"
   ```

### Step 4: Expected Output
```
release/
├── Nexus-V Setup 1.0.0.exe          # x64 installer
├── Nexus-V Setup 1.0.0-arm64.exe    # ARM64 installer
├── Nexus-V 1.0.0.exe                # Portable executable
├── Nexus-V-1.0.0-win.zip            # ZIP archive
└── latest.yml                       # Auto-updater metadata
```

---

## 🐧 Linux Release Process

### Step 1: Setup Build Environment

```bash
# Install dependencies
sudo apt update
sudo apt install build-essential libnss3-dev libatk-bridge2.0-dev \
  libdrm2 libxcomposite1 libxdamage1 libxrandr2 libgbm1 \
  libxkbcommon0 libasound2

# Install packaging tools
sudo apt install rpm alien
```

### Step 2: Optional GPG Signing

```bash
# Generate GPG key (optional)
gpg --gen-key

# List keys
gpg --list-secret-keys

# Export public key
gpg --armor --export your-email@domain.com > nexus-v-public.key
```

### Step 3: Build Linux Release

```bash
# Clean previous builds
npm run clean

# Build Linux packages
npm run build:linux
```

### Step 4: Expected Output
```
release/
├── Nexus-V-1.0.0.AppImage           # Universal AppImage
├── nexus-v_1.0.0_amd64.deb          # Debian/Ubuntu package
├── nexus-v-1.0.0.x86_64.rpm         # RedHat/Fedora package
├── Nexus-V-1.0.0.tar.gz             # TAR archive
└── latest-linux.yml                 # Auto-updater metadata
```

---

## 🌍 All Platforms Release

### Step 1: Setup All Certificates

1. **Complete macOS setup** (if building on macOS)
2. **Complete Windows setup** (if building on Windows/macOS with Wine)
3. **Complete Linux setup** (for package signing)

### Step 2: Build All Platforms

```bash
# Single command to build everything
npm run build:all

# Or use our automated script
node scripts/release-all.js
```

### Step 3: Verify All Builds

```bash
# Check generated files
ls -la release/

# Verify signatures (macOS)
codesign -v release/mac/Nexus-V.app

# Verify signatures (Windows)
# Use Windows tools or online signature checkers

# Test installations
# Install on each target platform and verify functionality
```

---

## 📦 Creating GitHub Release

### Step 1: Install GitHub CLI

```bash
# macOS
brew install gh

# Windows
winget install GitHub.cli

# Linux
sudo apt install gh
```

### Step 2: Authenticate

```bash
# Login to GitHub
gh auth login

# Verify authentication
gh auth status
```

### Step 3: Create Release

**Manual Method:**
```bash
# Create release
gh release create v1.0.0 \
  --title "Nexus-V v1.0.0" \
  --notes-file docs/RELEASE_NOTES.md \
  release/*

# Or create pre-release
gh release create v1.0.0-beta \
  --title "Nexus-V v1.0.0 Beta" \
  --notes-file docs/RELEASE_NOTES.md \
  --prerelease \
  release/*
```

**Automated Method:**
```bash
# Use our automated script
node scripts/release-all.js --platform=all
```

---

## 🔧 Automated Release Script

### Step 1: Create Release Script

I'll create the automated script for you:

```bash
# Make script executable
chmod +x scripts/release-all.js

# Run automated release
node scripts/release-all.js --help
```

### Step 2: Usage Examples

```bash
# Build all platforms and create GitHub release
node scripts/release-all.js

# Build only macOS
node scripts/release-all.js --platform=mac

# Build without uploading to GitHub
node scripts/release-all.js --skip-upload

# Create pre-release
node scripts/release-all.js --prerelease

# Skip confirmation prompts
node scripts/release-all.js --yes
```

---

## 🧪 Testing Releases

### Before Public Release

1. **Test on Target Platforms**
   ```bash
   # macOS: Test on both Intel and Apple Silicon
   # Windows: Test on Windows 10 and 11
   # Linux: Test on Ubuntu, Fedora, and other distros
   ```

2. **Verify Code Signatures**
   ```bash
   # macOS: Check Gatekeeper acceptance
   # Windows: Check SmartScreen behavior
   # Linux: Verify package installations
   ```

3. **Test Auto-Updater**
   ```bash
   # Install previous version
   # Trigger update check
   # Verify seamless update process
   ```

### Security Verification

1. **Scan for Malware**
   ```bash
   # Submit to VirusTotal
   # Test with major antivirus software
   # Check for false positives
   ```

2. **Verify Functionality**
   ```bash
   # Test all major features
   # Verify AI integration works
   # Test global shortcuts
   # Verify invisibility features
   ```

---

## 📊 Release Checklist

### Pre-Release
- [ ] Update version in package.json
- [ ] Update docs/RELEASE_NOTES.md
- [ ] Test application thoroughly
- [ ] Verify all certificates are valid
- [ ] Check environment variables
- [ ] Clean previous builds

### Build Process
- [ ] Build macOS (both architectures)
- [ ] Build Windows (x64 and ARM64)  
- [ ] Build Linux (AppImage, DEB, RPM)
- [ ] Verify all signatures
- [ ] Test installers on target platforms

### Post-Release
- [ ] Create GitHub release
- [ ] Upload all assets
- [ ] Update documentation
- [ ] Test download links
- [ ] Announce release
- [ ] Monitor for issues

---

## 🆘 Troubleshooting

### Common macOS Issues

**Certificate Not Found:**
```bash
# Verify certificate installation
security find-identity -v -p codesigning

# Reimport certificate if needed
security import certificate.p12 -k ~/Library/Keychains/login.keychain
```

**Notarization Failed:**
```bash
# Check notarization logs
xcrun altool --notarization-history 0 -u your-apple-id@email.com

# Get detailed error info
xcrun altool --notarization-info REQUEST_ID -u your-apple-id@email.com
```

### Common Windows Issues

**Certificate Password:**
```bash
# Verify certificate can be read
certutil -dump certificate.pfx
```

**Timestamp Server Issues:**
```bash
# Try alternative timestamp servers in package.json:
# "http://timestamp.digicert.com"
# "http://timestamp.comodoca.com"
# "http://timestamp.verisign.com/scripts/timstamp.dll"
```

### Common Linux Issues

**Missing Dependencies:**
```bash
# Install all required libraries
sudo apt install -f
```

**Permission Issues:**
```bash
# Make AppImage executable
chmod +x *.AppImage
```

---

## 📞 Support

**Email**: app.nexus.v@gmail.com  
**GitHub Issues**: https://github.com/The-Nexus-V/nexus-v/issues  
**Documentation**: Complete guides in repository  

---

## 🎉 Success!

Once you complete this process, you'll have:

✅ **Professional signed releases** for all platforms  
✅ **Automated distribution** via GitHub Releases  
✅ **User-friendly installers** that pass security checks  
✅ **Auto-updater support** for seamless updates  
✅ **Professional presentation** for your users  

**Your app is now ready for worldwide distribution!** 🌍

---

*Built with ❤️ for professional software distribution by The-Nexus-V and AryanVBW*