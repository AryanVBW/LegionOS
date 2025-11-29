#!/usr/bin/env node
const fs = require('fs')
const path = require('path')

console.log('🔐 Nexus-V Code Signing Setup')
console.log('=============================\n')

const envPath = path.join(__dirname, '..', 'electron-builder.env')
let envContent = ''

try {
  envContent = fs.readFileSync(envPath, 'utf8')
} catch (error) {
  console.error('❌ electron-builder.env file not found')
  process.exit(1)
}

console.log('📋 Current Configuration Status:')
console.log('================================\n')

// Check Apple ID
const appleIdMatch = envContent.match(/APPLE_ID=(.+)/)
const appleId = appleIdMatch ? appleIdMatch[1] : 'NOT_SET'
console.log(`🍎 Apple ID: ${appleId}`)

// Check Apple Team ID
const teamIdMatch = envContent.match(/APPLE_TEAM_ID=(.+)/)
const teamId = teamIdMatch ? teamIdMatch[1] : 'NOT_SET'
console.log(`👥 Team ID: ${teamId}`)

// Check App-Specific Password
const passwordMatch = envContent.match(/APPLE_ID_PASSWORD=(.+)/)
const hasPassword = passwordMatch && passwordMatch[1] !== 'your-app-specific-password'
console.log(`🔑 App Password: ${hasPassword ? 'SET' : 'NEEDS_UPDATE'}`)

console.log('\n📝 Setup Instructions:')
console.log('======================\n')

if (teamId === 'REPLACE_WITH_YOUR_ACTUAL_TEAM_ID') {
  console.log('1. 🆔 Get your Apple Team ID:')
  console.log('   • Go to https://developer.apple.com/account')
  console.log('   • Sign in with your Apple ID')
  console.log('   • Find your Team ID (10 characters like ABC123DEFG)')
  console.log('   • Replace APPLE_TEAM_ID in electron-builder.env\n')
}

if (!hasPassword) {
  console.log('2. 🔐 Create App-Specific Password:')
  console.log('   • Go to https://appleid.apple.com')
  console.log('   • Sign in → Security → App-Specific Passwords')
  console.log('   • Generate password for "Nexus-V"')
  console.log('   • Replace APPLE_ID_PASSWORD in electron-builder.env\n')
}

console.log('3. 📜 Install Developer Certificate:')
console.log('   • Download "Developer ID Application" cert from Apple Developer')
console.log('   • Double-click to install in Keychain Access')
console.log('   • Ensure it appears in login keychain\n')

console.log('4. 🚀 Test Build:')
console.log('   npm run build:mac\n')

console.log('📱 For free development (no certificates needed):')
console.log('   npm run build:unsigned\n')

// Check if on macOS
if (process.platform !== 'darwin') {
  console.log('⚠️  You are not on macOS. Building signed macOS apps requires:')
  console.log('   • macOS machine (or macOS VM)')
  console.log('   • Xcode Command Line Tools')
  console.log('   • Access to Keychain with certificates\n')
}

console.log('🎯 Ready to distribute your app to macOS users!')