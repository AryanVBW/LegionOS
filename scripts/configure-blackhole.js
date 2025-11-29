#!/usr/bin/env node

/**
 * BlackHole Configuration Tool
 * Helps configure BlackHole for proper audio capture
 */

const { exec, spawn } = require('child_process');
const fs = require('fs');

class BlackHoleConfigurator {
  constructor() {
    this.configSteps = [];
  }

  async configureBlackHole() {
    console.log('🔧 BlackHole Configuration Tool\n' + '='.repeat(50));
    
    // Step 1: Verify installation
    await this.verifyInstallation();
    
    // Step 2: Check system audio configuration
    await this.checkSystemAudioConfig();
    
    // Step 3: Test different capture methods
    await this.testCaptureMethods();
    
    // Step 4: Provide configuration guidance
    this.provideConfigurationGuidance();
  }

  async verifyInstallation() {
    console.log('1️⃣ Verifying BlackHole Installation...');
    
    try {
      const result = await this.executeCommand('brew list blackhole-2ch');
      if (result.success) {
        console.log('✅ BlackHole 2ch installed via Homebrew');
        
        // Get version info
        const infoResult = await this.executeCommand('brew info blackhole-2ch');
        if (infoResult.success) {
          const versionMatch = infoResult.output.match(/blackhole-2ch:\\s*([\\d\\.]+)/);
          if (versionMatch) {
            console.log(`   Version: ${versionMatch[1]}`);
          }
        }
      } else {
        console.log('❌ BlackHole not installed via Homebrew');
        this.configSteps.push('Install BlackHole: brew install blackhole-2ch');
      }
    } catch (error) {
      console.log('⚠️ Error checking installation:', error.message);
    }
  }

  async checkSystemAudioConfig() {
    console.log('\n2️⃣ Checking System Audio Configuration...');
    
    try {
      // Check if BlackHole appears in system audio devices
      const audioDevicesResult = await this.executeCommand('system_profiler SPAudioDataType');
      if (audioDevicesResult.success) {
        const hasBlackHole = audioDevicesResult.output.toLowerCase().includes('blackhole');
        
        if (hasBlackHole) {
          console.log('✅ BlackHole detected in system audio devices');
          
          // Extract BlackHole info
          const lines = audioDevicesResult.output.split('\\n');
          let inBlackHoleSection = false;
          
          for (const line of lines) {
            if (line.toLowerCase().includes('blackhole')) {
              console.log(`   ${line.trim()}`);
              inBlackHoleSection = true;
            } else if (inBlackHoleSection && line.trim() && line.startsWith('    ')) {
              console.log(`   ${line.trim()}`);
            } else if (inBlackHoleSection && line.trim() && !line.startsWith('    ')) {
              break;
            }
          }
        } else {
          console.log('❌ BlackHole not detected in system audio devices');
          this.configSteps.push('Restart audio system: sudo killall coreaudiod');
          this.configSteps.push('Restart your Mac if the above doesn\'t work');
        }
      }
    } catch (error) {
      console.log('⚠️ Error checking system audio config:', error.message);
    }
  }

  async testCaptureMethods() {
    console.log('\n3️⃣ Testing Different Capture Methods...');
    
    const captureMethods = [
      {
        name: 'BlackHole 2ch (direct)',
        args: ['-f', 'avfoundation', '-i', ':BlackHole 2ch', '-t', '1', '-f', 'null', '-']
      },
      {
        name: 'BlackHole (short name)',
        args: ['-f', 'avfoundation', '-i', ':BlackHole', '-t', '1', '-f', 'null', '-']
      },
      {
        name: 'Device ID 0 (if BlackHole is first)',
        args: ['-f', 'avfoundation', '-i', ':0', '-t', '1', '-f', 'null', '-']
      },
      {
        name: 'Device ID 1 (if BlackHole is second)',
        args: ['-f', 'avfoundation', '-i', ':1', '-t', '1', '-f', 'null', '-']
      }
    ];
    
    const workingMethods = [];
    
    for (const method of captureMethods) {
      console.log(`\\n   Testing: ${method.name}`);
      
      try {
        const result = await this.testCaptureMethod(method.args);
        if (result.success) {
          console.log(`   ✅ ${method.name} works!`);
          workingMethods.push(method);
        } else {
          console.log(`   ❌ ${method.name} failed: ${result.error}`);
        }
      } catch (error) {
        console.log(`   ❌ ${method.name} error: ${error.message}`);
      }
    }
    
    if (workingMethods.length > 0) {
      console.log(`\\n🎉 Found ${workingMethods.length} working capture method(s):`);
      workingMethods.forEach((method, index) => {
        console.log(`   ${index + 1}. ${method.name}`);
      });
      
      // Test actual audio data capture with the first working method
      if (workingMethods.length > 0) {
        console.log(`\\n🎵 Testing audio data capture with: ${workingMethods[0].name}`);
        await this.testAudioDataCapture(workingMethods[0].args);
      }
    } else {
      console.log('\\n❌ No working capture methods found');
      this.configSteps.push('Configure Audio MIDI Setup multi-output device');
      this.configSteps.push('Set BlackHole as input device in your audio application');
    }
  }

  testCaptureMethod(args) {
    return new Promise((resolve) => {
      const ffmpeg = spawn('ffmpeg', [...args, '-v', 'error'], {
        stdio: ['ignore', 'ignore', 'pipe']
      });
      
      let stderr = '';
      ffmpeg.stderr.on('data', (data) => {
        stderr += data.toString();
      });
      
      ffmpeg.on('close', (code) => {
        const errorPatterns = [
          'Input/output error',
          'Audio device not found',
          'No such file or directory',
          'Device or resource busy'
        ];
        
        const hasError = errorPatterns.some(pattern => 
          stderr.toLowerCase().includes(pattern.toLowerCase())
        );
        
        resolve({
          success: !hasError && code !== 1,
          error: hasError ? stderr.split('\\n')[0] : null
        });
      });
      
      ffmpeg.on('error', (error) => {
        resolve({ success: false, error: error.message });
      });
      
      setTimeout(() => {
        ffmpeg.kill('SIGTERM');
        resolve({ success: false, error: 'Timeout' });
      }, 3000);
    });
  }

  testAudioDataCapture(args) {
    return new Promise((resolve) => {
      // Modify args to capture actual audio data
      const captureArgs = [...args];
      // Replace the last two args (-f null -) with audio output
      captureArgs[captureArgs.length - 2] = '-f';
      captureArgs[captureArgs.length - 1] = 's16le';
      captureArgs.push('-');
      
      const ffmpeg = spawn('ffmpeg', captureArgs, {
        stdio: ['ignore', 'pipe', 'pipe']
      });
      
      let audioDataReceived = false;
      let totalBytes = 0;
      let errorOutput = '';
      
      ffmpeg.stdout.on('data', (data) => {
        audioDataReceived = true;
        totalBytes += data.length;
      });
      
      ffmpeg.stderr.on('data', (data) => {
        errorOutput += data.toString();
      });
      
      ffmpeg.on('close', (code) => {
        if (audioDataReceived && totalBytes > 0) {
          console.log(`   ✅ Audio data capture successful!`);
          console.log(`   📊 Received ${totalBytes} bytes of audio data`);
          console.log(`   🎯 BlackHole is properly configured for audio capture`);
        } else {
          console.log(`   ⚠️ No audio data received`);
          console.log(`   💡 This is normal if no audio is playing through BlackHole`);
          console.log(`   🔊 Try playing audio and routing it through BlackHole`);
          
          if (errorOutput && !errorOutput.includes('Press [q] to stop')) {
            console.log(`   Error details: ${errorOutput.split('\\n')[0]}`);
          }
        }
        resolve();
      });
      
      ffmpeg.on('error', (error) => {
        console.log(`   ❌ Audio data capture error: ${error.message}`);
        resolve();
      });
    });
  }

  provideConfigurationGuidance() {
    console.log('\\n' + '='.repeat(50));
    console.log('📋 Configuration Guidance');
    console.log('='.repeat(50));
    
    if (this.configSteps.length > 0) {
      console.log('🔧 Recommended steps to complete BlackHole setup:');
      this.configSteps.forEach((step, index) => {
        console.log(`   ${index + 1}. ${step}`);
      });
    } else {
      console.log('✅ BlackHole appears to be properly configured!');
    }
    
    console.log('\\n🎵 To route audio through BlackHole:');
    console.log('   1. Open Audio MIDI Setup (Applications > Utilities)');
    console.log('   2. Create a Multi-Output Device');
    console.log('   3. Check both your speakers and BlackHole 2ch');
    console.log('   4. Set this Multi-Output Device as your default output');
    console.log('   5. Audio playing on your system will now be captured by BlackHole');
    
    console.log('\\n🔊 For your Nexus app:');
    console.log('   • Use "BlackHole 2ch" as the device name');
    console.log('   • If that doesn\'t work, try "BlackHole" or device ID numbers');
    console.log('   • Test with audio playing to verify capture works');
    
    console.log('\\n🐛 Troubleshooting:');
    console.log('   • Restart coreaudiod: sudo killall coreaudiod');
    console.log('   • Restart your Mac if issues persist');
    console.log('   • Check System Preferences > Sound for BlackHole devices');
    console.log('   • Verify BlackHole permissions in System Preferences > Security');
  }

  executeCommand(command, timeout = 10000) {
    return new Promise((resolve) => {
      exec(command, { timeout }, (error, stdout, stderr) => {
        resolve({
          success: !error,
          output: stdout + stderr,
          error: error
        });
      });
    });
  }
}

// Run the configurator
const configurator = new BlackHoleConfigurator();
configurator.configureBlackHole().catch(console.error);