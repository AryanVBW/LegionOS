import React, { useState, useEffect, useRef } from "react"
import { useQuery, useQueryClient } from "react-query"
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter"
import { dracula } from "react-syntax-highlighter/dist/esm/styles/prism"
import ScreenshotQueue from "../components/Queue/ScreenshotQueue"
import QueueCommands from "../components/Queue/QueueCommands"
import { ContentSection, ComplexitySection } from "../_pages/Solutions"
import { ProblemStatementData } from "../types/solutions"
import { useToast } from "../App"
import { CheckCircle, Users, Mic, Lightbulb, HelpCircle, Command, CornerDownLeft } from "lucide-react"

const AuthStatus: React.FC = () => {
  const { showToast } = useToast()
  const [status, setStatus] = useState<{ loading: boolean; authenticated: boolean; userId?: string | null }>({ loading: true, authenticated: false })
  const [pairData, setPairData] = useState<{ id: string; code: string; expires_at: string } | null>(null)

  useEffect(() => {
    let interval: any
    const check = async () => {
      const s = await window.authAPI.getStatus()
      setStatus({ loading: false, authenticated: s.authenticated, userId: s.userId })
    }
    check()
    interval = setInterval(check, 10000)
    return () => clearInterval(interval)
  }, [])

  const startPair = async () => {
    const res = await window.authAPI.requestPair("Desktop")
    if (!res.success) {
      showToast("Pairing failed", res.error || "", "error")
      return
    }
    // open portal pair page for user convenience
    const portal = (res as any).portalBaseUrl as string | undefined
    if (portal) {
      try {
        window.electronAPI.openExternal(`${portal}/portal/pair`)
      } catch { }
    }
    setPairData({ id: res.id!, code: res.code!, expires_at: res.expires_at! })
    showToast("Pairing", "Open the portal and enter the code.", "neutral")
    const poll = setInterval(async () => {
      const p = await window.authAPI.pollApproval(res.id!, res.code!)
      if (p.success && p.approved && p.token) {
        clearInterval(poll)
        await window.authAPI.saveToken(p.token)
        setPairData(null)
        setStatus({ loading: false, authenticated: true })
        showToast("Paired", "Device successfully paired.", "success")
      }
    }, 3000)
  }

  if (status.loading) return <span className="text-[10px]">Checking auth...</span>
  if (status.authenticated) return <span className="text-[10px] text-emerald-300">Signed in</span>
  return (
    <div className="flex items-center gap-2">
      {pairData ? (
        <span className="text-[10px]">Code: <span className="font-mono tracking-widest">{pairData.code}</span></span>
      ) : (
        <>
          <button onClick={startPair} className="text-[10px] bg-white/15 hover:bg-white/25 rounded px-2 py-0.5">
            Sign in
          </button>
          <button
            onClick={async () => {
              const code = prompt('Enter code from website (if shown)')?.trim()
              if (!code) return
              const res = await window.authAPI.exchangeLoginCode(code)
              if (res.success) {
                showToast('Signed in', 'Login verified in app.', 'success')
                setStatus({ loading: false, authenticated: true })
              } else {
                showToast('Failed', res.error || 'Invalid code', 'error')
              }
            }}
            className="text-[10px] bg-white/10 hover:bg-white/20 rounded px-2 py-0.5"
          >
            I have a code
          </button>
        </>
      )}
    </div>
  )
}

interface QueueProps {
  onToggleChat: () => void
  onNavigateToSettings: () => void
  onNavigateToAudio: () => void
  showChat: boolean
  view: string
}

const Queue: React.FC<QueueProps> = ({ onToggleChat, onNavigateToSettings, onNavigateToAudio, showChat, view }) => {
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
                <p className="text-xs bg-gradient-to-r from-gray-300 via-gray-100 to-gray-300 bg-clip-text text-transparent animate-pulse">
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
    <div ref={contentRef} className="bg-transparent inline-block overflow-visible">
      <div className="inline-block">
        {/* Screenshot thumbnails - only show if there are screenshots */}
        {screenshots.length > 0 && (
          <ScreenshotQueue
            isLoading={false}
            screenshots={screenshots}
            onDeleteScreenshot={handleDeleteScreenshot}
          />
        )}

        {/* Main pill navbar */}
        <div className="inline-block">
          <div className="text-xs text-white/90 backdrop-blur-md bg-black/70 py-1 px-2 flex items-center gap-1.5 rounded-full border border-white/20 shadow-lg pointer-events-auto">
            {/* Auth status */}
            <AuthStatus />
            {/* Show/Hide */}
            <div className="flex items-center gap-1.5 bg-white/5 rounded-lg px-1.5 py-0.5 border border-white/10">
              <span className="text-[10px] leading-none font-medium text-white/70">Show/Hide</span>
              <div className="flex gap-0.5">
                <span className="bg-white/10 rounded px-1.5 py-0.5 text-[10px] leading-none text-white/90 font-mono flex items-center justify-center min-w-[16px]">
                  <Command className="w-2.5 h-2.5" />
                </span>
                <span className="bg-white/10 rounded px-1.5 py-0.5 text-[10px] leading-none text-white/90 font-mono min-w-[16px] text-center">
                  B
                </span>
              </div>
            </div>

            {/* Screenshot */}
            <div className="flex items-center gap-1.5 bg-white/5 rounded-lg px-1.5 py-0.5 border border-white/10">
              <span className="text-[10px] leading-none font-medium text-white/70 truncate max-w-[80px]">
                {screenshots.length === 0
                  ? "Take Shot"
                  : "Screenshot"}
              </span>
              <div className="flex gap-0.5">
                <span className="bg-white/10 rounded px-1.5 py-0.5 text-[10px] leading-none text-white/90 font-mono flex items-center justify-center min-w-[16px]">
                  <Command className="w-2.5 h-2.5" />
                </span>
                <span className="bg-white/10 rounded px-1.5 py-0.5 text-[10px] leading-none text-white/90 font-mono min-w-[16px] text-center">
                  H
                </span>
              </div>
            </div>

            {/* Solve Command */}
            {screenshots.length > 0 && (
              <button
                onClick={handleProcessScreenshots}
                className="flex items-center gap-1.5 px-1.5 py-0.5 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 transition-all rounded-lg cursor-pointer group"
                title="Process Screenshots (Cmd+Enter)"
              >
                <span className="text-[10px] leading-none font-medium text-blue-200 group-hover:text-blue-100">Solve</span>
                <div className="flex gap-0.5">
                  <span className="bg-blue-500/20 rounded px-1.5 py-0.5 text-[10px] leading-none text-blue-100 font-mono flex items-center justify-center min-w-[16px]">
                    <Command className="w-2.5 h-2.5" />
                  </span>
                  <span className="bg-blue-500/20 rounded px-1.5 py-0.5 text-[10px] leading-none text-blue-100 font-mono flex items-center justify-center min-w-[16px]">
                    <CornerDownLeft className="w-2.5 h-2.5" />
                  </span>
                </div>
              </button>
            )}

            {/* Separator */}
            <div className="mx-0.5 h-3 w-px bg-white/20" />

            <QueueCommands
              onTooltipVisibilityChange={handleTooltipVisibilityChange}
              onToggleChat={onToggleChat}
              onNavigateToSettings={onNavigateToSettings}
              onNavigateToAudio={onNavigateToAudio}
              showChat={showChat}
              view={view}
            />
          </div>
        </div>

        {/* Solutions Display - expands when there's content */}
        {(problemStatementData || solutionData) && (
          <div className="text-sm text-white bg-black/70 mt-1 rounded-lg border border-white/20 backdrop-blur-md pointer-events-auto max-w-md">
            <div className="overflow-hidden rounded-lg">
              <div className="px-2 py-2 space-y-2">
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
                      <p className="text-sm bg-gradient-to-r from-blue-300 via-white to-blue-300 bg-clip-text text-transparent animate-pulse font-medium">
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
    </div>
  )
}

export default Queue
