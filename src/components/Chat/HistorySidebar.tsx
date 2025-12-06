/**
 * HistorySidebar - Premium slide-in sidebar for chat history
 * Displays all previous chat sessions within the chat window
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

interface HistorySidebarProps {
    isOpen: boolean
    onClose: () => void
    onResumeSession: (sessionId: string) => void
}

export default function HistorySidebar({ isOpen, onClose, onResumeSession }: HistorySidebarProps) {
    const [sessions, setSessions] = useState<ChatSession[]>([])
    const [selectedSession, setSelectedSession] = useState<ChatSession | null>(null)
    const [sessionMessages, setSessionMessages] = useState<ChatMessage[]>([])
    const [searchQuery, setSearchQuery] = useState('')
    const [isLoading, setIsLoading] = useState(true)
    const [isLoadingMessages, setIsLoadingMessages] = useState(false)
    const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
    const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

    // Load sessions on mount and when opened
    useEffect(() => {
        if (isOpen) {
            loadSessions()
        }
    }, [isOpen])

    const loadSessions = async () => {
        setIsLoading(true)
        try {
            const loadedSessions = await window.electronAPI.chatGetSessions()
            setSessions(loadedSessions || [])
        } catch (error) {
            console.error('Error loading sessions:', error)
            showNotification('error', 'Failed to load history')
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
                showNotification('success', 'Session resumed')
                onResumeSession(session.id)
                onClose()
            } else {
                showNotification('error', result.error || 'Failed to resume')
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
                showNotification('success', 'Deleted')
            } else {
                showNotification('error', result.error || 'Failed to delete')
            }
        } catch (error) {
            console.error('Error deleting session:', error)
            showNotification('error', 'Failed to delete')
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
                showNotification('success', 'Exported')
            }
        } catch (error) {
            console.error('Error exporting:', error)
            showNotification('error', 'Export failed')
        }
    }

    const handleClearAllHistory = async () => {
        if (!window.confirm('Delete ALL chat history? This cannot be undone.')) {
            return
        }
        try {
            const result = await window.electronAPI.chatClearAllHistory()
            if (result.success) {
                setSessions([])
                setSelectedSession(null)
                setSessionMessages([])
                showNotification('success', 'All cleared')
            } else {
                showNotification('error', result.error || 'Failed to clear')
            }
        } catch (error) {
            console.error('Error clearing:', error)
            showNotification('error', 'Failed to clear')
        }
    }

    const handleSearch = async () => {
        if (!searchQuery.trim()) {
            loadSessions()
            return
        }
        try {
            const results = await window.electronAPI.chatSearchMessages(searchQuery)
            const sessionIds = new Set(results.map((m: ChatMessage) => m.sessionId))
            const filteredSessions = sessions.filter(s => sessionIds.has(s.id))
            setSessions(filteredSessions)
        } catch (error) {
            console.error('Error searching:', error)
        }
    }

    const showNotification = (type: 'success' | 'error', message: string) => {
        setNotification({ type, message })
        setTimeout(() => setNotification(null), 2000)
    }

    const formatDate = (timestamp: number) => {
        const date = new Date(timestamp)
        const now = new Date()
        const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))

        if (diffDays === 0) {
            return `Today ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        } else if (diffDays === 1) {
            return `Yesterday`
        } else if (diffDays < 7) {
            return date.toLocaleDateString([], { weekday: 'short' })
        } else {
            return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
        }
    }

    const truncateContent = (content: string, maxLength: number = 60) => {
        if (content.length <= maxLength) return content
        return content.substring(0, maxLength) + '...'
    }

    // Handle backdrop click
    const handleBackdropClick = (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) {
            onClose()
        }
    }

    if (!isOpen) return null

    return (
        <>
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/40 backdrop-blur-sm z-40 transition-opacity duration-300"
                onClick={handleBackdropClick}
                style={{ opacity: isOpen ? 1 : 0 }}
            />

            {/* Sidebar */}
            <div
                className={`absolute top-0 right-0 h-full w-[320px] bg-gradient-to-bl from-[#0d0d12] via-[#0a0a0f] to-[#080810] border-l border-white/10 z-50 flex flex-col overflow-hidden shadow-2xl transition-transform duration-300 ease-out ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
            >
                {/* Premium glow effects */}
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div className="absolute -top-20 -right-20 w-40 h-40 bg-blue-500/10 rounded-full blur-3xl" />
                    <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-purple-500/8 rounded-full blur-3xl" />
                </div>

                {/* Header */}
                <div className="relative z-10 flex items-center justify-between px-4 py-3 border-b border-white/8">
                    <div className="flex items-center gap-2.5">
                        <div className="relative">
                            <div className="absolute inset-0 bg-gradient-to-br from-blue-500/30 to-purple-500/30 rounded-lg blur-md" />
                            <div className="relative p-1.5 bg-gradient-to-br from-blue-500/20 to-purple-500/20 rounded-lg border border-white/10">
                                <HistoryIcon className="w-3.5 h-3.5 text-blue-400" />
                            </div>
                        </div>
                        <div>
                            <h2 className="text-xs font-semibold text-white">History</h2>
                            <div className="flex items-center gap-1">
                                <Sparkles className="w-2 h-2 text-purple-400" />
                                <span className="text-[9px] text-gray-500">{sessions.length} conversations</span>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-1">
                        <button
                            onClick={loadSessions}
                            className="p-1.5 rounded-lg hover:bg-white/5 text-gray-400 hover:text-white transition-all"
                            title="Refresh"
                        >
                            <RefreshCw className="w-3 h-3" />
                        </button>
                        <button
                            onClick={handleExportHistory}
                            className="p-1.5 rounded-lg hover:bg-white/5 text-gray-400 hover:text-white transition-all"
                            title="Export"
                        >
                            <Download className="w-3 h-3" />
                        </button>
                        <button
                            onClick={onClose}
                            className="p-1.5 rounded-lg hover:bg-white/5 text-gray-400 hover:text-white transition-all"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>

                {/* Search */}
                <div className="relative z-10 px-3 py-2 border-b border-white/5">
                    <div className="relative group">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-500 group-focus-within:text-blue-400 transition-colors" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                            placeholder="Search..."
                            className="w-full pl-7 pr-7 py-1.5 bg-white/5 border border-white/8 rounded-lg text-[10px] text-white placeholder-gray-500 focus:outline-none focus:border-blue-500/30 focus:bg-white/[0.07] transition-all"
                        />
                        {searchQuery && (
                            <button
                                onClick={() => {
                                    setSearchQuery('')
                                    loadSessions()
                                }}
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-white/10"
                            >
                                <X className="w-2.5 h-2.5 text-gray-400" />
                            </button>
                        )}
                    </div>
                </div>

                {/* Notification */}
                {notification && (
                    <div className={`relative z-10 mx-3 mt-2 px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-[10px] ${notification.type === 'success'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-red-500/10 text-red-400 border border-red-500/20'
                        }`}>
                        {notification.type === 'success' ? (
                            <CheckCircle className="w-3 h-3" />
                        ) : (
                            <AlertCircle className="w-3 h-3" />
                        )}
                        <span>{notification.message}</span>
                    </div>
                )}

                {/* Content */}
                <div className="relative z-10 flex-1 flex overflow-hidden">
                    {/* Sessions List */}
                    <div className={`${selectedSession ? 'w-1/2' : 'w-full'} overflow-y-auto custom-scrollbar transition-all duration-200`}>
                        {isLoading ? (
                            <div className="flex flex-col items-center justify-center h-full gap-2 py-8">
                                <RefreshCw className="w-5 h-5 text-blue-400 animate-spin" />
                                <p className="text-[10px] text-gray-500">Loading...</p>
                            </div>
                        ) : sessions.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-gray-400 p-6">
                                <div className="p-3 bg-white/5 rounded-xl border border-white/10 mb-3">
                                    <MessageSquare className="w-6 h-6 text-gray-500" />
                                </div>
                                <p className="text-[10px] text-gray-400">No history yet</p>
                                <p className="text-[9px] text-gray-600 mt-0.5">Start chatting to see it here</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-white/5">
                                {sessions.map((session) => (
                                    <div
                                        key={session.id}
                                        onClick={() => handleSelectSession(session)}
                                        className={`group p-3 cursor-pointer transition-all duration-200 ${selectedSession?.id === session.id
                                                ? 'bg-gradient-to-r from-blue-500/10 to-purple-500/5 border-l-2 border-blue-500'
                                                : 'hover:bg-white/[0.03] border-l-2 border-transparent'
                                            }`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex-1 min-w-0">
                                                <h3 className="font-medium text-[11px] truncate text-gray-200 group-hover:text-white transition-colors">
                                                    {session.title || 'Untitled'}
                                                </h3>
                                                <div className="flex items-center gap-1.5 mt-1 text-[9px] text-gray-500">
                                                    <Calendar className="w-2.5 h-2.5" />
                                                    <span>{formatDate(session.startedAt)}</span>
                                                    <span className="text-gray-600">•</span>
                                                    <span>{session.messageCount} msgs</span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        handleResumeSession(session)
                                                    }}
                                                    className="p-1 bg-blue-500/10 hover:bg-blue-500/20 rounded transition-all"
                                                    title="Resume"
                                                >
                                                    <ChevronRight className="w-3 h-3 text-blue-400" />
                                                </button>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        setConfirmDelete(session.id)
                                                    }}
                                                    className="p-1 bg-red-500/10 hover:bg-red-500/20 rounded transition-all"
                                                    title="Delete"
                                                >
                                                    <Trash2 className="w-3 h-3 text-red-400" />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Delete Confirmation */}
                                        {confirmDelete === session.id && (
                                            <div className="mt-2 p-2 bg-red-500/5 border border-red-500/20 rounded-lg">
                                                <p className="text-[9px] text-red-400 mb-1.5">Delete?</p>
                                                <div className="flex gap-1.5">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            handleDeleteSession(session.id)
                                                        }}
                                                        className="px-2 py-1 bg-red-500/20 hover:bg-red-500/30 text-red-400 text-[9px] rounded font-medium transition-colors"
                                                    >
                                                        Delete
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            setConfirmDelete(null)
                                                        }}
                                                        className="px-2 py-1 bg-white/5 hover:bg-white/10 text-gray-400 text-[9px] rounded font-medium transition-colors"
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
                    {selectedSession && (
                        <div className="w-1/2 overflow-y-auto custom-scrollbar border-l border-white/5 bg-black/20">
                            <div className="p-3">
                                <div className="flex items-center justify-between mb-3">
                                    <div>
                                        <h3 className="font-medium text-[10px] text-gray-200 truncate max-w-[100px]">
                                            {selectedSession.title || 'Untitled'}
                                        </h3>
                                        <p className="text-[8px] text-gray-500 mt-0.5">
                                            {sessionMessages.filter(m => m.role !== 'system').length} messages
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => handleResumeSession(selectedSession)}
                                        className="px-2 py-1 bg-gradient-to-r from-blue-500/20 to-purple-500/20 hover:from-blue-500/30 hover:to-purple-500/30 text-blue-400 text-[9px] rounded-lg flex items-center gap-1 transition-all border border-blue-500/20"
                                    >
                                        <ChevronRight className="w-2.5 h-2.5" />
                                        Resume
                                    </button>
                                </div>

                                {isLoadingMessages ? (
                                    <div className="flex flex-col items-center justify-center py-8 gap-2">
                                        <RefreshCw className="w-4 h-4 text-blue-400 animate-spin" />
                                        <p className="text-[9px] text-gray-500">Loading...</p>
                                    </div>
                                ) : sessionMessages.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-8">
                                        <MessageSquare className="w-5 h-5 text-gray-500 mb-2" />
                                        <p className="text-[9px] text-gray-500">No messages</p>
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {sessionMessages.filter(m => m.role !== 'system').slice(0, 10).map((message) => (
                                            <div
                                                key={message.id}
                                                className={`p-2 rounded-lg ${message.role === 'user'
                                                        ? 'bg-blue-500/10 border border-blue-500/10'
                                                        : 'bg-white/[0.03] border border-white/5'
                                                    }`}
                                            >
                                                <div className="flex items-center gap-1.5 mb-1">
                                                    <div className={`w-4 h-4 rounded flex items-center justify-center text-[8px] font-medium ${message.role === 'user'
                                                            ? 'bg-blue-500/20 text-blue-400'
                                                            : 'bg-purple-500/20 text-purple-400'
                                                        }`}>
                                                        {message.role === 'user' ? 'Y' : 'A'}
                                                    </div>
                                                    <span className={`text-[8px] font-medium ${message.role === 'user' ? 'text-blue-400' : 'text-purple-400'
                                                        }`}>
                                                        {message.role === 'user' ? 'You' : 'AI'}
                                                    </span>
                                                </div>
                                                <p className="text-[9px] text-gray-300 whitespace-pre-wrap leading-relaxed">
                                                    {truncateContent(message.content, 100)}
                                                </p>
                                            </div>
                                        ))}
                                        {sessionMessages.filter(m => m.role !== 'system').length > 10 && (
                                            <p className="text-center text-[8px] text-gray-500 py-1">
                                                +{sessionMessages.filter(m => m.role !== 'system').length - 10} more messages
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                {sessions.length > 0 && (
                    <div className="relative z-10 px-3 py-2 border-t border-white/5 bg-black/20">
                        <button
                            onClick={handleClearAllHistory}
                            className="group flex items-center gap-1.5 text-[9px] text-red-400/70 hover:text-red-400 transition-all"
                        >
                            <Trash2 className="w-3 h-3 group-hover:scale-110 transition-transform" />
                            <span>Clear All</span>
                        </button>
                    </div>
                )}
            </div>

            {/* Custom scrollbar styles */}
            <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 2px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.2);
        }
      `}</style>
        </>
    )
}
