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
            {/* Backdrop - Enhanced blur */}
            <div
                className="absolute inset-0 z-40 transition-opacity duration-300"
                onClick={handleBackdropClick}
                style={{
                    opacity: isOpen ? 1 : 0,
                    background: 'rgba(0, 0, 0, 0.3)',
                    backdropFilter: 'blur(8px)',
                    WebkitBackdropFilter: 'blur(8px)',
                }}
            />

            {/* Sidebar - Darker PowerHub Style Glass Effect */}
            <div
                className={`absolute top-0 right-0 h-full w-[320px] border-l border-white/8 z-50 flex flex-col overflow-hidden transition-transform duration-300 ease-out ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
                style={{
                    background: 'rgba(20, 22, 28, 0.95)',
                    backdropFilter: 'blur(40px) saturate(180%)',
                    WebkitBackdropFilter: 'blur(40px) saturate(180%)',
                    boxShadow: '-10px 0 40px rgba(0, 0, 0, 0.5), inset 1px 0 0 rgba(255, 255, 255, 0.04)'
                }}
            >
                {/* Premium glow effects - Subtle */}
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div className="absolute -top-20 -right-20 w-40 h-40 bg-blue-500/8 rounded-full blur-3xl" />
                    <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-purple-500/5 rounded-full blur-3xl" />
                </div>

                {/* Glass inner glow - Subtle */}
                <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                        background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.03) 0%, transparent 50%)',
                    }}
                />

                {/* Header - Darker Glass effect */}
                <div
                    className="relative z-10 flex items-center justify-between px-4 py-3 border-b border-white/6"
                    style={{
                        background: 'rgba(22, 24, 30, 0.9)',
                        backdropFilter: 'blur(16px)',
                        WebkitBackdropFilter: 'blur(16px)',
                    }}
                >
                    <div className="flex items-center gap-2.5">
                        <div className="relative">
                            <div className="absolute inset-0 bg-gradient-to-br from-blue-500/40 to-purple-500/40 rounded-xl blur-md" />
                            <div
                                className="relative p-1.5 rounded-xl border border-white/15"
                                style={{
                                    background: 'rgba(59, 130, 246, 0.15)',
                                    backdropFilter: 'blur(8px)',
                                    WebkitBackdropFilter: 'blur(8px)',
                                }}
                            >
                                <HistoryIcon className="w-3.5 h-3.5 text-blue-400" />
                            </div>
                        </div>
                        <div>
                            <h2 className="text-xs font-semibold text-white">History</h2>
                            <div className="flex items-center gap-1">
                                <Sparkles className="w-2 h-2 text-purple-400" />
                                <span className="text-[9px] text-white/50">{sessions.length} conversations</span>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-1">
                        <button
                            onClick={loadSessions}
                            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-all"
                            title="Refresh"
                        >
                            <RefreshCw className="w-3 h-3" />
                        </button>
                        <button
                            onClick={handleExportHistory}
                            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-all"
                            title="Export"
                        >
                            <Download className="w-3 h-3" />
                        </button>
                        <button
                            onClick={onClose}
                            className="p-1.5 rounded-lg text-white/50 hover:text-red-400 hover:bg-red-500/10 transition-all"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>

                {/* Search - Glass effect */}
                <div className="relative z-10 px-3 py-2.5 border-b border-white/8">
                    <div className="relative group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-white/40 group-focus-within:text-blue-400 transition-colors" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                            placeholder="Search..."
                            className="w-full pl-8 pr-8 py-2 rounded-xl text-[10px] text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-400/30 transition-all"
                            style={{
                                background: 'rgba(255, 255, 255, 0.06)',
                                border: '1px solid rgba(255, 255, 255, 0.1)',
                                backdropFilter: 'blur(8px)',
                                WebkitBackdropFilter: 'blur(8px)',
                            }}
                        />
                        {searchQuery && (
                            <button
                                onClick={() => {
                                    setSearchQuery('')
                                    loadSessions()
                                }}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-lg hover:bg-white/10"
                            >
                                <X className="w-2.5 h-2.5 text-white/40" />
                            </button>
                        )}
                    </div>
                </div>

                {/* Notification - Glass effect */}
                {notification && (
                    <div
                        className={`relative z-10 mx-3 mt-2 px-3 py-2 rounded-xl flex items-center gap-2 text-[10px] ${notification.type === 'success'
                            ? 'text-emerald-400 border border-emerald-400/25'
                            : 'text-red-400 border border-red-400/25'
                        }`}
                        style={{
                            background: notification.type === 'success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                            backdropFilter: 'blur(12px)',
                            WebkitBackdropFilter: 'blur(12px)',
                        }}
                    >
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
                    {/* Sessions List - Glass scrollbar */}
                    <div className={`${selectedSession ? 'w-1/2' : 'w-full'} overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent transition-all duration-200`}>
                        {isLoading ? (
                            <div className="flex flex-col items-center justify-center h-full gap-2 py-8">
                                <RefreshCw className="w-5 h-5 text-blue-400 animate-spin" />
                                <p className="text-[10px] text-white/50">Loading...</p>
                            </div>
                        ) : sessions.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-white/40 p-6">
                                <div
                                    className="p-3 rounded-2xl border border-white/15 mb-3"
                                    style={{
                                        background: 'rgba(255, 255, 255, 0.05)',
                                        backdropFilter: 'blur(12px)',
                                        WebkitBackdropFilter: 'blur(12px)',
                                    }}
                                >
                                    <MessageSquare className="w-6 h-6 text-white/40" />
                                </div>
                                <p className="text-[10px] text-white/50">No history yet</p>
                                <p className="text-[9px] text-white/30 mt-0.5">Start chatting to see it here</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-white/8">
                                {sessions.map((session) => (
                                    <div
                                        key={session.id}
                                        onClick={() => handleSelectSession(session)}
                                        className={`group p-3 cursor-pointer transition-all duration-200 ${selectedSession?.id === session.id
                                                ? 'border-l-2 border-blue-400'
                                                : 'border-l-2 border-transparent hover:border-white/20'
                                            }`}
                                        style={selectedSession?.id === session.id ? {
                                            background: 'linear-gradient(to right, rgba(59, 130, 246, 0.12), rgba(139, 92, 246, 0.06))',
                                            backdropFilter: 'blur(8px)',
                                            WebkitBackdropFilter: 'blur(8px)',
                                        } : {}}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex-1 min-w-0">
                                                <h3 className="font-medium text-[11px] truncate text-white/80 group-hover:text-white transition-colors">
                                                    {session.title || 'Untitled'}
                                                </h3>
                                                <div className="flex items-center gap-1.5 mt-1 text-[9px] text-white/40">
                                                    <Calendar className="w-2.5 h-2.5" />
                                                    <span>{formatDate(session.startedAt)}</span>
                                                    <span className="text-white/20">•</span>
                                                    <span>{session.messageCount} msgs</span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        handleResumeSession(session)
                                                    }}
                                                    className="p-1.5 rounded-lg transition-all"
                                                    style={{
                                                        background: 'rgba(59, 130, 246, 0.15)',
                                                        border: '1px solid rgba(59, 130, 246, 0.2)',
                                                    }}
                                                    title="Resume"
                                                >
                                                    <ChevronRight className="w-3 h-3 text-blue-400" />
                                                </button>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        setConfirmDelete(session.id)
                                                    }}
                                                    className="p-1.5 rounded-lg transition-all"
                                                    style={{
                                                        background: 'rgba(239, 68, 68, 0.15)',
                                                        border: '1px solid rgba(239, 68, 68, 0.2)',
                                                    }}
                                                    title="Delete"
                                                >
                                                    <Trash2 className="w-3 h-3 text-red-400" />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Delete Confirmation - Glass effect */}
                                        {confirmDelete === session.id && (
                                            <div
                                                className="mt-2 p-2.5 border border-red-400/25 rounded-xl"
                                                style={{
                                                    background: 'rgba(239, 68, 68, 0.08)',
                                                    backdropFilter: 'blur(12px)',
                                                    WebkitBackdropFilter: 'blur(12px)',
                                                }}
                                            >
                                                <p className="text-[9px] text-red-400 mb-1.5">Delete?</p>
                                                <div className="flex gap-1.5">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            handleDeleteSession(session.id)
                                                        }}
                                                        className="px-2.5 py-1.5 text-red-400 text-[9px] rounded-lg font-medium transition-all border border-red-400/30"
                                                        style={{
                                                            background: 'rgba(239, 68, 68, 0.15)',
                                                        }}
                                                    >
                                                        Delete
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            setConfirmDelete(null)
                                                        }}
                                                        className="px-2.5 py-1.5 text-white/60 text-[9px] rounded-lg font-medium transition-all border border-white/15"
                                                        style={{
                                                            background: 'rgba(255, 255, 255, 0.06)',
                                                        }}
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

                    {/* Message Preview - Enhanced glass */}
                    {selectedSession && (
                        <div
                            className="w-1/2 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 border-l border-white/10"
                            style={{
                                background: 'rgba(0, 0, 0, 0.15)',
                                backdropFilter: 'blur(16px)',
                                WebkitBackdropFilter: 'blur(16px)',
                            }}
                        >
                            <div className="p-3">
                                <div className="flex items-center justify-between mb-3">
                                    <div>
                                        <h3 className="font-medium text-[10px] text-white/85 truncate max-w-[100px]">
                                            {selectedSession.title || 'Untitled'}
                                        </h3>
                                        <p className="text-[8px] text-white/40 mt-0.5">
                                            {sessionMessages.filter(m => m.role !== 'system').length} messages
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => handleResumeSession(selectedSession)}
                                        className="px-2.5 py-1.5 text-blue-400 text-[9px] rounded-xl flex items-center gap-1 transition-all border border-blue-400/25"
                                        style={{
                                            background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.15) 0%, rgba(139, 92, 246, 0.15) 100%)',
                                            backdropFilter: 'blur(8px)',
                                            WebkitBackdropFilter: 'blur(8px)',
                                        }}
                                    >
                                        <ChevronRight className="w-2.5 h-2.5" />
                                        Resume
                                    </button>
                                </div>

                                {isLoadingMessages ? (
                                    <div className="flex flex-col items-center justify-center py-8 gap-2">
                                        <RefreshCw className="w-4 h-4 text-blue-400 animate-spin" />
                                        <p className="text-[9px] text-white/40">Loading...</p>
                                    </div>
                                ) : sessionMessages.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-8">
                                        <MessageSquare className="w-5 h-5 text-white/30 mb-2" />
                                        <p className="text-[9px] text-white/40">No messages</p>
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {sessionMessages.filter(m => m.role !== 'system').slice(0, 10).map((message) => (
                                            <div
                                                key={message.id}
                                                className={`p-2.5 rounded-xl border ${message.role === 'user'
                                                        ? 'border-blue-400/20'
                                                        : 'border-white/10'
                                                    }`}
                                                style={{
                                                    background: message.role === 'user'
                                                        ? 'rgba(59, 130, 246, 0.1)'
                                                        : 'rgba(255, 255, 255, 0.04)',
                                                    backdropFilter: 'blur(8px)',
                                                    WebkitBackdropFilter: 'blur(8px)',
                                                }}
                                            >
                                                <div className="flex items-center gap-1.5 mb-1">
                                                    <div
                                                        className={`w-4 h-4 rounded-lg flex items-center justify-center text-[8px] font-medium ${message.role === 'user'
                                                            ? 'text-blue-400'
                                                            : 'text-purple-400'
                                                        }`}
                                                        style={{
                                                            background: message.role === 'user'
                                                                ? 'rgba(59, 130, 246, 0.2)'
                                                                : 'rgba(139, 92, 246, 0.2)',
                                                        }}
                                                    >
                                                        {message.role === 'user' ? 'Y' : 'A'}
                                                    </div>
                                                    <span className={`text-[8px] font-medium ${message.role === 'user' ? 'text-blue-400' : 'text-purple-400'}`}>
                                                        {message.role === 'user' ? 'You' : 'AI'}
                                                    </span>
                                                </div>
                                                <p className="text-[9px] text-white/70 whitespace-pre-wrap leading-relaxed">
                                                    {truncateContent(message.content, 100)}
                                                </p>
                                            </div>
                                        ))}
                                        {sessionMessages.filter(m => m.role !== 'system').length > 10 && (
                                            <p className="text-center text-[8px] text-white/40 py-1">
                                                +{sessionMessages.filter(m => m.role !== 'system').length - 10} more messages
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer - Glass effect */}
                {sessions.length > 0 && (
                    <div
                        className="relative z-10 px-3.5 py-2.5 border-t border-white/10"
                        style={{
                            background: 'rgba(0, 0, 0, 0.2)',
                            backdropFilter: 'blur(12px)',
                            WebkitBackdropFilter: 'blur(12px)',
                        }}
                    >
                        <button
                            onClick={handleClearAllHistory}
                            className="group flex items-center gap-2 px-3 py-1.5 text-[9px] text-red-400/80 hover:text-red-400 rounded-lg transition-all"
                            style={{
                                background: 'rgba(239, 68, 68, 0.08)',
                                border: '1px solid rgba(239, 68, 68, 0.15)',
                            }}
                        >
                            <Trash2 className="w-3 h-3 group-hover:scale-110 transition-transform" />
                            <span>Clear All</span>
                        </button>
                    </div>
                )}
            </div>

            {/* Custom scrollbar styles - Glass themed */}
            <style>{`
        .custom-scrollbar::-webkit-scrollbar,
        .scrollbar-thin::-webkit-scrollbar {
          width: 5px;
        }
        .custom-scrollbar::-webkit-scrollbar-track,
        .scrollbar-thin::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb,
        .scrollbar-thin::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.12);
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover,
        .scrollbar-thin::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.25);
        }
      `}</style>
        </>
    )
}
