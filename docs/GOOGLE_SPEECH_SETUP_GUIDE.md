# Google Speech-to-Text Setup Guide

## 🎯 Why Google Speech-to-Text is the Default

Google Speech-to-Text is now the **primary and default transcription provider** for this application because it offers:

- ✅ **Real-time streaming transcription** (50ms latency)
- ✅ **Superior accuracy** for technical interviews and coding terms  
- ✅ **Continuous listening** without interruption
- ✅ **Enhanced vocabulary** for programming languages and technical concepts
- ✅ **Best-in-class performance** for live audio processing

## 🚀 Quick Setup (5 minutes)

### Step 1: Enable the Google Speech-to-Text API

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Select or create a project
3. Navigate to [Speech-to-Text API](https://console.developers.google.com/apis/api/speech.googleapis.com/overview)
4. Click **"Enable"** button
5. Wait 2-5 minutes for the API to activate

### Step 2: Create API Credentials

**Option A: API Key (Recommended for development)**
1. Go to [Credentials page](https://console.cloud.google.com/apis/credentials)
2. Click **"Create Credentials"** → **"API Key"**
3. Copy your API key
4. (Optional) Restrict the key to Speech-to-Text API only

**Option B: Service Account (Production)**
1. Go to [Credentials page](https://console.cloud.google.com/apis/credentials)
2. Click **"Create Credentials"** → **"Service Account"**
3. Download the JSON key file
4. Set environment variable: `GOOGLE_APPLICATION_CREDENTIALS=/path/to/keyfile.json`

### Step 3: Configure in Application

1. Open the application settings
2. Navigate to AI/Transcription settings
3. Select **"Google Speech-to-Text"** as provider (should be default)
4. Enter your API key
5. Save and restart the application

## 🔧 Configuration Options

### Real-time Streaming (Default)
- **Provider**: Google Speech-to-Text
- **Mode**: Live streaming transcription
- **Latency**: ~50ms
- **Features**: Interim results, continuous listening, enhanced vocabulary

### Batch Processing (Fallback)
- **Provider**: Google Speech-to-Text  
- **Mode**: Traditional audio file transcription
- **Latency**: ~1-2 seconds
- **Features**: High accuracy, full processing

## 📊 Current System Behavior

### ✅ With Google Speech API Enabled
```
🎙️ Initializing Live Transcription Manager...
🌐 Primary Provider: Google Speech-to-Text (google)
🎯 Target Latency: 50ms (Google optimized)
🚀 Google Speech-to-Text provides the best real-time performance!
✅ Live transcription streaming started
```

### ⚠️ Without Google Speech API
```
⚠️ Google Speech-to-Text API key not found!
🎯 GOOGLE SPEECH-TO-TEXT SETUP (RECOMMENDED)
📋 Google Speech-to-Text will be used for batch transcription (non-realtime)
🔄 Switching to fallback transcription mode (Google Speech-to-Text batch processing)
```

## 🛠️ Troubleshooting

### Error: "PERMISSION_DENIED"
**Solution**: Enable the Speech-to-Text API in Google Cloud Console
- Visit: https://console.developers.google.com/apis/api/speech.googleapis.com/overview
- Click "Enable" and wait a few minutes

### Error: "API has not been used"
**Solution**: Same as above - the API needs to be enabled for your project

### Error: "Quota exceeded"
**Solution**: Check your quota limits in Google Cloud Console
- Visit: https://console.cloud.google.com/iam-admin/quotas
- Search for "Speech-to-Text API"
- Request quota increase if needed

### No API Key Error
**Solution**: Configure your Google API key
- Create API key in Google Cloud Console
- Add it to application settings
- Restart the application

## 💡 Benefits of Using Google Speech-to-Text

1. **Real-time Performance**: 50ms latency vs 1-2 seconds with other providers
2. **Technical Accuracy**: Enhanced vocabulary for programming terms
3. **Continuous Operation**: Never stops listening, auto-restarts on errors
4. **Better Recognition**: Superior performance on interview-style conversations
5. **Cost Effective**: Generous free tier and competitive pricing

## 🔄 Fallback System

If Google Speech-to-Text is unavailable, the system gracefully falls back to:
1. **Google batch processing** (still uses Google, but not real-time)
2. **OpenAI Whisper** (if Google is completely unavailable)
3. **Error messages** with clear setup instructions

**The audio capture and response audio recording always work regardless of transcription provider!**

## 📈 Expected Performance

| Provider | Latency | Accuracy | Real-time | Technical Terms |
|----------|---------|----------|-----------|-----------------|
| **Google Live** | ~50ms | 95%+ | ✅ | ✅ Excellent |
| Google Batch | ~1-2s | 95%+ | ❌ | ✅ Excellent |
| OpenAI Whisper | ~2-5s | 90%+ | ❌ | ✅ Good |

## 🎯 Result

With Google Speech-to-Text properly configured, you'll get:
- ✅ **Instant transcription** of all audio (system + microphone)
- ✅ **Continuous real-time processing** without interruption  
- ✅ **Superior accuracy** for technical interview content
- ✅ **Enhanced response audio capture** with immediate transcription
- ✅ **Seamless operation** with automatic error recovery