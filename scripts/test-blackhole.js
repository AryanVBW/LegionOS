#!/usr/bin/env node

/**
 * BlackHole Test Script
 * Tests if BlackHole is properly installed and configured
 */

const { exec, spawn } = require('child_process');
const fs = require('fs');

console.log('🔍 Testing BlackHole Installation...\n');

// Test 1: Check if BlackHole is installed via Homebrew
function testBrewInstallation() {
  return new Promise((resolve) => {
    console.log('1. Checking Homebrew installation...');
    exec('brew list blackhole-2ch', (error, stdout, stderr) => {
      if (error) {
        console.log('❌ BlackHole not found via Homebrew');
        console.log('   Run: brew install blackhole-2ch');
        resolve(false);
      } else {
        console.log('✅ BlackHole found via Homebrew');
        resolve(true);
      }
    });
  });
}

// Test 2: Check system_profiler for BlackHole devices
function testSystemProfiler() {
  return new Promise((resolve) => {
    console.log('\n2. Checking system_profiler for BlackHole devices...');
    exec('system_profiler SPAudioDataType', (error, stdout, stderr) => {
      if (error) {
        console.log('❌ system_profiler failed:', error.message);
        resolve([]);
        return;
      }

      const lines = stdout.split('\n');
      const blackHoleDevices = [];
      
      for (const line of lines) {
        if (line.toLowerCase().includes('blackhole')) {
          blackHoleDevices.push(line.trim());
        }
      }

      if (blackHoleDevices.length > 0) {
        console.log('✅ BlackHole devices found in system_profiler:');
        blackHoleDevices.forEach(device => console.log(`   ${device}`));
      } else {
        console.log('❌ No BlackHole devices found in system_profiler');
      }
      
      resolve(blackHoleDevices);
    });
  });
}

// Test 3: Check FFmpeg device listing
function testFFmpegDevices() {
  return new Promise((resolve) => {
    console.log('\n3. Checking FFmpeg device listing...');
    exec('ffmpeg -f avfoundation -list_devices true -i "" 2>&1', (error, stdout, stderr) => {
      const output = stderr || stdout;
      const lines = output.split('\n');
      const blackHoleDevices = [];
      
      let inAudioDevices = false;
      for (const line of lines) {
        if (line.includes('AVFoundation audio devices:')) {
          inAudioDevices = true;
          continue;
        }
        
        if (inAudioDevices && line.includes('BlackHole')) {
          const match = line.match(/\[(\d+)\]\s+(.+)/);
          if (match) {
            blackHoleDevices.push({
              id: match[1],
              name: match[2].trim()
            });
          }
        }
        
        if (line.includes('AVFoundation video devices:')) {
          break;
        }
      }

      if (blackHoleDevices.length > 0) {
        console.log('✅ BlackHole devices found in FFmpeg:');
        blackHoleDevices.forEach(device => 
          console.log(`   [${device.id}] ${device.name}`)
        );
      } else {
        console.log('❌ No BlackHole devices found in FFmpeg');
      }
      
      resolve(blackHoleDevices);
    });
  });
}

// Test 4: Test device accessibility
function testDeviceAccess(deviceName) {
  return new Promise((resolve) => {
    console.log(`\n4. Testing device access: ${deviceName}...`);
    
    const testProcess = spawn('ffmpeg', [
      '-f', 'avfoundation',
      '-i', `:${deviceName}`,
      '-t', '0.1',
      '-f', 'null',
      '-',
      '-v', 'error'
    ], { stdio: ['ignore', 'ignore', 'pipe'] });

    let stderr = '';
    testProcess.stderr?.on('data', (data) => {
      stderr += data.toString();
    });

    testProcess.on('close', (code) => {
      if (stderr.includes('Input/output error') || 
          stderr.includes('No such file or directory') ||
          stderr.includes('Audio device not found')) {
        console.log(`❌ Device ${deviceName} not accessible`);
        console.log(`   Error: ${stderr.trim()}`);
        resolve(false);
      } else {
        console.log(`✅ Device ${deviceName} is accessible`);
        resolve(true);
      }
    });

    // Timeout after 3 seconds
    setTimeout(() => {
      testProcess.kill('SIGTERM');
      console.log(`⏱️ Device test timed out for ${deviceName}`);
      resolve(false);
    }, 3000);
  });
}

// Run all tests
async function runTests() {
  console.log('BlackHole Installation Test\n' + '='.repeat(30));
  
  const brewInstalled = await testBrewInstallation();
  const systemProfilerDevices = await testSystemProfiler();
  const ffmpegDevices = await testFFmpegDevices();
  
  // Test common device names
  const commonNames = ['BlackHole 2ch', 'BlackHole 16ch', 'BlackHole'];
  let accessibleDevices = [];
  
  for (const name of commonNames) {
    const accessible = await testDeviceAccess(name);
    if (accessible) {
      accessibleDevices.push(name);
    }
  }
  
  // Summary
  console.log('\n' + '='.repeat(50));
  console.log('📊 SUMMARY');
  console.log('='.repeat(50));
  console.log(`Homebrew Installation: ${brewInstalled ? '✅ Yes' : '❌ No'}`);
  console.log(`System Profiler Devices: ${systemProfilerDevices.length}`);
  console.log(`FFmpeg Devices: ${ffmpegDevices.length}`);
  console.log(`Accessible Devices: ${accessibleDevices.length}`);
  
  if (accessibleDevices.length > 0) {
    console.log('\n🎉 BlackHole is properly configured!');
    console.log('Accessible devices:', accessibleDevices.join(', '));
  } else {
    console.log('\n⚠️  BlackHole needs configuration:');
    console.log('1. Install: brew install blackhole-2ch');
    console.log('2. Open Audio MIDI Setup');
    console.log('3. Create a Multi-Output Device');
    console.log('4. Include your speakers + BlackHole 2ch');
    console.log('5. Set as default output device');
    console.log('6. Restart audio applications');
  }
  
  console.log('\n🔗 For help: https://github.com/ExistentialAudio/BlackHole/wiki');
}

// Execute tests
runTests().catch(console.error);