#!/usr/bin/env node
require("dotenv").config({ path: "electron-builder.env" })
const { execSync } = require("child_process")

console.log("🐧 Building Nexus-V for Linux...")

try {
  // Run the build command
  execSync(
    "npm run clean && cross-env NODE_ENV=production tsc && vite build && electron-builder --linux",
    {
      stdio: "inherit",
      env: {
        ...process.env
      }
    }
  )
  
  console.log("✅ Linux build completed successfully!")
  console.log("📦 Generated files:")
  console.log("   - Nexus-V-x.x.x.AppImage (x64)")
  console.log("   - Nexus-V-x.x.x-arm64.AppImage (ARM64)")
  console.log("   - nexus-v_x.x.x_amd64.deb (Debian/Ubuntu)")
  console.log("   - nexus-v_x.x.x_arm64.deb (Debian/Ubuntu ARM64)")
  console.log("   - nexus-v-x.x.x.x86_64.rpm (RedHat/Fedora)")
  console.log("   - nexus-v-x.x.x.aarch64.rpm (RedHat/Fedora ARM64)")
  console.log("   - Nexus-V-x.x.x.tar.gz (Archive)")
  
} catch (error) {
  console.error("❌ Linux build failed:", error)
  process.exit(1)
}