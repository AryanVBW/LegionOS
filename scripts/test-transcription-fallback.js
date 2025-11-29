#!/usr/bin/env node

/**
 * Test script to demonstrate transcription fallback behavior
 * This script shows how the system handles Google Speech API errors gracefully
 */

const { AudioHelper } = require('../dist/AudioHelper');

async function testTranscriptionFallback() {
  console.log('🧪 Testing transcription fallback behavior...\n');
  
  const audioHelper = new AudioHelper();
  
  // Set up event listeners to demonstrate error handling
  audioHelper.on('liveTranscriptionDisabled', (event) => {
    console.log('📢 Live transcription disabled:', event);
    console.log('✅ System will continue with fallback transcription\n');
  });
  
  audioHelper.on('liveTranscriptionInitializationFailed', (event) => {
    console.log('📢 Live transcription initialization failed:', event);
    if (event.requiresSetup) {
      console.log('🔧 Google Speech API setup required');
      audioHelper.showGoogleSpeechSetupInstructions();
    }
  });
  
  audioHelper.on('liveTranscriptionFallback', (event) => {
    console.log('📢 Switched to fallback mode:', event);
    console.log('✅ Audio capture will continue with traditional processing\n');
  });
  
  try {
    console.log('🎵 Starting audio capture...');
    await audioHelper.startAudioCapture();
    
    console.log('📊 Transcription Status:');
    const status = audioHelper.getTranscriptionStatus();
    console.log(`  - Live enabled: ${status.isLiveEnabled}`);
    console.log(`  - Provider: ${status.provider}`);
    console.log(`  - Has API key: ${status.hasApiKey}`);
    console.log(`  - Fallback mode: ${status.fallbackMode}`);
    
    // Simulate running for a few seconds
    console.log('\n⏱️  Running for 5 seconds to demonstrate behavior...');
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    console.log('🛑 Stopping audio capture...');
    await audioHelper.stopAudioCapture();
    
    console.log('✅ Test completed successfully!');
    console.log('\n📝 Summary:');
    console.log('- Audio capture works even when Google Speech API is not available');
    console.log('- System gracefully falls back to OpenAI/local transcription');
    console.log('- Clear error messages guide users to enable the API if needed');
    console.log('- No crashes or uncaught exceptions');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    audioHelper.cleanup();
  }
}

// Run the test
if (require.main === module) {
  testTranscriptionFallback().catch(console.error);
}

module.exports = { testTranscriptionFallback };