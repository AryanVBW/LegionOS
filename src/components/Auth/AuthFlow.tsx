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
          {/* Main Sign In Button */}
          <Button
            className="w-full h-12 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-semibold transition-all duration-300 flex items-center justify-center gap-3 shadow-lg shadow-blue-500/25"
            onClick={handleSignInViaWebsite}
          >
            <Globe className="w-5 h-5" />
            Sign In via Website
            <ExternalLink className="w-4 h-4 opacity-70" />
          </Button>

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
