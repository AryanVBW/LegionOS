/**
 * Auth Flow Component for Nexus-V
 * 
 * Main authentication flow controller that manages navigation between
 * login, signup, and forgot password screens.
 * Dark theme with glassmorphism to match app styling.
 */

import React, { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import LoginPage from './LoginPage'
import SignupPage from './SignupPage'
import ForgotPasswordPage from './ForgotPasswordPage'
import { Loader2 } from 'lucide-react'

type AuthView = 'login' | 'signup' | 'forgot-password'

interface AuthFlowProps {
  onAuthSuccess?: () => void
  initialView?: AuthView
}

const AuthFlow: React.FC<AuthFlowProps> = ({
  onAuthSuccess,
  initialView = 'login'
}) => {
  const { isAuthenticated, isLoading } = useAuth()
  const [currentView, setCurrentView] = useState<AuthView>(initialView)

  // If already authenticated, trigger success callback
  useEffect(() => {
    if (isAuthenticated && onAuthSuccess) {
      onAuthSuccess()
    }
  }, [isAuthenticated, onAuthSuccess])

  // Show loading state while checking auth
  if (isLoading) {
    return (
      <div className="w-[380px] h-[400px] flex flex-col items-center justify-center bg-black/85 backdrop-blur-xl rounded-2xl border border-white/15 shadow-2xl">
        <div className="flex flex-col items-center gap-6">
          {/* Spline Logo - same as sign-in page */}
          <div className="w-28 h-28 rounded-2xl overflow-hidden">
            <iframe
              src="https://my.spline.design/liquidring-PGc8zQXZyDUpVFvWNgohNZnv"
              frameBorder="0"
              width="100%"
              height="100%"
              className="pointer-events-none"
              title="Nexus-V Logo"
            />
          </div>

          {/* Loading spinner */}
          <div className="relative">
            <Loader2 className="w-7 h-7 text-blue-400 animate-spin" />
          </div>

          {/* Loading text */}
          <div className="text-center space-y-1">
            <p className="text-white/70 text-sm font-medium">Loading...</p>
            <p className="text-white/40 text-xs">Please wait</p>
          </div>
        </div>
      </div>
    )
  }

  // If authenticated, show nothing (parent should handle navigation)
  if (isAuthenticated) {
    return null
  }

  // Render appropriate auth view
  switch (currentView) {
    case 'signup':
      return (
        <SignupPage
          onSwitchToLogin={() => setCurrentView('login')}
          onSignupSuccess={onAuthSuccess}
        />
      )

    case 'forgot-password':
      return (
        <ForgotPasswordPage
          onBackToLogin={() => setCurrentView('login')}
        />
      )

    case 'login':
    default:
      return (
        <LoginPage
          onSwitchToSignup={() => setCurrentView('signup')}
          onForgotPassword={() => setCurrentView('forgot-password')}
          onLoginSuccess={onAuthSuccess}
        />
      )
  }
}

export default AuthFlow

// Export individual components for direct use
export { LoginPage, SignupPage, ForgotPasswordPage }
