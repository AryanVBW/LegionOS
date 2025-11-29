import React, { useState, useRef, useEffect } from "react"
import { Button } from "../ui/button"
import { X, Send, Loader2, Bot } from "lucide-react"

interface Message {
  role: "user" | "assistant"
  content: string
  timestamp: number
}

interface ChatWindowProps {
  onClose: () => void
}

interface AISettings {
  selectedProvider: string
  providers: Record<string, { selectedChatModel?: string; name?: string }>
}

const ChatWindow: React.FC<ChatWindowProps> = ({ onClose }) => {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [aiStatus, setAiStatus] = useState<{ provider: string; model: string } | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Load AI settings to show current provider/model
  useEffect(() => {
    const loadAIStatus = async () => {
      try {
        const settings = await window.electronAPI.getAISettings() as AISettings | null
        if (settings?.selectedProvider && settings?.providers) {
          const provider = settings.selectedProvider
          const providerConfig = settings.providers[provider]
          if (providerConfig?.selectedChatModel) {
            setAiStatus({
              provider: providerConfig.name || provider,
              model: providerConfig.selectedChatModel
            })
          }
        }
      } catch (error) {
        console.error('Failed to load AI settings:', error)
      }
    }
    loadAIStatus()
  }, [])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleSend = async () => {
    if (!input.trim() || isLoading) return

    const userMessage: Message = {
      role: "user",
      content: input,
      timestamp: Date.now()
    }

    setMessages(prev => [...prev, userMessage])
    setInput("")
    setIsLoading(true)

    try {
      const response = await window.electronAPI.sendChatMessage(input) as { text?: string; message?: string }
      
      // Handle response - ChatHelper returns { text: string }
      const responseText = response?.text || response?.message || "I'm here to help!"

      const assistantMessage: Message = {
        role: "assistant",
        content: responseText,
        timestamp: Date.now()
      }

      setMessages(prev => [...prev, assistantMessage])
    } catch (error: any) {
      console.error("Chat error:", error)
      const errorMessage: Message = {
        role: "assistant",
        content: error?.message || "Sorry, I encountered an error. Please try again.",
        timestamp: Date.now()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="w-80 max-h-[420px] flex flex-col bg-black/90 backdrop-blur-xl rounded-lg border border-white/15 shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/10 bg-gradient-to-r from-blue-500/10 to-purple-500/10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500/30 to-purple-500/30 flex items-center justify-center">
            <Bot className="w-4 h-4 text-blue-300" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">AI Assistant</h3>
            {aiStatus ? (
              <p className="text-[10px] text-white/50 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400"></span>
                {aiStatus.provider} • {aiStatus.model.length > 20 ? aiStatus.model.slice(0, 20) + '...' : aiStatus.model}
              </p>
            ) : (
              <p className="text-[10px] text-yellow-400/70 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-yellow-400"></span>
                Configure AI in Settings
              </p>
            )}
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onClose}
          className="text-white/60 hover:text-white hover:bg-white/10"
        >
          <X className="w-3.5 h-3.5" />
        </Button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2 scrollbar-thin min-h-[120px] max-h-[260px]">
        {messages.length === 0 && (
          <div className="text-center text-white/40 text-[11px] py-6">
            Start a conversation...
          </div>
        )}
        {messages.map((message, index) => (
          <div
            key={index}
            className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-md px-2.5 py-1.5 ${message.role === "user"
                ? "bg-blue-500 text-white"
                : "bg-white/10 text-white/90"
                }`}
            >
              <p className="text-[11px] leading-relaxed whitespace-pre-wrap">{message.content}</p>
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white/10 text-white/90 rounded-md px-2.5 py-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="flex gap-1.5 p-2 border-t border-white/10 bg-black/40">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Type a message..."
          disabled={isLoading}
          className="flex-1 h-7 px-2.5 py-1 text-[11px] rounded-md bg-white/5 border border-white/10 text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-blue-500/50 focus:border-blue-500/50 focus:bg-white/10 hover:bg-white/8 hover:border-white/20 transition-all duration-200 disabled:opacity-50"
        />
        <Button
          onClick={handleSend}
          disabled={isLoading || !input.trim()}
          size="icon-sm"
          className="bg-blue-500 hover:bg-blue-600 text-white h-7 w-7"
        >
          <Send className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  )
}

export default ChatWindow
