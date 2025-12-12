import React, { useState, useEffect, useRef } from "react"
import { useQuery, useQueryClient } from "react-query"
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter"
import { dracula } from "react-syntax-highlighter/dist/esm/styles/prism"
import ScreenshotQueue from "../components/Queue/ScreenshotQueue"
import QueueCommands from "../components/Queue/QueueCommands"
import { ContentSection, ComplexitySection } from "../_pages/Solutions"
import { ProblemStatementData } from "../types/solutions"
import { useToast } from "../App"
import { useAuth } from "../contexts/AuthContext"
import { CheckCircle, Users, Mic, Lightbulb, HelpCircle, Command, CornerDownLeft, LogOut, Shield, Crown, Settings, ExternalLink, ChevronDown, Zap } from "lucide-react"

interface AuthStatusProps {
  onSignInClick?: () => void
}

const AuthStatus: React.FC<AuthStatusProps> = ({ onSignInClick }) => {
  const { showToast } = useToast()
  const { isAuthenticated, isLoading, user, profile, signOut } = useAuth()
  const [showMenu, setShowMenu] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false)
      }
    }
    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showMenu])

  const handleSignOut = async () => {
    setIsSigningOut(true)
    const result = await signOut()
    if (result.success) {
      showToast("Signed out", "You have been signed out successfully.", "success")
    } else {
      showToast("Error", result.error || "Failed to sign out", "error")
    }
    setIsSigningOut(false)
    setShowMenu(false)
  }

  // Get display name and initials
  const displayName = profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'User'

  const initials = displayName
    .split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const isAdmin = profile?.role === 'admin'

  if (isLoading) {
    return (
      <div className="flex items-center gap-1.5 text-[10px] text-white/50">
        <div className="w-4 h-4 rounded-full bg-white/10 animate-pulse" />
        <span className="animate-pulse">Loading...</span>
      </div>
    )
  }

  if (isAuthenticated) {
    return (
      <div className="relative no-drag overflow-visible" ref={menuRef}>
        {/* Enhanced trigger button */}
        <button
          onClick={() => setShowMenu(!showMenu)}
          className="auth-status-btn flex items-center gap-2 px-2 py-1 rounded-lg bg-gradient-to-r from-white/[0.08] to-white/[0.03] hover:from-white/[0.12] hover:to-white/[0.06] border border-white/10 hover:border-white/20 transition-all duration-300 group"
        >
          {/* Mini avatar */}
          <div className="relative">
            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-600 flex items-center justify-center text-[8px] font-bold text-white shadow-sm ring-1 ring-white/20 group-hover:ring-white/30 transition-all">
              {initials}
            </div>
            {/* Status dot */}
            <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-emerald-500 rounded-full border border-black/80 shadow-sm">
              <div className="absolute inset-0 bg-emerald-400 rounded-full animate-ping opacity-60" style={{ animationDuration: '2s' }} />
            </div>
          </div>

          {/* Name and role */}
          <div className="flex items-center gap-1">
            <span className="text-[10px] font-medium text-white/90 max-w-[60px] truncate group-hover:text-white transition-colors">
              {displayName}
            </span>
            {isAdmin && (
              <Crown className="w-3 h-3 text-amber-400 flex-shrink-0" />
            )}
          </div>

          <ChevronDown className={`w-3 h-3 text-white/40 group-hover:text-white/60 transition-all duration-300 ${showMenu ? 'rotate-180' : ''}`} />
        </button>

        {/* Enhanced dropdown menu */}
        {showMenu && (
          <div className="auth-dropdown absolute top-full right-0 mt-2 bg-black/95 backdrop-blur-xl border border-white/15 rounded-xl shadow-2xl shadow-black/50 py-2 min-w-[200px] z-50 animate-in fade-in slide-in-from-top-2 duration-200">
            {/* Gradient accent */}
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500" />

            {/* User info header */}
            <div className="px-3 py-2.5 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="relative">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-600 flex items-center justify-center text-sm font-bold text-white shadow-lg ring-2 ring-white/10">
                    {initials}
                  </div>
                  <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 rounded-full border-2 border-black/90" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-semibold text-white truncate">{displayName}</p>
                    {isAdmin && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-amber-500/20 border border-amber-500/30 rounded-full">
                        <Crown className="w-2.5 h-2.5 text-amber-400" />
                        <span className="text-[8px] font-semibold text-amber-300 uppercase">Admin</span>
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-white/50 truncate">{user?.email}</p>
                </div>
              </div>

              {/* Status indicator */}
              <div className="flex items-center gap-1.5 mt-2.5 px-2 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
                <Zap className="w-3 h-3 text-emerald-400" />
                <span className="text-[10px] text-emerald-300 font-medium">Account active</span>
              </div>
            </div>

            {/* Menu items */}
            <div className="py-1">
              <button
                onClick={() => {
                  window.electronAPI?.openExternal('https://www.nexus-v.tech/account')
                  setShowMenu(false)
                }}
                className="w-full px-3 py-2 text-[11px] text-white/70 hover:text-white hover:bg-white/5 flex items-center gap-2.5 transition-all duration-200 group/item"
              >
                <div className="p-1.5 bg-white/5 rounded-lg group-hover/item:bg-white/10 transition-colors">
                  <Settings className="w-3.5 h-3.5" />
                </div>
                <span>Manage Account</span>
                <ExternalLink className="w-3 h-3 ml-auto opacity-50 group-hover/item:opacity-100 group-hover/item:translate-x-0.5 group-hover/item:-translate-y-0.5 transition-all" />
              </button>
            </div>

            {/* Divider */}
            <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent mx-2 my-1" />

            {/* Sign out */}
            <div className="py-1 px-2">
              <button
                onClick={handleSignOut}
                disabled={isSigningOut}
                className="w-full px-2.5 py-2 text-[11px] text-red-400 hover:text-red-300 bg-red-500/5 hover:bg-red-500/15 border border-red-500/20 hover:border-red-500/30 rounded-lg flex items-center gap-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed group/signout"
              >
                {isSigningOut ? (
                  <div className="w-3.5 h-3.5 border-2 border-red-400/30 border-t-red-400 rounded-full animate-spin" />
                ) : (
                  <LogOut className="w-3.5 h-3.5 group-hover/signout:translate-x-0.5 transition-transform" />
                )}
                <span>{isSigningOut ? 'Signing out...' : 'Sign out'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 no-drag">
      <button 
        onClick={onSignInClick} 
        className="premium-signin-btn relative inline-flex items-center overflow-hidden text-[10px] font-semibold text-white rounded-full px-4 py-1.5 no-drag group"
        style={{
          background: 'linear-gradient(135deg, rgb(26, 26, 26) 0%, rgb(10, 10, 10) 100%)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          boxShadow: '0 4px 16px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1), inset 0 -1px 0 rgba(0,0,0,0.5)',
          transition: '0.4s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        {/* Animated glow loader background */}
        <div 
          className="absolute inset-0 z-[1]"
          style={{
            background: 'transparent',
            mask: 'repeating-linear-gradient(90deg, transparent 0, transparent 6px, black 7px, black 8px)',
            WebkitMask: 'repeating-linear-gradient(90deg, transparent 0, transparent 6px, black 7px, black 8px)',
          }}
        >
          <div 
            className="signin-glow-effect absolute inset-0"
            style={{
              backgroundImage: `
                radial-gradient(circle at 50% 50%, #8b5cf6 0%, transparent 50%),
                radial-gradient(circle at 45% 45%, #7c3aed 0%, transparent 45%),
                radial-gradient(circle at 55% 55%, #a78bfa 0%, transparent 45%),
                radial-gradient(circle at 45% 55%, #9333ea 0%, transparent 45%),
                radial-gradient(circle at 55% 45%, #6d28d9 0%, transparent 45%)
              `,
              mask: 'radial-gradient(circle at 50% 50%, transparent 0%, transparent 10%, black 25%)',
              WebkitMask: 'radial-gradient(circle at 50% 50%, transparent 0%, transparent 10%, black 25%)',
              filter: 'drop-shadow(0 0 8px rgba(139, 92, 246, 0.6))',
            }}
          />
        </div>
        
        {/* Animated text */}
        <span className="relative z-[2] flex gap-[2px]" style={{ userSelect: 'none' }}>
          <span className="signin-letter" style={{ animationDelay: '0.1s' }}>S</span>
          <span className="signin-letter" style={{ animationDelay: '0.15s' }}>i</span>
          <span className="signin-letter" style={{ animationDelay: '0.2s' }}>g</span>
          <span className="signin-letter" style={{ animationDelay: '0.25s' }}>n</span>
          <span style={{ width: '3px' }}></span>
          <span className="signin-letter" style={{ animationDelay: '0.35s' }}>i</span>
          <span className="signin-letter" style={{ animationDelay: '0.4s' }}>n</span>
        </span>
        
        {/* Premium button styles */}
        <style>{`
          .premium-signin-btn:hover {
            transform: translateY(-2px);
            box-shadow: 0 8px 24px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.15), inset 0 -1px 0 rgba(0,0,0,0.6), 0 0 0 2px rgba(139,92,246,0.3) !important;
          }
          .premium-signin-btn:active {
            transform: translateY(0);
          }
          
          .signin-glow-effect {
            animation: signin-transform 2s infinite alternate, signin-opacity 4s infinite;
            animation-timing-function: cubic-bezier(0.6, 0.8, 0.5, 1);
          }
          
          .signin-letter {
            display: inline-block;
            opacity: 0;
            animation: signin-letter-anim 4s infinite linear;
          }
          
          @keyframes signin-transform {
            0% { transform: translateX(-55%); }
            100% { transform: translateX(55%); }
          }
          
          @keyframes signin-opacity {
            0%, 100% { opacity: 0; }
            15% { opacity: 1; }
            65% { opacity: 0; }
          }
          
          @keyframes signin-letter-anim {
            0% { opacity: 0; }
            5% { 
              opacity: 1; 
              text-shadow: 0 0 8px #8b5cf6, 0 0 12px #8b5cf6;
              transform: scale(1.1) translateY(-1px);
            }
            20% { opacity: 0.8; }
            100% { opacity: 0.6; }
          }
        `}</style>
      </button>
    </div>
  )
}

interface QueueProps {
  onToggleChat: () => void
  onNavigateToSettings: () => void
  onNavigateToAudio: () => void
  onNavigateToMCPStore?: () => void
  onNavigateToAuth?: () => void
  showChat: boolean
  view: "queue" | "settings" | "chat" | "audio" | "mcp-store" | "history" | "auth"
}

const Queue: React.FC<QueueProps> = ({ onToggleChat, onNavigateToSettings, onNavigateToAudio, onNavigateToMCPStore, onNavigateToAuth, showChat, view }) => {
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const [isTooltipVisible, setIsTooltipVisible] = useState(false)
  const [tooltipHeight, setTooltipHeight] = useState(0)
  const contentRef = useRef<HTMLDivElement>(null)

  // Solution states
  const [problemStatementData, setProblemStatementData] = useState<ProblemStatementData | null>(null)
  const [solutionData, setSolutionData] = useState<string | null>(null)
  const [thoughtsData, setThoughtsData] = useState<string[] | null>(null)
  const [timeComplexityData, setTimeComplexityData] = useState<string | null>(null)
  const [spaceComplexityData, setSpaceComplexityData] = useState<string | null>(null)

  const { data: screenshotsData = [], refetch } = useQuery({
    queryKey: ["screenshots"],
    queryFn: async () => {
      try {
        const existing = await window.electronAPI.getScreenshots()
        return existing
      } catch (error) {
        console.error("Error loading screenshots:", error)
        showToast("Error", "Failed to load existing screenshots", "error")
        return []
      }
    },
    staleTime: Infinity,
    cacheTime: Infinity,
    refetchOnWindowFocus: true,
    refetchOnMount: true
  })

  const screenshots = screenshotsData as { id: string; preview: string }[]

  const handleDeleteScreenshot = async (id: string) => {
    try {
      const response = await window.electronAPI.deleteScreenshot(id)

      if (response.success) {
        refetch() // Refetch screenshots instead of managing state directly
      } else {
        console.error("Failed to delete screenshot:", response.error)
        showToast("Error", "Failed to delete the screenshot file", "error")
      }
    } catch (error) {
      console.error("Error deleting screenshot:", error)
    }
  }

  const handleProcessScreenshots = async () => {
    try {
      // Ensure authenticated before processing
      const auth = await window.authAPI.getStatus()
      if (!auth.authenticated) {
        showToast("Sign-in required", "Please sign in via the portal to use the app.", "error")
        return
      }
      const response = await window.electronAPI.processScreenshots()

      if (response.success) {
        showToast("Processing Started", "Screenshot processing has begun", "success")
      } else {
        console.error("Failed to process screenshots:", response.error)
        showToast("Processing Failed", response.error || "Failed to process screenshots", "error")
      }
    } catch (error) {
      console.error("Error processing screenshots:", error)
      showToast("Processing Failed", "An error occurred while processing screenshots", "error")
    }
  }

  useEffect(() => {
    // Height update logic
    const updateDimensions = () => {
      if (contentRef.current) {
        let contentHeight = contentRef.current.scrollHeight
        const contentWidth = contentRef.current.scrollWidth
        if (isTooltipVisible) {
          contentHeight += tooltipHeight
        }
        window.electronAPI.updateContentDimensions({
          width: contentWidth,
          height: contentHeight
        })
      }
    }

    // Initialize resize observer
    const resizeObserver = new ResizeObserver(updateDimensions)
    if (contentRef.current) {
      resizeObserver.observe(contentRef.current)
    }
    updateDimensions()

    // Set up event listeners
    const cleanupFunctions = [
      window.electronAPI.onScreenshotTaken(() => refetch()),
      window.electronAPI.onResetView(() => {
        refetch()
        // Reset solution states
        setProblemStatementData(null)
        setSolutionData(null)
        setThoughtsData(null)
        setTimeComplexityData(null)
        setSpaceComplexityData(null)
      }),
      window.electronAPI.onSolutionStart(() => {
        // Reset solution states when new processing starts
        setSolutionData(null)
        setThoughtsData(null)
        setTimeComplexityData(null)
        setSpaceComplexityData(null)
      }),
      window.electronAPI.onSolutionSuccess((data) => {
        if (!data) {
          console.warn("Received empty or invalid solution data")
          return
        }
        console.log({ data })
        const solutionData = {
          code: data.code,
          thoughts: data.thoughts,
          time_complexity: data.time_complexity,
          space_complexity: data.space_complexity
        }

        queryClient.setQueryData(["solution"], solutionData)
        setSolutionData(solutionData.code || null)
        setThoughtsData(solutionData.thoughts || null)
        setTimeComplexityData(solutionData.time_complexity || null)
        setSpaceComplexityData(solutionData.space_complexity || null)
      }),
      window.electronAPI.onProblemExtracted((data: any) => {
        queryClient.setQueryData(["problem_statement"], data)
        setProblemStatementData(data)
      }),
      window.electronAPI.onSolutionError((error: string) => {
        showToast(
          "Processing Failed",
          "There was an error processing your screenshots.",
          "error"
        )
        console.error("Processing error:", error)
      }),
      window.electronAPI.onProcessingNoScreenshots(() => {
        showToast(
          "No Screenshots",
          "There are no screenshots to process.",
          "neutral"
        )
      })
    ]

    return () => {
      resizeObserver.disconnect()
      cleanupFunctions.forEach((cleanup) => cleanup())
    }
  }, [isTooltipVisible, tooltipHeight])

  const handleTooltipVisibilityChange = (visible: boolean, height: number) => {
    setIsTooltipVisible(visible)
    setTooltipHeight(height)
  }

  // Load cached data on mount
  useEffect(() => {
    setProblemStatementData(queryClient.getQueryData(["problem_statement"]) || null)
    const solution = queryClient.getQueryData(["solution"]) as {
      code: string
      thoughts: string[]
      time_complexity: string
      space_complexity: string
    } | null

    if (solution) {
      setSolutionData(solution.code || null)
      setThoughtsData(solution.thoughts || null)
      setTimeComplexityData(solution.time_complexity || null)
      setSpaceComplexityData(solution.space_complexity || null)
    }
  }, [])

  const SolutionSection = React.useMemo(() => {
    return function Section({
      title,
      content,
      isLoading
    }: {
      title: string
      content: React.ReactNode
      isLoading: boolean
    }) {
      return (
        <div className="space-y-2">
          <h2 className="text-[13px] font-medium text-white tracking-wide">
            {title}
          </h2>
          {isLoading ? (
            <div className="space-y-1.5">
              <div className="mt-4 flex">
                <p className="text-xs text-white/70 animate-pulse">
                  Loading solutions...
                </p>
              </div>
            </div>
          ) : (
            <div className="w-full overflow-hidden">
              <SyntaxHighlighter
                showLineNumbers
                language="python"
                style={dracula}
                customStyle={{
                  width: "100%",
                  maxWidth: "100%",
                  margin: 0,
                  padding: "1rem",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  overflowX: "auto"
                }}
                wrapLongLines={true}
              >
                {content as string}
              </SyntaxHighlighter>
            </div>
          )}
        </div>
      )
    }
  }, [])

  return (
    <div ref={contentRef} className="bg-transparent inline-flex flex-col gap-1 overflow-visible">
      {/* Screenshot thumbnails - only show if there are screenshots */}
      {screenshots.length > 0 && (
        <ScreenshotQueue
          isLoading={false}
          screenshots={screenshots}
          onDeleteScreenshot={handleDeleteScreenshot}
        />
      )}

      {/* Main pill navbar - drag region for window movement */}
      <div className="inline-flex overflow-visible">
        <div className="text-[11px] text-white/90 backdrop-blur-xl bg-black/75 py-1.5 px-2.5 flex items-center gap-2 rounded-full border border-white/15 shadow-2xl pointer-events-auto drag-region cursor-move overflow-visible">
            {/* Auth status */}
          <AuthStatus onSignInClick={onNavigateToAuth} />
          
          {/* Divider */}
          <div className="h-3.5 w-px bg-white/20" />
          
          {/* Solve Command */}
          {screenshots.length > 0 && (
            <button
              onClick={handleProcessScreenshots}
              className="flex items-center gap-1 px-2 py-0.5 bg-blue-500/25 hover:bg-blue-500/40 border border-blue-400/30 transition-all rounded-md cursor-pointer group no-drag"
              title="Process Screenshots (Cmd+Enter)"
            >
              <span className="text-[10px] font-semibold text-blue-200 group-hover:text-blue-100">Solve</span>
              <div className="flex gap-0.5">
                <kbd className="bg-blue-500/30 rounded px-1 py-0.5 text-[9px] text-blue-100 font-mono flex items-center">
                  <Command className="w-2.5 h-2.5" />
                </kbd>
                <kbd className="bg-blue-500/30 rounded px-1 py-0.5 text-[9px] text-blue-100 font-mono flex items-center">
                  <CornerDownLeft className="w-2.5 h-2.5" />
                </kbd>
              </div>
            </button>
          )}

          {/* Divider */}
          <div className="h-3.5 w-px bg-white/20" />

            <div className="no-drag overflow-visible">
              <QueueCommands
                onTooltipVisibilityChange={handleTooltipVisibilityChange}
                onToggleChat={onToggleChat}
                onNavigateToSettings={onNavigateToSettings}
                onNavigateToAudio={onNavigateToAudio}
                onNavigateToMCPStore={onNavigateToMCPStore}
                showChat={showChat}
                view={view}
              />
            </div>
        </div>
      </div>

      {/* Solutions Display - expands when there's content */}
      {(problemStatementData || solutionData) && (
        <div className="text-xs text-white bg-black/80 backdrop-blur-xl rounded-lg border border-white/15 shadow-2xl pointer-events-auto max-w-sm">
          <div className="overflow-hidden rounded-lg">
            <div className="p-3 space-y-2.5">
                {!solutionData && problemStatementData && (
                  <>
                    {/* MCQ Auto-Answer Display */}
                    {problemStatementData?.has_question && problemStatementData?.answer && (
                      <div className="mb-1.5 p-2 bg-green-500/20 border border-green-500/30 rounded">
                        <h3 className="text-sm font-semibold text-green-300 mb-1.5 flex items-center gap-1.5">
                          <CheckCircle className="w-4 h-4" />
                          Question Auto-Answered
                        </h3>
                        {problemStatementData?.question_text && (
                          <div className="mb-1.5">
                            <p className="text-xs text-gray-300 mb-0.5">Question:</p>
                            <p className="text-sm text-white">{problemStatementData.question_text}</p>
                          </div>
                        )}
                        <div className="mb-1.5">
                          <p className="text-xs text-gray-300 mb-0.5">Answer:</p>
                          <p className="text-sm font-medium text-green-200">{problemStatementData.answer}</p>
                        </div>
                        {problemStatementData?.explanation && (
                          <div className="mb-1.5">
                            <p className="text-xs text-gray-300 mb-0.5">Explanation:</p>
                            <p className="text-sm text-white">{problemStatementData.explanation}</p>
                          </div>
                        )}
                        {problemStatementData?.confidence && (
                          <div className="mb-1.5">
                            <p className="text-xs text-gray-300 mb-1">Confidence:</p>
                            <span className={`px-2 py-1 rounded text-xs font-medium ${problemStatementData.confidence === 'high' ? 'bg-green-600 text-white' :
                              problemStatementData.confidence === 'medium' ? 'bg-yellow-600 text-white' :
                                'bg-red-600 text-white'
                              }`}>
                              {problemStatementData.confidence.toUpperCase()}
                            </span>
                          </div>
                        )}
                        {problemStatementData?.key_concepts && problemStatementData.key_concepts.length > 0 && (
                          <div>
                            <p className="text-xs text-gray-300 mb-1">Key Concepts:</p>
                            <div className="flex flex-wrap gap-1">
                              {problemStatementData.key_concepts.map((concept, index) => (
                                <span key={index} className="px-2 py-1 bg-blue-500/30 text-blue-200 rounded text-xs">
                                  {concept}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <ContentSection
                      title="Problem Statement"
                      content={problemStatementData?.problem_statement}
                      isLoading={!problemStatementData}
                    />
                    <div className="mt-2 flex">
                      <p className="text-sm text-blue-300 animate-pulse font-medium">
                        Generating solutions...
                      </p>
                    </div>
                  </>
                )}
                {solutionData && (
                  <>
                    <ContentSection
                      title="Thoughts (Read these aloud)"
                      content={
                        thoughtsData && (
                          <div className="space-y-2">
                            <div className="space-y-1">
                              {thoughtsData.map((thought, index) => (
                                <div
                                  key={index}
                                  className="flex items-start gap-2"
                                >
                                  <div className="w-1 h-1 rounded-full bg-blue-400/80 mt-2 shrink-0" />
                                  <div>{thought}</div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )
                      }
                      isLoading={!thoughtsData}
                    />

                    <SolutionSection
                      title="Solution"
                      content={solutionData}
                      isLoading={!solutionData}
                    />
                    <ComplexitySection
                      timeComplexity={timeComplexityData}
                      spaceComplexity={spaceComplexityData}
                      isLoading={!timeComplexityData || !spaceComplexityData}
                    />
                  </>
                )}
              </div>
            </div>
          </div>
        )}
    </div>
  )
}

export default Queue
