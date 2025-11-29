#!/usr/bin/env node

/**
 * Test BlackHole Detection with New Logic
 * Tests the improved BlackHole detection methods
 */

const { BlackHoleManager } = require('../dist-electron/blackhole/BlackHoleManager.js');

async function testBlackHoleDetection() {
  console.log('🎯 Testing Improved BlackHole Detection\n' + '='.repeat(50));
  
  try {
    console.log('1️⃣ Creating BlackHole Manager instance...');
    const manager = BlackHoleManager.getInstance();
    
    console.log('2️⃣ Initializing BlackHole Manager...');
    await manager.initialize();
    
    console.log('3️⃣ Getting detected devices...');
    const devices = manager.getDevices();
    
    console.log('4️⃣ Getting best device...');
    const bestDevice = manager.getBestDevice();
    
    console.log('\n' + '='.repeat(50));
    console.log('📊 Detection Results');
    console.log('='.repeat(50));
    
    console.log(`Total devices detected: ${devices.length}`);
    
    if (devices.length > 0) {
      console.log('\n🎧 Detected Devices:');
      devices.forEach((device, index) => {
        console.log(`  ${index + 1}. ${device.name}`);
        console.log(`     ID: ${device.id}`);
        console.log(`     Channels: ${device.channels}`);
        console.log(`     Input: ${device.isInput ? '✅' : '❌'}`);
        console.log(`     Output: ${device.isOutput ? '✅' : '❌'}`);
        console.log(`     Available: ${device.isAvailable ? '✅' : '❌'}`);
        console.log('');
      });
      
      if (bestDevice) {
        console.log(`🏆 Best Device Selected: ${bestDevice.name} (ID: ${bestDevice.id})`);
        
        // Test audio capture with the best device
        console.log('\n5️⃣ Testing audio capture with best device...');
        await testAudioCapture(manager, bestDevice);
      }
      
    } else {
      console.log('❌ No BlackHole devices detected');
      console.log('\n💡 Troubleshooting suggestions:');
      console.log('   1. Verify BlackHole is installed: brew list blackhole-2ch');
      console.log('   2. Restart your Mac to refresh audio drivers');
      console.log('   3. Open Audio MIDI Setup and verify BlackHole is visible');
      console.log('   4. Run: sudo killall coreaudiod');
    }
    
  } catch (error) {
    console.error('❌ BlackHole detection test failed:', error);
  }
}

async function testAudioCapture(manager, device) {
  return new Promise((resolve) => {
    console.log(`🎤 Testing audio capture from: ${device.name}`);
    
    let dataReceived = false;
    let dataCount = 0;
    
    const timeout = setTimeout(() => {
      manager.stopSystemAudioCapture();
      if (dataReceived) {
        console.log(`✅ Audio capture successful! Received ${dataCount} data chunks`);
      } else {
        console.log('⚠️ No audio data received (this is normal if no audio is playing)');
      }
      resolve();
    }, 3000);
    
    manager.startSystemAudioCapture((audioData) => {
      dataReceived = true;
      dataCount++;
      if (dataCount === 1) {
        console.log(`📊 First audio data chunk: ${audioData.length} bytes`);
      }
    }, {
      sampleRate: 16000,
      channels: 1,
      format: 's16le'
    }).then(() => {
      console.log('📡 Audio capture started successfully');
    }).catch((error) => {
      console.error('❌ Audio capture failed:', error);
      clearTimeout(timeout);
      resolve();
    });
  });
}

// Run the test
testBlackHoleDetection().catch(console.error);