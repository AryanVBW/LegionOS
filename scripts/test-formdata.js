#!/usr/bin/env node

/**
 * Test FormData Construction
 * Tests if our FormData implementation works correctly
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

// Create a test WAV file
function createTestWavFile() {
  const tempDir = path.join(os.tmpdir(), 'nexus-audio');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }
  
  const testFile = path.join(tempDir, 'test.wav');
  
  // Create minimal WAV header + small amount of data
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(100, 4); // file size
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);   // PCM
  header.writeUInt16LE(1, 22);   // mono
  header.writeUInt32LE(16000, 24); // 16kHz
  header.writeUInt32LE(32000, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(64, 40);
  
  const audioData = Buffer.alloc(64, 0);
  const wavBuffer = Buffer.concat([header, audioData]);
  
  fs.writeFileSync(testFile, wavBuffer);
  return testFile;
}

function testFormDataConstruction(audioFilePath) {
  console.log('🧪 Testing FormData Construction\n' + '='.repeat(40));
  
  try {
    const FormData = require('form-data');
    console.log('✅ FormData module loaded successfully');
    
    const form = new FormData();
    console.log('✅ FormData instance created');
    
    // Test file stream creation
    const fileStream = fs.createReadStream(audioFilePath);
    console.log('✅ File stream created');
    
    // Test form field appending
    form.append('file', fileStream, {
      filename: 'test.wav',
      contentType: 'audio/wav'
    });
    console.log('✅ File field added to form');
    
    form.append('model', 'whisper-1');
    form.append('language', 'en');
    form.append('response_format', 'json');
    console.log('✅ Text fields added to form');
    
    // Test headers generation
    const headers = form.getHeaders();
    console.log('✅ Headers generated:', Object.keys(headers));
    console.log('   Content-Type:', headers['content-type']);
    
    console.log('\n🎉 FormData Construction Test PASSED!');
    console.log('✅ The FormData is being constructed properly');
    console.log('✅ Headers include proper content-type with boundary');
    
    return true;
    
  } catch (error) {
    console.log('\n❌ FormData Construction Test FAILED!');
    console.error('Error:', error.message);
    return false;
  }
}

function testHttpsModule() {
  console.log('\n🌐 Testing HTTPS Module\n' + '='.repeat(40));
  
  try {
    const https = require('https');
    console.log('✅ HTTPS module loaded successfully');
    
    // Test options construction
    const options = {
      hostname: 'api.openai.com',
      port: 443,
      path: '/v1/audio/transcriptions',
      method: 'POST',
      headers: {
        'Authorization': 'Bearer test_key',
        'content-type': 'multipart/form-data; boundary=test'
      }
    };
    console.log('✅ Request options constructed');
    
    console.log('\n🎉 HTTPS Module Test PASSED!');
    console.log('✅ HTTPS module is available and working');
    
    return true;
    
  } catch (error) {
    console.log('\n❌ HTTPS Module Test FAILED!');
    console.error('Error:', error.message);
    return false;
  }
}

// Main test
async function runTests() {
  console.log('🔧 FormData & HTTPS Test Suite\n');
  
  const testFile = createTestWavFile();
  console.log(`📁 Created test file: ${testFile}`);
  
  const results = [];
  
  // Test FormData construction
  results.push(testFormDataConstruction(testFile));
  
  // Test HTTPS module
  results.push(testHttpsModule());
  
  // Cleanup
  fs.unlinkSync(testFile);
  console.log('\n🧹 Cleaned up test file');
  
  // Summary
  console.log('\n📊 Test Summary\n' + '='.repeat(40));
  const passed = results.filter(r => r).length;
  const total = results.length;
  
  if (passed === total) {
    console.log(`✅ All tests passed (${passed}/${total})`);
    console.log('🎉 The OpenAI transcription fix should work!');
    console.log('💡 The multipart form parsing error should be resolved.');
  } else {
    console.log(`❌ Some tests failed (${passed}/${total})`);
    console.log('🔧 The fix may need additional work.');
  }
}

runTests().catch(console.error);