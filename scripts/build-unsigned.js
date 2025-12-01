require("dotenv").config()
const { execSync } = require("child_process")

try {
  // Add platform check
  if (process.platform !== "darwin") {
    console.warn("Warning: Building for macOS on a non-macOS platform may fail")
  }

  console.log("Building unsigned Nexus-V application...")

  // Run the build command without code signing and skip native rebuild
  execSync(
    "npm run clean && cross-env NODE_ENV=production tsc && vite build && electron-builder --mac --publish never --config.npmRebuild=false",
    {
      stdio: "inherit",
      env: {
        ...process.env,
        CSC_IDENTITY_AUTO_DISCOVERY: "false",  // Disable auto discovery of certificates
        CSC_SKIP_SIGNING: "true",              // Skip code signing
        NOTARIZE: "false",                     // Skip notarization
        HARDENED_RUNTIME: "false",             // Disable hardened runtime for unsigned builds
        CSC_LINK: "",                          // Clear any certificate links
        CSC_KEY_PASSWORD: "",                  // Clear any certificate passwords
        ELECTRON_BUILDER_ALLOW_UNRESOLVED_DEPENDENCIES: "true"  // Allow unresolved deps
      }
    }
  )
  
  console.log("✅ Unsigned Nexus-V build completed successfully!")
  console.log("📦 Build artifacts are available in the 'release' directory")
  console.log("🔒 Remember: This is an unsigned build and will require xattr -cr to run on macOS")
} catch (error) {
  console.error("❌ Build failed:", error)
  process.exit(1)
}
