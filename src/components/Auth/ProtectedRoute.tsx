/**
 * Protected Route Component for Nexus-V
 * 
 * Wraps content that requires authentication.
 * Shows auth flow if user is not authenticated.
 */

import React from 'react'
import { useAuth } from '../../contexts/AuthContext'
import AuthFlow from './AuthFlow'
import { Loader2, Sparkles } from 'lucide-react'

interface ProtectedRouteProps {
  children: React.ReactNode
  fallback?: React.ReactNode
  requireAuth?: boolean
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ 
  children, 
  fallback,
  requireAuth = true 
}) => {
  const { isAuthenticated, isLoading } = useAuth()

  // Show loading state while checking auth
  if (isLoading) {
    return (
      <div className="w-full h-full min-h-[300px] flex flex-col items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl">
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 bg-gradient-to-br from-violet-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg animate-pulse">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
          <p className="text-gray-500 text-sm">Checking authentication...</p>
        </div>
      </div>
    )
  }

  // If auth is not required, just render children
  if (!requireAuth) {
    return <>{children}</>
  }

  // If not authenticated, show auth flow or fallback
  if (!isAuthenticated) {
    if (fallback) {
      return <>{fallback}</>
    }
    return <AuthFlow />
  }

  // User is authenticated, render children
  return <>{children}</>
}

export default ProtectedRoute
