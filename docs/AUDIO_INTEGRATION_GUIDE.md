# Audio Integration Guide - Nexus-V

## Overview

Nexus-V now includes a comprehensive audio integration system that continuously monitors both system audio and microphone input to provide real-time assistance during technical interviews and meetings. The system automatically detects questions, generates AI-powered suggestions, and records conversation interactions.

## Key Features

### 🎤 Real-time Audio Monitoring
- **System Audio Capture**: Monitors speakers/headphones to hear the other person
- **Microphone Monitoring**: Captures your responses and speech
- **Cross-platform Support**: Works on macOS, Windows, and Linux
- **Optimized Performance**: Minimal latency with efficient processing

### 🤖 AI-Powered Question Detection
- **Automatic Question Recognition**: Detects when someone asks a question
- **Smart Content Analysis**: Identifies technical vs. general questions
- **Context-aware Responses**: Generates relevant answers based on question type
- **Confidence Scoring**: Provides reliability metrics for suggestions

### 💬 Live Transcription
- **Speech-to-Text**: Real-time transcription of all audio
- **Speaker Identification**: Distinguishes between system and microphone audio
- **Transcript History**: Maintains conversation logs for review
- **Multiple Format Support**: Configurable audio formats (WAV, MP3, FLAC)

### 📊 Conversation Analytics
- **Interaction Tracking**: Records questions, suggestions, and responses
- **Meeting Insights**: Analyzes conversation patterns
- **Export Capabilities**: Save conversation history for later review
- **Performance Metrics**: Track suggestion accuracy and usage

## System Requirements

### Audio Drivers

#### macOS
```bash
# Install BlackHole for system audio capture
brew install blackhole-2ch

# Or download from: https://github.com/ExistentialAudio/BlackHole
```

#### Windows
- Enable "Stereo Mix" in Windows Sound settings, OR
- Install VB-Audio Virtual Cable: https://vb-audio.com/Cable/

#### Linux
```bash
# Configure PulseAudio loopback module
sudo modprobe snd-aloop
pactl load-module module-loopback latency_msec=1
```

### Dependencies
The following packages are automatically installed:
- `node-record-lpcm16`: Audio recording
- `@google-cloud/speech`: Speech-to-text (optional)
- `ffmpeg-static`: Audio processing
- `fluent-ffmpeg`: Audio format conversion
- `ws`: WebSocket communication

## Setup Instructions

### 1. Install Audio Drivers
Follow the platform-specific instructions above to install the required audio drivers.

### 2. Configure AI Provider
1. Open Nexus-V Settings
2. Configure your preferred AI provider (OpenAI, Google, or Anthropic)
3. Ensure API keys are properly set

### 3. Audio Configuration
1. Navigate to Settings → Audio Assistant Configuration
2. Configure audio parameters:
   - **Sample Rate**: 16000 Hz (recommended)
   - **Channels**: 1 (mono) or 2 (stereo)
   - **Bit Rate**: 128 kbps
   - **Format**: WAV (recommended for quality)

### 4. Start Audio Capture
- Click "Start Capture" in Settings, OR
- Use the Audio page for detailed monitoring

## Usage Guide

### Basic Operation

1. **Start Audio Monitoring**
   ```
   Settings → Audio Assistant → Start Capture
   ```

2. **Join a Meeting**
   - System automatically monitors all audio
   - Questions are detected in real-time
   - Suggestions appear instantly

3. **View Live Transcript**
   ```
   Navigate to Audio page for detailed view
   ```

### Advanced Features

#### Question Detection
- System analyzes speech patterns to identify questions
- Looks for question words: "what", "how", "why", "can you", etc.
- Considers context and conversation flow
- Provides confidence scoring for detection accuracy

#### Response Generation
- AI generates contextually relevant answers
- Considers technical interview context
- Provides multiple response options when appropriate
- Adapts to conversation style and complexity

#### Conversation History
- All interactions are recorded with timestamps
- Questions, suggestions, and actual responses tracked
- Export functionality for later analysis
- Privacy controls for sensitive conversations

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + A` | Toggle Audio page |
| `Ctrl/Cmd + M` | Mute/Unmute audio capture |
| `Ctrl/Cmd + T` | View live transcript |
| `Ctrl/Cmd + H` | Clear transcript history |

## API Reference

### IPC Methods

#### Audio Control
```typescript
// Start audio capture
await window.electronAPI.startAudioCapture()

// Stop audio capture
await window.electronAPI.stopAudioCapture()

// Get current status
const status = await window.electronAPI.getAudioStatus()
```

#### Configuration
```typescript
// Update audio settings
await window.electronAPI.updateAudioConfig({
  sampleRate: 16000,
  channels: 1,
  bitRate: 128,
  format: 'wav'
})
```

#### Data Access
```typescript
// Get conversation history
const history = await window.electronAPI.getConversationHistory()

// Get live transcript
const transcript = await window.electronAPI.getCurrentTranscript()

// Clear transcript
await window.electronAPI.clearAudioTranscript()
```

### Event Listeners

#### Question Detection
```typescript
window.electronAPI.onAudioQuestionDetected((data) => {
  console.log('Question:', data.question)
  console.log('Suggested Answer:', data.suggestedAnswer)
  console.log('Interaction ID:', data.interactionId)
})
```

#### Transcription Updates
```typescript
window.electronAPI.onAudioTranscriptionReceived((transcription) => {
  console.log('New transcription:', transcription.text)
  console.log('Speaker:', transcription.speaker)
  console.log('Confidence:', transcription.confidence)
})
```

#### Status Changes
```typescript
window.electronAPI.onAudioCaptureStarted(() => {
  console.log('Audio capture started')
})

window.electronAPI.onAudioCaptureStopped(() => {
  console.log('Audio capture stopped')
})
```

## Architecture

### Core Components

#### AudioHelper (`electron/AudioHelper.ts`)
- Main audio processing engine
- Handles system and microphone audio capture
- Manages transcription and AI integration
- Emits events for UI updates

#### Audio UI (`src/_pages/Audio.tsx`)
- Real-time audio monitoring interface
- Live transcript display
- Conversation history management
- Audio configuration controls

#### Settings Integration (`src/_pages/Settings.tsx`)
- Audio configuration panel
- Status monitoring and control
- Setup instructions and troubleshooting

### Data Flow

1. **Audio Capture**: FFmpeg captures system and microphone audio
2. **Processing**: Audio chunks are processed for transcription
3. **Analysis**: AI analyzes transcriptions for questions
4. **Response Generation**: AI generates relevant suggestions
5. **UI Updates**: Real-time updates to interface
6. **Storage**: Conversation history is maintained in memory

### Security Considerations

- Audio data is processed locally when possible
- API keys are stored securely using electron-store
- Conversation history is kept in memory only
- No audio data is permanently stored without user consent
- Transcription services can be configured or disabled

## Troubleshooting

### Common Issues

#### No Audio Detected
1. Check audio driver installation
2. Verify system audio permissions
3. Test with different applications
4. Check audio device settings

#### Poor Transcription Quality
1. Increase sample rate to 44100 Hz
2. Use stereo channels if available
3. Reduce background noise
4. Check microphone positioning

#### High CPU Usage
1. Lower sample rate to 8000 Hz
2. Use mono channel
3. Reduce bit rate to 64 kbps
4. Close unnecessary applications

#### Permission Errors
```bash
# macOS: Grant microphone and system audio permissions
System Preferences → Security & Privacy → Privacy → Microphone
System Preferences → Security & Privacy → Privacy → Audio

# Windows: Run as administrator if needed
# Linux: Add user to audio group
sudo usermod -a -G audio $USER
```

### Debug Mode

Enable detailed logging by setting environment variable:
```bash
export NEXUS_AUDIO_DEBUG=true
npm run app:dev
```

This will output detailed audio processing information to the console.

### Performance Optimization

#### For Low-end Systems
```typescript
// Reduced quality settings
const lowEndConfig = {
  sampleRate: 8000,
  channels: 1,
  bitRate: 64,
  format: 'mp3'
}
```

#### For High-quality Audio
```typescript
// High quality settings
const highQualityConfig = {
  sampleRate: 44100,
  channels: 2,
  bitRate: 256,
  format: 'wav'
}
```

## Privacy and Legal Considerations

### Recording Consent
- Always ensure you have consent before recording conversations
- Check local laws regarding audio recording
- Consider notifying meeting participants
- Provide clear opt-out mechanisms

### Data Handling
- Conversation data is not stored permanently by default
- Transcription services may process audio externally
- Configure local-only processing when possible
- Review AI provider privacy policies

### Meeting Platform Compatibility
- Google Meet: ✅ Supported
- Zoom: ✅ Supported  
- Microsoft Teams: ✅ Supported
- Discord: ✅ Supported
- Slack: ✅ Supported
- Custom WebRTC apps: ✅ Supported

## Future Enhancements

### Planned Features
- Local speech-to-text models for offline operation
- Advanced question classification (coding, system design, behavioral)
- Integration with popular coding platforms
- Voice activity detection for better speaker identification
- Real-time language translation support
- Custom AI model training on conversation patterns

### Contributing
To contribute to the audio integration:

1. Fork the repository
2. Create a feature branch
3. Test audio functionality across platforms
4. Submit a pull request with detailed testing notes

For audio-specific contributions, please include:
- Platform compatibility testing
- Performance benchmarks
- Privacy impact assessment
- Documentation updates

## Support

For audio integration support:
- Check the troubleshooting section above
- Review system requirements
- Test with different audio applications
- Contact the development team with detailed logs

Remember to include your platform, audio driver versions, and system specifications when reporting issues.