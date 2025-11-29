import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Mic, MicOff, Volume2, VolumeX, Play, Pause, Settings, Trash2 } from 'lucide-react';

interface TranscriptionResult {
  text: string;
  confidence: number;
  isFinal: boolean;
  timestamp: number;
  speaker: 'system' | 'microphone';
}

interface ConversationInteraction {
  id: string;
  question: string;
  suggestedAnswer: string;
  userResponse: string;
  timestamp: number;
  confidence: number;
  isFromMeeting: boolean;
}

interface QuestionSuggestion {
  question: string;
  suggestedAnswer: string;
  interactionId: string;
}

export function Audio() {
  const [isAudioActive, setIsAudioActive] = useState(false);
  const [currentTranscript, setCurrentTranscript] = useState('');
  const [conversationHistory, setConversationHistory] = useState<ConversationInteraction[]>([]);
  const [audioConfig, setAudioConfig] = useState({
    sampleRate: 16000,
    channels: 1,
    bitRate: 128,
    format: 'wav'
  });
  const [currentSuggestion, setCurrentSuggestion] = useState<QuestionSuggestion | null>(null);
  const [recentTranscriptions, setRecentTranscriptions] = useState<TranscriptionResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [transcriptionProviders, setTranscriptionProviders] = useState<any[]>([]);
  const [selectedProvider, setSelectedProvider] = useState('openai');
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [audioDriverStatus, setAudioDriverStatus] = useState<any>(null);
  const [isLiveAnswerEnabled, setIsLiveAnswerEnabled] = useState(false);
  const [isPlayingResponse, setIsPlayingResponse] = useState(false);
  const [microphoneWaveform, setMicrophoneWaveform] = useState<number[]>(Array(64).fill(0));
  const [outputWaveform, setOutputWaveform] = useState<number[]>(Array(64).fill(0));
  const [microphoneLevel, setMicrophoneLevel] = useState(0);
  const [systemAudioLevel, setSystemAudioLevel] = useState(0);

  useEffect(() => {
    loadInitialData();
    setupEventListeners();
    
    return () => {
      removeEventListeners();
    };
  }, []);

  const loadInitialData = async () => {
    try {
      const status = await window.electronAPI.getAudioStatus();
      setIsAudioActive(status.isActive);
      if (status.config) {
        setAudioConfig(status.config);
      }

      const history = await window.electronAPI.getConversationHistory();
      setConversationHistory(history);

      const transcript = await window.electronAPI.getCurrentTranscript();
      setCurrentTranscript(transcript);

      // Load transcription providers
      const providers = await window.electronAPI.getTranscriptionProviders();
      setTranscriptionProviders(providers);

      // Load audio driver status
      const driverStatus = await window.electronAPI.listAudioDevices();
      setAudioDriverStatus(driverStatus);
    } catch (error) {
      console.error('Failed to load audio data:', error);
    }
  };

  const setupEventListeners = () => {
    // Listen for audio events
    window.electronAPI.onAudioQuestionDetected((data) => {
      console.log('Question detected:', data);
      setCurrentSuggestion(data);
      
      // If live answer is enabled, automatically speak the response
      if (isLiveAnswerEnabled) {
        speakResponse(data.suggestedAnswer);
      }
    });

    window.electronAPI.onAudioTranscriptionReceived((transcription) => {
      console.log('Transcription received:', transcription);
      setRecentTranscriptions(prev => [...prev.slice(-10), transcription]);
      if (transcription.isFinal) {
        setCurrentTranscript(prev => prev + `[${transcription.speaker}] ${transcription.text} `);
      } else {
        // Also show partial transcriptions for real-time feedback
        setCurrentTranscript(prev => prev + `[${transcription.speaker}] ${transcription.text} `);
      }
    });

    window.electronAPI.onAudioUserResponseRecorded((data) => {
      // Update conversation history
      setConversationHistory(prev => 
        prev.map(conv => 
          conv.id === data.interactionId 
            ? { ...conv, userResponse: data.response }
            : conv
        )
      );
      setCurrentSuggestion(null);
    });

    window.electronAPI.onAudioCaptureStarted(() => {
      setIsAudioActive(true);
    });

    window.electronAPI.onAudioCaptureStopped(() => {
      setIsAudioActive(false);
    });

    window.electronAPI.onAudioLevelUpdate((data: { speaker: string; level: number; timestamp: number }) => {
      console.log('Audio level update:', data);
      if (data.speaker === 'microphone') {
        setMicrophoneLevel(data.level);
        updateWaveform(data.level, 'microphone');
      } else if (data.speaker === 'system') {
        setSystemAudioLevel(data.level);
        updateWaveform(data.level, 'system');
      }
    });
  };

  const removeEventListeners = () => {
    // Event listeners are automatically removed when component unmounts
  };

  const toggleAudioCapture = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    
    if (isLoading) return;
    
    setIsLoading(true);
    try {
      console.log('Toggling audio capture, current state:', isAudioActive);
      if (isAudioActive) {
        const result = await window.electronAPI.stopAudioCapture();
        console.log('Stop audio result:', result);
      } else {
        const result = await window.electronAPI.startAudioCapture();
        console.log('Start audio result:', result);
      }
    } catch (error) {
      console.error('Failed to toggle audio capture:', error);
      alert('Failed to toggle audio capture. Please check console for details.');
    } finally {
      setIsLoading(false);
    }
  };

  const clearTranscript = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    
    try {
      await window.electronAPI.clearAudioTranscript();
      setCurrentTranscript('');
      setRecentTranscriptions([]);
    } catch (error) {
      console.error('Failed to clear transcript:', error);
      alert('Failed to clear transcript. Please check console for details.');
    }
  };

  const updateAudioConfig = async (newConfig: any) => {
    try {
      await window.electronAPI.updateAudioConfig(newConfig);
      setAudioConfig(newConfig);
    } catch (error) {
      console.error('Failed to update audio config:', error);
    }
  };

  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  const copyToClipboard = (text: string, e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    
    try {
      navigator.clipboard.writeText(text);
      console.log('Text copied to clipboard');
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
    }
  };

  const setupAudioDriver = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    
    if (isLoading) return;
    
    setIsLoading(true);
    try {
      const result = await window.electronAPI.setupAudioDriver();
      setAudioDriverStatus(result);
      
      if (result.success) {
        alert('Audio driver setup completed successfully!');
      } else {
        alert(`Audio driver setup failed: ${result.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Failed to setup audio driver:', error);
      alert('Audio driver setup failed. Please check the console for details.');
    } finally {
      setIsLoading(false);
    }
  };

  const loadTranscriptionModels = async (provider: string) => {
    if (!provider) return;
    
    try {
      // Get AI settings to fetch API key
      const aiSettings = await window.electronAPI.getAISettings();
      if (!aiSettings || !aiSettings.providers[provider]?.apiKey) {
        setAvailableModels([]);
        return;
      }

      const models = await window.electronAPI.getTranscriptionModels(
        provider, 
        aiSettings.providers[provider].apiKey
      );
      setAvailableModels(models);
    } catch (error) {
      console.error('Failed to load transcription models:', error);
      setAvailableModels([]);
    }
  };

  const changeTranscriptionProvider = async (provider: string) => {
    setSelectedProvider(provider);
    await window.electronAPI.setTranscriptionProvider(provider);
    await loadTranscriptionModels(provider);
  };

  const changeTranscriptionModel = async (model: string) => {
    await window.electronAPI.setTranscriptionProvider(selectedProvider, model);
  };

  const speakResponse = async (text: string) => {
    if ('speechSynthesis' in window && isLiveAnswerEnabled) {
      try {
        setIsPlayingResponse(true);
        
        // Cancel any existing speech
        window.speechSynthesis.cancel();
        
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.volume = 0.8;
        
        // Generate realistic output waveform during speech
        const generateSpeechWaveform = () => {
          // Simulate speech patterns with more realistic amplitude variations
          const speechPattern = Math.sin(Date.now() / 100) * 0.3 + 0.5; // Base speech rhythm
          const consonantBurst = Math.random() > 0.8 ? Math.random() * 0.4 : 0; // Random consonant spikes
          const level = Math.max(0.2, Math.min(0.9, speechPattern + consonantBurst));
          
          updateWaveform(level, 'system');
        };
        
        utterance.onstart = () => {
          console.log('Speech started');
          const interval = setInterval(generateSpeechWaveform, 50); // Higher frequency for smoother animation
          utterance.addEventListener('end', () => {
            clearInterval(interval);
            // Fade out the waveform
            setTimeout(() => updateWaveform(0, 'system'), 100);
          });
        };
        
        utterance.onend = () => {
          setIsPlayingResponse(false);
          setOutputWaveform([]);
        };
        
        utterance.onerror = (error) => {
          console.error('Speech synthesis error:', error);
          setIsPlayingResponse(false);
          setOutputWaveform([]);
        };
        
        window.speechSynthesis.speak(utterance);
      } catch (error) {
        console.error('Error speaking response:', error);
        setIsPlayingResponse(false);
      }
    }
  };

  const toggleLiveAnswer = () => {
    setIsLiveAnswerEnabled(!isLiveAnswerEnabled);
  };

  const playResponseManually = (text: string, e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    speakResponse(text);
  };

  const updateWaveform = (level: number, speaker: 'microphone' | 'system') => {
    if (speaker === 'microphone') {
      setMicrophoneWaveform(prev => {
        const newWaveform = [...prev];
        newWaveform.shift(); // Remove first element
        newWaveform.push(level); // Add new level to end
        return newWaveform;
      });
    } else {
      setOutputWaveform(prev => {
        const newWaveform = [...prev];
        newWaveform.shift(); // Remove first element
        newWaveform.push(level); // Add new level to end
        return newWaveform;
      });
    }
  };

  // Professional Waveform visualization component
  const WaveformVisualization = ({ 
    waveform, 
    color, 
    label, 
    currentLevel 
  }: { 
    waveform: number[], 
    color: string, 
    label: string, 
    currentLevel: number 
  }) => {
    const maxHeight = 80; // Height in pixels
    const barWidth = 3; // Width of each bar
    const gap = 1; // Gap between bars
    
    return (
      <div className="flex flex-col space-y-3">
        <div className="flex justify-between items-center">
          <Label className="text-sm font-semibold text-gray-800">{label}</Label>
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: color }} />
            <span className="text-xs text-gray-600 font-mono">
              {(currentLevel * 100).toFixed(0)}%
            </span>
          </div>
        </div>
        
        <div 
          className="relative bg-gradient-to-b from-gray-800 to-gray-900 rounded-lg p-3 overflow-hidden shadow-inner"
          style={{ height: `${maxHeight + 24}px` }}
        >
          {/* Grid lines */}
          <div className="absolute inset-0 opacity-20">
            {Array.from({ length: 5 }, (_, i) => (
              <div
                key={i}
                className="absolute w-full border-t border-gray-600"
                style={{ top: `${(i + 1) * 20}%` }}
              />
            ))}
          </div>
          
          {/* Waveform bars */}
          <div className="flex items-end justify-center h-full space-x-px">
            {waveform.map((value, index) => {
              const height = Math.max(2, value * maxHeight);
              const opacity = Math.max(0.3, value);
              const intensity = value > 0.1 ? 'animate-pulse' : '';
              
              return (
                <div
                  key={index}
                  className={`rounded-t transition-all duration-100 ${intensity}`}
                  style={{
                    width: `${barWidth}px`,
                    height: `${height}px`,
                    background: `linear-gradient(to top, ${color}40, ${color})`,
                    boxShadow: value > 0.2 ? `0 0 4px ${color}80` : 'none',
                    opacity: opacity
                  }}
                />
              );
            })}
          </div>
          
          {/* Peak level indicator */}
          {currentLevel > 0.1 && (
            <div
              className="absolute left-0 right-0 border-t-2 transition-all duration-200"
              style={{
                borderColor: color,
                bottom: `${currentLevel * maxHeight + 12}px`,
                filter: `drop-shadow(0 0 2px ${color})`
              }}
            />
          )}
          
          {/* Frequency spectrum simulation */}
          <div className="absolute top-2 right-2 flex space-x-px">
            {Array.from({ length: 8 }, (_, i) => (
              <div
                key={i}
                className="w-1 bg-gradient-to-t from-transparent to-white rounded-full transition-all duration-150"
                style={{
                  height: `${Math.max(2, Math.random() * currentLevel * 20)}px`,
                  opacity: currentLevel > 0.1 ? 0.6 : 0.2
                }}
              />
            ))}
          </div>
        </div>
        
        {/* Level meter */}
        <div className="flex items-center space-x-2">
          <span className="text-xs text-gray-600 w-8">0dB</span>
          <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full transition-all duration-200 rounded-full"
              style={{
                width: `${currentLevel * 100}%`,
                background: `linear-gradient(to right, #22c55e, #eab308, #ef4444)`,
                boxShadow: currentLevel > 0.1 ? `0 0 4px ${color}80` : 'none'
              }}
            />
          </div>
          <span className="text-xs text-gray-600 w-12">-60dB</span>
        </div>
      </div>
    );
  };

  // Reset waveforms when audio stops
  useEffect(() => {
    if (!isAudioActive) {
      setMicrophoneWaveform(Array(64).fill(0));
      setOutputWaveform(Array(64).fill(0));
      setMicrophoneLevel(0);
      setSystemAudioLevel(0);
    }
  }, [isAudioActive]);

  return (
    <div className="flex flex-col h-full gap-4 p-4 min-h-screen bg-gradient-to-br from-blue-50/40 via-white/20 to-purple-50/40 backdrop-blur-sm relative z-0" style={{ pointerEvents: 'auto' }}>
      {/* Audio Control Panel */}
      <Card className="bg-white/70 backdrop-blur-md border-white/30 shadow-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-gray-900 font-semibold">
            <Volume2 className="w-5 h-5 text-blue-600" />
            Audio Capture Control
          </CardTitle>
          <CardDescription className="text-gray-700 font-medium">
            Monitor live conversations and get AI-powered assistance during meetings
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <Button
              type="button"
              onClick={toggleAudioCapture}
              disabled={isLoading}
              className={`flex items-center gap-2 font-semibold text-white border-none cursor-pointer transition-all duration-200 hover:scale-105 active:scale-95 z-10 relative ${
                isAudioActive ? 'bg-red-600 hover:bg-red-700 shadow-lg shadow-red-200' : 'bg-green-600 hover:bg-green-700 shadow-lg shadow-green-200'
              }`}
              style={{ pointerEvents: 'auto' }}
            >
              {isAudioActive ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {isLoading ? 'Processing...' : isAudioActive ? 'Stop Capture' : 'Start Capture'}
            </Button>
            
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium backdrop-blur-sm ${
              isAudioActive ? 'bg-red-100/80 text-red-900 border border-red-200' : 'bg-gray-100/80 text-gray-900 border border-gray-200'
            }`}>
              <div className={`w-2 h-2 rounded-full ${isAudioActive ? 'bg-red-500 animate-pulse' : 'bg-gray-400'}`} />
              {isAudioActive ? 'Recording' : 'Inactive'}
            </div>
            
            <Button
              type="button"
              onClick={toggleLiveAnswer}
              className={`flex items-center gap-2 font-semibold text-white border-none cursor-pointer transition-all duration-200 hover:scale-105 active:scale-95 z-10 relative ${
                isLiveAnswerEnabled ? 'bg-purple-600 hover:bg-purple-700 shadow-lg shadow-purple-200' : 'bg-gray-500 hover:bg-gray-600 shadow-lg shadow-gray-200'
              }`}
              style={{ pointerEvents: 'auto' }}
            >
              {isPlayingResponse ? <Volume2 className="w-4 h-4 animate-pulse" /> : <VolumeX className="w-4 h-4" />}
              {isLiveAnswerEnabled ? 'Live Answer ON' : 'Live Answer OFF'}
            </Button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <Label className="text-gray-800 font-medium">Sample Rate</Label>
              <Input
                type="number"
                value={audioConfig.sampleRate}
                onChange={(e) => updateAudioConfig({ ...audioConfig, sampleRate: parseInt(e.target.value) })}
                className="mt-1 bg-white/80 backdrop-blur-sm border-gray-300 text-gray-900 font-medium focus:border-blue-500 focus:ring-blue-500/20"
                style={{ pointerEvents: 'auto' }}
              />
            </div>
            <div>
              <Label className="text-gray-800 font-medium">Channels</Label>
              <Input
                type="number"
                value={audioConfig.channels}
                onChange={(e) => updateAudioConfig({ ...audioConfig, channels: parseInt(e.target.value) })}
                className="mt-1 bg-white/80 backdrop-blur-sm border-gray-300 text-gray-900 font-medium focus:border-blue-500 focus:ring-blue-500/20"
                style={{ pointerEvents: 'auto' }}
              />
            </div>
            <div>
              <Label className="text-gray-800 font-medium">Bit Rate</Label>
              <Input
                type="number"
                value={audioConfig.bitRate}
                onChange={(e) => updateAudioConfig({ ...audioConfig, bitRate: parseInt(e.target.value) })}
                className="mt-1 bg-white/80 backdrop-blur-sm border-gray-300 text-gray-900 font-medium focus:border-blue-500 focus:ring-blue-500/20"
                style={{ pointerEvents: 'auto' }}
              />
            </div>
            <div>
              <Label className="text-gray-800 font-medium">Format</Label>
              <Input
                value={audioConfig.format}
                onChange={(e) => updateAudioConfig({ ...audioConfig, format: e.target.value })}
                className="mt-1 bg-white/80 backdrop-blur-sm border-gray-300 text-gray-900 font-medium focus:border-blue-500 focus:ring-blue-500/20"
                style={{ pointerEvents: 'auto' }}
              />
            </div>
          </div>
          
          {/* Waveform Visualization */}
          {isAudioActive && (
            <div className="border-t pt-4 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-medium text-gray-900">🎵 Professional Audio Visualization</h3>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    // Simulate a test question for demo purposes
                    const testTranscription = {
                      text: "What is the difference between React hooks and class components?",
                      confidence: 0.9,
                      isFinal: true,
                      timestamp: Date.now(),
                      speaker: 'system' as 'system',
                      language: 'en-US'
                    };
                    console.log('Manual test question triggered');
                    setCurrentSuggestion({
                      question: testTranscription.text,
                      suggestedAnswer: "React hooks allow functional components to manage state and lifecycle methods, providing cleaner code, better performance, and easier testing compared to class components.",
                      interactionId: `test_${Date.now()}`
                    });
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white border-none font-medium cursor-pointer transition-all duration-200"
                  style={{ pointerEvents: 'auto' }}
                >
                  🧪 Test Question
                </Button>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <WaveformVisualization 
                  waveform={microphoneWaveform} 
                  color="#10b981" 
                  label="🎤 Microphone Input"
                  currentLevel={microphoneLevel}
                />
                <WaveformVisualization 
                  waveform={outputWaveform} 
                  color="#8b5cf6" 
                  label="🔊 Audio Output"
                  currentLevel={isPlayingResponse ? 0.7 : 0}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Transcription Provider Selection */}
      <Card className="bg-white/70 backdrop-blur-md border-white/30 shadow-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-gray-900 font-semibold">
            <Settings className="w-5 h-5 text-purple-600" />
            Transcription Settings
          </CardTitle>
          <CardDescription className="text-gray-700 font-medium">
            Configure speech-to-text provider and models for accurate transcription
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="transcriptionProvider" className="text-gray-800 font-medium">Transcription Provider</Label>
              <select
                id="transcriptionProvider"
                value={selectedProvider}
                onChange={(e) => changeTranscriptionProvider(e.target.value)}
                className="w-full px-3 py-2 mt-1 bg-white/80 backdrop-blur-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-900 font-medium cursor-pointer"
                style={{ pointerEvents: 'auto' }}
              >
                {transcriptionProviders.map((provider) => (
                  <option key={provider.id} value={provider.id} disabled={!provider.isAvailable}>
                    {provider.name} {!provider.isAvailable && '(Not Available)'}
                  </option>
                ))}
              </select>
            </div>
            
            <div>
              <Label htmlFor="transcriptionModel" className="text-gray-800 font-medium">Transcription Model</Label>
              <select
                id="transcriptionModel"
                onChange={(e) => changeTranscriptionModel(e.target.value)}
                className="w-full px-3 py-2 mt-1 bg-white/80 backdrop-blur-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-900 font-medium cursor-pointer disabled:opacity-50"
                disabled={availableModels.length === 0}
                style={{ pointerEvents: 'auto' }}
              >
                <option value="">Select a model...</option>
                {availableModels.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Audio Driver Setup */}
          <div className="border-t pt-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-medium text-gray-900">Audio Driver Setup</h3>
                <p className="text-sm text-gray-700 font-medium">Configure system audio capture</p>
              </div>
              <Button 
                type="button"
                onClick={setupAudioDriver} 
                disabled={isLoading} 
                variant="outline"
                className="bg-white/80 backdrop-blur-sm text-gray-900 border-gray-300 hover:bg-white hover:text-blue-600 font-medium cursor-pointer transition-all duration-200"
                style={{ pointerEvents: 'auto' }}
              >
                {isLoading ? 'Setting up...' : 'Setup Audio Driver'}
              </Button>
            </div>
            
            {audioDriverStatus && (
              <div className={`p-3 rounded-lg text-sm backdrop-blur-sm ${
                audioDriverStatus.success 
                  ? 'bg-green-100/80 text-green-900 border border-green-200/50' 
                  : 'bg-yellow-100/80 text-yellow-900 border border-yellow-200/50'
              }`}>
                <p className="font-semibold mb-1">
                  {audioDriverStatus.success ? 'Setup Complete' : 'Setup Required'}
                </p>
                <p className="font-medium">{audioDriverStatus.message || audioDriverStatus.error}</p>
                {audioDriverStatus.instructions && (
                  <ul className="mt-2 space-y-1">
                    {audioDriverStatus.instructions.map((instruction: string, index: number) => (
                      <li key={index} className="text-xs font-medium">• {instruction}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Current Question Suggestion */}
      {currentSuggestion && (
        <Card className="bg-blue-50/70 backdrop-blur-md border-blue-200/50 shadow-xl">
          <CardHeader>
            <CardTitle className="text-blue-900 flex items-center gap-2 font-semibold">
              <Play className="w-5 h-5 text-blue-600" />
              Question Detected
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label className="text-blue-800 font-medium">Question:</Label>
              <p className="mt-1 p-2 bg-white/80 backdrop-blur-sm rounded border border-blue-200 text-gray-900 font-medium">{currentSuggestion.question}</p>
            </div>
            <div>
              <Label className="text-blue-800 font-medium">Suggested Answer:</Label>
              <div className="mt-1 p-2 bg-white/80 backdrop-blur-sm rounded border border-blue-200">
                <p className="text-gray-900 font-medium mb-2">{currentSuggestion.suggestedAnswer}</p>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={(e) => playResponseManually(currentSuggestion.suggestedAnswer, e)}
                    disabled={isPlayingResponse}
                    className="bg-white/80 backdrop-blur-sm text-purple-700 border-purple-300 hover:bg-purple-50 font-medium cursor-pointer transition-all duration-200"
                    style={{ pointerEvents: 'auto' }}
                  >
                    {isPlayingResponse ? <Volume2 className="w-4 h-4 animate-pulse" /> : <Play className="w-4 h-4" />}
                    {isPlayingResponse ? 'Playing...' : 'Play'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={(e) => copyToClipboard(currentSuggestion.suggestedAnswer, e)}
                    className="bg-white/80 backdrop-blur-sm text-blue-700 border-blue-300 hover:bg-blue-50 font-medium cursor-pointer transition-all duration-200"
                    style={{ pointerEvents: 'auto' }}
                  >
                    Copy
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Live Transcript */}
        <Card className="flex flex-col bg-white/70 backdrop-blur-md border-white/30 shadow-xl">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-gray-900 font-semibold">
              <span className="flex items-center gap-2">
                <Mic className="w-5 h-5 text-green-600" />
                Live Transcript
              </span>
              <Button 
                type="button"
                size="sm" 
                variant="outline" 
                onClick={clearTranscript}
                className="bg-white/80 backdrop-blur-sm text-red-700 border-red-300 hover:bg-red-50 font-medium cursor-pointer transition-all duration-200"
                style={{ pointerEvents: 'auto' }}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
            <div className="flex-1 min-h-[200px] max-h-[400px] overflow-y-auto p-3 bg-gray-50/80 backdrop-blur-sm rounded border border-gray-200">
              {currentTranscript ? (
                <p className="text-sm whitespace-pre-wrap text-gray-900 font-medium">{currentTranscript}</p>
              ) : (
                <p className="text-gray-600 text-sm font-medium">No transcript available. Start audio capture to begin.</p>
              )}
            </div>
            
            {recentTranscriptions.length > 0 && (
              <div className="mt-4 space-y-2">
                <Label className="text-gray-800 font-medium">Recent Transcriptions:</Label>
                <div className="max-h-[150px] overflow-y-auto space-y-1">
                  {recentTranscriptions.slice(-5).map((trans, index) => (
                    <div key={index} className="text-xs p-2 bg-gray-100/80 backdrop-blur-sm rounded border border-gray-200 flex justify-between">
                      <span className={`font-medium ${trans.speaker === 'system' ? 'text-blue-700' : 'text-green-700'}`}>
                        [{trans.speaker}] {trans.text}
                      </span>
                      <span className="text-gray-600 font-medium">{formatTimestamp(trans.timestamp)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Conversation History */}
        <Card className="flex flex-col bg-white/70 backdrop-blur-md border-white/30 shadow-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-gray-900 font-semibold">
              <Settings className="w-5 h-5 text-indigo-600" />
              Conversation History
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1">
            <div className="max-h-[500px] overflow-y-auto space-y-3">
              {conversationHistory.length > 0 ? (
                conversationHistory.slice(-10).reverse().map((conversation) => (
                  <div key={conversation.id} className="p-3 border border-gray-200 bg-white/60 backdrop-blur-sm rounded-lg space-y-2 shadow-sm">
                    <div className="text-xs text-gray-700 font-medium">
                      {formatTimestamp(conversation.timestamp)} • Confidence: {(conversation.confidence * 100).toFixed(1)}%
                    </div>
                    
                    <div>
                      <Label className="text-sm font-semibold text-gray-800">Question:</Label>
                      <p className="text-sm mt-1 p-2 bg-gray-50/80 backdrop-blur-sm rounded border border-gray-200 text-gray-900 font-medium">{conversation.question}</p>
                    </div>
                    
                    <div>
                      <Label className="text-sm font-semibold text-gray-800">Suggested Answer:</Label>
                      <p className="text-sm mt-1 p-2 bg-blue-50/80 backdrop-blur-sm rounded border border-blue-200 text-gray-900 font-medium">{conversation.suggestedAnswer}</p>
                    </div>
                    
                    {conversation.userResponse && (
                      <div>
                        <Label className="text-sm font-semibold text-gray-800">Your Response:</Label>
                        <p className="text-sm mt-1 p-2 bg-green-50/80 backdrop-blur-sm rounded border border-green-200 text-gray-900 font-medium">{conversation.userResponse}</p>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-gray-600 text-sm text-center py-8 font-medium">
                  No conversations recorded yet. Questions detected during meetings will appear here.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}