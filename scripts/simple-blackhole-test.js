#!/usr/bin/env node

/**
 * Simple BlackHole Test - Using the approach we know works
 * Tests BlackHole device detection with the "BlackHole 2ch" name
 */

const { spawn } = require('child_process');

class SimpleBlackHoleTest {
  async testBlackHoleAccess() {
    console.log('🎯 Simple BlackHole Access Test\n' + '='.repeat(40));
    
    const deviceNames = [
      'BlackHole 2ch',
      'BlackHole 16ch',
      'BlackHole',
      'Black Hole 2ch',
      'black hole 2ch'
    ];
    
    const workingDevices = [];
    
    for (const deviceName of deviceNames) {
      console.log(`\n🔍 Testing: "${deviceName}"`);
      
      try {
        const works = await this.testDevice(deviceName);
        if (works) {
          workingDevices.push(deviceName);
          console.log(`✅ "${deviceName}" works!`);
        } else {
          console.log(`❌ "${deviceName}" failed`);
        }
      } catch (error) {
        console.log(`❌ "${deviceName}" error: ${error.message}`);
      }
    }
    
    console.log('\n' + '='.repeat(40));
    console.log('📊 Test Results');
    console.log('='.repeat(40));
    
    if (workingDevices.length > 0) {
      console.log(`✅ Found ${workingDevices.length} working BlackHole device name(s):`);
      workingDevices.forEach((device, index) => {
        console.log(`   ${index + 1}. "${device}"`);
      });
      
      console.log('\n🎉 BlackHole is working! You can use any of these names in your app.');
      
      // Test audio capture with the first working device
      if (workingDevices.length > 0) {
        console.log(`\n🎤 Testing audio capture with: "${workingDevices[0]}"`);
        await this.testAudioCapture(workingDevices[0]);
      }
      
    } else {
      console.log('❌ No working BlackHole devices found');
      console.log('\n💡 Try these troubleshooting steps:');
      console.log('   1. brew install blackhole-2ch');
      console.log('   2. sudo killall coreaudiod');
      console.log('   3. Restart your Mac');
      console.log('   4. Check Audio MIDI Setup for BlackHole');
    }
  }
  
  testDevice(deviceName) {
    return new Promise((resolve) => {
      // Test with a very short audio capture
      const ffmpeg = spawn('ffmpeg', [
        '-f', 'avfoundation',
        '-i', `:${deviceName}`,
        '-t', '0.1',
        '-f', 'null',
        '-',
        '-v', 'quiet'
      ], { stdio: ['ignore', 'ignore', 'pipe'] });
      
      let stderr = '';
      ffmpeg.stderr.on('data', (data) => {
        stderr += data.toString();
      });
      
      ffmpeg.on('close', (code) => {
        // Check for specific error patterns
        const errorPatterns = [
          'Input/output error',
          'No such file or directory',
          'Audio device not found',
          'Device or resource busy'
        ];
        
        const hasError = errorPatterns.some(pattern => 
          stderr.toLowerCase().includes(pattern.toLowerCase())
        );
        
        resolve(!hasError);
      });
      
      ffmpeg.on('error', () => {
        resolve(false);
      });
      
      // Timeout after 3 seconds
      setTimeout(() => {
        ffmpeg.kill('SIGTERM');
        resolve(false);
      }, 3000);
    });
  }
  
  testAudioCapture(deviceName) {
    return new Promise((resolve) => {
      console.log(`📡 Starting 2-second audio capture test...`);
      
      const ffmpeg = spawn('ffmpeg', [
        '-f', 'avfoundation',
        '-i', `:${deviceName}`,
        '-t', '2',
        '-ar', '16000',
        '-ac', '1',
        '-f', 's16le',
        '-'
      ], { stdio: ['ignore', 'pipe', 'pipe'] });
      
      let dataReceived = false;
      let totalBytes = 0;
      
      ffmpeg.stdout.on('data', (data) => {
        dataReceived = true;
        totalBytes += data.length;
      });
      
      ffmpeg.stderr.on('data', (data) => {
        const errorMsg = data.toString();
        if (!errorMsg.includes('Press [q] to stop')) {
          console.log(`   stderr: ${errorMsg.trim()}`);
        }
      });
      
      ffmpeg.on('close', (code) => {
        if (dataReceived) {
          console.log(`✅ Audio capture successful!`);
          console.log(`   Received ${totalBytes} bytes of audio data`);
          console.log(`   Sample rate: 16000 Hz, Channels: 1, Format: 16-bit`);
        } else {
          console.log(`⚠️ No audio data received (this is normal if no sound is playing)`);
          console.log(`   Process exit code: ${code}`);
        }
        resolve();
      });
      
      ffmpeg.on('error', (error) => {
        console.log(`❌ Audio capture error: ${error.message}`);
        resolve();
      });
    });
  }
}

// Run the test
const test = new SimpleBlackHoleTest();
test.testBlackHoleAccess().catch(console.error);