import {
  ToastProvider,
  Toast,
  ToastTitle,
  ToastDescription,
  ToastMessage,
  ToastVariant
} from "./components/ui/toast"
import Queue from "./_pages/Queue"
import { ToastViewport } from "@radix-ui/react-toast"
import { useEffect, useMemo, useRef, useState, createContext, useContext } from "react"
import Settings from "./_pages/Settings"
import { Audio } from "./_pages/Audio"
import MCPStore from "./_pages/MCPStore"
import ConsolePage from "./_pages/ConsolePage"
import History from "./_pages/History"
import AccountPage from "./_pages/Account"
import Shortcuts from "./_pages/Shortcuts"
import { QueryClient, QueryClientProvider } from "react-query"
import ChatWindow from "./components/Chat/ChatWindow"
import { useClickThrough } from "./hooks/useClickThrough"
import UpdateModal from "./components/Update/UpdateModal"
import { AuthProvider, useAuth } from "./contexts/AuthContext"
import { AuthFlow } from "./components/Auth"

// Check if this is a console window based on URL hash
const getConsoleType = (): 'mcp' | 'terminal' | null => {
  const hash = window.location.hash
  if (hash === '#/console/mcp') return 'mcp'
  if (hash === '#/console/terminal') return 'terminal'
  return null
}

// No need to redeclare global Window interface here as we have it in types/global.d.ts

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      cacheTime: Infinity
    }
  }
})

interface ToastContextType {
  showToast: (title: string, description: string, variant: ToastVariant) => void
}

export const ToastContext = createContext<ToastContextType | undefined>(
  undefined
)

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider")
  }
  return context
}

const App: React.FC = () => {
  // Check if this is a console window
  const consoleType = getConsoleType()

  // If this is a console window, render the ConsolePage directly
  if (consoleType) {
    return (
      <QueryClientProvider client={queryClient}>
        <ConsolePage type={consoleType} />
      </QueryClientProvider>
    )
  }

  const [view, setView] = useState<"queue" | "settings" | "chat" | "audio" | "mcp-store" | "history" | "auth" | "account" | "shortcuts">("queue")
  const containerRef = useRef<HTMLDivElement>(null)
  const [toastOpen, setToastOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState<ToastMessage>({
    title: "",
    description: "",
    variant: "neutral"
  })
  const [ghostMode, setGhostMode] = useState(false)
  const [showUpdateModal, setShowUpdateModal] = useState(true) // Show on every launch
  const [updateAvailable, setUpdateAvailable] = useState(false)

  // Initialize click-through behavior
  useClickThrough()

  // Check for updates on app launch
  useEffect(() => {
    const checkForUpdates = async () => {
      try {
        const status = await window.electronAPI?.updateCheck?.()
        if (status?.available) {
          setUpdateAvailable(true)
          setShowUpdateModal(true)
        } else {
          setShowUpdateModal(false)
        }
      } catch (error) {
        console.warn('Failed to check for updates:', error)
        setShowUpdateModal(false)
      }
    }

    // Check for updates after a short delay
    const timer = setTimeout(checkForUpdates, 2000)

    // Listen for update available events
    const cleanupUpdateAvailable = window.electronAPI?.onUpdateAvailable?.((status: any) => {
      if (status?.available) {
        setUpdateAvailable(true)
        setShowUpdateModal(true)
      }
    })

    return () => {
      clearTimeout(timer)
      cleanupUpdateAvailable?.()
    }
  }, [])

  // Fetch and track ghost mode state
  useEffect(() => {
    const fetchGhostMode = async () => {
      try {
        const result = await window.electronAPI.getGhostMode()
        if (result.success) {
          setGhostMode(result.enabled)
        }
      } catch (error) {
        console.warn('Failed to get ghost mode state:', error)
      }
    }
    fetchGhostMode()

    // Poll for ghost mode changes
    const interval = setInterval(fetchGhostMode, 300)
    return () => clearInterval(interval)
  }, [])

  // Navigation handlers
  const handleNavigateToSettings = () => {
    setView("settings")
  }

  const handleNavigateToQueue = () => {
    setView("queue")
  }

  const handleNavigateToAudio = () => {
    setView("audio")
  }

  const handleNavigateToMCPStore = () => {
    setView("mcp-store")
  }

  const handleNavigateToHistory = () => {
    setView("history")
  }

  const handleNavigateToAccount = () => {
    setView("account")
  }

  const handleNavigateToShortcuts = () => {
    setView("shortcuts")
  }

  const showToast = (
    title: string,
    description: string,
    variant: ToastVariant
  ) => {
    setToastMessage({ title, description, variant })
    setToastOpen(true)
  }

  // Effect for height monitoring

  useEffect(() => {
    const cleanup = window.electronAPI.onResetView(() => {
      queryClient.invalidateQueries(["screenshots"])
      queryClient.invalidateQueries(["problem_statement"])
      queryClient.invalidateQueries(["solution"])
      queryClient.invalidateQueries(["new_solution"])
      setView("queue")
    })

    // Add IPC listener for the toggle-chat event from the main process
    const handleToggleChat = () => {
      setView(prev => prev === "chat" ? "queue" : "chat");
    };

    // Add IPC listener for the toggle-settings event from the main process
    const handleToggleSettings = () => {
      setView(prev => prev === "settings" ? "queue" : "settings");
    };

    // Set up the IPC listener for toggle-chat
    const cleanupToggleChat = window.electronAPI.onToggleChat(handleToggleChat);

    // Set up the IPC listener for toggle-settings
    const cleanupToggleSettings = window.electronAPI.onToggleSettings(handleToggleSettings);

    return () => {
      cleanup();
      cleanupToggleChat();
      cleanupToggleSettings();
    }
  }, [])

  // Log basic app usage when app mounts and start new chat session
  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Log app launch
        const status = await (window as any).authAPI?.getStatus?.()
        if (status?.authenticated) {
          ; (window as any).authAPI?.logUsage?.('app_open')
        }

        // Start a new chat session on app launch
        // This ensures each app launch gets a fresh conversation
        // Previous sessions are preserved in History
        const result = await window.electronAPI?.chatStartNewSessionOnLaunch?.()
        if (result?.success) {
          console.log('[App] Started new chat session:', result.sessionId)
        }
      } catch (error) {
        console.warn('[App] Failed to initialize:', error)
      }
    }
    initializeApp()
  }, [])

  // View-aware dimension management - only update when UpdateModal is NOT showing
  // This prevents the UpdateModal from being affected by other panel sizes
  useEffect(() => {
    // Skip dimension updates when UpdateModal is showing - it manages its own dimensions
    if (showUpdateModal) return
    if (!containerRef.current) return

    const updateHeight = () => {
      if (!containerRef.current) return
      // Don't update if UpdateModal is showing
      if (showUpdateModal) return

      const height = containerRef.current.scrollHeight
      const width = containerRef.current.scrollWidth
      window.electronAPI?.updateContentDimensions({ width, height })
    }

    const resizeObserver = new ResizeObserver(() => {
      updateHeight()
    })

    // Initial height update
    updateHeight()

    // Observe for changes
    resizeObserver.observe(containerRef.current)

    // Also update height when view changes
    const mutationObserver = new MutationObserver(() => {
      updateHeight()
    })

    mutationObserver.observe(containerRef.current, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true
    })

    return () => {
      resizeObserver.disconnect()
      mutationObserver.disconnect()
    }
  }, [view, showUpdateModal]) // Re-run when view or modal state changes
  useEffect(() => {
    const cleanupFunctions = [
      window.electronAPI.onUnauthorized(() => {
        queryClient.removeQueries(["screenshots"])
        queryClient.removeQueries(["solution"])
        queryClient.removeQueries(["problem_statement"])
        setView("queue")
      }),
      // Update this reset handler
      window.electronAPI.onResetView(() => {
        queryClient.removeQueries(["screenshots"])
        queryClient.removeQueries(["solution"])
        queryClient.removeQueries(["problem_statement"])
        setView("queue")
      }),
      window.electronAPI.onProblemExtracted((data: any) => {
        if (view === "queue") {
          queryClient.invalidateQueries(["problem_statement"])
          queryClient.setQueryData(["problem_statement"], data)
        }
      })
    ]
    return () => cleanupFunctions.forEach((cleanup) => cleanup())
  }, [view])



  return (
    <div ref={containerRef} className="inline-block overflow-visible">
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <ToastContext.Provider value={useMemo(() => ({ showToast }), [])}>

              {/* Main Content - pointer-events-none only in Ghost Mode for click-through */}
              <div className={`${ghostMode ? 'pointer-events-none' : 'pointer-events-auto'} relative z-10`}>
                {(() => {
                  switch (view) {
                    case "queue":
                      return (
                        <Queue
                          onToggleChat={() => setView(prev => prev === "chat" ? "queue" : "chat")}
                          onNavigateToSettings={handleNavigateToSettings}
                          onNavigateToAudio={handleNavigateToAudio}
                          onNavigateToMCPStore={handleNavigateToMCPStore}
                          onNavigateToAuth={() => setView("auth")}
                          onNavigateToAccount={handleNavigateToAccount}
                          showChat={false}
                          view={view}
                        />
                      )
                    case "settings":
                      return <Settings onNavigateToQueue={handleNavigateToQueue} onNavigateToShortcuts={handleNavigateToShortcuts} />
                    case "shortcuts":
                      return <Shortcuts onNavigateBack={handleNavigateToSettings} />
                    case "audio":
                      return <Audio onNavigateToSettings={handleNavigateToSettings} onNavigateBack={handleNavigateToQueue} />
                    case "mcp-store":
                      return <MCPStore onNavigateBack={handleNavigateToQueue} />
                    case "history":
                      return <History onNavigateBack={handleNavigateToQueue} />
                    case "chat":
                      return <ChatWindow onClose={() => setView("queue")} onOpenPowerHub={handleNavigateToMCPStore} />
                    case "auth":
                      return (
                        <AuthFlow
                          onAuthSuccess={() => setView("queue")}
                        />
                      )
                    case "account":
                      return (
                        <AccountPage
                          onNavigateBack={handleNavigateToQueue}
                          onNavigateToSettings={handleNavigateToSettings}
                        />
                      )
                    default:
                      return null
                  }
                })()}
              </div>
            </ToastContext.Provider>
            <Toast
              open={toastOpen}
              onOpenChange={setToastOpen}
              variant={toastMessage.variant}
              duration={3000}
              className="pointer-events-auto"
            >
              <ToastTitle>{toastMessage.title}</ToastTitle>
              <ToastDescription>{toastMessage.description}</ToastDescription>
            </Toast>
            <ToastViewport className="pointer-events-auto" />

            {/* Update Modal - Shows on every launch if update is available */}
            {showUpdateModal && (
              <UpdateModal
                onClose={() => setShowUpdateModal(false)}
                forceShow={updateAvailable}
              />
            )}
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </div>
  )
}

export default App
