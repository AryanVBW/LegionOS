import React, { useState, useEffect, useRef, useCallback } from "react"
import { useToast } from "../App"
import {
    Keyboard,
    RotateCcw,
    Save,
    Edit2,
    X,
    Check,
    AlertTriangle,
    Command,
    ArrowUp,
    ArrowDown,
    ArrowLeft,
    ArrowRight,
    ChevronLeft,
    Zap,
    Camera,
    Eye,
    MessageSquare,
    Settings,
    RefreshCw,
    Power
} from "lucide-react"

// Shortcut configuration interface
interface ShortcutConfig {
    id: string
    name: string
    description: string
    category: 'primary' | 'navigation' | 'window' | 'system'
    defaultAccelerator: string
    currentAccelerator: string
    iconId: string
}

interface ShortcutsProps {
    onNavigateBack: () => void
}

// localStorage key for persisting shortcuts
const SHORTCUTS_STORAGE_KEY = 'nexus-keyboard-shortcuts'

// Icon mapping for shortcuts
const SHORTCUT_ICONS: Record<string, React.ReactNode> = {
    'instant-capture': <Zap className="w-4 h-4" />,
    'take-screenshot': <Camera className="w-4 h-4" />,
    'toggle-visibility': <Eye className="w-4 h-4" />,
    'toggle-chat': <MessageSquare className="w-4 h-4" />,
    'toggle-settings': <Settings className="w-4 h-4" />,
    'reset-view': <RefreshCw className="w-4 h-4" />,
    'move-window-left': <ArrowLeft className="w-4 h-4" />,
    'move-window-right': <ArrowRight className="w-4 h-4" />,
    'move-window-up': <ArrowUp className="w-4 h-4" />,
    'move-window-down': <ArrowDown className="w-4 h-4" />,
    'quit-app': <Power className="w-4 h-4" />
}

// Category display info
const CATEGORY_INFO: Record<string, { title: string; icon: React.ReactNode; color: string }> = {
    primary: {
        title: "Primary Actions",
        icon: <Keyboard className="w-4 h-4" />,
        color: "bg-white/5 border border-white/10 shadow-sm"
    },
    navigation: {
        title: "Navigation",
        icon: <Command className="w-4 h-4" />,
        color: "bg-white/5 border border-white/10 shadow-sm"
    },
    window: {
        title: "Window Controls",
        icon: <ArrowUp className="w-4 h-4" />,
        color: "bg-white/5 border border-white/10 shadow-sm"
    },
    system: {
        title: "System",
        icon: <AlertTriangle className="w-4 h-4" />,
        color: "bg-white/5 border border-white/10 shadow-sm"
    }
}

// Default shortcuts - local fallback when IPC is not available
const DEFAULT_SHORTCUTS: ShortcutConfig[] = [
    { id: 'instant-capture', name: 'Instant Capture & Process', description: 'Capture current screen and process immediately', category: 'primary', defaultAccelerator: 'CommandOrControl+Enter', currentAccelerator: 'CommandOrControl+Enter', iconId: 'instant-capture' },
    { id: 'take-screenshot', name: 'Take Screenshot', description: 'Take a manual screenshot', category: 'primary', defaultAccelerator: 'CommandOrControl+H', currentAccelerator: 'CommandOrControl+H', iconId: 'take-screenshot' },
    { id: 'toggle-visibility', name: 'Toggle Visibility', description: 'Show or hide the application window', category: 'window', defaultAccelerator: 'CommandOrControl+B', currentAccelerator: 'CommandOrControl+B', iconId: 'toggle-visibility' },
    { id: 'toggle-chat', name: 'Toggle Chat', description: 'Open or close the AI chat interface', category: 'navigation', defaultAccelerator: 'CommandOrControl+C', currentAccelerator: 'CommandOrControl+C', iconId: 'toggle-chat' },
    { id: 'toggle-settings', name: 'Toggle Settings', description: 'Open or close the settings panel', category: 'navigation', defaultAccelerator: 'CommandOrControl+S', currentAccelerator: 'CommandOrControl+S', iconId: 'toggle-settings' },
    { id: 'reset-view', name: 'Reset View', description: 'Cancel requests and return to main view', category: 'navigation', defaultAccelerator: 'CommandOrControl+R', currentAccelerator: 'CommandOrControl+R', iconId: 'reset-view' },
    { id: 'move-window-left', name: 'Move Window Left', description: 'Move the window to the left', category: 'window', defaultAccelerator: 'CommandOrControl+Left', currentAccelerator: 'CommandOrControl+Left', iconId: 'move-window-left' },
    { id: 'move-window-right', name: 'Move Window Right', description: 'Move the window to the right', category: 'window', defaultAccelerator: 'CommandOrControl+Right', currentAccelerator: 'CommandOrControl+Right', iconId: 'move-window-right' },
    { id: 'move-window-up', name: 'Move Window Up', description: 'Move the window up', category: 'window', defaultAccelerator: 'CommandOrControl+Up', currentAccelerator: 'CommandOrControl+Up', iconId: 'move-window-up' },
    { id: 'move-window-down', name: 'Move Window Down', description: 'Move the window down', category: 'window', defaultAccelerator: 'CommandOrControl+Down', currentAccelerator: 'CommandOrControl+Down', iconId: 'move-window-down' },
    { id: 'quit-app', name: 'Quit Application', description: 'Close the application completely', category: 'system', defaultAccelerator: 'CommandOrControl+Q', currentAccelerator: 'CommandOrControl+Q', iconId: 'quit-app' }
]

// Format accelerator for display
function formatAccelerator(accelerator: string): string {
    const isMac = navigator.platform.toLowerCase().includes('mac')

    return accelerator
        .replace(/CommandOrControl/g, isMac ? '⌘' : 'Ctrl')
        .replace(/Control/g, isMac ? '⌃' : 'Ctrl')
        .replace(/Command/g, '⌘')
        .replace(/Alt/g, isMac ? '⌥' : 'Alt')
        .replace(/Option/g, '⌥')
        .replace(/Shift/g, isMac ? '⇧' : 'Shift')
        .replace(/\+/g, ' + ')
}

// Parse key event to accelerator string
function keyEventToAccelerator(e: KeyboardEvent): string | null {
    const modifiers: string[] = []

    if (e.metaKey || e.ctrlKey) {
        modifiers.push('CommandOrControl')
    }
    if (e.altKey) {
        modifiers.push('Alt')
    }
    if (e.shiftKey) {
        modifiers.push('Shift')
    }

    if (modifiers.length === 0) {
        return null // No modifier pressed
    }

    let key = e.key

    // Normalize key names
    if (key === 'ArrowUp') key = 'Up'
    else if (key === 'ArrowDown') key = 'Down'
    else if (key === 'ArrowLeft') key = 'Left'
    else if (key === 'ArrowRight') key = 'Right'
    else if (key === ' ') key = 'Space'
    else if (key === 'Escape') key = 'Esc'
    else if (key.length === 1) key = key.toUpperCase()
    else if (key.startsWith('F') && !isNaN(parseInt(key.slice(1)))) {
        // Function keys
    } else if (['Enter', 'Return', 'Tab', 'Backspace', 'Delete', 'Home', 'End', 'PageUp', 'PageDown', 'Insert'].includes(key)) {
        // Valid keys
    } else if (['Control', 'Alt', 'Shift', 'Meta', 'Command'].includes(key)) {
        return null // Just a modifier key
    } else {
        return null // Unknown key
    }

    return [...modifiers, key].join('+')
}

const Shortcuts: React.FC<ShortcutsProps> = ({ onNavigateBack }) => {
    const { showToast } = useToast()
    const [shortcuts, setShortcuts] = useState<ShortcutConfig[]>([])
    const [editingId, setEditingId] = useState<string | null>(null)
    const [pendingChanges, setPendingChanges] = useState<Record<string, string>>({})
    const [conflicts, setConflicts] = useState<Record<string, string>>({})
    const [isCapturing, setIsCapturing] = useState(false)
    const [capturedKey, setCapturedKey] = useState<string | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [isSaving, setIsSaving] = useState(false)
    const captureRef = useRef<HTMLDivElement>(null)

    // Load shortcuts on mount
    useEffect(() => {
        // Debug: log available electronAPI methods
        console.log('[Shortcuts] electronAPI available:', !!window.electronAPI)
        if (window.electronAPI) {
            console.log('[Shortcuts] getShortcuts:', typeof window.electronAPI.getShortcuts)
            console.log('[Shortcuts] resetShortcuts:', typeof window.electronAPI.resetShortcuts)
            console.log('[Shortcuts] saveShortcuts:', typeof window.electronAPI.saveShortcuts)
            console.log('[Shortcuts] validateShortcut:', typeof window.electronAPI.validateShortcut)
        }

        loadShortcuts()

        // Listen for updates - with defensive check
        let unsubscribe: (() => void) | undefined
        try {
            if (window.electronAPI?.onShortcutsUpdated) {
                unsubscribe = window.electronAPI.onShortcutsUpdated((updatedShortcuts) => {
                    setShortcuts(updatedShortcuts)
                })
            }
        } catch (error) {
            console.error("Error setting up shortcuts listener:", error)
        }

        return () => {
            if (unsubscribe) unsubscribe()
        }
    }, [])

    const loadShortcuts = async () => {
        try {
            setIsLoading(true)

            // First, try to load from localStorage (for persistence)
            const storedData = localStorage.getItem(SHORTCUTS_STORAGE_KEY)
            if (storedData) {
                try {
                    const savedAccelerators: Record<string, string> = JSON.parse(storedData)
                    // Merge saved accelerators with default shortcuts
                    const mergedShortcuts = DEFAULT_SHORTCUTS.map(shortcut => ({
                        ...shortcut,
                        currentAccelerator: savedAccelerators[shortcut.id] || shortcut.defaultAccelerator
                    }))
                    setShortcuts(mergedShortcuts)
                    console.log('[Shortcuts] Loaded shortcuts from localStorage')
                    return
                } catch (parseError) {
                    console.error('[Shortcuts] Error parsing localStorage data:', parseError)
                }
            }

            // Try to load from IPC if available
            if (window.electronAPI?.getShortcuts) {
                console.log('[Shortcuts] Loading shortcuts from IPC...')
                const result = await window.electronAPI.getShortcuts()
                if (result && result.length > 0) {
                    // Map to our format with iconId
                    const mappedShortcuts = result.map((s: any) => ({
                        ...s,
                        iconId: s.iconId || s.id
                    }))
                    setShortcuts(mappedShortcuts)
                    console.log('[Shortcuts] Loaded', result.length, 'shortcuts from IPC')
                    return
                }
            }

            // Fall back to defaults
            console.log('[Shortcuts] Using default shortcuts')
            setShortcuts(DEFAULT_SHORTCUTS)
        } catch (error) {
            console.error("Error loading shortcuts:", error)
            setShortcuts(DEFAULT_SHORTCUTS)
        } finally {
            setIsLoading(false)
        }
    }

    // Handle keyboard capture
    const handleKeyCapture = useCallback((e: KeyboardEvent) => {
        e.preventDefault()
        e.stopPropagation()

        const accelerator = keyEventToAccelerator(e)
        if (accelerator) {
            setCapturedKey(accelerator)
        }
    }, [])

    useEffect(() => {
        if (isCapturing) {
            window.addEventListener('keydown', handleKeyCapture)
            return () => window.removeEventListener('keydown', handleKeyCapture)
        }
    }, [isCapturing, handleKeyCapture])

    // Start editing a shortcut
    const startEditing = (id: string) => {
        setEditingId(id)
        setCapturedKey(null)
        setIsCapturing(true)

        // Clear any existing conflict for this ID
        const newConflicts = { ...conflicts }
        delete newConflicts[id]
        setConflicts(newConflicts)
    }

    // Cancel editing
    const cancelEditing = () => {
        setEditingId(null)
        setCapturedKey(null)
        setIsCapturing(false)
    }

    // Confirm captured key
    const confirmCapture = async () => {
        if (!editingId || !capturedKey) return

        // Local validation first - check for conflicts
        const conflictingShortcut = shortcuts.find(
            s => s.id !== editingId && s.currentAccelerator === capturedKey
        )

        if (conflictingShortcut) {
            setConflicts({ ...conflicts, [editingId]: `Conflicts with "${conflictingShortcut.name}"` })
            return
        }

        // If IPC available, do server-side validation too
        if (window.electronAPI?.validateShortcut) {
            try {
                const validation = await window.electronAPI.validateShortcut(editingId, capturedKey)
                if (!validation?.valid) {
                    setConflicts({ ...conflicts, [editingId]: validation?.error || 'Invalid shortcut' })
                    return
                }
            } catch (error) {
                console.log('[Shortcuts] IPC validation failed, using local validation only')
            }
        }

        // Clear any existing conflict for this shortcut
        const newConflicts = { ...conflicts }
        delete newConflicts[editingId]
        setConflicts(newConflicts)

        // Add to pending changes
        setPendingChanges({ ...pendingChanges, [editingId]: capturedKey })

        // Update local shortcuts for display
        setShortcuts(shortcuts.map(s =>
            s.id === editingId ? { ...s, currentAccelerator: capturedKey } : s
        ))

        // Clear editing state
        setEditingId(null)
        setCapturedKey(null)
        setIsCapturing(false)
    }

    // Save all pending changes
    const saveChanges = async () => {
        if (Object.keys(pendingChanges).length === 0) {
            showToast("No Changes", "No shortcut changes to save", "error")
            return
        }

        try {
            setIsSaving(true)

            // Build full shortcuts map
            const shortcutsMap: Record<string, string> = {}
            shortcuts.forEach(s => {
                shortcutsMap[s.id] = pendingChanges[s.id] || s.currentAccelerator
            })

            if (!window.electronAPI?.saveShortcuts) {
                // IPC not available - save to localStorage and apply locally
                console.log('[Shortcuts] Save API not available, saving to localStorage')
                localStorage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(shortcutsMap))
                showToast("Saved", "Shortcuts saved locally", "success")
                setPendingChanges({})
                setConflicts({})
                setIsSaving(false)
                return
            }

            // Also save to localStorage for redundancy
            localStorage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(shortcutsMap))

            const result = await window.electronAPI.saveShortcuts(shortcutsMap)

            if (result?.success) {
                showToast("Saved", "Shortcuts saved successfully", "success")
                setPendingChanges({})
                setConflicts({})
            } else {
                showToast("Error", result?.error || "Failed to save shortcuts", "error")
            }
        } catch (error) {
            console.error("Error saving shortcuts:", error)
            showToast("Error", "Failed to save shortcuts", "error")
        } finally {
            setIsSaving(false)
        }
    }

    // Reset all shortcuts to defaults
    const resetToDefaults = async () => {
        try {
            if (!window.electronAPI?.resetShortcuts) {
                // IPC not available - apply local defaults directly
                console.log('[Shortcuts] Reset API not available, applying local defaults')
                localStorage.removeItem(SHORTCUTS_STORAGE_KEY)
                setShortcuts(DEFAULT_SHORTCUTS)
                setPendingChanges({})
                setConflicts({})
                showToast("Reset", "Shortcuts reset to defaults", "success")
                return
            }

            // Clear localStorage when resetting
            localStorage.removeItem(SHORTCUTS_STORAGE_KEY)

            const result = await window.electronAPI.resetShortcuts()

            if (result?.success) {
                showToast("Reset", "Shortcuts reset to defaults", "success")
                setPendingChanges({})
                setConflicts({})
                await loadShortcuts()
            } else {
                showToast("Error", result?.error || "Failed to reset shortcuts", "error")
            }
        } catch (error) {
            console.error("Error resetting shortcuts:", error)
            showToast("Error", "Failed to reset shortcuts", "error")
        }
    }

    // Group shortcuts by category
    const groupedShortcuts = shortcuts.reduce((acc, shortcut) => {
        const category = shortcut.category || 'primary'
        if (!acc[category]) acc[category] = []
        acc[category].push(shortcut)
        return acc
    }, {} as Record<string, ShortcutConfig[]>)

    const hasChanges = Object.keys(pendingChanges).length > 0

    if (isLoading) {
        return (
            <div className="bg-black/85 backdrop-blur-xl rounded-lg border border-white/15 shadow-2xl pointer-events-auto inline-block w-[500px] overflow-visible">
                <div className="p-8 flex items-center justify-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                </div>
            </div>
        )
    }

    return (
        <div className="bg-black/85 backdrop-blur-xl grain-overlay rounded-lg border border-white/15 shadow-2xl pointer-events-auto inline-block w-[500px] overflow-visible">
            {/* Header with Back Button - Drag region for window movement */}
            <div className="flex items-center gap-2 px-3 py-2 border-b border-white/10 drag-region cursor-move grainy">
                <button
                    onClick={onNavigateBack}
                    className="flex items-center gap-1 px-2 py-1 text-white/80 hover:text-white bg-white/8 hover:bg-white/15 rounded-md border border-white/10 transition-all duration-200 group no-drag"
                >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span className="text-xs font-medium">Back</span>
                </button>
                <Keyboard className="w-4 h-4 text-blue-400" />
                <h1 className="text-sm font-semibold text-white">Shortcuts</h1>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2 px-3 py-2 border-b border-white/10">
                <button
                    onClick={resetToDefaults}
                    className="px-2 py-1 rounded-md bg-white/8 hover:bg-white/15 text-white/70 hover:text-white 
                               transition-all text-[11px] font-medium flex items-center gap-1.5 no-drag"
                >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                </button>
                <button
                    onClick={saveChanges}
                    disabled={!hasChanges || isSaving}
                    className={`px-2 py-1 rounded-md transition-all text-[11px] font-medium flex items-center gap-1.5 no-drag
                        ${hasChanges
                            ? 'bg-blue-500 hover:bg-blue-600 text-white'
                            : 'bg-white/5 text-white/40 cursor-not-allowed'
                        }`}
                >
                    <Save className="w-3 h-3" />
                    {isSaving ? '...' : 'Save'}
                </button>
            </div>

            {/* Content */}
            <div className="p-3 space-y-3 max-h-[650px] overflow-y-auto scrollbar-thin">
                {/* Info Banner */}
                {hasChanges && (
                    <div className="p-3 rounded-xl bg-yellow-500/10 border border-yellow-500/20 
                         flex items-center gap-3">
                        <AlertTriangle className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                        <p className="text-sm text-yellow-200/80">
                            You have unsaved changes. Click "Save" to apply them.
                        </p>
                    </div>
                )}

                {/* Shortcut Categories */}
                {['primary', 'navigation', 'window', 'system'].map((category) => {
                    const categoryShortcuts = groupedShortcuts[category]
                    if (!categoryShortcuts || categoryShortcuts.length === 0) return null

                    const info = CATEGORY_INFO[category]

                    return (
                        <div key={category} className="space-y-3">
                            {/* Category Header */}
                            <div className="flex items-center gap-1.5">
                                <div className={`p-1 rounded-md ${info.color}`}>
                                    <span className="[&>svg]:w-3 [&>svg]:h-3">{info.icon}</span>
                                </div>
                                <h2 className="text-sm font-medium text-white/80">{info.title}</h2>
                            </div>

                            {/* Shortcuts List */}
                            <div className="space-y-2">
                                {categoryShortcuts.map((shortcut) => {
                                    const isEditing = editingId === shortcut.id
                                    const hasConflict = conflicts[shortcut.id]
                                    const hasPendingChange = pendingChanges[shortcut.id]

                                    return (
                                        <div
                                            key={shortcut.id}
                                            className={`p-3 rounded-xl border transition-all
                        ${isEditing
                                                    ? 'bg-blue-500/10 border-blue-500/30'
                                                    : hasConflict
                                                        ? 'bg-red-500/10 border-red-500/30'
                                                        : hasPendingChange
                                                            ? 'bg-green-500/10 border-green-500/30'
                                                            : 'bg-white/5 border-white/5 hover:border-white/10'
                                                }`}
                                        >
                                            <div className="flex items-center justify-between gap-4">
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-white/70">{SHORTCUT_ICONS[shortcut.id] || <Keyboard className="w-4 h-4" />}</span>
                                                        <h3 className="text-sm font-medium text-white truncate">
                                                            {shortcut.name}
                                                        </h3>
                                                        {hasPendingChange && (
                                                            <span className="px-1.5 py-0.5 rounded-md bg-green-500/20 
                                             text-green-400 text-[10px] font-medium">
                                                                Modified
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-white/50 mt-0.5 truncate">
                                                        {shortcut.description}
                                                    </p>
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    {isEditing ? (
                                                        <>
                                                            <div
                                                                ref={captureRef}
                                                                className="px-3 py-1.5 rounded-lg bg-blue-500/20 border 
                                         border-blue-500/30 min-w-[100px] text-center"
                                                            >
                                                                {capturedKey ? (
                                                                    <span className="text-sm font-mono text-blue-300">
                                                                        {formatAccelerator(capturedKey)}
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-sm text-blue-300/60 animate-pulse">
                                                                        Press keys...
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <button
                                                                onClick={confirmCapture}
                                                                disabled={!capturedKey}
                                                                className={`p-1.5 rounded-lg transition-all
                                  ${capturedKey
                                                                        ? 'bg-green-500/20 text-green-400 hover:bg-green-500/30'
                                                                        : 'bg-white/5 text-white/30 cursor-not-allowed'
                                                                    }`}
                                                            >
                                                                <Check className="w-4 h-4" />
                                                            </button>

                                                            <button
                                                                onClick={cancelEditing}
                                                                className="p-1.5 rounded-lg bg-red-500/20 text-red-400 
                                         hover:bg-red-500/30 transition-all"
                                                            >
                                                                <X className="w-4 h-4" />
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <div className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10">
                                                                <span className="text-sm font-mono text-white/80">
                                                                    {formatAccelerator(shortcut.currentAccelerator)}
                                                                </span>
                                                            </div>

                                                            <button
                                                                onClick={() => startEditing(shortcut.id)}
                                                                className="p-1.5 rounded-lg bg-white/5 text-white/60 
                                         hover:bg-white/10 hover:text-white transition-all"
                                                            >
                                                                <Edit2 className="w-4 h-4" />
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Conflict Warning */}
                                            {hasConflict && (
                                                <div className="mt-2 pt-2 border-t border-red-500/20">
                                                    <p className="text-xs text-red-400 flex items-center gap-1.5">
                                                        <AlertTriangle className="w-3 h-3" />
                                                        {hasConflict}
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    )
                })}

                {/* Help Text */}
                <div className="pt-4 border-t border-white/5">
                    <p className="text-xs text-white/40 text-center">
                        Click the edit button to change a shortcut. Press the new key combination,
                        then click ✓ to confirm. Save your changes when done.
                    </p>
                </div>
            </div>
        </div>
    )
}

export default Shortcuts
