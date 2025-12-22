import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Mic, MicOff, Volume2, VolumeX, Play, Pause, Copy, MessageSquare, Settings, Headphones, ChevronDown, Users, Lightbulb, HelpCircle, FlaskConical, Cpu, Cloud } from 'lucide-react';

interface TranscriptionResult {
  text: string;
  confidence: number;
  isFinal: boolean;
  timestamp: number;
  speaker: 'system' | 'microphone';
}

interface QuestionSuggestion {
  question: string;
  suggestedAnswer: string;
  interactionId: string;
  questionType?: 'technical' | 'behavioral' | 'general';
}

interface ConversationInteraction {
  id: string;
  question: string;
  suggestedAnswer: string;
  userResponse: string;
  timestamp: number;
  confidence: number;
  isFromMeeting: boolean;
  questionType: 'technical' | 'behavioral' | 'general';
}

interface AudioProps {
  onNavigateToSettings?: () => void;
  onNavigateBack?: () => void;
}

export function Audio({ onNavigateToSettings, onNavigateBack }: AudioProps = {}) {
  // Refs for scrolling
  const transcriptScrollRef = useRef<HTMLDivElement>(null);
  const historyScrollRef = useRef<HTMLDivElement>(null);

  // Core conversation state
  const [isAudioActive, setIsAudioActive] = useState(false);
  const [isLiveAnswerEnabled, setIsLiveAnswerEnabled] = useState(false);
  const [isPlayingResponse, setIsPlayingResponse] = useState(false);
  const [currentSuggestion, setCurrentSuggestion] = useState<QuestionSuggestion | null>(null);
  const [currentTranscript, setCurrentTranscript] = useState('');
  const [recentTranscriptions, setRecentTranscriptions] = useState<TranscriptionResult[]>([]);
  const [conversationHistory, setConversationHistory] = useState<ConversationInteraction[]>([]);

  // Audio visualization
  const [microphoneWaveform, setMicrophoneWaveform] = useState<number[]>(Array(32).fill(0));
  const [outputWaveform, setOutputWaveform] = useState<number[]>(Array(32).fill(0));
  const [microphoneLevel, setMicrophoneLevel] = useState(0);

  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [showFullTranscript, setShowFullTranscript] = useState(false);
  const [transcriptionProvider, setTranscriptionProvider] = useState<'whisper-local' | 'google' | 'openai'>('whisper-local');
  const [isWhisperAvailable, setIsWhisperAvailable] = useState(true);
  const [modelDownloadProgress, setModelDownloadProgress] = useState<number | null>(null);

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

      const history = await window.electronAPI.getConversationHistory();
      setConversationHistory(history);

      const transcript = await window.electronAPI.getCurrentTranscript();
      setCurrentTranscript(transcript);
    } catch (error) {
      console.error('Failed to load audio data:', error);
    }
  };

  const setupEventListeners = () => {
    window.electronAPI.onAudioQuestionDetected((data) => {
      console.log('Question detected:', data);
      setCurrentSuggestion(data);

      // Auto-speak if live answer is enabled
      if (isLiveAnswerEnabled) {
        speakResponse(data.suggestedAnswer);
      }
    });

    window.electronAPI.onAudioTranscriptionReceived((transcription) => {
      console.log('Transcription received:', transcription);
      setRecentTranscriptions(prev => [...prev.slice(-20), transcription]);
      if (transcription.isFinal) {
        setCurrentTranscript(prev => prev + `${transcription.text} `);
      }
    });

    window.electronAPI.onAudioCaptureStarted(() => {
      setIsAudioActive(true);
    });

    window.electronAPI.onAudioCaptureStopped(() => {
      setIsAudioActive(false);
    });

    window.electronAPI.onAudioLevelUpdate((data: { speaker: string; level: number; timestamp: number }) => {
      if (data.speaker === 'microphone') {
        setMicrophoneLevel(data.level);
        updateWaveform(data.level, 'microphone');
      } else if (data.speaker === 'system') {
        updateWaveform(data.level, 'system');
      }
    });

    window.electronAPI.onAudioUserResponseRecorded((data) => {
      setConversationHistory(prev =>
        prev.map(conv =>
          conv.id === data.interactionId
            ? { ...conv, userResponse: data.response }
            : conv
        )
      );
      setCurrentSuggestion(null);
    });
  };

  const removeEventListeners = () => {
    // Event listeners are automatically removed when component unmounts
  };

  const updateWaveform = (level: number, speaker: 'microphone' | 'system') => {
    if (speaker === 'microphone') {
      setMicrophoneWaveform(prev => {
        const newWaveform = [...prev];
        newWaveform.shift();
        newWaveform.push(level);
        return newWaveform;
      });
    } else {
      setOutputWaveform(prev => {
        const newWaveform = [...prev];
        newWaveform.shift();
        newWaveform.push(level);
        return newWaveform;
      });
    }
  };

  const toggleAudioCapture = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    console.log('Toggle audio capture clicked, isLoading:', isLoading, 'isAudioActive:', isAudioActive);

    if (isLoading) {
      console.log('Already loading, ignoring click');
      return;
    }

    setIsLoading(true);
    try {
      if (isAudioActive) {
        console.log('Stopping audio capture...');
        const result = await window.electronAPI.stopAudioCapture();
        console.log('Stop audio result:', result);
        if (result?.success !== false) {
          setIsAudioActive(false);
        }
      } else {
        console.log('Starting audio capture...');
        const result = await window.electronAPI.startAudioCapture();
        console.log('Start audio result:', result);
        if (result?.success !== false) {
          setIsAudioActive(true);
        }
      }
    } catch (error) {
      console.error('Failed to toggle audio capture:', error);
      alert(`Audio capture failed: ${(error as Error).message || error}`);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleLiveAnswer = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    console.log('Toggle live answer clicked, current state:', isLiveAnswerEnabled);
    setIsLiveAnswerEnabled(!isLiveAnswerEnabled);
  };

  const speakResponse = async (text: string) => {
    try {
      setIsPlayingResponse(true);
      console.log('Playing AI response through system audio:', text);

      // Use the main process audio system to play response through virtual audio device
      const result = await window.electronAPI.playAIResponse(text);

      if (result.success) {
        // Simulate speech waveform during playback
        const interval = setInterval(() => {
          const level = Math.sin(Date.now() / 100) * 0.3 + 0.5 + (Math.random() * 0.2);
          updateWaveform(Math.max(0.2, Math.min(0.9, level)), 'system');
        }, 50);

        // Stop waveform after estimated speech duration (roughly 150 words per minute)
        const estimatedDuration = (text.split(' ').length / 150) * 60 * 1000; // milliseconds
        setTimeout(() => {
          clearInterval(interval);
          setOutputWaveform(Array(32).fill(0));
          setIsPlayingResponse(false);
        }, Math.max(2000, estimatedDuration)); // minimum 2 seconds

      } else {
        console.warn('AI response playback failed, falling back to speechSynthesis:', result.error);

        // Fallback to speechSynthesis if main process audio fails
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();

          const utterance = new SpeechSynthesisUtterance(text);
          utterance.rate = 1.0;
          utterance.pitch = 1.0;
          utterance.volume = 0.8;

          utterance.onend = () => {
            setIsPlayingResponse(false);
            setOutputWaveform(Array(32).fill(0));
          };

          utterance.onerror = () => {
            setIsPlayingResponse(false);
            setOutputWaveform(Array(32).fill(0));
          };

          window.speechSynthesis.speak(utterance);
        } else {
          setIsPlayingResponse(false);
        }
      }
    } catch (error) {
      console.error('Error speaking response:', error);
      setIsPlayingResponse(false);
      setOutputWaveform(Array(32).fill(0));
    }
  };

  const copyToClipboard = (text: string, e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    console.log('Copy to clipboard clicked');
    navigator.clipboard.writeText(text).catch(console.error);
  };

  const clearTranscript = async () => {
    try {
      await window.electronAPI.clearAudioTranscript();
      setCurrentTranscript('');
      setRecentTranscriptions([]);
    } catch (error) {
      console.error('Failed to clear transcript:', error);
    }
  };

  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  // Compact Waveform Component
  const CompactWaveform = ({ waveform, color, isActive }: { waveform: number[], color: string, isActive: boolean }) => (
    <div className="flex items-center justify-center h-8 space-x-px">
      {waveform.map((value, index) => (
        <div
          key={index}
          className="w-1 rounded-full transition-all duration-75"
          style={{
            height: `${Math.max(2, value * 28)}px`,
            backgroundColor: isActive ? color : '#e5e7eb',
            opacity: isActive ? Math.max(0.4, value) : 0.3
          }}
        />
      ))}
    </div>
  );

  // Reset waveforms when audio stops
  useEffect(() => {
    if (!isAudioActive) {
      setMicrophoneWaveform(Array(32).fill(0));
      setOutputWaveform(Array(32).fill(0));
      setMicrophoneLevel(0);
    }
  }, [isAudioActive]);

  // Auto-scroll transcript to bottom when new content is added
  useEffect(() => {
    if (transcriptScrollRef.current && currentTranscript) {
      const scrollElement = transcriptScrollRef.current;
      scrollElement.scrollTop = scrollElement.scrollHeight;
    }
  }, [currentTranscript, recentTranscriptions]);

  // Auto-scroll conversation history to bottom when new conversations are added  
  useEffect(() => {
    if (historyScrollRef.current && conversationHistory.length > 0) {
      const scrollElement = historyScrollRef.current;
      // Smooth scroll to bottom
      scrollElement.scrollTo({
        top: scrollElement.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [conversationHistory.length]);

  // Utility function to scroll to bottom manually
  const scrollToBottom = (elementRef: React.RefObject<HTMLDivElement>) => {
    if (elementRef.current) {
      elementRef.current.scrollTo({
        top: elementRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  };

  return (
    <div className="flex flex-col bg-black/85 backdrop-blur-xl rounded-lg border border-white/15 shadow-2xl pointer-events-auto w-80 max-h-[450px] overflow-hidden">

      {/* Header - Drag region for window movement */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 drag-region cursor-move">
        <div className="flex items-center gap-2">
          {onNavigateBack && (
            <button
              onClick={onNavigateBack}
              className="flex items-center gap-1 px-2 py-1 text-white/80 hover:text-white bg-white/8 hover:bg-white/15 rounded-md border border-white/10 transition-all duration-200 group no-drag"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              <span className="text-xs font-medium">Back</span>
            </button>
          )}
          <div className="flex items-center gap-2">
            <Headphones className="w-4 h-4 text-purple-400" />
            <div>
              <CardTitle className="text-sm text-white font-semibold">Audio Assistant</CardTitle>
              <CardDescription className="text-[10px] text-white/50">Real-time analysis</CardDescription>
            </div>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="text-white/60 hover:text-white hover:bg-white/10 no-drag"
          onClick={() => onNavigateToSettings?.()}
        >
          <Settings className="w-3.5 h-3.5" />
        </Button>
      </div>

      {/* Control Bar */}
      <div className="px-3 py-2 border-b border-white/10 space-y-2">
        <div className="flex items-center gap-2">
          <Button
            onClick={toggleAudioCapture}
            disabled={isLoading}
            size="sm"
            className={`flex-1 flex items-center justify-center gap-1.5 text-[11px] font-medium ${isAudioActive
              ? 'bg-red-500 hover:bg-red-600 text-white'
              : 'bg-green-500 hover:bg-green-600 text-white'
              }`}
          >
            {isAudioActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            {isLoading ? '...' : isAudioActive ? 'Stop' : 'Start'}
          </Button>

          <div className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-medium ${isAudioActive
            ? 'bg-green-500/20 text-green-300 border border-green-500/30'
            : 'bg-white/10 text-white/60 border border-white/10'
            }`}>
            <div className={`w-1.5 h-1.5 rounded-full ${isAudioActive ? 'bg-green-400 animate-pulse' : 'bg-white/40'}`} />
            {isAudioActive ? 'Live' : 'Ready'}
          </div>

          {/* Transcription Provider Indicator */}
          <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium ${isWhisperAvailable
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
              : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
            }`}>
            {isWhisperAvailable ? (
              <>
                <Cpu className="w-2.5 h-2.5" />
                <span>FREE</span>
              </>
            ) : (
              <>
                <Cloud className="w-2.5 h-2.5" />
                <span>Cloud</span>
              </>
            )}
          </div>

          <Button
            onClick={toggleLiveAnswer}
            size="sm"
            className={`flex items-center gap-1 text-[10px] ${isLiveAnswerEnabled
              ? 'bg-purple-500 hover:bg-purple-600 text-white'
              : 'bg-white/10 hover:bg-white/20 text-white/70'
              }`}
          >
            {isPlayingResponse ? <Volume2 className="w-3 h-3 animate-pulse" /> : <VolumeX className="w-3 h-3" />}
            Auto
          </Button>

          <Button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const testQuestions = [
                { question: "What is the time complexity of binary search?", answer: "O(log n) - eliminates half the search space each comparison." },
                { question: "Explain React hooks vs class components?", answer: "Hooks allow functional components to manage state with cleaner code." },
                { question: "How to implement REST API auth?", answer: "Use JWT tokens with secure endpoints and refresh token flow." }
              ];
              const randomTest = testQuestions[Math.floor(Math.random() * testQuestions.length)];
              setCurrentSuggestion({
                question: randomTest.question,
                suggestedAnswer: randomTest.answer,
                interactionId: `test_${Date.now()}`,
                questionType: 'technical'
              });
              if (isLiveAnswerEnabled) speakResponse(randomTest.answer);
            }}
            size="sm"
            className="bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-400/30 text-[10px]"
          >
            <FlaskConical className="w-3 h-3" />
            Test
          </Button>
        </div>

        {/* Audio Visualization */}
        {isAudioActive && (
          <div className="grid grid-cols-2 gap-2 p-2 bg-black/40 rounded-md">
            <div className="text-center">
              <p className="text-[9px] text-white/50 mb-1 flex items-center justify-center gap-1">
                <Mic className="w-2.5 h-2.5" /> Mic
              </p>
              <CompactWaveform waveform={microphoneWaveform} color="#10b981" isActive={microphoneLevel > 0.05} />
              <p className="text-[9px] text-white/40 mt-0.5">{(microphoneLevel * 100).toFixed(0)}%</p>
            </div>
            <div className="text-center">
              <p className="text-[9px] text-white/50 mb-1 flex items-center justify-center gap-1">
                <Volume2 className="w-2.5 h-2.5" /> Out
              </p>
              <CompactWaveform waveform={outputWaveform} color="#8b5cf6" isActive={isPlayingResponse} />
              <p className="text-[9px] text-white/40 mt-0.5">{isPlayingResponse ? 'Playing' : 'Ready'}</p>
            </div>
          </div>
        )}
      </div>

      {/* Current Question & Answer */}
      {currentSuggestion && (
        <div className="mx-3 my-2 p-2.5 bg-white/5 rounded-lg border border-white/10">
          <div className="flex items-center gap-1.5 mb-2">
            <MessageSquare className="w-3.5 h-3.5 text-blue-400" />
            <span className="text-[11px] font-semibold text-white/90">Question Detected</span>
          </div>

          <div className="p-2 bg-blue-500/10 rounded-md border border-blue-500/20 mb-2">
            <p className="text-[10px] text-blue-300 font-medium mb-1">Question:</p>
            <p className="text-[11px] text-white/80">{currentSuggestion.question}</p>
          </div>

          <div className="p-2 bg-green-500/10 rounded-md border border-green-500/20">
            <div className="flex justify-between items-start mb-1.5">
              <p className="text-[10px] text-green-300 font-medium flex items-center gap-1">
                <Lightbulb className="w-3 h-3" /> Answer:
              </p>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    speakResponse(currentSuggestion.suggestedAnswer);
                  }}
                  disabled={isPlayingResponse}
                  className="h-5 px-1.5 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-400/30 text-[9px]"
                >
                  {isPlayingResponse ? <Volume2 className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                </Button>
                <Button
                  size="sm"
                  onClick={(e) => copyToClipboard(currentSuggestion.suggestedAnswer, e)}
                  className="h-5 px-1.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-400/30 text-[9px]"
                >
                  <Copy className="w-3 h-3" />
                </Button>
              </div>
            </div>
            <p className="text-[11px] text-white/80 leading-relaxed">
              {currentSuggestion.suggestedAnswer}
            </p>
          </div>
        </div>
      )}

      {/* Scrollable Content Area */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {/* Live Transcript */}
        <div className="mx-3 my-2 p-2.5 bg-white/5 rounded-lg border border-white/10">
          <div className="flex justify-between items-center mb-2">
            <div className="flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5 text-green-400" />
              <span className="text-[11px] font-semibold text-white/90">Live Transcript</span>
            </div>
            <div className="flex gap-1">
              <Button
                size="sm"
                onClick={(e) => { e.preventDefault(); setShowFullTranscript(!showFullTranscript); }}
                className="h-5 px-1.5 bg-white/5 hover:bg-white/10 text-white/60 border border-white/10 text-[9px]"
              >
                {showFullTranscript ? 'Summary' : 'Full'}
              </Button>
              <Button
                size="sm"
                onClick={(e) => { e.preventDefault(); clearTranscript(); }}
                className="h-5 px-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-400/20 text-[9px]"
              >
                Clear
              </Button>
            </div>
          </div>

          <div
            ref={transcriptScrollRef}
            className="max-h-[120px] overflow-y-auto p-2 bg-black/30 rounded-md scrollbar-thin"
          >
            {showFullTranscript ? (
              currentTranscript ? (
                <p className="text-[11px] whitespace-pre-wrap text-white/70 leading-relaxed">{currentTranscript}</p>
              ) : (
                <p className="text-white/40 text-[10px] italic text-center py-4">No transcript. Start listening to begin.</p>
              )
            ) : (
              <div className="space-y-1.5">
                {recentTranscriptions.length > 0 ? (
                  recentTranscriptions.slice(-5).map((trans, index) => (
                    <div key={index} className="flex items-start gap-2 p-1.5 bg-white/5 rounded">
                      <div className={`w-1.5 h-1.5 rounded-full mt-1.5 ${trans.speaker === 'system' ? 'bg-blue-400' : 'bg-green-400'}`} />
                      <div className="flex-1">
                        <div className="flex justify-between items-start">
                          <span className={`text-[9px] font-medium ${trans.speaker === 'system' ? 'text-blue-300' : 'text-green-300'}`}>
                            {trans.speaker === 'system' ? (
                              <span className="flex items-center gap-0.5"><Users className="w-2.5 h-2.5" /> Interviewer</span>
                            ) : (
                              <span className="flex items-center gap-0.5"><Mic className="w-2.5 h-2.5" /> You</span>
                            )}
                          </span>
                          <span className="text-[9px] text-white/40">{formatTimestamp(trans.timestamp)}</span>
                        </div>
                        <p className="text-[10px] text-white/70">{trans.text}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-white/40 text-[10px] italic text-center py-4">No recent conversations.</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Q&A History */}
        <div className="mx-3 mb-2 p-2.5 bg-white/5 rounded-lg border border-white/10">
          <div className="flex justify-between items-center mb-2">
            <div className="flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-purple-400" />
              <span className="text-[11px] font-semibold text-white/90">Q&A History ({conversationHistory.length})</span>
            </div>
            {conversationHistory.length > 0 && (
              <Button
                size="sm"
                onClick={(e) => { e.preventDefault(); scrollToBottom(historyScrollRef); }}
                className="h-5 px-1.5 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-400/20 text-[9px]"
              >
                <ChevronDown className="w-3 h-3" />
              </Button>
            )}
          </div>

          <div
            ref={historyScrollRef}
            className="max-h-[150px] overflow-y-auto space-y-2 scrollbar-thin"
          >
            {conversationHistory.length > 0 ? (
              conversationHistory.slice(-5).reverse().map((conversation) => (
                <div key={conversation.id} className="p-2 bg-black/30 rounded-md space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-[9px] text-white/40">{formatTimestamp(conversation.timestamp)}</span>
                    <span className="px-1.5 py-0.5 bg-blue-500/20 text-blue-300 rounded text-[9px]">
                      {(conversation.confidence * 100).toFixed(0)}%
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="p-1.5 bg-blue-500/10 rounded border-l-2 border-blue-400">
                      <span className="text-[9px] text-blue-300 font-medium flex items-center gap-0.5 mb-0.5">
                        <HelpCircle className="w-2.5 h-2.5" /> Question
                      </span>
                      <p className="text-[10px] text-white/70">{conversation.question}</p>
                    </div>

                    <div className="p-1.5 bg-green-500/10 rounded border-l-2 border-green-400">
                      <span className="text-[9px] text-green-300 font-medium flex items-center gap-0.5 mb-0.5">
                        <Lightbulb className="w-2.5 h-2.5" /> Answer
                      </span>
                      <p className="text-[10px] text-white/70">{conversation.suggestedAnswer}</p>
                    </div>

                    {conversation.userResponse && (
                      <div className="p-1.5 bg-purple-500/10 rounded border-l-2 border-purple-400">
                        <span className="text-[9px] text-purple-300 font-medium flex items-center gap-0.5 mb-0.5">
                          <Mic className="w-2.5 h-2.5" /> Your Response
                        </span>
                        <p className="text-[10px] text-white/70">{conversation.userResponse}</p>
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-6">
                <MessageSquare className="w-8 h-8 mx-auto mb-2 text-white/20" />
                <p className="text-[10px] text-white/40">No Q&A history yet</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}