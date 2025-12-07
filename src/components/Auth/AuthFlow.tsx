/**
 * Auth Flow Component for Nexus-V
 * 
 * Simplified auth flow that redirects to the website for authentication.
 * When user taps "Sign In", it opens the browser to the website's auth page.
 * After successful authentication, the website redirects back to the app via deep link.
 */

import React, { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { Button } from '../ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card'
import {
  Loader2,
  Globe,
  ExternalLink,
  RefreshCw,
  CheckCircle
} from 'lucide-react'

interface AuthFlowProps {
  onAuthSuccess?: () => void
}

const AuthFlow: React.FC<AuthFlowProps> = ({ onAuthSuccess }) => {
  const { isAuthenticated, isLoading } = useAuth()
  const [waitingForAuth, setWaitingForAuth] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)

  // If authenticated, trigger success callback
  useEffect(() => {
    if (isAuthenticated) {
      setWaitingForAuth(false)
      if (onAuthSuccess) {
        onAuthSuccess()
      }
    }
  }, [isAuthenticated, onAuthSuccess])

  // Update window dimensions
  useEffect(() => {
    const updateDimensions = () => {
      if (contentRef.current) {
        const height = contentRef.current.scrollHeight
        const width = contentRef.current.scrollWidth
        window.electronAPI?.updateContentDimensions({ width, height })
      }
    }

    const resizeObserver = new ResizeObserver(updateDimensions)
    if (contentRef.current) {
      resizeObserver.observe(contentRef.current)
    }
    updateDimensions()

    return () => resizeObserver.disconnect()
  }, [waitingForAuth])

  // Open website for authentication
  const handleSignInViaWebsite = () => {
    const websiteUrl = process.env.NODE_ENV === 'development'
      ? 'http://localhost:3000'
      : 'https://www.nexus-v.tech'
    const authUrl = `${websiteUrl}/auth/app-signin?return_to_app=true`

    setWaitingForAuth(true)
    window.electronAPI?.openExternal(authUrl)
  }

  // Cancel waiting and return to initial state
  const handleCancelWaiting = () => {
    setWaitingForAuth(false)
  }

  // Show loading state while checking auth
  if (isLoading) {
    return (
      <div ref={contentRef} className="w-fit h-fit flex flex-col items-center justify-center p-1">
        <Card className="w-[380px] bg-black/85 backdrop-blur-xl border-white/15 shadow-2xl">
          <CardHeader className="space-y-3 text-center pb-2 border-b border-white/10">
            {/* Spline Logo */}
            <div className="mx-auto w-28 h-28 rounded-2xl overflow-hidden">
              <iframe
                src="https://my.spline.design/liquidring-PGc8zQXZyDUpVFvWNgohNZnv"
                frameBorder="0"
                width="100%"
                height="100%"
                className="pointer-events-none"
                title="Nexus-V Logo"
              />
            </div>
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="w-7 h-7 text-blue-400 animate-spin" />
              <div className="text-center space-y-1">
                <p className="text-white/70 text-sm font-medium">Checking authentication...</p>
                <p className="text-white/40 text-xs">Please wait</p>
              </div>
            </div>
          </CardHeader>
        </Card>
      </div>
    )
  }

  // If authenticated, show success briefly before callback
  if (isAuthenticated) {
    return (
      <div ref={contentRef} className="w-fit h-fit flex flex-col items-center justify-center p-1">
        <Card className="w-[380px] bg-black/85 backdrop-blur-xl border-white/15 shadow-2xl">
          <CardHeader className="space-y-3 text-center pb-2 border-b border-white/10">
            <div className="mx-auto w-16 h-16 bg-gradient-to-br from-emerald-500 to-green-600 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-500/25">
              <CheckCircle className="w-8 h-8 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold text-white">
              Signed In!
            </CardTitle>
            <CardDescription className="text-white/70">
              Redirecting to the app...
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  // Waiting for authentication from website
  if (waitingForAuth) {
    return (
      <div ref={contentRef} className="w-fit h-fit flex flex-col items-center justify-center p-1">
        <Card className="w-[380px] bg-black/85 backdrop-blur-xl border-white/15 shadow-2xl">
          <CardHeader className="space-y-3 text-center pb-2 border-b border-white/10">
            {/* Spline Logo */}
            <div className="mx-auto w-28 h-28 rounded-2xl overflow-hidden">
              <iframe
                src="https://my.spline.design/liquidring-PGc8zQXZyDUpVFvWNgohNZnv"
                frameBorder="0"
                width="100%"
                height="100%"
                className="pointer-events-none"
                title="Nexus-V Logo"
              />
            </div>
            <CardTitle className="text-xl font-bold text-white">
              Complete Sign-In in Browser
            </CardTitle>
            <CardDescription className="text-white/60">
              A browser window has opened. Sign in there and you'll be redirected back here automatically.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-4">
            {/* Loading indicator */}
            <div className="flex flex-col items-center gap-3 py-4">
              <div className="relative">
                <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
              </div>
              <p className="text-white/50 text-sm">Waiting for authentication...</p>
            </div>

            {/* Try Again Button */}
            <Button
              variant="outline"
              className="w-full h-11 bg-white/5 border-white/15 hover:bg-white/10 hover:border-white/25 transition-all flex items-center justify-center gap-2"
              onClick={handleSignInViaWebsite}
            >
              <ExternalLink className="w-4 h-4 text-blue-400" />
              <span className="text-white/80 text-sm">Open Sign-In Page Again</span>
            </Button>

            {/* Cancel Button */}
            <Button
              variant="ghost"
              className="w-full text-white/50 hover:text-white/70 text-sm"
              onClick={handleCancelWaiting}
            >
              Cancel
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Initial state - show sign in button
  return (
    <div ref={contentRef} className="w-fit h-fit flex flex-col items-center justify-center p-1">
      <Card className="w-[380px] bg-black/85 backdrop-blur-xl border-white/15 shadow-2xl">
        <CardHeader className="space-y-3 text-center pb-2 border-b border-white/10">
          {/* Spline Logo */}
          <div className="mx-auto w-28 h-28 rounded-2xl overflow-hidden transform hover:scale-105 transition-transform">
            <iframe
              src="https://my.spline.design/liquidring-PGc8zQXZyDUpVFvWNgohNZnv"
              frameBorder="0"
              width="100%"
              height="100%"
              className="pointer-events-none"
              title="Nexus-V Logo"
            />
          </div>
          <CardTitle className="text-2xl font-bold text-white">
            Welcome to Nexus V
          </CardTitle>
          <CardDescription className="text-white/70">
            Sign in to unlock all features
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pt-6">
          {/* Main Sign In Button - Premium Animated Style */}
          <button
            onClick={handleSignInViaWebsite}
            className="premium-website-btn relative w-full h-12 inline-flex items-center justify-center overflow-hidden font-semibold text-white rounded-xl"
            style={{
              background: 'linear-gradient(135deg, rgb(26, 26, 26) 0%, rgb(10, 10, 10) 100%)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              boxShadow: '0 4px 20px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.1), inset 0 -1px 0 rgba(0,0,0,0.5)',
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
                className="website-glow-effect absolute inset-0"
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
                  filter: 'drop-shadow(0 0 12px rgba(139, 92, 246, 0.6))',
                }}
              />
            </div>

            {/* Button content */}
            <span className="relative z-[2] flex items-center gap-3" style={{ userSelect: 'none' }}>
              <Globe className="w-5 h-5" />
              <span className="flex gap-[1px]">
                <span className="website-letter" style={{ animationDelay: '0.05s' }}>S</span>
                <span className="website-letter" style={{ animationDelay: '0.1s' }}>i</span>
                <span className="website-letter" style={{ animationDelay: '0.15s' }}>g</span>
                <span className="website-letter" style={{ animationDelay: '0.2s' }}>n</span>
                <span style={{ width: '4px' }}></span>
                <span className="website-letter" style={{ animationDelay: '0.3s' }}>I</span>
                <span className="website-letter" style={{ animationDelay: '0.35s' }}>n</span>
                <span style={{ width: '4px' }}></span>
                <span className="website-letter" style={{ animationDelay: '0.45s' }}>v</span>
                <span className="website-letter" style={{ animationDelay: '0.5s' }}>i</span>
                <span className="website-letter" style={{ animationDelay: '0.55s' }}>a</span>
                <span style={{ width: '4px' }}></span>
                <span className="website-letter" style={{ animationDelay: '0.65s' }}>W</span>
                <span className="website-letter" style={{ animationDelay: '0.7s' }}>e</span>
                <span className="website-letter" style={{ animationDelay: '0.75s' }}>b</span>
                <span className="website-letter" style={{ animationDelay: '0.8s' }}>s</span>
                <span className="website-letter" style={{ animationDelay: '0.85s' }}>i</span>
                <span className="website-letter" style={{ animationDelay: '0.9s' }}>t</span>
                <span className="website-letter" style={{ animationDelay: '0.95s' }}>e</span>
              </span>
              <ExternalLink className="w-4 h-4 opacity-70" />
            </span>

            {/* Premium button styles */}
            <style>{`
              .premium-website-btn:hover {
                transform: translateY(-2px);
                box-shadow: 0 8px 30px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.15), inset 0 -1px 0 rgba(0,0,0,0.6), 0 0 0 2px rgba(139,92,246,0.4) !important;
              }
              .premium-website-btn:active {
                transform: translateY(0);
              }
              
              .website-glow-effect {
                animation: website-transform 2s infinite alternate, website-opacity 4s infinite;
                animation-timing-function: cubic-bezier(0.6, 0.8, 0.5, 1);
              }
              
              .website-letter {
                display: inline-block;
                opacity: 0;
                animation: website-letter-anim 4s infinite linear;
              }
              
              @keyframes website-transform {
                0% { transform: translateX(-55%); }
                100% { transform: translateX(55%); }
              }
              
              @keyframes website-opacity {
                0%, 100% { opacity: 0; }
                15% { opacity: 1; }
                65% { opacity: 0; }
              }
              
              @keyframes website-letter-anim {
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

          {/* Info text */}
          <p className="text-white/40 text-xs text-center">
            You'll be redirected to the Nexus V website to sign in securely
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

export default AuthFlow
