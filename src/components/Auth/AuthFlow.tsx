/**
 * Auth Flow Component for Nexus-V
 * 
 * Main authentication flow controller that manages navigation between
 * login, signup, and forgot password screens.
 */

import React, { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import LoginPage from './LoginPage'
import SignupPage from './SignupPage'
import ForgotPasswordPage from './ForgotPasswordPage'
import { Loader2, Sparkles } from 'lucide-react'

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
      <div className="w-[380px] h-[400px] flex flex-col items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl">
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 bg-gradient-to-br from-violet-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg animate-pulse">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
          <p className="text-gray-500 text-sm">Loading...</p>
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
