import React, { useState, useEffect, useRef } from "react"
import { useToast } from "../App"
import { ChevronDown, Bot, Mic, Zap, Scale, Target, Command, Monitor, Terminal } from "lucide-react"

type AIProvider = 'openai' | 'google' | 'anthropic'

interface ProviderConfig {
  name: string
  apiKey: string
  models: string[]
  selectedModel: string
  selectedChatModel: string
  selectedScreenshotModel: string
  isLoading: boolean
}

interface SettingsProps {
  onNavigateToQueue: () => void
}

type SettingsTab = 'ai' | 'audio'

interface AudioConfig {
  sampleRate: number
  channels: number
  bitRate: number
  format: string
}

const Settings: React.FC<SettingsProps> = ({ onNavigateToQueue }) => {
  const { showToast } = useToast()
  const contentRef = useRef<HTMLDivElement>(null)
  const audioSettingsScrollRef = useRef<HTMLDivElement>(null)

  const [activeTab, setActiveTab] = useState<SettingsTab>('ai')
  const [selectedProvider, setSelectedProvider] = useState<AIProvider>('openai')
  const [audioConfig, setAudioConfig] = useState<AudioConfig>({
    sampleRate: 16000,
    channels: 1,
    bitRate: 128,
    format: 'wav'
  })
  const [isAudioActive, setIsAudioActive] = useState(false)
  const [providers, setProviders] = useState<Record<AIProvider, ProviderConfig>>({
    openai: {
      name: 'OpenAI',
      apiKey: '',
      models: [],
      selectedModel: '',
      selectedChatModel: '',
      selectedScreenshotModel: '',
      isLoading: false
    },
    google: {
      name: 'Google (Gemini)',
      apiKey: '',
      models: [],
      selectedModel: '',
      selectedChatModel: '',
      selectedScreenshotModel: '',
      isLoading: false
    },
    anthropic: {
      name: 'Anthropic (Claude)',
      apiKey: '',
      models: [],
      selectedModel: '',
      selectedChatModel: '',
      selectedScreenshotModel: '',
      isLoading: false
    }
  })

  // Load saved settings on component mount
  useEffect(() => {
    loadSettings()
  }, [])

  // Height update logic
  useEffect(() => {
    const updateDimensions = () => {
      if (contentRef.current) {
        const contentHeight = contentRef.current.scrollHeight
        const contentWidth = contentRef.current.scrollWidth
        window.electronAPI.updateContentDimensions({
          width: contentWidth,
          height: contentHeight
        })
      }
    }

    const resizeObserver = new ResizeObserver(updateDimensions)
    if (contentRef.current) {
      resizeObserver.observe(contentRef.current)
    }
    updateDimensions()

    return () => {
      resizeObserver.disconnect()
    }
  }, [providers])

  const loadSettings = async () => {
    try {
      const settings = await window.electronAPI.getAISettings()
      if (settings) {
        setSelectedProvider(settings.selectedProvider || 'openai')
        setProviders(prev => ({
          ...prev,
          ...settings.providers
        }))
      }

      // Load audio settings
      const audioStatus = await window.electronAPI.getAudioStatus()
      if (audioStatus.config) {
        setAudioConfig(audioStatus.config)
      }
      setIsAudioActive(audioStatus.isActive)
    } catch (error) {
      console.error('Failed to load settings:', error)
    }
  }

  const saveSettings = async () => {
    try {
      await window.electronAPI.saveAISettings({
        selectedProvider,
        providers
      })
      showToast('Settings Saved', 'AI provider settings have been saved successfully', 'success')
    } catch (error) {
      console.error('Failed to save settings:', error)
      showToast('Error', 'Failed to save settings', 'error')
    }
  }

  const handleApiKeyChange = (provider: AIProvider, apiKey: string) => {
    setProviders(prev => ({
      ...prev,
      [provider]: {
        ...prev[provider],
        apiKey,
        models: [], // Clear models when API key changes
        selectedModel: ''
      }
    }))
  }

  const fetchModels = async (provider: AIProvider) => {
    const config = providers[provider]
    if (!config.apiKey.trim()) {
      showToast('API Key Required', 'Please enter an API key first', 'error')
      return
    }

    setProviders(prev => ({
      ...prev,
      [provider]: {
        ...prev[provider],
        isLoading: true
      }
    }))

    try {
      const models = await window.electronAPI.fetchAIModels(provider, config.apiKey)
      setProviders(prev => ({
        ...prev,
        [provider]: {
          ...prev[provider],
          models,
          isLoading: false,
          selectedModel: models.length > 0 ? models[0] : ''
        }
      }))
      showToast('Models Loaded', `Successfully loaded ${models.length} models`, 'success')
    } catch (error) {
      console.error('Failed to fetch models:', error)
      setProviders(prev => ({
        ...prev,
        [provider]: {
          ...prev[provider],
          isLoading: false
        }
      }))
      showToast('Error', 'Failed to fetch models. Please check your API key.', 'error')
    }
  }

  const handleModelSelect = (provider: AIProvider, model: string) => {
    setProviders(prev => ({
      ...prev,
      [provider]: {
        ...prev[provider],
        selectedModel: model
      }
    }))
  }

  const handleChatModelSelect = (provider: AIProvider, model: string) => {
    setProviders(prev => ({
      ...prev,
      [provider]: {
        ...prev[provider],
        selectedChatModel: model
      }
    }))
  }

  const handleScreenshotModelSelect = (provider: AIProvider, model: string) => {
    setProviders(prev => ({
      ...prev,
      [provider]: {
        ...prev[provider],
        selectedScreenshotModel: model
      }
    }))
  }

  const updateAudioConfig = async (newConfig: Partial<AudioConfig>) => {
    const updatedConfig = { ...audioConfig, ...newConfig }
    try {
      await window.electronAPI.updateAudioConfig(updatedConfig)
      setAudioConfig(updatedConfig)
      showToast('Audio Settings Updated', 'Audio configuration has been updated successfully', 'success')
    } catch (error) {
      console.error('Failed to update audio config:', error)
      showToast('Error', 'Failed to update audio configuration', 'error')
    }
  }

  const toggleAudioCapture = async () => {
    try {
      if (isAudioActive) {
        await window.electronAPI.stopAudioCapture()
        setIsAudioActive(false)
        showToast('Audio Capture Stopped', 'Audio capture has been stopped', 'success')
      } else {
        await window.electronAPI.startAudioCapture()
        setIsAudioActive(true)
        showToast('Audio Capture Started', 'Audio capture has been started', 'success')
      }
    } catch (error) {
      console.error('Failed to toggle audio capture:', error)
      showToast('Error', 'Failed to toggle audio capture', 'error')
    }
  }

  // Scroll to bottom utility function for audio settings
  const scrollToBottomAudioSettings = () => {
    if (audioSettingsScrollRef.current) {
      audioSettingsScrollRef.current.scrollTo({
        top: audioSettingsScrollRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  };

  const currentProvider = providers[selectedProvider]

  return (
    <div ref={contentRef} className="bg-black/70 backdrop-blur-md rounded-lg border border-white/20 shadow-lg pointer-events-auto inline-block max-w-sm overflow-visible">
      <div className="inline-block min-w-[320px]">
        {/* Header with Back Button */}
        <div className="mb-1.5 flex items-center gap-1.5 px-2 py-1.5 border-b border-white/10">
          <button
            onClick={onNavigateToQueue}
            className="flex items-center gap-1.5 px-2 py-1 text-white/90 hover:text-white bg-white/5 hover:bg-white/10 rounded border border-white/10 transition-all duration-200 backdrop-blur-md group"
          >
            <svg className="w-4 h-4 text-white/70 group-hover:text-white transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            <span className="text-sm font-medium">Back</span>
          </button>
          <div>
            <h1 className="text-base font-bold text-white">Settings</h1>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="mb-1.5 bg-black/40 border-b border-white/10 backdrop-blur-md">
          <div className="p-1.5">
            <div className="flex gap-1">
              <button
                onClick={() => setActiveTab('ai')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded font-medium text-sm transition-all duration-200 ${activeTab === 'ai'
                  ? 'bg-blue-500 text-white shadow-lg'
                  : 'bg-white/10 text-white/70 hover:bg-white/20 hover:text-white'
                  }`}
              >
                <Bot className="w-4 h-4" />
                AI Providers
              </button>
              <button
                onClick={() => setActiveTab('audio')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded font-medium text-sm transition-all duration-200 ${activeTab === 'audio'
                  ? 'bg-purple-500 text-white shadow-lg'
                  : 'bg-white/10 text-white/70 hover:bg-white/20 hover:text-white'
                  }`}
              >
                <Mic className="w-4 h-4" />
                Audio Settings
              </button>
            </div>
          </div>
        </div>

        {/* AI Provider Settings Tab */}
        {activeTab === 'ai' && (
          <>
            {/* Provider Selection */}
            <div className="mb-1.5 bg-black/60 border-b border-white/20 backdrop-blur-lg">
              <div className="p-2">
                <h2 className="text-sm font-semibold text-white mb-1">Select AI Provider</h2>
                <p className="text-xs text-white/70 mb-2">
                  Choose which AI provider you want to use for processing
                </p>
                <div className="flex gap-1.5 flex-wrap">
                  {Object.entries(providers).map(([key, config]) => (
                    <button
                      key={key}
                      onClick={() => setSelectedProvider(key as AIProvider)}
                      className={`px-2.5 py-1.5 rounded-lg border transition-colors text-sm ${selectedProvider === key
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white/10 text-white/90 border-white/20 hover:bg-white/20'
                        }`}
                    >
                      {config.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Provider Configuration */}
            <div className="mb-1.5 bg-black/60 border-b border-white/20 backdrop-blur-lg">
              <div className="p-2">
                <h2 className="text-sm font-semibold text-white mb-1">{currentProvider.name} Configuration</h2>
                <p className="text-xs text-white/70 mb-2">
                  Configure your {currentProvider.name} API settings
                </p>
                <div className="space-y-2">
                  {/* API Key Input */}
                  <div className="space-y-1">
                    <label htmlFor="apiKey" className="text-sm font-medium text-white">API Key</label>
                    <div className="flex gap-1.5">
                      <input
                        id="apiKey"
                        type="password"
                        placeholder={`Enter your ${currentProvider.name} API key`}
                        value={currentProvider.apiKey}
                        onChange={(e) => handleApiKeyChange(selectedProvider, e.target.value)}
                        className="flex-1 px-2.5 py-1.5 bg-black/40 border border-white/10 rounded-lg text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 text-sm transition-all"
                      />
                      <button
                        onClick={() => fetchModels(selectedProvider)}
                        disabled={!currentProvider.apiKey.trim() || currentProvider.isLoading}
                        className="px-2.5 py-1.5 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-500 disabled:cursor-not-allowed text-white rounded-md transition-colors whitespace-nowrap text-xs"
                      >
                        {currentProvider.isLoading ? 'Loading...' : 'Fetch Models'}
                      </button>
                    </div>
                  </div>

                  {/* Model Selection */}
                  {currentProvider.models.length > 0 && (
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <label htmlFor="chatModel" className="text-sm font-medium text-white">Chat Model</label>
                        <select
                          id="chatModel"
                          value={currentProvider.selectedChatModel}
                          onChange={(e) => handleChatModelSelect(selectedProvider, e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-black/40 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 text-sm transition-all appearance-none cursor-pointer"
                        >
                          <option value="" className="bg-gray-800 text-white">Select model for chat...</option>
                          {currentProvider.models.map((model) => (
                            <option key={model} value={model} className="bg-gray-800 text-white">
                              {model}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="screenshotModel" className="text-sm font-medium text-white">Screenshot Processing Model</label>
                        <select
                          id="screenshotModel"
                          value={currentProvider.selectedScreenshotModel}
                          onChange={(e) => handleScreenshotModelSelect(selectedProvider, e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-black/40 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 text-sm transition-all appearance-none cursor-pointer"
                        >
                          <option value="" className="bg-gray-800 text-white">Select model for screenshot processing...</option>
                          {currentProvider.models.map((model) => (
                            <option key={model} value={model} className="bg-gray-800 text-white">
                              {model}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Current Selection Display */}
                  {(currentProvider.selectedChatModel || currentProvider.selectedScreenshotModel) && (
                    <div className="p-2 bg-green-500/20 border border-green-500/30 rounded-md space-y-0.5">
                      {currentProvider.selectedChatModel && (
                        <p className="text-sm text-green-300">
                          <strong>Chat Model:</strong> {currentProvider.selectedChatModel}
                        </p>
                      )}
                      {currentProvider.selectedScreenshotModel && (
                        <p className="text-sm text-green-300">
                          <strong>Screenshot Model:</strong> {currentProvider.selectedScreenshotModel}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {/* Audio Settings Tab */}
        {activeTab === 'audio' && (
          <>
            {/* Audio Settings Header with Scroll Button */}
            <div className="mb-2 bg-black/50 rounded-xl border border-white/15 shadow-lg backdrop-blur-md">
              <div className="p-2 border-b border-white/10">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-white mb-0.5 flex items-center gap-1.5">
                      <Mic className="w-4 h-4" />
                      Audio Settings
                    </h2>
                    <p className="text-xs text-white/70">Configure audio capture and speech settings</p>
                  </div>
                  <button
                    onClick={scrollToBottomAudioSettings}
                    className="flex items-center gap-1.5 px-2 py-1 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/30 rounded-lg text-purple-200 hover:text-purple-100 transition-all duration-200"
                    title="Scroll to bottom"
                  >
                    <ChevronDown className="w-4 h-4" />
                    <span className="text-xs">Bottom</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Scrollable Audio Settings Container */}
            <div
              ref={audioSettingsScrollRef}
              className="max-h-[450px] overflow-y-auto space-y-2 scrollbar-thin scrollbar-thumb-purple-400 scrollbar-track-purple-100/10 hover:scrollbar-thumb-purple-500"
            >
              {/* Audio Settings */}
              <div className="mb-2 bg-black/60 rounded-xl border border-white/20 shadow-xl backdrop-blur-lg">
                <div className="p-2">
                  <h2 className="text-sm font-semibold text-white mb-1">Audio Assistant Configuration</h2>
                  <p className="text-xs text-white/70 mb-2">
                    Configure audio capture settings for real-time meeting assistance
                  </p>

                  {/* Audio Status and Control */}
                  <div className="mb-2 p-2 bg-white/5 rounded-lg border border-white/10">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${isAudioActive ? 'bg-red-500 animate-pulse' : 'bg-gray-400'}`} />
                        <span className="text-white font-medium">
                          Audio Capture: {isAudioActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <button
                        onClick={toggleAudioCapture}
                        className={`px-2.5 py-1.5 rounded-md text-sm font-medium transition-colors ${isAudioActive
                          ? 'bg-red-500 hover:bg-red-600 text-white'
                          : 'bg-green-500 hover:bg-green-600 text-white'
                          }`}
                      >
                        {isAudioActive ? 'Stop Capture' : 'Start Capture'}
                      </button>
                    </div>
                    <p className="text-xs text-white/60">
                      {isAudioActive
                        ? 'Currently monitoring audio for questions and generating real-time suggestions'
                        : 'Audio capture is stopped. Start to enable meeting assistance features'
                      }
                    </p>
                  </div>

                  {/* Audio Configuration */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    <div>
                      <label htmlFor="sampleRate" className="block text-sm font-medium text-white/90 mb-1">
                        Sample Rate
                      </label>
                      <input
                        type="number"
                        id="sampleRate"
                        value={audioConfig.sampleRate}
                        onChange={(e) => updateAudioConfig({ sampleRate: parseInt(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-black/40 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 text-sm transition-all"
                        placeholder="16000"
                      />
                      <p className="text-xs text-white/50 mt-1">Hz (recommended: 16000)</p>
                    </div>

                    <div>
                      <label htmlFor="channels" className="block text-sm font-medium text-white/90 mb-1">
                        Channels
                      </label>
                      <input
                        type="number"
                        id="channels"
                        value={audioConfig.channels}
                        onChange={(e) => updateAudioConfig({ channels: parseInt(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-black/40 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 text-sm transition-all"
                        placeholder="1"
                        min="1"
                        max="2"
                      />
                      <p className="text-xs text-white/50 mt-1">Mono/Stereo (1 or 2)</p>
                    </div>

                    <div>
                      <label htmlFor="bitRate" className="block text-sm font-medium text-white/90 mb-1">
                        Bit Rate
                      </label>
                      <input
                        type="number"
                        id="bitRate"
                        value={audioConfig.bitRate}
                        onChange={(e) => updateAudioConfig({ bitRate: parseInt(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-black/40 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 text-sm transition-all"
                        placeholder="128"
                      />
                      <p className="text-xs text-white/50 mt-1">kbps (recommended: 128)</p>
                    </div>

                    <div>
                      <label htmlFor="format" className="block text-sm font-medium text-white/90 mb-1">
                        Format
                      </label>
                      <select
                        id="format"
                        value={audioConfig.format}
                        onChange={(e) => updateAudioConfig({ format: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-black/40 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 text-sm transition-all appearance-none cursor-pointer"
                      >
                        <option value="wav" className="bg-gray-800 text-white">WAV</option>
                        <option value="mp3" className="bg-gray-800 text-white">MP3</option>
                        <option value="flac" className="bg-gray-800 text-white">FLAC</option>
                      </select>
                      <p className="text-xs text-white/50 mt-1">Audio format</p>
                    </div>
                  </div>

                  {/* Setup Instructions */}
                  <div className="mt-2 p-2 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                    <h3 className="text-sm font-medium text-blue-300 mb-1.5">Setup Instructions</h3>
                    <div className="space-y-1.5 text-xs text-blue-200/80">
                      <p>
                        <strong>macOS:</strong> Install BlackHole for system audio capture: <code className="bg-black/30 px-1 rounded">brew install blackhole-2ch</code>
                      </p>
                      <p>
                        <strong>Windows:</strong> Enable "Stereo Mix" in sound settings, or use VB-Audio Virtual Cable
                      </p>
                      <p>
                        <strong>Linux:</strong> Configure PulseAudio loopback module for system audio monitoring
                      </p>
                      <p className="mt-2 text-blue-300">
                        Once configured, this feature will automatically detect questions during meetings and provide AI-generated suggestions.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Advanced Audio Settings */}
              <div className="mb-2 bg-black/60 rounded-xl border border-white/20 shadow-xl backdrop-blur-lg">
                <div className="p-2">
                  <h2 className="text-sm font-semibold text-white mb-1 flex items-center gap-1.5">
                    <Mic className="w-4 h-4" />
                    Advanced Audio Settings
                  </h2>
                  <p className="text-xs text-white/70 mb-2">
                    Configure transcription providers and advanced audio processing options
                  </p>

                  {/* Transcription Provider Selection */}
                  <div className="space-y-3">
                    <div>
                      <h3 className="text-sm font-medium text-white/90 mb-1">Transcription Provider</h3>
                      <p className="text-xs text-white/60 mb-2">Choose which AI service to use for speech-to-text conversion</p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        {Object.entries(providers).map(([key, config]) => (
                          <div
                            key={key}
                            className={`p-2 border rounded-lg transition-all cursor-pointer ${selectedProvider === key
                              ? 'border-purple-400 bg-purple-500/10'
                              : 'border-white/20 bg-white/5 hover:bg-white/10'
                              }`}
                            onClick={() => setSelectedProvider(key as AIProvider)}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-sm font-medium text-white">{config.name}</span>
                              <div className={`w-2 h-2 rounded-full ${config.apiKey ? 'bg-green-400' : 'bg-red-400'}`} />
                            </div>
                            <p className="text-xs text-white/60">
                              {key === 'openai' && 'Whisper API - High accuracy'}
                              {key === 'google' && 'Speech-to-Text - Fast processing'}
                              {key === 'anthropic' && 'Future integration'}
                            </p>
                            <div className="mt-2 text-xs">
                              <span className={`px-2 py-1 rounded-full ${config.apiKey ? 'bg-green-400/20 text-green-200' : 'bg-red-400/20 text-red-200'}`}>
                                {config.apiKey ? 'Configured' : 'API Key Required'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Audio Driver Status & Setup */}
                    <div className="border-t border-white/10 pt-3">
                      <h3 className="text-sm font-medium text-white/90 mb-1">Audio Driver Status</h3>
                      <p className="text-xs text-white/60 mb-2">System audio capture configuration for meeting assistance</p>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between p-2 bg-white/5 rounded-lg border border-white/10">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-sm text-white">System Audio Capture</span>
                              <div className={`w-2 h-2 rounded-full ${isAudioActive ? 'bg-green-400' : 'bg-gray-400'}`} />
                            </div>
                            <p className="text-xs text-white/60">
                              {isAudioActive
                                ? 'Ready to capture system audio and microphone input'
                                : 'Configure audio drivers to enable system audio capture'
                              }
                            </p>
                          </div>
                          <button
                            onClick={async () => {
                              try {
                                const result = await window.electronAPI.setupAudioDriver();
                                if (result.success) {
                                  showToast('Setup Complete', 'Audio driver setup completed successfully', 'success');
                                } else {
                                  showToast('Setup Required', result.message || 'Audio driver setup needs attention', 'error');
                                }
                              } catch (error) {
                                console.error('Audio driver setup failed:', error);
                                showToast('Setup Failed', 'Audio driver setup encountered an error', 'error');
                              }
                            }}
                            className="px-2.5 py-1.5 bg-blue-500 hover:bg-blue-600 text-white text-xs rounded-md transition-colors"
                          >
                            Setup Driver
                          </button>
                        </div>

                        {/* Platform-specific instructions */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                          <div className="p-2 bg-blue-500/5 border border-blue-500/20 rounded-lg">
                            <h4 className="text-blue-300 font-medium mb-1 flex items-center gap-1.5">
                              <Command className="w-3.5 h-3.5" />
                              macOS
                            </h4>
                            <p className="text-blue-200/70">Install BlackHole 2ch via Homebrew for system audio capture</p>
                            <code className="block mt-2 p-2 bg-black/30 rounded text-blue-200 text-xs">
                              brew install blackhole-2ch
                            </code>
                          </div>
                          <div className="p-2 bg-green-500/5 border border-green-500/20 rounded-lg">
                            <h4 className="text-green-300 font-medium mb-1 flex items-center gap-1.5">
                              <Monitor className="w-3.5 h-3.5" />
                              Windows
                            </h4>
                            <p className="text-green-200/70">Enable Stereo Mix or install VB-Audio Virtual Cable</p>
                            <p className="mt-2 text-green-200/50 text-xs">Right-click sound → Recording → Enable Stereo Mix</p>
                          </div>
                          <div className="p-2 bg-purple-500/5 border border-purple-500/20 rounded-lg">
                            <h4 className="text-purple-300 font-medium mb-1 flex items-center gap-1.5">
                              <Terminal className="w-3.5 h-3.5" />
                              Linux
                            </h4>
                            <p className="text-purple-200/70">Configure PulseAudio loopback module</p>
                            <code className="block mt-2 p-2 bg-black/30 rounded text-purple-200 text-xs">
                              pactl load-module module-loopback
                            </code>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Audio Quality Presets */}
                    <div className="border-t border-white/10 pt-3">
                      <h3 className="text-sm font-medium text-white/90 mb-1">Quality Presets</h3>
                      <p className="text-xs text-white/60 mb-2">Quick configuration presets for different use cases</p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <button
                          onClick={() => updateAudioConfig({ sampleRate: 8000, channels: 1, bitRate: 64, format: 'wav' })}
                          className="p-2 bg-white/5 hover:bg-white/10 border border-white/20 rounded-lg text-left transition-colors"
                        >
                          <div className="text-sm text-white mb-1 flex items-center gap-1.5">
                            <Zap className="w-3.5 h-3.5" />
                            Performance
                          </div>
                          <div className="text-xs text-white/60">Low CPU usage, basic quality</div>
                          <div className="text-xs text-white/40 mt-1">8kHz, Mono, 64kbps</div>
                        </button>
                        <button
                          onClick={() => updateAudioConfig({ sampleRate: 16000, channels: 1, bitRate: 128, format: 'wav' })}
                          className="p-2 bg-white/5 hover:bg-white/10 border border-white/20 rounded-lg text-left transition-colors"
                        >
                          <div className="text-sm text-white mb-1 flex items-center gap-1.5">
                            <Scale className="w-3.5 h-3.5" />
                            Balanced
                          </div>
                          <div className="text-xs text-white/60">Good quality and performance</div>
                          <div className="text-xs text-white/40 mt-1">16kHz, Mono, 128kbps</div>
                        </button>
                        <button
                          onClick={() => updateAudioConfig({ sampleRate: 44100, channels: 2, bitRate: 320, format: 'wav' })}
                          className="p-2 bg-white/5 hover:bg-white/10 border border-white/20 rounded-lg text-left transition-colors"
                        >
                          <div className="text-sm text-white mb-1 flex items-center gap-1.5">
                            <Target className="w-3.5 h-3.5" />
                            High Quality
                          </div>
                          <div className="text-xs text-white/60">Maximum quality for critical use</div>
                          <div className="text-xs text-white/40 mt-1">44.1kHz, Stereo, 320kbps</div>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Save Button */}
        <div className="flex justify-end mt-3 pt-2 border-t border-white/10">
          <button
            onClick={saveSettings}
            className="px-3 py-1.5 bg-blue-500 hover:bg-blue-600 text-white rounded-md transition-colors font-medium text-sm"
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  )
}

export default Settings