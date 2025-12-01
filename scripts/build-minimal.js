require("dotenv").config()
const { execSync } = require("child_process")
const fs = require("fs")
const path = require("path")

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

  // Step 4: Create release directory
  console.log("📦 Creating release package...")
  const releaseDir = path.join(process.cwd(), "release")
  if (!fs.existsSync(releaseDir)) {
    fs.mkdirSync(releaseDir, { recursive: true })
  }

  // Step 5: Create a simple archive with the built files
  console.log("🗜️ Creating archive...")
  const archiveName = `nexus-v-macos-${process.env.VERSION || "1.0.0"}`
  execSync(`cd dist && tar -czf ../release/${archiveName}.tar.gz *`, { stdio: "inherit" })
  
  console.log("✅ Build completed successfully!")
  console.log("📦 Build artifacts are available in the 'release' directory")
  console.log(`📁 Created: release/${archiveName}.tar.gz`)
} catch (error) {
  console.error("❌ Build failed:", error)
  process.exit(1)
}
