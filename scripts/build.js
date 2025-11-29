require("dotenv").config({ path: "electron-builder.env" })
const { execSync } = require("child_process")

function buildForPlatform(platform) {
  console.log(`🚀 Building Nexus-V for ${platform}...`)
  
  try {
    // Base build command
    let buildCommand = "npm run clean && cross-env NODE_ENV=production tsc && vite build && electron-builder"
    
    // Platform-specific configurations
    switch (platform) {
      case "mac":
        // Verify macOS environment variables
        const macRequiredVars = ["APPLE_ID", "APPLE_ID_PASSWORD", "APPLE_TEAM_ID"]
        const macMissing = macRequiredVars.filter((key) => !process.env[key])
        
        if (macMissing.length > 0) {
          console.error("❌ Missing macOS signing variables:", macMissing.join(", "))
          process.exit(1)
        }
        
        buildCommand += " --mac"
        console.log("🍎 Building for macOS with code signing and notarization...")
        break
        
      case "win":
        // Check Windows signing variables (optional warnings)
        if (!process.env.WIN_CSC_LINK || !process.env.WIN_CSC_KEY_PASSWORD) {
          console.warn("⚠️  Windows code signing not configured - building unsigned")
        }
        
        buildCommand += " --win"
        console.log("🪟 Building for Windows...")
        break
        
      case "linux":
        buildCommand += " --linux"
        console.log("🐧 Building for Linux...")
        break
        
      case "all":
        buildCommand += " --mac --win --linux"
        console.log("🌍 Building for all platforms...")
        break
        
      default:
        console.error("❌ Invalid platform. Use: mac, win, linux, or all")
        process.exit(1)
    }

    // Execute build
    execSync(buildCommand, {
      stdio: "inherit",
      env: {
        ...process.env,
        CSC_IDENTITY_AUTO_DISCOVERY: "true"
      }
    })
    
    console.log(`✅ Build completed successfully for ${platform}!`)
    
  } catch (error) {
    console.error(`❌ Build failed for ${platform}:`, error)
    process.exit(1)
  }
}

// Get platform from command line argument
const platform = process.argv[2] || "all"
buildForPlatform(platform)
