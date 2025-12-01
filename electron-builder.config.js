/**
 * Electron Builder Configuration for VoxKernel
 * This config is used for unsigned macOS builds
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
  
  mac: {
    category: "public.app-category.developer-tools",
    icon: "assets/icons/mac/icon.icns",
    hardenedRuntime: false,
    gatekeeperAssess: false,
    identity: null,
    target: [
      {
        target: "dmg",
        arch: ["x64", "arm64"]
      },
      {
        target: "zip",
        arch: ["x64", "arm64"]
      }
    ]
  },
  
  dmg: {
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
  
  // Disable code signing
  afterSign: null,
  
  // Disable native module rebuild (causes issues with speaker module)
  npmRebuild: false
};
