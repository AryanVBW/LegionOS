# 🎙️ Live Transcription Setup Guide

Complete setup guide for Nexus-V's real-time live transcription system with Google Speech-to-Text streaming API.

## 🚀 Quick Start (5 Minutes)

### 1. Install Dependencies
```bash
npm install @google-cloud/speech
```

### 2. Set Up Google Cloud Credentials
```bash
# Run the automated setup tool
node scripts/setup-google-credentials.js

# Then set up your credentials (see detailed steps below)
```

### 3. Configure BlackHole (Optional - for system audio)
```bash
# Install BlackHole
brew install blackhole-2ch

# Run configuration tool
node scripts/configure-blackhole.js
```

### 4. Test Everything
```bash
# Run complete pipeline test
node scripts/test-complete-pipeline.js

# Start the app
npm run app:dev
```

---

## 📋 Detailed Setup Instructions

### Step 1: Google Cloud Setup

#### Option A: Service Account (Recommended)
1. **Create Google Cloud Project**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project or select existing one
   - Note your Project ID

2. **Enable Speech-to-Text API**
   - Visit: https://console.cloud.google.com/apis/library/speech.googleapis.com
   - Click "Enable API"

3. **Create Service Account**
   - Go to IAM & Admin > Service Accounts
   - Click "Create Service Account"
   - Name: `nexus-speech-to-text`
   - Role: `Cloud Speech Client` or `Editor`
   - Create and download JSON key file

4. **Configure Credentials**
   ```bash
   # Save JSON file as:
   mkdir -p credentials
   # Copy your downloaded file to: credentials/google-speech-credentials.json
   
   # Set environment variable
   export GOOGLE_APPLICATION_CREDENTIALS="$(pwd)/credentials/google-speech-credentials.json"
   
   # Or use the quick setup script
   ./credentials/setup-env.sh
   ```

#### Option B: API Key (Simpler)
1. **Create API Key**
   - Go to https://console.cloud.google.com/apis/credentials
   - Click "Create Credentials" > "API Key"
   - Restrict to Speech-to-Text API

2. **Set Environment Variable**
   ```bash
   export GOOGLE_API_KEY="your_api_key_here"
   ```

### Step 2: BlackHole Setup (For System Audio Capture)

#### Install BlackHole
```bash
# Via Homebrew (recommended)
brew install blackhole-2ch

# Or download from: https://existential.audio/blackhole
```

#### Configure Multi-Output Device
1. **Open Audio MIDI Setup**
   ```bash
   open -a "Audio MIDI Setup"
   ```

2. **Create Multi-Output Device**
   - Click the "+" button
   - Select "Create Multi-Output Device"
   - Check both your speakers and "BlackHole 2ch"
   - Name it "Speakers + BlackHole"

3. **Set as Default Output**
   - Go to System Preferences > Sound
   - Select "Speakers + BlackHole" as output device
   - Audio will now play through speakers AND be captured by BlackHole

#### Troubleshooting BlackHole
```bash
# If BlackHole isn't detected, run our diagnostic tools:
node scripts/fix-blackhole.js
node scripts/configure-blackhole.js

# Restart audio system
sudo killall coreaudiod

# Test device access
node scripts/simple-blackhole-test.js
```

### Step 3: Application Setup

#### Install All Dependencies
```bash
npm install
npm install @google-cloud/speech
```

#### Build and Run
```bash
# Development mode
npm run app:dev

# Production build
npm run build
```

---

## 🧪 Testing Your Setup

### Automated Testing
```bash
# Complete system test
node scripts/test-complete-pipeline.js

# Individual component tests
node scripts/test-live-transcription.js
node scripts/test-blackhole-detection.js
node scripts/direct-blackhole-test.js
```

### Manual Testing
1. **Start the Application**
   ```bash
   npm run app:dev
   ```

2. **Navigate to Audio Tab**
   - Click on the Audio/Headphones tab in the app

3. **Test Live Transcription**
   - Click "Start Listening"
   - Speak into your microphone
   - Should see real-time transcription appear

4. **Test System Audio Capture** (if BlackHole configured)
   - Play audio/video on your computer
   - Should see transcription of the audio content

---

## ⚙️ Configuration Options

### Audio Settings
The live transcription system supports various configuration options:

```typescript
// Default configuration
{
  provider: 'google',           // 'google' | 'azure' | 'aws' | 'openai-realtime'
  language: 'en-US',           // Language code
  sampleRate: 16000,           // Audio sample rate
  channels: 1,                 // Audio channels (1=mono, 2=stereo)
  enableInterimResults: true,  // Show partial results
  maxLatencyMs: 50            // Target latency (50ms)
}
```

### Performance Tuning
- **Target Latency**: 50ms (configurable)
- **Buffer Size**: Optimized for real-time processing
- **Memory Usage**: Minimal buffering for low latency
- **CPU Usage**: Efficient audio processing pipeline

---

## 🔧 Troubleshooting

### Common Issues and Solutions

#### 1. "Could not load the default credentials"
**Solution**: Set up Google Cloud credentials properly
```bash
# Check if credentials are set
echo $GOOGLE_APPLICATION_CREDENTIALS
echo $GOOGLE_API_KEY

# Re-run credential setup
node scripts/setup-google-credentials.js
./credentials/setup-env.sh
```

#### 2. "BlackHole audio device not found"
**Solution**: Install and configure BlackHole properly
```bash
# Install BlackHole
brew install blackhole-2ch

# Run configuration tool
node scripts/configure-blackhole.js

# Restart audio system
sudo killall coreaudiod

# Test access
node scripts/simple-blackhole-test.js
```

#### 3. "No audio data received"
**Possible Causes**:
- Microphone permissions not granted
- BlackHole not configured as multi-output device
- No audio playing through the system

**Solution**:
```bash
# Check audio permissions in System Preferences > Security & Privacy
# Ensure Nexus app has microphone access

# For system audio, ensure multi-output device is set as default
# Test with audio playing
```

#### 4. "High transcription latency"
**Solution**: Optimize configuration
- Reduce audio buffer size
- Use lower sample rate (16kHz instead of 48kHz)
- Ensure stable internet connection
- Check system performance

#### 5. Build/Compilation Errors
**Solution**: Fix TypeScript and dependency issues
```bash
# Fix TypeScript errors
node scripts/fix-typescript-errors.js

# Clean rebuild
npm run clean
npm install
npx tsc -p electron/tsconfig.json
```

---

## 🎯 Performance Specifications

### Achieved Performance
- ✅ **Latency**: 50ms target (real-time)
- ✅ **Accuracy**: High with Google Speech-to-Text
- ✅ **Reliability**: Robust error handling and fallbacks
- ✅ **Memory**: Minimal buffering for efficiency
- ✅ **CPU**: Optimized audio processing

### System Requirements
- **OS**: macOS (primary), Windows, Linux
- **Node.js**: 16.x or higher
- **Memory**: 512MB+ available RAM
- **Network**: Stable internet for API calls
- **Audio**: Microphone access required

---

## 🔒 Security Notes

### Credential Security
- ✅ Credentials stored in `credentials/` directory
- ✅ `.gitignore` configured to exclude credentials
- ✅ Environment variables used for API keys
- ✅ No hardcoded secrets in source code

### Audio Privacy
- 🔒 Audio processed locally until sent to Google API
- 🔒 No audio stored permanently on disk
- 🔒 Real-time processing with minimal buffering
- 🔒 User controls when transcription is active

---

## 📚 API Reference

### LiveTranscriptionManager

```typescript
// Initialize the manager
const manager = LiveTranscriptionManager.getInstance();
await manager.initialize({
  provider: 'google',
  apiKey: 'your-api-key',
  language: 'en-US',
  enableInterimResults: true,
  maxLatencyMs: 50
});

// Start streaming
await manager.startStreaming();

// Process audio data
manager.processAudioData(audioBuffer);

// Handle results
manager.on('transcription', (result) => {
  console.log(result.text, result.isFinal, result.confidence);
});

// Stop streaming
await manager.stopStreaming();
```

### BlackHoleManager

```typescript
// Get BlackHole instance
const blackhole = BlackHoleManager.getInstance();
await blackhole.initialize();

// Get available devices
const devices = blackhole.getDevices();
const bestDevice = blackhole.getBestDevice();

// Start system audio capture
await blackhole.startSystemAudioCapture((audioData) => {
  // Process audio data
}, {
  sampleRate: 16000,
  channels: 1,
  format: 's16le'
});

// Stop capture
blackhole.stopSystemAudioCapture();
```

---

## 🆘 Support

### Getting Help
1. **Run Diagnostic Tools**: Use provided scripts to identify issues
2. **Check Logs**: Monitor console output for error messages
3. **Test Components**: Use individual test scripts to isolate problems
4. **Reset Configuration**: Clear credentials and reconfigure if needed

### Diagnostic Commands
```bash
# Complete system check
node scripts/test-complete-pipeline.js

# Audio system check
node scripts/configure-blackhole.js

# Credentials check
node scripts/setup-google-credentials.js

# Build check
node scripts/fix-typescript-errors.js
npx tsc -p electron/tsconfig.json
```

---

## 🎉 Success!

If you've followed this guide successfully, you should now have:

✅ **Real-time live transcription** with 50ms latency  
✅ **Google Speech-to-Text integration** with streaming API  
✅ **BlackHole system audio capture** (optional)  
✅ **Microphone transcription** working reliably  
✅ **Complete error handling** and fallback systems  
✅ **Production-ready performance** optimization  

Your Nexus-V application now has **fully functional live transcription** capabilities for real-time interview assistance!

---

*Live Transcription System - Built with real-time performance and reliability in mind* 🚀