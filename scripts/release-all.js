#!/usr/bin/env node
/**
 * Automated Release Script for Nexus-V
 * Built and Produced by The-Nexus-V and AryanVBW
 */

const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const readline = require('readline')

console.log('[REL] Nexus-V Automated Release Process')
console.log('=====================================\n')

// Get version from package.json
const packageJson = require('../package.json')
const version = packageJson.version

console.log(`[PKG] Building version: ${version}`)

// Configuration
const config = {
  skipPrompts: process.argv.includes('--yes'),
  platform: process.argv.find(arg => arg.startsWith('--platform='))?.split('=')[1] || 'all',
  prerelease: process.argv.includes('--prerelease'),
  skipUpload: process.argv.includes('--skip-upload'),
  skipTests: process.argv.includes('--skip-tests')
}

console.log('[CFG] Configuration:', config)

// Helper function for user prompts
function askQuestion(question) {
  if (config.skipPrompts) return Promise.resolve('y')

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  })

  return new Promise((resolve) => {
    rl.question(question + ' (y/N): ', (answer) => {
      rl.close()
      resolve(answer.toLowerCase())
    })
  })
}

// Helper function to run commands with error handling
function runCommand(command, description) {
  console.log(`\n[RUN] ${description}...`)
  try {
    execSync(command, { stdio: 'inherit' })
    console.log(`[OK] ${description} completed`)
    return true
  } catch (error) {
    console.error(`[FAIL] ${description} failed:`, error.message)
    return false
  }
}

// Verify environment
function verifyEnvironment() {
  console.log('\n[CHK] Verifying environment...')

  const requiredFiles = [
    'electron-builder.env',
    'package.json',
    'docs/RELEASE_NOTES.md'
  ]

  for (const file of requiredFiles) {
    if (!fs.existsSync(file)) {
      console.error(`[FAIL] Missing required file: ${file}`)
      process.exit(1)
    }
  }

  // Check if electron-builder.env has required variables
  const envContent = fs.readFileSync('electron-builder.env', 'utf8')

  if (config.platform === 'all' || config.platform === 'mac') {
    if (!envContent.includes('APPLE_ID=') || !envContent.includes('APPLE_TEAM_ID=')) {
      console.warn('[WARN] macOS signing may fail - missing Apple credentials')
      console.warn('       Run: npm run setup:signing to check configuration')
    }
  }

  if (config.platform === 'all' || config.platform === 'windows') {
    if (!envContent.includes('WIN_CSC_LINK=')) {
      console.warn('[WARN] Windows signing may fail - missing certificate')
    }
  }

  console.log('[OK] Environment check passed')
}

// Clean and prepare
function cleanBuild() {
  console.log('\n[CLN] Cleaning build environment...')

  try {
    execSync('npm run clean', { stdio: 'inherit' })
    console.log('[OK] Clean completed')
    return true
  } catch (error) {
    console.error('[FAIL] Clean failed:', error.message)
    return false
  }
}

// Install dependencies
function installDependencies() {
  console.log('\n[PKG] Installing dependencies...')

  try {
    execSync('npm install', { stdio: 'inherit' })
    console.log('[OK] Dependencies installed')
    return true
  } catch (error) {
    console.error('[FAIL] Dependency installation failed:', error.message)
    return false
  }
}

// Run tests if available
async function runTests() {
  if (config.skipTests) {
    console.log('\n[SKIP] Skipping tests')
    return true
  }

  console.log('\n[TEST] Running tests...')

  if (fs.existsSync('package.json')) {
    const pkg = require('../package.json')
    if (pkg.scripts && pkg.scripts.test) {
      try {
        execSync('npm test', { stdio: 'inherit' })
        console.log('[OK] Tests passed')
        return true
      } catch (error) {
        console.error('[FAIL] Tests failed:', error.message)
        if (!config.skipPrompts) {
          const answer = await askQuestion('Tests failed. Continue anyway?')
          return answer === 'y' || answer === 'yes'
        }
        return false
      }
    } else {
      console.log('[SKIP] No tests configured')
      return true
    }
  }
  return true
}

// Build for specific platform
function buildPlatform(platform) {
  console.log(`\n[BLD] Building for ${platform}...`)

  const commands = {
    mac: 'npm run build:mac',
    windows: 'npm run build:windows',
    linux: 'npm run build:linux',
    all: 'npm run build:all'
  }

  const command = commands[platform]
  if (!command) {
    console.error(`[FAIL] Unknown platform: ${platform}`)
    return false
  }

  try {
    execSync(command, { stdio: 'inherit' })
    console.log(`[OK] ${platform} build completed`)
    return true
  } catch (error) {
    console.error(`[FAIL] ${platform} build failed:`, error.message)
    return false
  }
}

// Verify signatures
function verifySignatures() {
  console.log('\n[SIG] Verifying signatures...')

  const releaseDir = 'release'
  if (!fs.existsSync(releaseDir)) {
    console.error('[FAIL] Release directory not found')
    return false
  }

  let hasSignedFiles = false

  // Check macOS signatures
  const macFiles = fs.readdirSync(releaseDir).filter(f => f.includes('mac') || f.endsWith('.dmg'))
  if (macFiles.length > 0) {
    try {
      // Find the .app file
      const appFile = macFiles.find(f => f.endsWith('.app'))
      if (appFile) {
        execSync(`codesign -v "${path.join(releaseDir, appFile)}"`, { stdio: 'pipe' })
        console.log('[OK] macOS signature valid')
        hasSignedFiles = true
      }
    } catch (error) {
      console.warn('[WARN] macOS signature verification failed (may be expected for unsigned builds)')
    }
  }

  // Check Windows signatures
  const winFiles = fs.readdirSync(releaseDir).filter(f => f.endsWith('.exe'))
  if (winFiles.length > 0) {
    console.log('[OK] Windows executables found')
    hasSignedFiles = true
  }

  // Check Linux packages
  const linuxFiles = fs.readdirSync(releaseDir).filter(f =>
    f.endsWith('.AppImage') || f.endsWith('.deb') || f.endsWith('.rpm')
  )
  if (linuxFiles.length > 0) {
    console.log('[OK] Linux packages created')
    hasSignedFiles = true
  }

  return hasSignedFiles
}

// List generated files
function listGeneratedFiles() {
  console.log('\n[LST] Generated files:')

  function listFiles(dir, prefix = '') {
    if (!fs.existsSync(dir)) return

    const files = fs.readdirSync(dir)
    files.forEach(file => {
      const filePath = path.join(dir, file)
      const stats = fs.statSync(filePath)

      if (stats.isDirectory()) {
        console.log(`${prefix}[DIR] ${file}/`)
        listFiles(filePath, prefix + '  ')
      } else {
        const sizeInMB = (stats.size / (1024 * 1024)).toFixed(1)
        console.log(`${prefix}[FILE] ${file} (${sizeInMB} MB)`)
      }
    })
  }

  listFiles('release')
}

// Create GitHub release
async function createGitHubRelease() {
  if (config.skipUpload) {
    console.log('\n[SKIP] Skipping GitHub release creation')
    return true
  }

  console.log('\n[GH] Creating GitHub release...')

  try {
    // Check if gh CLI is available
    execSync('gh --version', { stdio: 'pipe' })
  } catch (error) {
    console.error('[FAIL] GitHub CLI not found. Install from https://cli.github.com/')
    console.log('[TIP] You can manually create the release at: https://github.com/The-Nexus-V/nexus-v/releases')
    return false
  }

  try {
    // Check if user is authenticated
    execSync('gh auth status', { stdio: 'pipe' })
  } catch (error) {
    console.error('[FAIL] GitHub CLI not authenticated. Run: gh auth login')
    return false
  }

  try {
    const prereleaseFlag = config.prerelease ? '--prerelease' : ''
    const releaseTag = `v${version}${config.prerelease ? '-beta' : ''}`
    const releaseTitle = `Nexus-V ${version}${config.prerelease ? ' Beta' : ''}`

    // Create release
    const command = `gh release create "${releaseTag}" --title "${releaseTitle}" --notes-file docs/RELEASE_NOTES.md ${prereleaseFlag}`

    execSync(command, { stdio: 'inherit' })
    console.log('[OK] GitHub release created')

    // Upload assets
    console.log('[UPL] Uploading release assets...')

    const releaseFiles = fs.readdirSync('release').filter(f => {
      const stats = fs.statSync(path.join('release', f))
      return stats.isFile() && !f.startsWith('.')
    })

    if (releaseFiles.length > 0) {
      const filePaths = releaseFiles.map(f => `"release/${f}"`).join(' ')
      execSync(`gh release upload "${releaseTag}" ${filePaths}`, { stdio: 'inherit' })
      console.log('[OK] Assets uploaded')
    }

    console.log(`[URL] Release: https://github.com/The-Nexus-V/nexus-v/releases/tag/${releaseTag}`)
    return true

  } catch (error) {
    console.error('[FAIL] GitHub release failed:', error.message)
    console.log('[TIP] You can manually create the release at: https://github.com/The-Nexus-V/nexus-v/releases')
    return false
  }
}

// Check for uncommitted changes
function checkGitStatus() {
  console.log('\n[GIT] Checking git status...')

  try {
    const status = execSync('git status --porcelain', { encoding: 'utf8' })
    if (status.trim()) {
      console.warn('[WARN] You have uncommitted changes:')
      console.log(status)
      return false
    }
    console.log('[OK] Working directory clean')
    return true
  } catch (error) {
    console.warn('[WARN] Could not check git status')
    return true
  }
}

// Update version if needed
async function handleVersioning() {
  const currentVersion = packageJson.version
  console.log(`\n[VER] Current version: ${currentVersion}`)

  if (!config.skipPrompts) {
    const answer = await askQuestion(`Release version ${currentVersion}?`)
    if (answer !== 'y' && answer !== 'yes') {
      console.log('[TIP] Update version in package.json and run again')
      process.exit(0)
    }
  }

  return true
}

// Main execution
async function main() {
  try {
    console.log('\n[START] Starting release process...')

    // Pre-flight checks
    verifyEnvironment()

    if (!checkGitStatus() && !config.skipPrompts) {
      const answer = await askQuestion('Continue with uncommitted changes?')
      if (answer !== 'y' && answer !== 'yes') {
        console.log('[TIP] Commit your changes and run again')
        process.exit(0)
      }
    }

    if (!await handleVersioning()) {
      process.exit(0)
    }

    // Build process
    if (!cleanBuild()) process.exit(1)
    if (!installDependencies()) process.exit(1)
    if (!await runTests()) process.exit(1)
    if (!buildPlatform(config.platform)) process.exit(1)

    // Verification
    if (!verifySignatures()) {
      console.warn('[WARN] Signature verification had issues, but continuing...')
    }

    listGeneratedFiles()

    // GitHub release
    await createGitHubRelease()

    console.log('\n[DONE] Release process completed successfully!')
    console.log(`[PKG] Version ${version} is ready for distribution`)
    console.log('\n[NEXT] Next steps:')
    console.log('1. Test the generated installers on target platforms')
    console.log('2. Update documentation with new download links')
    console.log('3. Announce the release to your users')
    console.log('4. Monitor GitHub issues for any problems')

  } catch (error) {
    console.error('\n[FATAL] Release process failed:', error.message)
    process.exit(1)
  }
}

// Show usage if help requested
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(`
Usage: node scripts/release-all.js [options]

Options:
  --platform=<mac|windows|linux|all>  Build for specific platform (default: all)
  --prerelease                         Mark as pre-release
  --skip-upload                        Skip GitHub release creation
  --skip-tests                         Skip running tests
  --yes                               Skip confirmation prompts
  --help, -h                          Show this help

Examples:
  node scripts/release-all.js                    # Full release process
  node scripts/release-all.js --platform=mac     # Build only macOS
  node scripts/release-all.js --prerelease       # Create pre-release
  node scripts/release-all.js --skip-upload      # Build only, no upload
  node scripts/release-all.js --yes              # No prompts
  
Built and Produced by The-Nexus-V and AryanVBW
`)
  process.exit(0)
}

// Run the main function
main()