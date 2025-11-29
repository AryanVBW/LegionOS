#!/usr/bin/env node

/**
 * Direct BlackHole Detection Test
 * Tests BlackHole access without the complex detection logic
 */

const { exec } = require('child_process');

console.log('🔍 Direct BlackHole Detection Test');
console.log('='.repeat(40));

// Test 1: Check if we can use BlackHole directly
console.log('1️⃣ Testing direct BlackHole access...');

exec('timeout 2s ffmpeg -f avfoundation -i ":BlackHole 2ch" -t 0.1 -f null - 2>&1', (error, stdout, stderr) => {
  const output = stdout + stderr;
  console.log('FFmpeg test output:', output.split('\n')[0]);
  
  if (!output.includes('Input/output error') && !output.includes('Audio device not found')) {
    console.log('✅ BlackHole 2ch is accessible!');
    
    // Test with ID format
    console.log('\n2️⃣ Getting available audio devices...');
    exec('ffmpeg -f avfoundation -list_devices true -i "" 2>&1', (error2, stdout2, stderr2) => {
      const deviceOutput = stdout2 + stderr2;
      console.log('📋 Available audio devices:');
      
      const lines = deviceOutput.split('\n');
      let inAudioSection = false;
      const audioDevices = [];
      
      for (const line of lines) {
        if (line.includes('AVFoundation audio devices:')) {
          inAudioSection = true;
          continue;
        }
        if (inAudioSection && line.includes('[') && line.includes(']')) {
          console.log('   ' + line.trim());
          audioDevices.push(line.trim());
        }
        if (line.includes('AVFoundation video devices:')) break;
      }
      
      // Check if any devices contain BlackHole
      const blackholeDevices = audioDevices.filter(device => 
        device.toLowerCase().includes('blackhole')
      );
      
      if (blackholeDevices.length > 0) {
        console.log('\n🎯 BlackHole devices found in device list:');
        blackholeDevices.forEach(device => console.log('   ✅ ' + device));
      } else {
        console.log('\n⚠️ No BlackHole devices in device list, but direct access works');
        console.log('💡 This means BlackHole is working but not showing in enumeration');
      }
      
      console.log('\n✨ Recommended device names to use:');
      console.log('   - "BlackHole 2ch" (direct name)');
      if (blackholeDevices.length > 0) {
        blackholeDevices.forEach(device => {
          const match = device.match(/\[(\d+)\]/);
          if (match) {
            console.log(`   - Device ID: ${match[1]}`);
          }
        });
      }
      
      console.log('\n🔧 For your BlackHoleManager, use these device names in the fallback list');
    });
  } else {
    console.log('❌ BlackHole 2ch not accessible');
    console.log('Error details:', output.split('\n').slice(0, 3).join('\n'));
    
    console.log('\n🔍 Let\'s check what devices are available...');
    exec('ffmpeg -f avfoundation -list_devices true -i "" 2>&1', (error3, stdout3, stderr3) => {
      const deviceOutput = stdout3 + stderr3;
      console.log('📋 Available audio devices:');
      
      const lines = deviceOutput.split('\n');
      let inAudioSection = false;
      
      for (const line of lines) {
        if (line.includes('AVFoundation audio devices:')) {
          inAudioSection = true;
          continue;
        }
        if (inAudioSection && line.includes('[') && line.includes(']')) {
          console.log('   ' + line.trim());
        }
        if (line.includes('AVFoundation video devices:')) break;
      }
      
      console.log('\n💡 BlackHole installation tips:');
      console.log('   1. brew install blackhole-2ch');
      console.log('   2. Restart your Mac');
      console.log('   3. Open Audio MIDI Setup to configure multi-output device');
    });
  }
});