require("dotenv").config()
const { execSync } = require("child_process")

try {
  console.log("Building unsigned Nexus-V application...")

  // Step 1: Clean
  console.log("🧹 Cleaning...")
  execSync("npm run clean", { stdio: "inherit" })

  // Step 2: Build TypeScript
  console.log("🔨 Building TypeScript...")
  execSync("npx tsc", { stdio: "inherit", env: { ...process.env, NODE_ENV: "production" } })

  // Step 3: Build Vite
  console.log("⚡ Building Vite...")
  execSync("npx vite build", { stdio: "inherit" })

  // Step 4: Build with electron-builder (minimal config)
  console.log("📦 Building electron app...")
  execSync(
    "npx electron-builder --mac --publish never --config.npmRebuild=false",
    {
      stdio: "inherit",
      env: {
        ...process.env,
        CSC_IDENTITY_AUTO_DISCOVERY: "false",
        CSC_SKIP_SIGNING: "true",
        NOTARIZE: "false",
        HARDENED_RUNTIME: "false",
        CSC_LINK: "",
        CSC_KEY_PASSWORD: "",
        ELECTRON_BUILDER_ALLOW_UNRESOLVED_DEPENDENCIES: "true"
      }
    }
  )
  
  console.log("✅ Build completed successfully!")
  console.log("📦 Build artifacts are available in the 'release' directory")
} catch (error) {
  console.error("❌ Build failed:", error)
  process.exit(1)
}
