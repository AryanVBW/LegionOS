/**
 * History Page - Chat Session History Management
 * Displays all previous chat sessions with timestamps
 * Allows users to reopen, continue, and manage past conversations
 */

import React, { useState, useEffect, useCallback } from 'react'
import { 
  MessageSquare, 
  Clock, 
  Trash2, 
  Search, 
  Calendar,
  ChevronRight,
  RefreshCw,
  Download,
  AlertCircle,
  CheckCircle,
  X,
  Plus,
  ArrowLeft,
  Sparkles,
  History as HistoryIcon
} from 'lucide-react'

interface ChatSession {
  id: string
  startedAt: number
  lastMessageAt: number
  messageCount: number
  title?: string
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
  mcpUsed?: string[]
  sessionId: string
}

interface HistoryProps {
  onNavigateBack?: () => void
}

export default function History({ onNavigateBack }: HistoryProps) {
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [selectedSession, setSelectedSession] = useState<ChatSession | null>(null)
  const [sessionMessages, setSessionMessages] = useState<ChatMessage[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingMessages, setIsLoadingMessages] = useState(false)
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  // Load sessions on mount
  useEffect(() => {
    loadSessions()
  }, [])

  const loadSessions = async () => {
    setIsLoading(true)
    try {
      const loadedSessions = await window.electronAPI.chatGetSessions()
      setSessions(loadedSessions || [])
    } catch (error) {
      console.error('Error loading sessions:', error)
      showNotification('error', 'Failed to load chat history')
    } finally {
      setIsLoading(false)
    }
  }

  const loadSessionMessages = async (sessionId: string) => {
    setIsLoadingMessages(true)
    try {
      const messages = await window.electronAPI.chatGetSessionMessages(sessionId)
      setSessionMessages(messages || [])
    } catch (error) {
      console.error('Error loading messages:', error)
      showNotification('error', 'Failed to load session messages')
    } finally {
      setIsLoadingMessages(false)
    }
  }

  const handleSelectSession = async (session: ChatSession) => {
    setSelectedSession(session)
    await loadSessionMessages(session.id)
  }

  const handleResumeSession = async (session: ChatSession) => {
    try {
      const result = await window.electronAPI.chatReloadSession(session.id)
      if (result.success) {
        showNotification('success', `Resumed session: ${session.title || 'Untitled'}`)
        // Navigate to chat - this would typically be handled by a router or state management
        // For now, we'll just show a success message
      } else {
        showNotification('error', result.error || 'Failed to resume session')
      }
    } catch (error) {
      console.error('Error resuming session:', error)
      showNotification('error', 'Failed to resume session')
    }
  }

  const handleDeleteSession = async (sessionId: string) => {
    try {
      const result = await window.electronAPI.chatDeleteSession(sessionId)
      if (result.success) {
        setSessions(prev => prev.filter(s => s.id !== sessionId))
        if (selectedSession?.id === sessionId) {
          setSelectedSession(null)
          setSessionMessages([])
        }
        showNotification('success', 'Session deleted')
      } else {
        showNotification('error', result.error || 'Failed to delete session')
      }
    } catch (error) {
      console.error('Error deleting session:', error)
      showNotification('error', 'Failed to delete session')
    }
    setConfirmDelete(null)
  }

  const handleExportHistory = async () => {
    try {
      const data = await window.electronAPI.chatExportHistory()
      if (data) {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `chat-history-${new Date().toISOString().split('T')[0]}.json`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
        showNotification('success', 'History exported successfully')
      }
    } catch (error) {
      console.error('Error exporting history:', error)
      showNotification('error', 'Failed to export history')
    }
  }

  const handleClearAllHistory = async () => {
    if (!window.confirm('Are you sure you want to delete ALL chat history? This cannot be undone.')) {
      return
    }
    try {
      const result = await window.electronAPI.chatClearAllHistory()
      if (result.success) {
        setSessions([])
        setSelectedSession(null)
        setSessionMessages([])
        showNotification('success', 'All history cleared')
      } else {
        showNotification('error', result.error || 'Failed to clear history')
      }
    } catch (error) {
      console.error('Error clearing history:', error)
      showNotification('error', 'Failed to clear history')
    }
  }

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      loadSessions()
      return
    }
    try {
      const results = await window.electronAPI.chatSearchMessages(searchQuery)
      // Group results by session
      const sessionIds = new Set(results.map((m: ChatMessage) => m.sessionId))
      const filteredSessions = sessions.filter(s => sessionIds.has(s.id))
      setSessions(filteredSessions)
    } catch (error) {
      console.error('Error searching:', error)
    }
  }

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 3000)
  }

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp)
    const now = new Date()
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))
    
    if (diffDays === 0) {
      return `Today at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    } else if (diffDays === 1) {
      return `Yesterday at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    } else if (diffDays < 7) {
      return date.toLocaleDateString([], { weekday: 'long', hour: '2-digit', minute: '2-digit' })
    } else {
      return date.toLocaleDateString([], { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    }
  }

  const formatDuration = (start: number, end: number) => {
    const diffMs = end - start
    const diffMins = Math.floor(diffMs / (1000 * 60))
    const diffHours = Math.floor(diffMins / 60)
    
    if (diffHours > 0) {
      return `${diffHours}h ${diffMins % 60}m`
    }
    return `${diffMins}m`
  }

  const truncateContent = (content: string, maxLength: number = 100) => {
    if (content.length <= maxLength) return content
    return content.substring(0, maxLength) + '...'
  }

  return (
    <div className="flex flex-col h-full min-h-[500px] w-[600px] bg-gradient-to-br from-[#0a0a0f] via-[#12121a] to-[#0a0a0f] text-white relative overflow-hidden">
      {/* Premium background effects */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-900/10 via-transparent to-transparent" />
      </div>
      
      {/* Header */}
      <div className="relative z-10 flex items-center justify-between p-5 border-b border-white/5 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          {/* Back Button */}
          {onNavigateBack && (
            <button
              onClick={onNavigateBack}
              className="group p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 transition-all duration-300 hover:scale-105 active:scale-95"
              title="Go Back"
            >
              <ArrowLeft className="w-4 h-4 text-gray-400 group-hover:text-white transition-colors" />
            </button>
          )}
          
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl blur-lg opacity-50" />
              <div className="relative p-2.5 bg-gradient-to-br from-blue-500/20 to-purple-500/20 rounded-xl border border-white/10">
                <HistoryIcon className="w-5 h-5 text-blue-400" />
              </div>
            </div>
            <div>
              <h1 className="text-lg font-semibold bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">Chat History</h1>
              <div className="flex items-center gap-2">
                <Sparkles className="w-3 h-3 text-purple-400" />
                <p className="text-xs text-gray-500">{sessions.length} conversation{sessions.length !== 1 ? 's' : ''}</p>
              </div>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={loadSessions}
            className="group p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 transition-all duration-300 hover:scale-105 active:scale-95"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4 text-gray-400 group-hover:text-white transition-colors" />
          </button>
          <button
            onClick={handleExportHistory}
            className="group p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 transition-all duration-300 hover:scale-105 active:scale-95"
            title="Export History"
          >
            <Download className="w-4 h-4 text-gray-400 group-hover:text-white transition-colors" />
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative z-10 p-4 border-b border-white/5">
        <div className="relative group">
          <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-purple-500/20 rounded-xl blur-xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-500" />
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-blue-400 transition-colors" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Search conversations..."
            className="relative w-full pl-11 pr-10 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500/30 focus:bg-white/[0.07] transition-all duration-300"
          />
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery('')
                loadSessions()
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4 text-gray-400 hover:text-white" />
            </button>
          )}
        </div>
      </div>

      {/* Notification */}
      {notification && (
        <div className={`relative z-10 mx-4 mt-3 p-3.5 rounded-xl flex items-center gap-3 backdrop-blur-sm animate-in slide-in-from-top-2 duration-300 ${
          notification.type === 'success' 
            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
            : 'bg-red-500/10 text-red-400 border border-red-500/20'
        }`}>
          <div className={`p-1.5 rounded-lg ${
            notification.type === 'success' ? 'bg-emerald-500/20' : 'bg-red-500/20'
          }`}>
            {notification.type === 'success' ? (
              <CheckCircle className="w-4 h-4" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
          </div>
          <span className="text-sm font-medium">{notification.message}</span>
        </div>
      )}

      {/* Content */}
      <div className="relative z-10 flex-1 flex overflow-hidden">
        {/* Sessions List */}
        <div className="w-1/2 border-r border-white/5 overflow-y-auto custom-scrollbar">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-full gap-3">
              <div className="relative">
                <div className="absolute inset-0 bg-blue-500/20 rounded-full blur-xl animate-pulse" />
                <RefreshCw className="relative w-8 h-8 text-blue-400 animate-spin" />
              </div>
              <p className="text-sm text-gray-500">Loading history...</p>
            </div>
          ) : sessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400 p-8">
              <div className="relative mb-4">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/20 to-purple-500/20 rounded-2xl blur-2xl" />
                <div className="relative p-4 bg-white/5 rounded-2xl border border-white/10">
                  <MessageSquare className="w-10 h-10 text-gray-500" />
                </div>
              </div>
              <p className="text-sm font-medium text-gray-400">No chat history yet</p>
              <p className="text-xs mt-1 text-gray-600">Start a conversation to see it here</p>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {sessions.map((session, index) => (
                <div
                  key={session.id}
                  onClick={() => handleSelectSession(session)}
                  className={`group p-4 cursor-pointer transition-all duration-300 ${
                    selectedSession?.id === session.id
                      ? 'bg-gradient-to-r from-blue-500/10 to-purple-500/5 border-l-2 border-blue-500'
                      : 'hover:bg-white/[0.03] border-l-2 border-transparent'
                  }`}
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-sm truncate text-gray-200 group-hover:text-white transition-colors">
                        {session.title || 'Untitled Chat'}
                      </h3>
                      <div className="flex items-center gap-2 mt-1.5 text-xs text-gray-500">
                        <Calendar className="w-3 h-3" />
                        <span>{formatDate(session.startedAt)}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="px-2 py-0.5 bg-white/5 rounded-full text-[10px] text-gray-400 border border-white/5">
                          {session.messageCount} messages
                        </span>
                        <span className="px-2 py-0.5 bg-white/5 rounded-full text-[10px] text-gray-400 border border-white/5">
                          {formatDuration(session.startedAt, session.lastMessageAt)}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-1 ml-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleResumeSession(session)
                        }}
                        className="p-2 bg-blue-500/10 hover:bg-blue-500/20 rounded-lg transition-all duration-200 hover:scale-105"
                        title="Resume this session"
                      >
                        <ChevronRight className="w-4 h-4 text-blue-400" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          setConfirmDelete(session.id)
                        }}
                        className="p-2 bg-red-500/10 hover:bg-red-500/20 rounded-lg transition-all duration-200 hover:scale-105"
                        title="Delete session"
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  </div>

                  {/* Delete Confirmation */}
                  {confirmDelete === session.id && (
                    <div className="mt-3 p-3 bg-red-500/5 border border-red-500/20 rounded-xl animate-in fade-in slide-in-from-top-1 duration-200">
                      <p className="text-xs text-red-400 mb-2.5 font-medium">Delete this session?</p>
                      <div className="flex gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDeleteSession(session.id)
                          }}
                          className="px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 text-xs rounded-lg font-medium transition-colors"
                        >
                          Delete
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setConfirmDelete(null)
                          }}
                          className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-gray-400 text-xs rounded-lg font-medium transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Message Preview */}
        <div className="w-1/2 overflow-y-auto custom-scrollbar bg-black/20">
          {selectedSession ? (
            <div className="p-5">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="font-medium text-gray-200">{selectedSession.title || 'Untitled Chat'}</h2>
                  <p className="text-xs text-gray-500 mt-0.5">{sessionMessages.filter(m => m.role !== 'system').length} messages</p>
                </div>
                <button
                  onClick={() => handleResumeSession(selectedSession)}
                  className="group px-4 py-2 bg-gradient-to-r from-blue-500/20 to-purple-500/20 hover:from-blue-500/30 hover:to-purple-500/30 text-blue-400 text-sm rounded-xl flex items-center gap-2 transition-all duration-300 border border-blue-500/20 hover:border-blue-500/30 hover:scale-105"
                >
                  <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform duration-300" />
                  Resume
                </button>
              </div>

              {isLoadingMessages ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <RefreshCw className="w-6 h-6 text-blue-400 animate-spin" />
                  <p className="text-sm text-gray-500">Loading messages...</p>
                </div>
              ) : sessionMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <div className="p-3 bg-white/5 rounded-xl border border-white/10 mb-3">
                    <MessageSquare className="w-6 h-6 text-gray-500" />
                  </div>
                  <p className="text-sm text-gray-500">No messages in this session</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {sessionMessages.filter(m => m.role !== 'system').map((message, index) => (
                    <div
                      key={message.id}
                      className={`p-4 rounded-xl transition-all duration-300 hover:scale-[1.01] ${
                        message.role === 'user'
                          ? 'bg-gradient-to-br from-blue-500/10 to-blue-500/5 border border-blue-500/10'
                          : 'bg-white/[0.03] border border-white/5'
                      }`}
                      style={{ animationDelay: `${index * 30}ms` }}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-medium ${
                            message.role === 'user' 
                              ? 'bg-blue-500/20 text-blue-400' 
                              : 'bg-purple-500/20 text-purple-400'
                          }`}>
                            {message.role === 'user' ? 'Y' : 'A'}
                          </div>
                          <span className={`text-xs font-medium ${
                            message.role === 'user' ? 'text-blue-400' : 'text-purple-400'
                          }`}>
                            {message.role === 'user' ? 'You' : 'Assistant'}
                          </span>
                        </div>
                        <span className="text-[10px] text-gray-600 bg-white/5 px-2 py-0.5 rounded-full">
                          {new Date(message.timestamp).toLocaleTimeString([], { 
                            hour: '2-digit', 
                            minute: '2-digit' 
                          })}
                        </span>
                      </div>
                      <p className="text-sm text-gray-300 whitespace-pre-wrap leading-relaxed">
                        {truncateContent(message.content, 300)}
                      </p>
                      {message.mcpUsed && message.mcpUsed.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-white/5">
                          {message.mcpUsed.map((mcp, i) => (
                            <span
                              key={i}
                              className="px-2 py-1 bg-purple-500/10 text-purple-400 text-[10px] rounded-lg border border-purple-500/20 font-medium"
                            >
                              {mcp}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-gray-400 p-8">
              <div className="relative mb-4">
                <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-blue-500/10 rounded-2xl blur-2xl" />
                <div className="relative p-4 bg-white/5 rounded-2xl border border-white/10">
                  <MessageSquare className="w-8 h-8 text-gray-500" />
                </div>
              </div>
              <p className="text-sm font-medium text-gray-400">Select a session to preview</p>
              <p className="text-xs mt-1 text-gray-600">Click on any conversation to see messages</p>
            </div>
          )}
        </div>
      </div>
      
      {/* Custom scrollbar styles */}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.2);
        }
      `}</style>

      {/* Footer Actions */}
      {sessions.length > 0 && (
        <div className="relative z-10 p-4 border-t border-white/5 bg-black/20 backdrop-blur-sm">
          <button
            onClick={handleClearAllHistory}
            className="group flex items-center gap-2 text-xs text-red-400/70 hover:text-red-400 transition-all duration-300"
          >
            <Trash2 className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
            <span>Clear All History</span>
          </button>
        </div>
      )}
    </div>
  )
}
