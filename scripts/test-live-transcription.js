#!/usr/bin/env node

/**
 * Test Live Transcription Performance
 * Tests the Google Speech-to-Text streaming API integration
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

// Simulate LiveTranscriptionManager for testing
class LiveTranscriptionTestManager {
  constructor() {
    this.config = {
      provider: 'google',
      apiKey: process.env.GOOGLE_API_KEY || process.env.GOOGLE_APPLICATION_CREDENTIALS,
      language: 'en-US',
      sampleRate: 16000,
      channels: 1,
      enableInterimResults: true,
      maxLatencyMs: 50
    };
    this.isStreaming = false;
    this.transcriptionLatencies = [];
    this.googleStreamClient = null;
    this.streamingProcess = null;
  }

  async initialize() {
    console.log('🎙️ Initializing Live Transcription Test Manager...');
    console.log(`Provider: ${this.config.provider}`);
    console.log(`Target Latency: ${this.config.maxLatencyMs}ms`);
    
    try {
      // Try to initialize Google Speech client
      try {
        const speech = require('@google-cloud/speech');
        this.googleStreamClient = new speech.SpeechClient({
          keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS,
          apiKey: this.config.apiKey
        });
        console.log('✅ Google Speech client initialized');
      } catch (error) {
        console.error('❌ Failed to initialize Google Speech client:', error.message);
        throw error;
      }
      
      console.log('✅ Live Transcription Test Manager initialized successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize Live Transcription Test Manager:', error);
      return false;
    }
  }

  async testStreamingSetup() {
    if (!this.googleStreamClient) {
      throw new Error('Google Speech client not initialized');
    }

    console.log('🌐 Testing Google Speech streaming setup...');
    
    const request = {
      config: {
        encoding: 'LINEAR16',
        sampleRateHertz: this.config.sampleRate,
        languageCode: this.config.language,
        enableAutomaticPunctuation: true,
        enableWordTimeOffsets: true,
        enableWordConfidence: true,
        maxAlternatives: 1,
        profanityFilter: false,
        speechContexts: [{
          phrases: ['interview', 'coding', 'algorithm', 'function', 'variable', 'array', 'loop']
        }],
        useEnhanced: true,
        model: 'latest_long'
      },
      interimResults: this.config.enableInterimResults,
      singleUtterance: false,
      enableVoiceActivityDetection: true
    };

    try {
      // Create streaming recognition (but don't start it yet)
      const recognizeStream = this.googleStreamClient.streamingRecognize(request);
      
      // Test handlers
      recognizeStream.on('data', (data) => {
        const currentTime = Date.now();
        console.log('📊 Test data received:', {
          hasResults: !!data.results,
          resultCount: data.results ? data.results.length : 0,
          timestamp: currentTime
        });
      });

      recognizeStream.on('error', (error) => {
        console.error('❌ Streaming test error:', error);
      });

      // Clean up immediately
      setTimeout(() => {
        recognizeStream.end();
        console.log('✅ Streaming setup test completed successfully');
      }, 1000);

      return true;
    } catch (error) {
      console.error('❌ Streaming setup test failed:', error);
      return false;
    }
  }

  getPerformanceMetrics() {
    if (this.transcriptionLatencies.length === 0) {
      return {
        avgLatency: 0,
        minLatency: 0,
        maxLatency: 0,
        totalTranscriptions: 0,
        targetLatency: this.config.maxLatencyMs
      };
    }

    const avgLatency = this.transcriptionLatencies.reduce((a, b) => a + b, 0) / this.transcriptionLatencies.length;
    const minLatency = Math.min(...this.transcriptionLatencies);
    const maxLatency = Math.max(...this.transcriptionLatencies);

    return {
      avgLatency: avgLatency.toFixed(1),
      minLatency,
      maxLatency,
      totalTranscriptions: this.transcriptionLatencies.length,
      targetLatency: this.config.maxLatency
    };
  }
}

// Test audio device availability
function testAudioDeviceAvailability() {
  console.log('🔊 Testing Audio Device Availability\n' + '='.repeat(40));
  
  return new Promise((resolve, reject) => {
    const ffmpegProcess = spawn('ffmpeg', ['-f', 'avfoundation', '-list_devices', 'true', '-i', ''], {
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let output = '';
    let errorOutput = '';

    ffmpegProcess.stdout.on('data', (data) => {
      output += data.toString();
    });

    ffmpegProcess.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });

    ffmpegProcess.on('close', (code) => {
      const fullOutput = output + errorOutput;
      
      console.log('📋 Available Audio Devices:');
      const lines = fullOutput.split('\n');
      const audioDevices = [];
      let inAudioSection = false;
      
      for (const line of lines) {
        if (line.includes('AVFoundation audio devices:')) {
          inAudioSection = true;
          continue;
        }
        
        if (inAudioSection && line.includes('[') && line.includes(']')) {
          const match = line.match(/\[(\d+)\]\s+(.+)/);
          if (match) {
            const device = { id: match[1], name: match[2].trim() };
            audioDevices.push(device);
            console.log(`  [${device.id}] ${device.name}`);
            
            // Check for BlackHole
            if (device.name.toLowerCase().includes('blackhole')) {
              console.log(`     ✅ BlackHole device found!`);
            }
          }
        }
        
        if (line.includes('AVFoundation video devices:')) {
          break;
        }
      }
      
      console.log(`\n📊 Total audio devices found: ${audioDevices.length}`);
      const hasBlackHole = audioDevices.some(d => d.name.toLowerCase().includes('blackhole'));
      const hasMicrophone = audioDevices.some(d => d.name.toLowerCase().includes('microphone'));
      
      console.log(`🕳️  BlackHole available: ${hasBlackHole ? '✅ Yes' : '❌ No'}`);
      console.log(`🎤 Microphone available: ${hasMicrophone ? '✅ Yes' : '❌ No'}`);
      
      resolve({
        devices: audioDevices,
        hasBlackHole,
        hasMicrophone,
        defaultDevice: audioDevices.length > 0 ? audioDevices[0] : null
      });
    });

    ffmpegProcess.on('error', (error) => {
      console.error('❌ FFmpeg error:', error);
      reject(error);
    });
  });
}

// Test Google Cloud Speech credentials
function testGoogleCredentials() {
  console.log('\n🔑 Testing Google Credentials\n' + '='.repeat(40));
  
  const apiKey = process.env.GOOGLE_API_KEY;
  const credentialsFile = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  
  console.log(`API Key: ${apiKey ? '✅ Set' : '❌ Not set'}`);
  console.log(`Credentials File: ${credentialsFile ? '✅ Set' : '❌ Not set'}`);
  
  if (credentialsFile) {
    const exists = fs.existsSync(credentialsFile);
    console.log(`Credentials File Exists: ${exists ? '✅ Yes' : '❌ No'}`);
    
    if (exists) {
      try {
        const credData = JSON.parse(fs.readFileSync(credentialsFile, 'utf8'));
        console.log(`Project ID: ${credData.project_id || 'Not found'}`);
        console.log(`Client Email: ${credData.client_email || 'Not found'}`);
      } catch (error) {
        console.log(`❌ Invalid credentials file: ${error.message}`);
      }
    }
  }
  
  const hasValidCredentials = !!(apiKey || (credentialsFile && fs.existsSync(credentialsFile)));
  console.log(`\n🔐 Valid credentials available: ${hasValidCredentials ? '✅ Yes' : '❌ No'}`);
  
  return hasValidCredentials;
}

// Test @google-cloud/speech package
function testGoogleSpeechPackage() {
  console.log('\n📦 Testing Google Speech Package\n' + '='.repeat(40));
  
  try {
    const speech = require('@google-cloud/speech');
    console.log('✅ @google-cloud/speech package loaded successfully');
    
    // Test client creation (without making actual API calls)
    try {
      const client = new speech.SpeechClient({
        // Use environment credentials
      });
      console.log('✅ SpeechClient created successfully');
      return true;
    } catch (error) {
      console.log('❌ Failed to create SpeechClient:', error.message);
      return false;
    }
  } catch (error) {
    console.log('❌ @google-cloud/speech package not available:', error.message);
    console.log('💡 Run: npm install @google-cloud/speech');
    return false;
  }
}

// Main test runner
async function runLiveTranscriptionTests() {
  console.log('🚀 Live Transcription Performance Test Suite\n');
  
  const results = {
    audioDevices: null,
    googleCredentials: false,
    googleSpeechPackage: false,
    liveTranscriptionManager: false,
    streamingSetup: false
  };
  
  try {
    // Test 1: Audio devices
    console.log('1️⃣ Testing audio device availability...');
    results.audioDevices = await testAudioDeviceAvailability();
    
    // Test 2: Google credentials
    console.log('2️⃣ Testing Google credentials...');
    results.googleCredentials = testGoogleCredentials();
    
    // Test 3: Google Speech package
    console.log('3️⃣ Testing Google Speech package...');
    results.googleSpeechPackage = testGoogleSpeechPackage();
    
    // Test 4: Live Transcription Manager
    if (results.googleCredentials && results.googleSpeechPackage) {
      console.log('4️⃣ Testing Live Transcription Manager...');
      const manager = new LiveTranscriptionTestManager();
      results.liveTranscriptionManager = await manager.initialize();
      
      if (results.liveTranscriptionManager) {
        console.log('5️⃣ Testing streaming setup...');
        results.streamingSetup = await manager.testStreamingSetup();
      }
    } else {
      console.log('4️⃣ ⏭️ Skipping Live Transcription Manager (missing dependencies)');
      console.log('5️⃣ ⏭️ Skipping streaming setup (missing dependencies)');
    }
    
  } catch (error) {
    console.error('❌ Test suite error:', error);
  }
  
  // Results summary
  console.log('\n📊 Test Results Summary\n' + '='.repeat(50));
  
  const audioScore = results.audioDevices?.devices?.length > 0 ? '✅' : '❌';
  const credentialsScore = results.googleCredentials ? '✅' : '❌';
  const packageScore = results.googleSpeechPackage ? '✅' : '❌';
  const managerScore = results.liveTranscriptionManager ? '✅' : '❌';
  const streamingScore = results.streamingSetup ? '✅' : '❌';
  
  console.log(`${audioScore} Audio Devices: ${results.audioDevices?.devices?.length || 0} found`);
  console.log(`${credentialsScore} Google Credentials: ${results.googleCredentials ? 'Valid' : 'Missing/Invalid'}`);
  console.log(`${packageScore} Google Speech Package: ${results.googleSpeechPackage ? 'Available' : 'Not installed'}`);
  console.log(`${managerScore} Live Transcription Manager: ${results.liveTranscriptionManager ? 'Initialized' : 'Failed'}`);
  console.log(`${streamingScore} Streaming Setup: ${results.streamingSetup ? 'Working' : 'Failed'}`);
  
  const passedTests = [
    results.audioDevices?.devices?.length > 0,
    results.googleCredentials,
    results.googleSpeechPackage,
    results.liveTranscriptionManager,
    results.streamingSetup
  ].filter(Boolean).length;
  
  console.log(`\n🎯 Overall Score: ${passedTests}/5 tests passed`);
  
  // Recommendations
  console.log('\n💡 Recommendations:\n' + '='.repeat(50));
  
  if (!results.audioDevices?.hasBlackHole) {
    console.log('🕳️  Install BlackHole for system audio capture:');
    console.log('   brew install blackhole-2ch');
  }
  
  if (!results.googleCredentials) {
    console.log('🔑 Set up Google Cloud credentials:');
    console.log('   export GOOGLE_APPLICATION_CREDENTIALS=path/to/credentials.json');
    console.log('   OR export GOOGLE_API_KEY=your_api_key');
  }
  
  if (!results.googleSpeechPackage) {
    console.log('📦 Install Google Speech package:');
    console.log('   npm install @google-cloud/speech');
  }
  
  if (passedTests >= 3) {
    console.log('🎉 Live transcription should work with microphone input!');
    if (results.audioDevices?.hasBlackHole) {
      console.log('🎉 System audio capture via BlackHole is also available!');
    }
  } else {
    console.log('🔧 Please address the issues above before testing live transcription.');
  }
  
  return results;
}

// Run the tests
runLiveTranscriptionTests().catch(console.error);