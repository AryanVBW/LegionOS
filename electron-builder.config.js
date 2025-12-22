/**
 * Electron Builder Configuration for Nexus-V
 * Cross-Platform Support: Windows, macOS, Linux
 * This config supports differential updates with blockmap files
 * Similar to VS Code and Cursor update mechanism
 * 
 * Built and Produced by The-Nexus-V and AryanVBW
 */

module.exports = {
  appId: "nexus.v.id",
  productName: "Nexus-V",
  copyright: "Copyright © 2024 The-Nexus-V and AryanVBW",

  // Files to include in the build
  files: [
    "dist/**/*",
    "dist-electron/**/*",
    "package.json",
    "!**/*.env",
    "!**/*.env.*",
    "!**/credentials/**",
    "!**/.github/**",
    "!**/electron-builder.env",
    "!**/*.pem",
    "!**/*.key",
    "!**/*.p12",
    "!**/secrets/**",
    "!**/.git/**"
  ],

  // Don't include electron folder in asar (it's already compiled)
  asarUnpack: [
    "**/*.node"
  ],

  directories: {
    output: "release",
    buildResources: "assets/icons"
  },

  // GitHub publish configuration for auto-updates
  publish: {
    provider: "github",
    owner: "The-Nexus-V",
    repo: "nexus",
    releaseType: "release"
  },

  // Generate blockmap files for differential updates
  // This allows downloading only changed parts instead of the entire app
  generateUpdatesFilesForAllChannels: true,

  // ============================================
  // macOS Configuration
  // ============================================
  mac: {
    category: "public.app-category.developer-tools",
    icon: "assets/icons/mac/icon.icns",
    hardenedRuntime: false,
    gatekeeperAssess: false,
    identity: null,
    // Both dmg and zip are required for auto-updates
    // zip is used for the actual update, dmg for manual installation
    target: [
      {
        target: "dmg",
        arch: ["x64", "arm64"]
      },
      {
        target: "zip",
        arch: ["x64", "arm64"]
      }
    ],
    // Electron-updater compatibility version
    electronUpdaterCompatibility: ">= 2.16"
  },

  dmg: {
    // Write update info to DMG for differential updates
    writeUpdateInfo: true,
    contents: [
      {
        x: 130,
        y: 220
      },
      {
        x: 410,
        y: 220,
        type: "link",
        path: "/Applications"
      }
    ]
  },

  // ============================================
  // Windows Configuration
  // ============================================
  win: {
    icon: "assets/icons/win/icon.ico",
    target: [
      {
        target: "nsis",
        arch: ["x64", "ia32", "arm64"]
      },
      {
        target: "portable",
        arch: ["x64", "arm64"]
      },
      {
        target: "zip",
        arch: ["x64", "arm64"]
      }
    ],
    // Code signing (optional - uses env vars if available)
    // Set WIN_CSC_LINK and WIN_CSC_KEY_PASSWORD in environment
    verifyUpdateCodeSignature: false,
    requestedExecutionLevel: "asInvoker",
    // Signing options
    sign: null, // Will be set by environment
    signingHashAlgorithms: ["sha256"]
  },

  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    allowElevation: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: "Nexus-V",
    uninstallDisplayName: "Nexus-V",
    differentialPackage: true,
    // License and installer customization
    license: null,
    installerIcon: "assets/icons/win/icon.ico",
    uninstallerIcon: "assets/icons/win/icon.ico",
    installerHeader: null,
    installerHeaderIcon: "assets/icons/win/icon.ico"
  },

  portable: {
    artifactName: "${productName}-${version}-portable-${arch}.${ext}"
  },

  // ============================================
  // Linux Configuration
  // ============================================
  linux: {
    icon: "assets/icons/png/",
    category: "Development",
    synopsis: "Nexus-V - Complexity ends here. An invisible AI-powered desktop application.",
    description: "Nexus-V is a powerful desktop application with AI-powered analysis and solutions. Complexity ends here.",
    maintainer: "The-Nexus-V and AryanVBW",
    vendor: "The-Nexus-V",
    target: [
      {
        target: "AppImage",
        arch: ["x64", "arm64"]
      },
      {
        target: "deb",
        arch: ["x64", "arm64"]
      },
      {
        target: "rpm",
        arch: ["x64", "arm64"]
      },
      {
        target: "tar.gz",
        arch: ["x64", "arm64"]
      }
    ],
    desktop: {
      Name: "Nexus-V",
      Comment: "AI-powered desktop assistant",
      Categories: "Development;Utility;",
      Keywords: "AI;Assistant;Coding;Developer;"
    }
  },

  deb: {
    priority: "optional",
    compression: "xz",
    depends: [
      "libgtk-3-0",
      "libnotify4",
      "libnss3",
      "libxss1",
      "libxtst6",
      "xdg-utils",
      "libatspi2.0-0",
      "libdrm2",
      "libgbm1",
      "libxcb-dri3-0"
    ],
    recommends: [
      "libappindicator3-1"
    ]
  },

  rpm: {
    compression: "xz",
    depends: [
      "gtk3",
      "libnotify",
      "nss",
      "libXScrnSaver",
      "libXtst",
      "xdg-utils",
      "at-spi2-atk",
      "libdrm",
      "mesa-libgbm"
    ]
  },

  appImage: {
    artifactName: "${productName}-${version}-${arch}.${ext}",
    license: null
  },

  // ============================================
  // Artifact naming
  // ============================================
  artifactName: "${productName}-${version}-${os}-${arch}.${ext}",

  // ============================================
  // Security & Build Configuration
  // ============================================
  // ASAR packaging (production: true for protection, debug: false for accessibility)
  asar: process.env.DEBUG_BUILD === 'true' ? false : true,

  // Compression (production: maximum, debug: store for speed)
  compression: process.env.DEBUG_BUILD === 'true' ? 'store' : 'normal',

  // Disable code signing for unsigned/debug builds
  afterSign: null,

  // Disable native module rebuild (causes issues with speaker module)
  npmRebuild: false,

  // ============================================
  // Production Security Features
  // ============================================
  // These settings provide protection against tampering in production builds
  // while allowing full debugging in development builds

  // For production builds:
  // - ASAR packaging protects source code
  // - Code signing verifies authenticity (when configured)
  // - Minification reduces reverse engineering exposure

  // For debug builds:
  // - Unpacked files for easy inspection
  // - Source maps enabled
  // - DevTools accessible
  // - No anti-debug restrictions
};

