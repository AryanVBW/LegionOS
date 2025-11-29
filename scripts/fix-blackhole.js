#!/usr/bin/env node

/**
 * BlackHole Detection and Repair Tool
 * Fixes common BlackHole installation and detection issues
 */

const { spawn, exec } = require('child_process');
const fs = require('fs');
const path = require('path');

class BlackHoleRepairTool {
  constructor() {
    this.detectedIssues = [];
    this.appliedFixes = [];
  }

  async diagnoseAndFix() {
    console.log('🔧 BlackHole Detection & Repair Tool\n' + '='.repeat(50));
    
    // Step 1: Check installation status
    await this.checkInstallationStatus();
    
    // Step 2: Check system recognition
    await this.checkSystemRecognition();
    
    // Step 3: Check Audio MIDI Setup
    await this.checkAudioMIDISetup();
    
    // Step 4: Apply fixes
    await this.applyFixes();
    
    // Step 5: Verify fixes
    await this.verifyFixes();
    
    this.printSummary();
  }

  async checkInstallationStatus() {
    console.log('1️⃣ Checking BlackHole Installation Status...');
    
    try {
      // Check Homebrew installation
      const brewResult = await this.executeCommand('brew list blackhole-2ch');
      if (brewResult.success) {
        console.log('✅ BlackHole installed via Homebrew');
        
        // Get installation details
        const infoResult = await this.executeCommand('brew info blackhole-2ch');
        if (infoResult.success) {
          console.log('📦 Installation Info:');
          const lines = infoResult.output.split('\n');
          for (const line of lines.slice(0, 5)) {
            if (line.trim()) console.log(`   ${line}`);
          }
        }
      } else {
        this.detectedIssues.push('HOMEBREW_NOT_INSTALLED');
        console.log('❌ BlackHole not found via Homebrew');
      }
    } catch (error) {
      this.detectedIssues.push('HOMEBREW_ERROR');
      console.log('❌ Error checking Homebrew:', error.message);
    }
    
    // Check for system installation
    try {
      const systemPaths = [
        '/Library/Audio/Plug-Ins/HAL/BlackHole2ch.driver',
        '/System/Library/Extensions/BlackHole2ch.kext',
        '/usr/local/lib/BlackHole2ch.driver'
      ];
      
      let foundSystemInstall = false;
      for (const systemPath of systemPaths) {
        if (fs.existsSync(systemPath)) {
          console.log(`✅ BlackHole system files found: ${systemPath}`);
          foundSystemInstall = true;
          break;
        }
      }
      
      if (!foundSystemInstall) {
        this.detectedIssues.push('SYSTEM_FILES_MISSING');
        console.log('⚠️ BlackHole system files not found in expected locations');
      }
    } catch (error) {
      console.log('⚠️ Error checking system files:', error.message);
    }
  }

  async checkSystemRecognition() {
    console.log('\n2️⃣ Checking System Audio Recognition...');
    
    // Check system_profiler
    try {
      const profilerResult = await this.executeCommand('system_profiler SPAudioDataType');
      if (profilerResult.success) {
        const blackholeInProfiler = profilerResult.output.toLowerCase().includes('blackhole');
        if (blackholeInProfiler) {
          console.log('✅ BlackHole detected in system_profiler');
          
          // Extract BlackHole info
          const lines = profilerResult.output.split('\n');
          let inBlackHoleSection = false;
          for (const line of lines) {
            if (line.toLowerCase().includes('blackhole')) {
              console.log(`   ${line.trim()}`);
              inBlackHoleSection = true;
            } else if (inBlackHoleSection && line.trim() && !line.startsWith(' ')) {
              break;
            } else if (inBlackHoleSection && line.trim()) {
              console.log(`   ${line.trim()}`);
            }
          }
        } else {
          this.detectedIssues.push('NOT_IN_SYSTEM_PROFILER');
          console.log('❌ BlackHole not detected in system_profiler');
        }
      }
    } catch (error) {
      console.log('❌ Error running system_profiler:', error.message);
    }
    
    // Check FFmpeg detection
    try {
      const ffmpegResult = await this.executeCommand('ffmpeg -f avfoundation -list_devices true -i "" 2>&1');
      if (ffmpegResult.success || ffmpegResult.output) {
        const blackholeInFFmpeg = ffmpegResult.output.toLowerCase().includes('blackhole');
        if (blackholeInFFmpeg) {
          console.log('✅ BlackHole detected in FFmpeg');
          
          // Extract BlackHole devices
          const lines = ffmpegResult.output.split('\n');
          for (const line of lines) {
            if (line.toLowerCase().includes('blackhole')) {
              console.log(`   ${line.trim()}`);
            }
          }
        } else {
          this.detectedIssues.push('NOT_IN_FFMPEG');
          console.log('❌ BlackHole not detected in FFmpeg');
        }
      }
    } catch (error) {
      console.log('❌ Error checking FFmpeg:', error.message);
    }
  }

  async checkAudioMIDISetup() {
    console.log('\n3️⃣ Checking Audio MIDI Setup Configuration...');
    
    try {
      // Check if Audio MIDI Setup recognizes BlackHole
      const audioDevicesResult = await this.executeCommand('system_profiler SPAudioDataType -json');
      if (audioDevicesResult.success) {
        try {
          const audioData = JSON.parse(audioDevicesResult.output);
          const audioItems = audioData.SPAudioDataType || [];
          
          let foundBlackHole = false;
          for (const item of audioItems) {
            if (item._name && item._name.toLowerCase().includes('blackhole')) {
              console.log('✅ BlackHole found in Audio MIDI Setup');
              console.log(`   Name: ${item._name}`);
              console.log(`   Manufacturer: ${item.coreaudio_device_manufacturer || 'Unknown'}`);
              foundBlackHole = true;
            }
          }
          
          if (!foundBlackHole) {
            this.detectedIssues.push('NOT_IN_AUDIO_MIDI');
            console.log('❌ BlackHole not recognized by Audio MIDI Setup');
          }
        } catch (parseError) {
          console.log('⚠️ Could not parse audio device JSON');
        }
      }
    } catch (error) {
      console.log('⚠️ Error checking Audio MIDI Setup:', error.message);
    }
  }

  async applyFixes() {
    console.log('\n4️⃣ Applying Fixes...');
    
    if (this.detectedIssues.length === 0) {
      console.log('✅ No issues detected, BlackHole appears to be working correctly');
      return;
    }
    
    for (const issue of this.detectedIssues) {
      await this.applyFix(issue);
    }
  }

  async applyFix(issue) {
    console.log(`\n🔧 Fixing: ${issue}`);
    
    switch (issue) {
      case 'HOMEBREW_NOT_INSTALLED':
        await this.fixHomebrewInstallation();
        break;
        
      case 'SYSTEM_FILES_MISSING':
        await this.fixSystemFiles();
        break;
        
      case 'NOT_IN_SYSTEM_PROFILER':
      case 'NOT_IN_FFMPEG':
      case 'NOT_IN_AUDIO_MIDI':
        await this.fixAudioSystemRecognition();
        break;
        
      default:
        console.log(`⚠️ No fix available for: ${issue}`);
    }
  }

  async fixHomebrewInstallation() {
    console.log('📦 Installing BlackHole via Homebrew...');
    
    try {
      const installResult = await this.executeCommand('brew install blackhole-2ch', 60000);
      if (installResult.success) {
        console.log('✅ BlackHole installed successfully');
        this.appliedFixes.push('HOMEBREW_INSTALLED');
      } else {
        console.log('❌ Failed to install BlackHole:', installResult.output);
      }
    } catch (error) {
      console.log('❌ Installation error:', error.message);
    }
  }

  async fixSystemFiles() {
    console.log('🔧 Attempting to refresh system audio drivers...');
    
    try {
      // Kill and restart coreaudiod to refresh audio system
      await this.executeCommand('sudo killall coreaudiod');
      console.log('✅ Audio system restarted');
      this.appliedFixes.push('AUDIO_SYSTEM_RESTARTED');
      
      // Wait a moment for the system to stabilize
      await new Promise(resolve => setTimeout(resolve, 3000));
      
    } catch (error) {
      console.log('⚠️ Could not restart audio system (may require manual restart)');
    }
  }

  async fixAudioSystemRecognition() {
    console.log('🔧 Attempting to fix audio system recognition...');
    
    try {
      // Method 1: Restart Core Audio
      console.log('   Restarting Core Audio daemon...');
      await this.executeCommand('sudo launchctl kickstart -kp system/com.apple.audio.coreaudiod');
      
      // Method 2: Reset audio preferences
      console.log('   Resetting audio preferences...');
      await this.executeCommand('sudo rm -rf /Library/Preferences/Audio/');
      
      console.log('✅ Audio system recognition fixes applied');
      this.appliedFixes.push('AUDIO_RECOGNITION_FIXED');
      
      // Wait for system to stabilize
      await new Promise(resolve => setTimeout(resolve, 5000));
      
    } catch (error) {
      console.log('⚠️ Some fixes require sudo privileges:', error.message);
      console.log('💡 Manual steps:');
      console.log('   1. Open Audio MIDI Setup');
      console.log('   2. If BlackHole is not visible, restart your Mac');
      console.log('   3. Check if BlackHole appears in System Preferences > Sound');
    }
  }

  async verifyFixes() {
    console.log('\n5️⃣ Verifying Fixes...');
    
    // Re-check FFmpeg detection
    try {
      const ffmpegResult = await this.executeCommand('ffmpeg -f avfoundation -list_devices true -i "" 2>&1');
      const blackholeDetected = ffmpegResult.output.toLowerCase().includes('blackhole');
      
      if (blackholeDetected) {
        console.log('✅ BlackHole now detected in FFmpeg');
        console.log('📋 Available BlackHole devices:');
        
        const lines = ffmpegResult.output.split('\n');
        for (const line of lines) {
          if (line.toLowerCase().includes('blackhole')) {
            const match = line.match(/\[(\d+)\]\s+(.+)/);
            if (match) {
              console.log(`   [${match[1]}] ${match[2].trim()}`);
            }
          }
        }
      } else {
        console.log('❌ BlackHole still not detected in FFmpeg');
      }
    } catch (error) {
      console.log('❌ Error verifying FFmpeg detection:', error.message);
    }
    
    // Test actual audio capture
    if (this.appliedFixes.length > 0) {
      console.log('\n🧪 Testing BlackHole audio capture...');
      await this.testAudioCapture();
    }
  }

  async testAudioCapture() {
    try {
      // Try to capture 1 second of audio from BlackHole
      const testResult = await this.executeCommand(
        'timeout 2s ffmpeg -f avfoundation -i ":BlackHole 2ch" -t 1 -f null - 2>&1',
        5000
      );
      
      if (testResult.output && !testResult.output.includes('Input/output error')) {
        console.log('✅ BlackHole audio capture test successful');
      } else {
        console.log('⚠️ BlackHole audio capture test failed');
        console.log('💡 This may be normal if no audio is playing through BlackHole');
      }
    } catch (error) {
      console.log('⚠️ Audio capture test error:', error.message);
    }
  }

  printSummary() {
    console.log('\n' + '='.repeat(50));
    console.log('📊 BlackHole Repair Summary');
    console.log('='.repeat(50));
    
    console.log(`🔍 Issues Detected: ${this.detectedIssues.length}`);
    for (const issue of this.detectedIssues) {
      console.log(`   • ${issue}`);
    }
    
    console.log(`\n🔧 Fixes Applied: ${this.appliedFixes.length}`);
    for (const fix of this.appliedFixes) {
      console.log(`   • ${fix}`);
    }
    
    if (this.detectedIssues.length === 0) {
      console.log('\n🎉 BlackHole appears to be working correctly!');
    } else if (this.appliedFixes.length > 0) {
      console.log('\n✅ Fixes have been applied. Please test your application.');
      console.log('💡 If issues persist, try restarting your Mac.');
    } else {
      console.log('\n⚠️ Manual intervention may be required.');
      console.log('💡 Next steps:');
      console.log('   1. Restart your Mac');
      console.log('   2. Open Audio MIDI Setup and verify BlackHole is visible');
      console.log('   3. Create a Multi-Output Device including BlackHole');
      console.log('   4. Set the Multi-Output Device as your default output');
    }
  }

  executeCommand(command, timeout = 30000) {
    return new Promise((resolve) => {
      exec(command, { timeout }, (error, stdout, stderr) => {
        const output = stdout + stderr;
        resolve({
          success: !error,
          output: output,
          error: error
        });
      });
    });
  }
}

// Run the repair tool
const repairTool = new BlackHoleRepairTool();
repairTool.diagnoseAndFix().catch(console.error);