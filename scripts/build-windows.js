#!/usr/bin/env node
require("dotenv").config({ path: "electron-builder.env" })
const { execSync } = require("child_process")

console.log("🪟 Building Nexus-V for Windows...")

try {
  // Check Windows signing variables (optional)
  if (!process.env.WIN_CSC_LINK || !process.env.WIN_CSC_KEY_PASSWORD) {
    console.warn("⚠️  Windows code signing not configured - building unsigned")
    console.log("📝 To enable code signing, set these in electron-builder.env:")
    console.log("   WIN_CSC_LINK=path/to/your/certificate.p12")
    console.log("   WIN_CSC_KEY_PASSWORD=your-certificate-password")
  } else {
    console.log("🔏 Code signing configured - building signed executables")
  }

  // Run the build command
  execSync(
    "npm run clean && cross-env NODE_ENV=production tsc && vite build && electron-builder --win",
    {
      stdio: "inherit",
      env: {
        ...process.env,
        CSC_IDENTITY_AUTO_DISCOVERY: "false" // Windows signing is explicit
      }
    }
  )
  
  console.log("✅ Windows build completed successfully!")
  console.log("📦 Generated files:")
  console.log("   - Nexus-V Setup x.x.x.exe (Installer - x64)")
  console.log("   - Nexus-V Setup x.x.x-ia32.exe (Installer - 32-bit)")
  console.log("   - Nexus-V Setup x.x.x-arm64.exe (Installer - ARM64)")
  console.log("   - Nexus-V x.x.x.exe (Portable - x64)")
  console.log("   - Nexus-V x.x.x-arm64.exe (Portable - ARM64)")
  console.log("   - Nexus-V-x.x.x-win.zip (Archive)")
  
} catch (error) {
  console.error("❌ Windows build failed:", error)
  process.exit(1)
}