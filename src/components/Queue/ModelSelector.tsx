import React, { useState, useEffect } from "react"
import { useToast } from "../../App"
import { X } from "lucide-react"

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

interface ModelSelectorProps {
  onModelSaved?: (provider: AIProvider, model: string) => void
}

const ModelSelector: React.FC<ModelSelectorProps> = ({ onModelSaved }) => {
  const { showToast } = useToast()
  const [isExpanded, setIsExpanded] = useState(false)
  const [selectedProvider, setSelectedProvider] = useState<AIProvider>('openai')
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
      name: 'Google',
      apiKey: '',
      models: [],
      selectedModel: '',
      selectedChatModel: '',
      selectedScreenshotModel: '',
      isLoading: false
    },
    anthropic: {
      name: 'Anthropic',
      apiKey: '',
      models: [],
      selectedModel: '',
      selectedChatModel: '',
      selectedScreenshotModel: '',
      isLoading: false
    }
  })
  const [globalSelectedModel, setGlobalSelectedModel] = useState<{
    provider: AIProvider
    model: string
  } | null>(null)

  // Load saved settings on component mount
  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async () => {
    try {
      const settings = await window.electronAPI.getAISettings()
      if (settings) {
        setSelectedProvider(settings.selectedProvider || 'openai')
        setProviders(prev => ({
          ...prev,
          ...settings.providers
        }))

        // Set global selected model from current provider
        const currentProvider = settings.providers[settings.selectedProvider]
        if (currentProvider?.selectedModel) {
          setGlobalSelectedModel({
            provider: settings.selectedProvider,
            model: currentProvider.selectedModel
          })
        }
      }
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

      // Update global selected model
      const currentProvider = providers[selectedProvider]
      if (currentProvider.selectedModel) {
        const newSelection = {
          provider: selectedProvider,
          model: currentProvider.selectedModel
        }
        setGlobalSelectedModel(newSelection)
        onModelSaved?.(selectedProvider, currentProvider.selectedModel)
        showToast('Model Saved', `${currentProvider.name} - ${currentProvider.selectedModel} is now active`, 'success')
      } else {
        showToast('No Model Selected', 'Please select a model first', 'error')
      }
    } catch (error) {
      console.error('Failed to save settings:', error)
      showToast('Error', 'Failed to save model selection', 'error')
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

  const getAllAvailableModels = () => {
    const allModels: Array<{ provider: AIProvider; providerName: string; model: string }> = []
    Object.entries(providers).forEach(([key, config]) => {
      config.models.forEach(model => {
        allModels.push({
          provider: key as AIProvider,
          providerName: config.name,
          model
        })
      })
    })
    return allModels
  }

  const currentProvider = providers[selectedProvider]
  const allModels = getAllAvailableModels()

  if (!isExpanded) {
    return (
      <div className="flex items-center gap-2">
        {/* Current Selection Display */}
        {globalSelectedModel && (
          <div className="text-[11px] text-white/70 bg-white/5 rounded-md px-2 py-1">
            {providers[globalSelectedModel.provider]?.name}: {globalSelectedModel.model}
          </div>
        )}

        {/* Model Selection Button */}
        <button
          onClick={() => setIsExpanded(true)}
          className="text-[11px] text-white/90 bg-white/10 hover:bg-white/20 transition-colors rounded-md px-2 py-1"
        >
          {globalSelectedModel ? 'Change Model' : 'Select Model'}
        </button>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-black/80 backdrop-blur-md rounded-lg border border-white/10 p-6 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-medium text-white">Select AI Model</h2>
          <button
            onClick={() => setIsExpanded(false)}
            className="text-white/70 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Provider Selection */}
        <div className="mb-6">
          <h3 className="text-sm font-medium text-white mb-3">Provider</h3>
          <div className="flex gap-2">
            {Object.entries(providers).map(([key, config]) => (
              <button
                key={key}
                onClick={() => setSelectedProvider(key as AIProvider)}
                className={`px-3 py-2 rounded-md text-xs transition-colors ${selectedProvider === key
                    ? 'bg-blue-500/30 text-white border border-blue-500/50'
                    : 'bg-white/5 text-white/70 hover:bg-white/10'
                  }`}
              >
                {config.name}
              </button>
            ))}
          </div>
        </div>

        {/* API Key Input */}
        <div className="mb-6">
          <h3 className="text-sm font-medium text-white mb-3">{currentProvider.name} API Key</h3>
          <div className="flex gap-2">
            <input
              type="password"
              placeholder={`Enter your ${currentProvider.name} API key`}
              value={currentProvider.apiKey}
              onChange={(e) => handleApiKeyChange(selectedProvider, e.target.value)}
              className="flex-1 px-3 py-2 bg-white/5 border border-white/10 rounded-md text-white text-xs placeholder-white/50 focus:outline-none focus:border-blue-500/50"
            />
            <button
              onClick={() => fetchModels(selectedProvider)}
              disabled={!currentProvider.apiKey.trim() || currentProvider.isLoading}
              className="px-3 py-2 bg-blue-500/30 hover:bg-blue-500/50 disabled:bg-white/5 disabled:text-white/30 text-white text-xs rounded-md transition-colors"
            >
              {currentProvider.isLoading ? 'Loading...' : 'Fetch Models'}
            </button>
          </div>
        </div>

        {/* Model Selection from Current Provider */}
        {currentProvider.models.length > 0 && (
          <div className="mb-6">
            <h3 className="text-sm font-medium text-white mb-3">{currentProvider.name} Models</h3>
            <select
              value={currentProvider.selectedModel}
              onChange={(e) => handleModelSelect(selectedProvider, e.target.value)}
              className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-md text-white text-xs focus:outline-none focus:border-blue-500/50"
            >
              {currentProvider.models.map((model) => (
                <option key={model} value={model} className="bg-black text-white">
                  {model}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Global Model Selection */}
        {allModels.length > 0 && (
          <div className="mb-6">
            <h3 className="text-sm font-medium text-white mb-3">All Available Models</h3>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {allModels.map((item, index) => (
                <button
                  key={index}
                  onClick={() => {
                    setSelectedProvider(item.provider)
                    handleModelSelect(item.provider, item.model)
                  }}
                  className={`w-full text-left px-3 py-2 rounded-md text-xs transition-colors ${globalSelectedModel?.provider === item.provider && globalSelectedModel?.model === item.model
                      ? 'bg-green-500/30 border border-green-500/50 text-white'
                      : selectedProvider === item.provider && currentProvider.selectedModel === item.model
                        ? 'bg-blue-500/30 border border-blue-500/50 text-white'
                        : 'bg-white/5 text-white/70 hover:bg-white/10'
                    }`}
                >
                  <div className="font-medium">{item.providerName}</div>
                  <div className="text-white/50">{item.model}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3 justify-end">
          <button
            onClick={() => setIsExpanded(false)}
            className="px-4 py-2 bg-white/5 hover:bg-white/10 text-white text-xs rounded-md transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={saveSettings}
            disabled={!currentProvider.selectedModel}
            className="px-4 py-2 bg-blue-500/30 hover:bg-blue-500/50 disabled:bg-white/5 disabled:text-white/30 text-white text-xs rounded-md transition-colors"
          >
            Save Model
          </button>
        </div>
      </div>
    </div>
  )
}

export default ModelSelector