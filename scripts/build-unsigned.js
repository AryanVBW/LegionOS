require("dotenv").config()
const { execSync } = require("child_process")

try {
  // Add platform check
  if (process.platform !== "darwin") {
    console.warn("Warning: Building for macOS on a non-macOS platform may fail")
  }

  console.log("Building unsigned application...")

  // Run the build command without code signing
  execSync(
    "npm run clean && cross-env NODE_ENV=production tsc && vite build && electron-builder --mac --publish never",
    {
      stdio: "inherit",
      env: {
        ...process.env,
        CSC_IDENTITY_AUTO_DISCOVERY: "false",  // Disable auto discovery of certificates
        CSC_SKIP_SIGNING: "true",              // Skip code signing
        NOTARIZE: "false"                      // Skip notarization
      }
    }
  )
  
  console.log("Unsigned build completed successfully!")
} catch (error) {
  console.error("Build failed:", error)
  process.exit(1)
}
