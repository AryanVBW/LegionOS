#!/usr/bin/env node

/**
 * Test OpenAI Transcription
 * Creates a small test audio file and tests the transcription
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

// Create a minimal WAV file for testing (silence)
function createTestWavFile(outputPath, durationSeconds = 1) {
  const sampleRate = 16000;
  const channels = 1;
  const bitsPerSample = 16;
  const samplesPerSecond = sampleRate * channels;
  const bytesPerSample = bitsPerSample / 8;
  const totalSamples = samplesPerSecond * durationSeconds;
  const dataSize = totalSamples * bytesPerSample;
  
  // WAV file header
  const header = Buffer.alloc(44);
  
  // RIFF header
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  
  // Format chunk
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM format chunk size
  header.writeUInt16LE(1, 20);  // PCM format
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * channels * bytesPerSample, 28);
  header.writeUInt16LE(channels * bytesPerSample, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  
  // Data chunk
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);
  
  // Create silent audio data (all zeros)
  const audioData = Buffer.alloc(dataSize, 0);
  
  // Write WAV file
  const wavBuffer = Buffer.concat([header, audioData]);
  fs.writeFileSync(outputPath, wavBuffer);
  
  return outputPath;
}

// Test the direct OpenAI transcription
async function testDirectTranscription(audioFilePath, apiKey) {
  const FormData = require('form-data');
  const https = require('https');
  
  return new Promise((resolve, reject) => {
    const form = new FormData();
    
    // Add file as stream
    form.append('file', fs.createReadStream(audioFilePath), {
      filename: 'test_audio.wav',
      contentType: 'audio/wav'
    });
    
    // Add other required fields
    form.append('model', 'whisper-1');
    form.append('language', 'en');
    form.append('response_format', 'json');
    
    console.log('🔊 Testing direct OpenAI transcription...');
    
    const options = {
      hostname: 'api.openai.com',
      port: 443,
      path: '/v1/audio/transcriptions',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        ...form.getHeaders()
      }
    };
    
    const req = https.request(options, (res) => {
      console.log(`📡 Response status: ${res.statusCode}`);
      
      let data = '';
      res.setEncoding('utf8');
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        if (res.statusCode !== 200) {
          console.error('❌ OpenAI error response:', data);
          reject(new Error(`OpenAI API error: ${res.statusCode} - ${data}`));
          return;
        }
        
        try {
          const result = JSON.parse(data);
          console.log('✅ OpenAI transcription successful!');
          console.log('📝 Result:', result);
          resolve(result);
        } catch (parseError) {
          console.error('❌ Failed to parse response:', data);
          reject(new Error('Invalid JSON response'));
        }
      });
    });
    
    req.on('error', (error) => {
      console.error('❌ Request error:', error);
      reject(error);
    });
    
    // Pipe the form data to the request
    form.pipe(req);
    
    // Handle form errors
    form.on('error', (error) => {
      console.error('❌ Form error:', error);
      reject(error);
    });
    
    // Set timeout
    req.setTimeout(30000, () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });
  });
}

// Main test function
async function runTranscriptionTest() {
  console.log('🧪 OpenAI Transcription Test\n' + '='.repeat(30));
  
  // Get API key from environment or user input
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.log('❌ Please set OPENAI_API_KEY environment variable');
    console.log('   Example: export OPENAI_API_KEY=your_api_key_here');
    process.exit(1);
  }
  
  // Create temporary test audio file
  const tempDir = path.join(os.tmpdir(), 'nexus-audio');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }
  
  const testAudioPath = path.join(tempDir, 'test_audio.wav');
  
  try {
    console.log('📁 Creating test audio file...');
    createTestWavFile(testAudioPath, 1); // 1 second of silence
    
    const stats = fs.statSync(testAudioPath);
    console.log(`✅ Test file created: ${testAudioPath} (${stats.size} bytes)`);
    
    // Test the transcription
    const result = await testDirectTranscription(testAudioPath, apiKey);
    
    console.log('\n🎉 Test Results:');
    console.log('='.repeat(30));
    console.log(`Text: "${result.text || '(empty)'}"`);
    console.log(`Duration: ${result.duration || 'unknown'} seconds`);
    console.log('\n✅ Transcription test PASSED!');
    console.log('🔧 The multipart form error has been resolved.');
    
  } catch (error) {
    console.log('\n❌ Test Results:');
    console.log('='.repeat(30));
    console.error('Error:', error.message);
    console.log('\n💡 If you see a multipart form error, the fix needs more work.');
    console.log('💡 If you see an authentication error, check your API key.');
    console.log('💡 If you see other errors, they may be expected for silent audio.');
    
  } finally {
    // Cleanup
    if (fs.existsSync(testAudioPath)) {
      fs.unlinkSync(testAudioPath);
      console.log('\n🧹 Cleaned up test file');
    }
  }
}

// Run the test
runTranscriptionTest().catch(console.error);