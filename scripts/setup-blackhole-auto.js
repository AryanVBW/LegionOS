#!/usr/bin/env node

/**
 * BlackHole Auto-Setup Script
 * Attempts to automatically configure BlackHole for the user
 */

const { exec, spawn } = require('child_process');
const path = require('path');

console.log('🔧 BlackHole Auto-Setup Script\n');

// Check if running on macOS
if (process.platform !== 'darwin') {
  console.log('❌ This script only works on macOS');
  process.exit(1);
}

// Step 1: Install BlackHole if not present
async function installBlackHole() {
  return new Promise((resolve) => {
    console.log('1. Checking BlackHole installation...');
    exec('brew list blackhole-2ch', (error, stdout, stderr) => {
      if (error) {
        console.log('📦 Installing BlackHole via Homebrew...');
        const installProcess = spawn('brew', ['install', 'blackhole-2ch'], {
          stdio: 'inherit'
        });
        
        installProcess.on('close', (code) => {
          if (code === 0) {
            console.log('✅ BlackHole installed successfully');
            resolve(true);
          } else {
            console.log('❌ Failed to install BlackHole');
            resolve(false);
          }
        });
      } else {
        console.log('✅ BlackHole already installed');
        resolve(true);
      }
    });
  });
}

// Step 2: Check current audio setup
async function checkCurrentAudioSetup() {
  return new Promise((resolve) => {
    console.log('\n2. Checking current audio setup...');
    exec('system_profiler SPAudioDataType', (error, stdout, stderr) => {
      if (error) {
        console.log('❌ Could not check audio setup');
        resolve({ hasBlackHole: false, devices: [] });
        return;
      }

      const lines = stdout.split('\n');
      const devices = [];
      let hasBlackHole = false;
      
      let currentDevice = '';
      for (const line of lines) {
        const trimmed = line.trim();
        
        if (trimmed.includes(':') && !trimmed.includes('Input Channels') && 
            !trimmed.includes('Output Channels') && !trimmed.includes('Sample Rates')) {
          currentDevice = trimmed.split(':')[0].trim();
          devices.push(currentDevice);
          
          if (currentDevice.toLowerCase().includes('blackhole')) {
            hasBlackHole = true;
            console.log(`🔍 Found: ${currentDevice}`);
          }
        }
      }
      
      console.log(`📊 Total audio devices found: ${devices.length}`);
      console.log(`🕳️  BlackHole devices: ${hasBlackHole ? 'Found' : 'Not found'}`);
      
      resolve({ hasBlackHole, devices });
    });
  });
}

// Step 3: Create installation guide
function createSetupGuide() {
  console.log('\n3. 📋 MANUAL SETUP REQUIRED');
  console.log('='.repeat(50));
  console.log('BlackHole is installed but needs to be configured:');
  console.log('');
  console.log('🎛️  AUDIO MIDI SETUP STEPS:');
  console.log('1. Open "Audio MIDI Setup" from Applications/Utilities');
  console.log('2. Click the "+" button at bottom left');
  console.log('3. Select "Create Multi-Output Device"');
  console.log('4. Check the boxes for:');
  console.log('   ☑️  Your main speakers/headphones');
  console.log('   ☑️  BlackHole 2ch');
  console.log('5. Right-click the Multi-Output Device');
  console.log('6. Select "Use This Device For Sound Output"');
  console.log('7. Close Audio MIDI Setup');
  console.log('');
  console.log('🎵 SYSTEM PREFERENCES STEPS:');
  console.log('1. Open System Preferences > Sound');
  console.log('2. Go to Output tab');
  console.log('3. Select "Multi-Output Device"');
  console.log('4. Close System Preferences');
  console.log('');
  console.log('✅ VERIFICATION:');
  console.log('1. Play some audio');
  console.log('2. Run: node scripts/test-blackhole.js');
  console.log('3. You should see BlackHole devices detected');
  console.log('');
  console.log('🔗 Detailed guide: https://github.com/ExistentialAudio/BlackHole/wiki');
}

// Step 4: Try to open Audio MIDI Setup automatically
async function openAudioMIDISetup() {
  return new Promise((resolve) => {
    console.log('\n4. 🚀 Opening Audio MIDI Setup...');
    exec('open "/Applications/Utilities/Audio MIDI Setup.app"', (error, stdout, stderr) => {
      if (error) {
        console.log('❌ Could not open Audio MIDI Setup automatically');
        console.log('   Please open it manually from Applications/Utilities');
        resolve(false);
      } else {
        console.log('✅ Audio MIDI Setup opened');
        console.log('   Follow the setup guide above to configure BlackHole');
        resolve(true);
      }
    });
  });
}

// Step 5: Create a verification script
function createVerificationScript() {
  console.log('\n5. 📝 After setup, verify with:');
  console.log('   node scripts/test-blackhole.js');
  console.log('   npm run app:dev');
}

// Main execution
async function main() {
  console.log('BlackHole Auto-Setup for Nexus-V\n' + '='.repeat(40));
  
  // Install BlackHole
  const installed = await installBlackHole();
  if (!installed) {
    console.log('❌ Setup failed - could not install BlackHole');
    return;
  }
  
  // Check current setup
  const { hasBlackHole, devices } = await checkCurrentAudioSetup();
  
  if (hasBlackHole) {
    console.log('\n🎉 BlackHole is already configured!');
    console.log('✅ Setup complete - you can run the app now');
    return;
  }
  
  // Provide setup guide
  createSetupGuide();
  
  // Try to open Audio MIDI Setup
  await openAudioMIDISetup();
  
  // Create verification steps
  createVerificationScript();
  
  console.log('\n' + '='.repeat(50));
  console.log('⏳ Setup requires manual configuration');
  console.log('🔄 Run this script again after completing the steps above');
  console.log('📞 Need help? Check the BlackHole wiki or GitHub issues');
}

// Execute
main().catch(console.error);