#!/usr/bin/env node
require("dotenv").config({ path: "electron-builder.env" })
const { execSync } = require("child_process")

console.log("🍎 Building Nexus-V for macOS with code signing and notarization...")

try {
  // Verify environment variables
  const requiredEnvVars = [
    "APPLE_ID",
    "APPLE_ID_PASSWORD", 
    "APPLE_TEAM_ID"
  ]

  const missing = requiredEnvVars.filter((key) => !process.env[key])

  if (missing.length > 0) {
    console.error("❌ Missing required environment variables:", missing.join(", "))
    console.log("\n📝 Please set these in electron-builder.env:")
    missing.forEach(key => console.log(`   ${key}=your-value`))
    process.exit(1)
  }

  // Check platform
  if (process.platform !== "darwin") {
    console.warn("⚠️  Warning: Building for macOS on a non-macOS platform may fail")
  }

  // Run the build command with notarization settings
  execSync(
    "npm run clean && cross-env NODE_ENV=production tsc && vite build && electron-builder --mac",
    {
      stdio: "inherit",
      env: {
        ...process.env,
        CSC_IDENTITY_AUTO_DISCOVERY: "true"
      }
    }
  )
  
  console.log("✅ macOS build completed successfully!")
  console.log("📦 Generated files:")
  console.log("   - Nexus-V-x.x.x-arm64.dmg (Apple Silicon)")
  console.log("   - Nexus-V-x.x.x-x64.dmg (Intel)")
  console.log("   - Nexus-V-x.x.x-arm64-mac.zip")
  console.log("   - Nexus-V-x.x.x-x64-mac.zip")
  
} catch (error) {
  console.error("❌ macOS build failed:", error)
  process.exit(1)
}