# 📦 Nexus-V Installation Guide

**The Ultimate AI-Powered Technical Interview Assistant**

> **Invisible. Intelligent. Instant.**
> 
> Nexus-V helps you pass technical interviews with AI-powered analysis, instant answers, and undetectable operation.

---

## 🎯 Quick Download

Choose your platform and download the latest release:

| Platform | Download Link | File Size | Compatibility |
|----------|---------------|-----------|---------------|
| 🍎 **macOS** | [Download DMG (Apple Silicon)](https://github.com/The-Nexus-V/nexus-v/releases) | ~150MB | macOS 10.15+ |
| 🍎 **macOS** | [Download DMG (Intel)](https://github.com/The-Nexus-V/nexus-v/releases) | ~150MB | macOS 10.15+ |
| 🪟 **Windows** | [Download Installer (x64)](https://github.com/The-Nexus-V/nexus-v/releases) | ~120MB | Windows 10+ |
| 🪟 **Windows** | [Download Portable (x64)](https://github.com/The-Nexus-V/nexus-v/releases) | ~120MB | Windows 10+ |
| 🐧 **Linux** | [Download AppImage](https://github.com/The-Nexus-V/nexus-v/releases) | ~140MB | Ubuntu 18.04+ |
| 🐧 **Linux** | [Download DEB](https://github.com/The-Nexus-V/nexus-v/releases) | ~140MB | Debian/Ubuntu |

---

## 🍎 macOS Installation

### Method 1: DMG Installer (Recommended)

1. **Download** the appropriate DMG file for your Mac:
   - Apple Silicon (M1/M2/M3): `Nexus-V-1.0.0-arm64.dmg`
   - Intel: `Nexus-V-1.0.0-x64.dmg`

2. **Open** the downloaded DMG file

3. **Drag** Nexus-V to Applications folder

4. **Launch** from Applications or Spotlight

### Method 2: ZIP Archive

1. **Download** the ZIP file for your Mac
2. **Extract** to your desired location
3. **Right-click** → Open to bypass Gatekeeper (first time only)

### 🔒 macOS Security Notice

If you see **"Nexus-V can't be opened"** or **"Developer cannot be verified"**:

**Option 1: System Preferences**
1. Go to **System Preferences** → **Security & Privacy**
2. Click **"Open Anyway"** next to the Nexus-V message
3. Enter your password when prompted

**Option 2: Terminal Override**
```bash
# Remove quarantine attribute
sudo xattr -rd com.apple.quarantine /Applications/Nexus-V.app

# Allow the app to run
sudo spctl --add /Applications/Nexus-V.app
```

**Option 3: Gatekeeper Disable (Temporary)**
```bash
# Disable Gatekeeper temporarily
sudo spctl --master-disable

# Re-enable after installation
sudo spctl --master-enable
```

---

## 🪟 Windows Installation

### Method 1: NSIS Installer (Recommended)

1. **Download** `Nexus-V Setup 1.0.0.exe`
2. **Right-click** → **Run as administrator**
3. **Follow** the installation wizard
4. **Launch** from Start Menu or Desktop shortcut

### Method 2: Portable Version

1. **Download** `Nexus-V-1.0.0.exe` (Portable)
2. **Create** a folder (e.g., `C:\Nexus-V\`)
3. **Move** the executable to the folder
4. **Run** directly - no installation required

### 🛡️ Windows Security Notice

If you see **"Windows protected your PC"** or **SmartScreen warning**:

**Option 1: SmartScreen Override**
1. Click **"More info"** in the warning dialog
2. Click **"Run anyway"** button
3. App will launch normally

**Option 2: Windows Defender Exclusion**
1. Open **Windows Security**
2. Go to **Virus & threat protection**
3. Click **"Manage settings"** under Virus & threat protection settings
4. Add an exclusion for the Nexus-V folder

**Option 3: PowerShell Unblock**
```powershell
# Run as Administrator
Unblock-File -Path "C:\path\to\Nexus-V Setup 1.0.0.exe"
```

---

## 🐧 Linux Installation

### Method 1: AppImage (Universal)

1. **Download** `Nexus-V-1.0.0.AppImage`
2. **Make executable**:
   ```bash
   chmod +x Nexus-V-1.0.0.AppImage
   ```
3. **Run** directly:
   ```bash
   ./Nexus-V-1.0.0.AppImage
   ```

### Method 2: DEB Package (Ubuntu/Debian)

1. **Download** `nexus-v_1.0.0_amd64.deb`
2. **Install** using dpkg:
   ```bash
   sudo dpkg -i nexus-v_1.0.0_amd64.deb
   sudo apt-get install -f  # Fix dependencies if needed
   ```

### Method 3: RPM Package (RedHat/Fedora)

1. **Download** `nexus-v-1.0.0.x86_64.rpm`
2. **Install** using rpm:
   ```bash
   sudo rpm -i nexus-v-1.0.0.x86_64.rpm
   ```

### 🔧 Linux Dependencies

Ensure you have these packages installed:

**Ubuntu/Debian:**
```bash
sudo apt update
sudo apt install libgtk-3-0 libnotify4 libnss3 libxss1 libxtst6 xdg-utils libatspi2.0-0 libdrm2 libxcomposite1 libxdamage1 libxrandr2 libgbm1 libxkbcommon0 libasound2
```

**Fedora/CentOS:**
```bash
sudo dnf install gtk3 libnotify nss libXScrnSaver libXtst xdg-utils at-spi2-atk libdrm libXcomposite libXdamage libXrandr mesa-libgbm libxkbcommon alsa-lib
```

---

## 🚀 First Launch Setup

### 1. Initial Configuration

When you first launch Nexus-V:

1. **Grant Permissions** (if prompted):
   - Screen recording permission (macOS/Linux)
   - Accessibility permission (macOS)
   - Microphone access (optional)

2. **Configure AI Provider**:
   - Open Settings (Ctrl/Cmd + S)
   - Choose your AI provider (OpenAI, Google, Anthropic)
   - Enter your API key
   - Select preferred models

### 2. Global Shortcuts

Nexus-V uses global shortcuts that work from any application:

| Shortcut | Action | Description |
|----------|--------|-------------|
| **Ctrl/Cmd + Enter** | 🚀 **Instant Capture** | Capture and analyze current screen |
| **Ctrl/Cmd + H** | 📸 Screenshot | Take manual screenshot |
| **Ctrl/Cmd + B** | 👁️ Toggle Visibility | Show/hide the app |
| **Ctrl/Cmd + C** | 💬 Chat | Open AI chat interface |
| **Ctrl/Cmd + S** | ⚙️ Settings | Open settings panel |
| **Ctrl/Cmd + R** | 🔄 Reset | Reset to default view |
| **Ctrl/Cmd + Q** | ❌ Quit | Close application |

### 3. Invisibility Mode

Nexus-V is designed to be undetectable by most screen recording software:

- **Invisible Windows**: Transparent to screen capture
- **No Taskbar/Dock**: Hidden from system UI
- **Global Access**: Works from any application
- **Stealth Operation**: Minimal system footprint

---

## 🔧 Troubleshooting Common Issues

### Permission Errors (macOS)

**Screen Recording Permission:**
1. Go to **System Preferences** → **Security & Privacy** → **Privacy**
2. Select **Screen Recording** from the left panel
3. Check the box next to **Nexus-V**
4. Restart the app

**Accessibility Permission:**
1. Go to **System Preferences** → **Security & Privacy** → **Privacy**
2. Select **Accessibility** from the left panel
3. Click the **lock** icon and enter your password
4. Click **+** and add Nexus-V
5. Restart the app

### Antivirus False Positives (Windows)

Some antivirus software may flag Nexus-V. This is normal for Electron apps with screen capture capabilities:

1. **Add to whitelist** in your antivirus software
2. **Temporarily disable** real-time protection during installation
3. **Report false positive** to your antivirus vendor

### Global Shortcuts Not Working

1. **Check for conflicts** with other applications
2. **Run as administrator** (Windows) or with elevated privileges
3. **Restart the application** after granting permissions
4. **Check system shortcut settings** in your OS

### Application Won't Start

**macOS:**
```bash
# Check for permission issues
ls -la /Applications/Nexus-V.app
# Should show proper ownership and permissions

# Clear quarantine if needed
sudo xattr -cr /Applications/Nexus-V.app
```

**Windows:**
```powershell
# Run from Command Prompt as Administrator
cd "C:\Program Files\Nexus-V"
.\Nexus-V.exe --verbose
```

**Linux:**
```bash
# Check dependencies
ldd ./Nexus-V-1.0.0.AppImage

# Run with debug output
./Nexus-V-1.0.0.AppImage --verbose
```

---

## 📊 System Requirements

### Minimum Requirements

| Component | Requirement |
|-----------|-------------|
| **OS** | macOS 10.15+ / Windows 10+ / Ubuntu 18.04+ |
| **RAM** | 4 GB |
| **Storage** | 500 MB free space |
| **CPU** | 64-bit processor |
| **Internet** | Required for AI features |

### Recommended Requirements

| Component | Recommendation |
|-----------|---------------|
| **OS** | macOS 12+ / Windows 11 / Ubuntu 20.04+ |
| **RAM** | 8 GB or more |
| **Storage** | 1 GB free space |
| **CPU** | Modern multi-core processor |
| **Internet** | Stable broadband connection |

---

## 🆘 Need Help?

### Documentation
- 📖 **User Guide**: See `docs/USER_GUIDE.md` for detailed feature documentation
- 🔧 **Troubleshooting**: Check `docs/TROUBLESHOOTING.md` for common issues
- 🛠️ **Development**: See `docs/CLAUDE.md` for technical details

### Support Channels
- 📧 **Email Support**: app.nexus.v@gmail.com
- 🐛 **Bug Reports**: [GitHub Issues](https://github.com/The-Nexus-V/nexus-v/issues)
- 💬 **Feature Requests**: [GitHub Discussions](https://github.com/The-Nexus-V/nexus-v/discussions)
- 📚 **Community**: Join our community for tips and tricks

### Response Times
- **Critical Issues**: 24-48 hours
- **General Support**: 2-5 business days
- **Feature Requests**: Weekly review

---

## 🔄 Updates

Nexus-V includes automatic update checking:

1. **Automatic Notifications**: App will notify when updates are available
2. **Manual Check**: Help → Check for Updates
3. **Download**: Updates download automatically in background
4. **Installation**: Restart app to apply updates

**Manual Update:**
1. Download latest version from releases page
2. Follow installation steps for your platform
3. Your settings and data are preserved

---

## 🎉 You're Ready!

Congratulations! Nexus-V is now installed and ready to help you ace your technical interviews.

**Next Steps:**
1. ⚙️ Configure your AI provider in Settings
2. 🎯 Try the instant capture feature (Ctrl/Cmd + Enter)
3. 📖 Read the User Guide for advanced features
4. 🚀 Start practicing with coding problems!

**Remember**: Always use Nexus-V responsibly and in accordance with your interview guidelines.

---

*Nexus-V - Your invisible advantage in technical interviews* 🚀