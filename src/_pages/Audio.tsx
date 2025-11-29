import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Mic, MicOff, Volume2, VolumeX, Play, Pause, Copy, MessageSquare, Settings, Headphones, ChevronDown, Users, Lightbulb, HelpCircle, FlaskConical } from 'lucide-react';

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
}

export function Audio({ onNavigateToSettings }: AudioProps = {}) {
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
    <div className="flex flex-col gap-2 min-h-screen max-h-screen overflow-y-auto bg-gradient-to-br from-blue-50/40 via-white/20 to-purple-50/40 backdrop-blur-sm scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent hover:scrollbar-thumb-gray-400">

      {/* Header with Main Controls */}
      <div className="bg-white/80 backdrop-blur-md border-b border-white/50">
        <div className="p-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Headphones className="w-6 h-6 text-blue-600" />
              <div>
                <CardTitle className="text-xl text-gray-900 font-bold">Interview Assistant</CardTitle>
                <CardDescription className="text-sm text-gray-600">
                  Real-time conversation analysis and response suggestions
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">Go to</span>
              <Button
                variant="outline"
                size="sm"
                className="bg-white/70 hover:bg-white/90 text-gray-700 border-gray-300"
                onClick={() => {
                  console.log('Settings button clicked');
                  if (onNavigateToSettings) {
                    onNavigateToSettings();
                  } else {
                    console.warn('No navigation function provided for settings');
                  }
                }}
                style={{ pointerEvents: 'auto' }}
              >
                <Settings className="w-4 h-4 mr-1" />
                Settings
              </Button>
            </div>
          </div>
        </div>

        <div className="space-y-2 p-2">
          {/* Main Control Bar */}
          <div className="flex items-center justify-between p-2 bg-gradient-to-r from-gray-50 to-gray-100 border-b">
            <div className="flex items-center gap-4">
              <Button
                onClick={toggleAudioCapture}
                disabled={isLoading}
                size="lg"
                className={`flex items-center gap-2 px-6 py-3 font-semibold text-white border-none transition-all duration-200 hover:scale-105 cursor-pointer ${isAudioActive
                  ? 'bg-red-600 hover:bg-red-700 shadow-lg shadow-red-200'
                  : 'bg-green-600 hover:bg-green-700 shadow-lg shadow-green-200'
                  }`}
                style={{ pointerEvents: 'auto' }}
              >
                {isAudioActive ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                {isLoading ? 'Processing...' : isAudioActive ? 'Stop Listening' : 'Start Listening'}
              </Button>

              <div className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium ${isAudioActive
                ? 'bg-green-100 text-green-800 border border-green-200'
                : 'bg-gray-100 text-gray-600 border border-gray-200'
                }`}>
                <div className={`w-2 h-2 rounded-full ${isAudioActive ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
                {isAudioActive ? 'Listening...' : 'Ready'}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                onClick={toggleLiveAnswer}
                className={`flex items-center gap-2 px-4 py-2 font-semibold text-white transition-all duration-200 ${isLiveAnswerEnabled
                  ? 'bg-purple-600 hover:bg-purple-700'
                  : 'bg-gray-500 hover:bg-gray-600'
                  }`}
                style={{ pointerEvents: 'auto' }}
              >
                {isPlayingResponse ? <Volume2 className="w-4 h-4 animate-pulse" /> : <VolumeX className="w-4 h-4" />}
                Live Answer {isLiveAnswerEnabled ? 'ON' : 'OFF'}
              </Button>

              <Button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  console.log('Test Question button clicked');
                  const testQuestions = [
                    {
                      question: "What is the time complexity of a binary search algorithm?",
                      answer: "Binary search has O(log n) time complexity because it eliminates half the search space with each comparison, making it very efficient for sorted arrays."
                    },
                    {
                      question: "Can you explain the difference between React hooks and class components?",
                      answer: "React hooks allow functional components to manage state and lifecycle methods, providing cleaner code, better performance, and easier testing compared to class components."
                    },
                    {
                      question: "How would you implement a REST API authentication system?",
                      answer: "I'd use JWT tokens with a secure authentication endpoint, store tokens securely on the client, implement refresh tokens, and validate tokens on protected routes with proper error handling."
                    }
                  ];
                  const randomTest = testQuestions[Math.floor(Math.random() * testQuestions.length)];
                  setCurrentSuggestion({
                    question: randomTest.question,
                    suggestedAnswer: randomTest.answer,
                    interactionId: `test_${Date.now()}`,
                    questionType: 'technical'
                  });
                  if (isLiveAnswerEnabled) {
                    speakResponse(randomTest.answer);
                  }
                }}
                variant="outline"
                className="bg-blue-100 hover:bg-blue-200 text-blue-700 border-blue-300"
                style={{ pointerEvents: 'auto' }}
              >
                <FlaskConical className="w-4 h-4" />
                Test Question
              </Button>
            </div>
          </div>

          {/* Audio Visualization */}
          {isAudioActive && (
            <div className="grid grid-cols-2 gap-3 p-3 bg-gray-900 rounded-xl">
              <div className="text-center">
                <p className="text-xs text-gray-300 mb-2 flex items-center justify-center gap-1">
                  <Mic className="w-3 h-3" />
                  Microphone
                </p>
                <CompactWaveform
                  waveform={microphoneWaveform}
                  color="#10b981"
                  isActive={microphoneLevel > 0.05}
                />
                <p className="text-xs text-gray-400 mt-1">{(microphoneLevel * 100).toFixed(0)}%</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-gray-300 mb-2 flex items-center justify-center gap-1">
                  <Volume2 className="w-3 h-3" />
                  Response
                </p>
                <CompactWaveform
                  waveform={outputWaveform}
                  color="#8b5cf6"
                  isActive={isPlayingResponse}
                />
                <p className="text-xs text-gray-400 mt-1">{isPlayingResponse ? 'Playing...' : 'Ready'}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Current Question & Answer */}
      {currentSuggestion && (
        <Card className="bg-gradient-to-r from-blue-50 to-purple-50 border-blue-200 shadow-xl">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-blue-900">
              <MessageSquare className="w-5 h-5" />
              Question Detected
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="p-2.5 bg-white/80 rounded-lg border border-blue-200">
              <h4 className="font-semibold text-blue-800 mb-2">Question:</h4>
              <p className="text-gray-800">{currentSuggestion.question}</p>
            </div>

            <div className="p-3 bg-green-50/80 rounded-lg border border-green-200">
              <div className="flex justify-between items-start mb-2.5">
                <h4 className="font-semibold text-green-800 flex items-center gap-2">
                  <Lightbulb className="w-4 h-4" />
                  Suggested Answer:
                </h4>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      console.log('Play button clicked');
                      speakResponse(currentSuggestion.suggestedAnswer);
                    }}
                    disabled={isPlayingResponse}
                    className="bg-purple-100 hover:bg-purple-200 text-purple-700 border-purple-300"
                    style={{ pointerEvents: 'auto' }}
                  >
                    {isPlayingResponse ? <Volume2 className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => copyToClipboard(currentSuggestion.suggestedAnswer, e)}
                    className="bg-blue-100 hover:bg-blue-200 text-blue-700 border-blue-300"
                    style={{ pointerEvents: 'auto' }}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              <div className="prose prose-sm text-gray-800">
                {currentSuggestion.suggestedAnswer}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Live Transcript & Conversation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1">

        {/* Real-time Transcript */}
        <Card className="flex flex-col bg-white/70 backdrop-blur-md border-white/30 shadow-xl">
          <CardHeader className="pb-2">
            <div className="flex justify-between items-center">
              <CardTitle className="flex items-center gap-2 text-gray-900">
                <Mic className="w-5 h-5 text-green-600" />
                Live Transcript
              </CardTitle>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    console.log('Toggle transcript view clicked');
                    setShowFullTranscript(!showFullTranscript);
                  }}
                  className="text-gray-600"
                  style={{ pointerEvents: 'auto' }}
                >
                  {showFullTranscript ? 'Summary' : 'Full'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    console.log('Clear transcript clicked');
                    clearTranscript();
                  }}
                  className="text-red-600 border-red-300 hover:bg-red-50"
                  style={{ pointerEvents: 'auto' }}
                >
                  Clear
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    scrollToBottom(transcriptScrollRef);
                  }}
                  className="text-blue-600 border-blue-300 hover:bg-blue-50"
                  style={{ pointerEvents: 'auto' }}
                  title="Scroll to bottom"
                >
                  <ChevronDown className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="flex-1 flex flex-col">
            <div
              ref={transcriptScrollRef}
              className="flex-1 min-h-[200px] max-h-[450px] overflow-y-auto p-3 bg-gray-50/80 rounded-lg border scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-200 hover:scrollbar-thumb-gray-500"
            >
              {showFullTranscript ? (
                currentTranscript ? (
                  <p className="text-sm whitespace-pre-wrap text-gray-800 leading-relaxed">{currentTranscript}</p>
                ) : (
                  <p className="text-gray-500 text-sm italic text-center py-8">No transcript available. Start listening to begin.</p>
                )
              ) : (
                <div className="space-y-2.5">
                  {recentTranscriptions.length > 0 ? (
                    recentTranscriptions.slice(-5).map((trans, index) => (
                      <div key={index} className="flex items-start gap-2.5 p-2.5 bg-white/60 rounded-lg">
                        <div className={`w-2 h-2 rounded-full mt-2 ${trans.speaker === 'system' ? 'bg-blue-500' : 'bg-green-500'
                          }`} />
                        <div className="flex-1">
                          <div className="flex justify-between items-start mb-1">
                            <span className={`text-xs font-medium ${trans.speaker === 'system' ? 'text-blue-700' : 'text-green-700'
                              }`}>
                              {trans.speaker === 'system' ? (
                                <span className="flex items-center gap-1">
                                  <Users className="w-3 h-3" />
                                  Interviewer
                                </span>
                              ) : (
                                <span className="flex items-center gap-1">
                                  <Mic className="w-3 h-3" />
                                  You
                                </span>
                              )}
                            </span>
                            <span className="text-xs text-gray-500">{formatTimestamp(trans.timestamp)}</span>
                          </div>
                          <p className="text-sm text-gray-800">{trans.text}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-500 text-sm italic text-center py-8">No recent conversations. Start listening to see real-time transcriptions.</p>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Conversation History */}
        <Card className="flex flex-col bg-white/70 backdrop-blur-md border-white/30 shadow-xl">
          <CardHeader className="pb-2">
            <div className="flex justify-between items-center">
              <CardTitle className="flex items-center gap-2 text-gray-900">
                <MessageSquare className="w-5 h-5 text-indigo-600" />
                Q&A History ({conversationHistory.length})
              </CardTitle>
              {conversationHistory.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    scrollToBottom(historyScrollRef);
                  }}
                  className="text-purple-600 border-purple-300 hover:bg-purple-50"
                  style={{ pointerEvents: 'auto' }}
                  title="Scroll to latest"
                >
                  <ChevronDown className="w-4 h-4" />
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent className="flex-1">
            <div
              ref={historyScrollRef}
              className="max-h-[450px] overflow-y-auto space-y-3 scrollbar-thin scrollbar-thumb-blue-400 scrollbar-track-blue-100 hover:scrollbar-thumb-blue-500"
            >
              {conversationHistory.length > 0 ? (
                conversationHistory.slice(-10).reverse().map((conversation) => (
                  <div key={conversation.id} className="p-3 border border-gray-200 bg-white/60 rounded-lg shadow-sm space-y-2.5">
                    <div className="flex justify-between items-center text-xs text-gray-600">
                      <span>{formatTimestamp(conversation.timestamp)}</span>
                      <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded-full">
                        {(conversation.confidence * 100).toFixed(0)}% confidence
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div>
                        <span className="text-xs font-semibold text-blue-700 flex items-center gap-1">
                          <HelpCircle className="w-3 h-3" />
                          Question:
                        </span>
                        <p className="text-sm mt-0.5 p-2 bg-blue-50 rounded border-l-4 border-blue-300 text-gray-800">
                          {conversation.question}
                        </p>
                      </div>

                      <div>
                        <span className="text-xs font-semibold text-green-700 flex items-center gap-1">
                          <Lightbulb className="w-3 h-3" />
                          AI Answer:
                        </span>
                        <p className="text-sm mt-0.5 p-2 bg-green-50 rounded border-l-4 border-green-300 text-gray-800">
                          {conversation.suggestedAnswer}
                        </p>
                      </div>

                      {conversation.userResponse && (
                        <div>
                          <span className="text-xs font-semibold text-purple-700 flex items-center gap-1">
                            <Mic className="w-3 h-3" />
                            Your Response:
                          </span>
                          <p className="text-sm mt-0.5 p-2 bg-purple-50 rounded border-l-4 border-purple-300 text-gray-800">
                            {conversation.userResponse}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-10 text-gray-500">
                  <MessageSquare className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                  <p className="text-sm">No Q&A history yet</p>
                  <p className="text-xs mt-1">Questions detected during conversations will appear here</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}