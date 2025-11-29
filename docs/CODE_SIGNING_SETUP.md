# Nexus-V Code Signing Setup Guide

This guide explains how to set up code signing for all platforms to create properly signed, production-ready builds of Nexus-V.

## 🍎 macOS Code Signing Setup

### Prerequisites
1. **Apple Developer Account** - Sign up at [developer.apple.com](https://developer.apple.com)
2. **Developer ID Certificate** - Download from Apple Developer portal
3. **App-Specific Password** - Generate in Apple ID settings

### Configuration Steps

1. **Get your Apple Team ID:**
   ```bash
   # Find your Team ID in Keychain Access or Apple Developer portal
   # It looks like: ABC123DEFG
   ```

2. **Create App-Specific Password:**
   - Go to [appleid.apple.com](https://appleid.apple.com)
   - Sign in and go to Security
   - Generate an app-specific password for "Nexus-V"

3. **Update `electron-builder.env`:**
   ```bash
   APPLE_ID=your-apple-id@email.com
   APPLE_ID_PASSWORD=xxxx-xxxx-xxxx-xxxx  # App-specific password
   APPLE_TEAM_ID=ABC123DEFG              # Your Team ID
   ```

4. **Import Certificate:**
   - Download Developer ID certificates from Apple Developer portal
   - Import into Keychain Access
   - Ensure "Developer ID Application" certificate is present

### Build Commands
```bash
# Build signed macOS app
npm run build:mac

# Or build all platforms
npm run build:all
```

## 🪟 Windows Code Signing Setup

### Prerequisites
1. **Code Signing Certificate** - Purchase from CA (DigiCert, Sectigo, etc.)
2. **Certificate file** - Usually `.p12` or `.pfx` format

### Configuration Steps

1. **Obtain Certificate:**
   - Purchase from a trusted Certificate Authority
   - Or use self-signed for testing (not recommended for production)

2. **Place Certificate:**
   ```bash
   # Put your certificate file in the project root or secure location
   # Example: certificates/nexus-v-cert.p12
   ```

3. **Update `electron-builder.env`:**
   ```bash
   WIN_CSC_LINK=certificates/nexus-v-cert.p12
   WIN_CSC_KEY_PASSWORD=your-certificate-password
   ```

4. **Alternative - Environment Variables:**
   ```bash
   # You can also use these instead of file path
   WIN_CSC_LINK=data:application/x-pkcs12;base64,BASE64_ENCODED_P12
   WIN_CSC_KEY_PASSWORD=password
   ```

### Build Commands
```bash
# Build signed Windows app
npm run build:windows

# Build unsigned (for testing)
npm run build:unsigned
```

## 🐧 Linux Package Signing

Linux builds create multiple package formats (AppImage, deb, rpm) that are automatically signed if GPG is configured.

### Optional GPG Setup

1. **Generate GPG Key:**
   ```bash
   gpg --gen-key
   ```

2. **Export Key:**
   ```bash
   gpg --armor --export your-email@domain.com > public.key
   ```

### Build Commands
```bash
# Build Linux packages
npm run build:linux
```

## 🚀 Building for All Platforms

### One Command Build
```bash
# Build signed versions for all platforms
npm run build:all
```

### Individual Platform Builds
```bash
npm run build:mac      # macOS only
npm run build:windows  # Windows only  
npm run build:linux    # Linux only
```

## 📦 Output Files

After successful builds, you'll find signed installers in the `release/` directory:

### macOS
- `Nexus-V-1.0.0-arm64.dmg` (Apple Silicon)
- `Nexus-V-1.0.0-x64.dmg` (Intel)
- `Nexus-V-1.0.0-arm64-mac.zip`
- `Nexus-V-1.0.0-x64-mac.zip`

### Windows
- `Nexus-V Setup 1.0.0.exe` (Installer - x64)
- `Nexus-V Setup 1.0.0-ia32.exe` (Installer - 32-bit)
- `Nexus-V Setup 1.0.0-arm64.exe` (Installer - ARM64)
- `Nexus-V 1.0.0.exe` (Portable)
- `Nexus-V-1.0.0-win.zip`

### Linux
- `Nexus-V-1.0.0.AppImage` (Universal)
- `nexus-v_1.0.0_amd64.deb` (Debian/Ubuntu)
- `nexus-v-1.0.0.x86_64.rpm` (RedHat/Fedora)
- `Nexus-V-1.0.0.tar.gz`

## 🔒 Security Best Practices

1. **Never commit certificates** to version control
2. **Use environment variables** for sensitive data
3. **Rotate certificates** before expiration
4. **Test builds** in isolated environments
5. **Verify signatures** after building

## 🛠️ Troubleshooting

### macOS Issues
- **Keychain Access**: Ensure certificates are in login keychain
- **Team ID**: Verify correct Team ID from developer portal
- **Network**: Notarization requires internet connection

### Windows Issues
- **Certificate Format**: Ensure `.p12` or `.pfx` format
- **Password**: Verify certificate password is correct
- **Timestamp Server**: Check internet connection for timestamping

### Linux Issues
- **Permissions**: Ensure write permissions to release directory
- **Dependencies**: Install required system packages for building

## 📋 Environment File Template

Create `electron-builder.env` with:

```bash
# macOS Code Signing
APPLE_ID=your-apple-id@email.com
APPLE_ID_PASSWORD=app-specific-password
APPLE_TEAM_ID=YOUR_TEAM_ID
CSC_IDENTITY_AUTO_DISCOVERY=true

# Windows Code Signing
WIN_CSC_LINK=path/to/certificate.p12
WIN_CSC_KEY_PASSWORD=certificate-password

# Publishing
GH_TOKEN=github-token-for-releases
DEBUG=electron-builder
```

## 🚀 Ready to Build!

Once configured, you can create production-ready, signed applications for all platforms:

```bash
npm run build:all
```

Your signed applications will be ready for distribution! 🎉