/**
 * Electron Builder Configuration for Nexus-V
 * This config supports differential updates with blockmap files
 * Similar to VS Code and Cursor update mechanism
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
        arch: ["arm64"]
      },
      {
        target: "zip",
        arch: ["arm64"]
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
  
  // Disable code signing (for unsigned builds)
  afterSign: null,
  
  // Disable native module rebuild (causes issues with speaker module)
  npmRebuild: false
};
