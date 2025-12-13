/**
 * Account Page Component for Nexus-V
 *
 * Dedicated page for user account management, profile information,
 * and account-related settings.
 */

import React, { useRef, useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { Button } from '../components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
} from '../components/ui/card'
import {
  ArrowLeft,
  Mail,
  LogOut,
  Loader2,
  Shield,
  Calendar,
  Settings,
  Sparkles,
  Clock,
  CheckCircle2,
  Crown,
  Zap,
  ExternalLink,
  Copy,
  Check,
  User,
  Key,
  Bell,
  Globe
} from 'lucide-react'

interface AccountPageProps {
  onNavigateBack: () => void
  onNavigateToSettings?: () => void
}

const AccountPage: React.FC<AccountPageProps> = ({
  onNavigateBack,
  onNavigateToSettings
}) => {
  const { user, profile, signOut, isAuthenticated, isLoading, session } = useAuth()
  const contentRef = useRef<HTMLDivElement>(null)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [copied, setCopied] = useState(false)
  const [shouldRedirect, setShouldRedirect] = useState(false)

  // Debug logging for authentication state
  console.log('[AccountPage] Rendering with auth state:', {
    isAuthenticated,
    isLoading,
    hasUser: !!user,
    userId: user?.id,
    userEmail: user?.email,
    hasSession: !!session,
    hasProfile: !!profile,
    profileName: profile?.full_name,
    shouldRedirect
  })

  // Handle redirect in useEffect to avoid calling navigation during render
  useEffect(() => {
    if (!isAuthenticated && !isLoading) {
      console.log('[AccountPage] Not authenticated and not loading - scheduling redirect')
      console.log('[AccountPage] Redirect reason - isAuthenticated:', isAuthenticated, 'isLoading:', isLoading, 'user:', user?.email)
      setShouldRedirect(true)
    }
  }, [isAuthenticated, isLoading, user?.email])

  // Perform the actual redirect
  useEffect(() => {
    if (shouldRedirect) {
      console.log('[AccountPage] Executing redirect back to queue')
      onNavigateBack()
    }
  }, [shouldRedirect, onNavigateBack])

  // Handle window resize for Electron
  useEffect(() => {
    const updateDimensions = () => {
      if (contentRef.current) {
        const height = contentRef.current.scrollHeight
        const width = contentRef.current.scrollWidth
        window.electronAPI?.updateContentDimensions({ width: Math.max(width, 420), height: Math.min(height + 20, 600) })
      }
    }

    updateDimensions()
    const observer = new ResizeObserver(updateDimensions)
    if (contentRef.current) {
      observer.observe(contentRef.current)
    }

    return () => observer.disconnect()
  }, [])

  const handleSignOut = async () => {
    setIsSigningOut(true)
    try {
      await signOut()
      onNavigateBack()
    } finally {
      setIsSigningOut(false)
    }
  }

  const handleCopyEmail = async () => {
    if (user?.email) {
      await navigator.clipboard.writeText(user.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  // Show loading state while auth is being determined or redirect is pending
  if (isLoading || shouldRedirect) {
    console.log('[AccountPage] Auth is loading or redirect pending - showing spinner')
    return (
      <div ref={contentRef} className="w-fit h-fit flex items-center justify-center p-4">
        <Card className="w-[420px] bg-black/90 backdrop-blur-xl border-white/15">
          <CardContent className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-white/60 animate-spin" />
          </CardContent>
        </Card>
      </div>
    )
  }

  // If not authenticated, show nothing (redirect will happen)
  if (!isAuthenticated) {
    console.log('[AccountPage] Not authenticated - showing nothing (redirect will trigger)')
    return null
  }

  console.log('[AccountPage] Authenticated - rendering full account page for:', user?.email)

  // Get display name from profile or user metadata
  const displayName = profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split('@')[0] ||
    'User'

  // Get initials for avatar
  const initials = displayName
    .split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  // Format date with relative time
  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Unknown'
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  // Calculate membership duration
  const getMembershipDuration = () => {
    const joinDate = profile?.created_at || user?.created_at
    if (!joinDate) return 'New member'
    const date = new Date(joinDate)
    const now = new Date()
    const diffMonths = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24 * 30))

    if (diffMonths < 1) return 'New member'
    if (diffMonths === 1) return '1 month'
    if (diffMonths < 12) return `${diffMonths} months`
    const years = Math.floor(diffMonths / 12)
    return years === 1 ? '1 year' : `${years} years`
  }

  const isAdmin = profile?.role === 'admin'

  return (
    <div ref={contentRef} className="w-fit h-fit p-2">
      <Card className="w-[420px] bg-black/90 backdrop-blur-2xl border-white/15 shadow-2xl shadow-black/50 overflow-hidden">
        {/* Animated gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 via-transparent to-purple-500/5" />
        <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-blue-500/10 to-transparent" />

        {/* Header with back button */}
        <CardHeader className="relative z-10 pb-2">
          <div className="flex items-center justify-between mb-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={onNavigateBack}
              className="text-white/60 hover:text-white hover:bg-white/10 -ml-2"
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" />
              Back
            </Button>
            <h1 className="text-lg font-semibold text-white">Account</h1>
            <div className="w-16" /> {/* Spacer for centering */}
          </div>

          {/* Profile Section */}
          <div className="flex items-start gap-4">
            {/* Enhanced Avatar */}
            <div className="relative group/avatar">
              <div className="absolute -inset-1 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 rounded-full opacity-50 blur group-hover/avatar:opacity-75 transition-opacity duration-300" />
              <div className="relative w-16 h-16 rounded-full bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-2xl shadow-xl ring-2 ring-white/20 transition-transform duration-300 group-hover/avatar:scale-105">
                {initials}
              </div>
              {/* Status badge */}
              <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full border-[3px] border-black/90 flex items-center justify-center shadow-lg shadow-emerald-500/50">
                <CheckCircle2 className="w-3 h-3 text-white" />
              </div>
            </div>

            <div className="min-w-0 pt-1 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-xl font-bold text-white truncate">
                  {displayName}
                </h3>
                {isAdmin && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/30 rounded-full">
                    <Crown className="w-3 h-3 text-amber-400" />
                    <span className="text-[10px] font-semibold text-amber-300 uppercase tracking-wide">Admin</span>
                  </span>
                )}
              </div>

              {/* Email with copy button */}
              <button
                onClick={handleCopyEmail}
                className="flex items-center gap-1.5 text-white/50 hover:text-white/70 transition-colors group/email"
              >
                <Mail className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="text-sm truncate max-w-[200px]">{user?.email}</span>
                {copied ? (
                  <Check className="w-3 h-3 text-emerald-400 flex-shrink-0" />
                ) : (
                  <Copy className="w-3 h-3 opacity-0 group-hover/email:opacity-100 transition-opacity flex-shrink-0" />
                )}
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-4 relative z-10">
          {/* Stats Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex items-center gap-3 bg-gradient-to-br from-white/[0.08] to-white/[0.02] hover:from-white/[0.12] hover:to-white/[0.05] rounded-xl px-4 py-3.5 border border-white/10 hover:border-white/20 transition-all duration-300 cursor-default group">
              <div className="p-2.5 bg-blue-500/20 rounded-lg group-hover:bg-blue-500/30 transition-colors">
                <Shield className="w-4 h-4 text-blue-400" />
              </div>
              <div>
                <p className="text-[10px] text-white/40 uppercase tracking-wide font-medium">Role</p>
                <p className="text-sm font-semibold text-white/90 capitalize">{profile?.role || 'User'}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 bg-gradient-to-br from-white/[0.08] to-white/[0.02] hover:from-white/[0.12] hover:to-white/[0.05] rounded-xl px-4 py-3.5 border border-white/10 hover:border-white/20 transition-all duration-300 cursor-default group">
              <div className="p-2.5 bg-purple-500/20 rounded-lg group-hover:bg-purple-500/30 transition-colors">
                <Clock className="w-4 h-4 text-purple-400" />
              </div>
              <div>
                <p className="text-[10px] text-white/40 uppercase tracking-wide font-medium">Member for</p>
                <p className="text-sm font-semibold text-white/90">{getMembershipDuration()}</p>
              </div>
            </div>
          </div>

          {/* Account Details */}
          <div className="space-y-2">
            <h4 className="text-xs font-medium text-white/40 uppercase tracking-wider px-1">Account Details</h4>
            <div className="bg-white/[0.03] rounded-xl border border-white/10 divide-y divide-white/5">
              <div className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-3">
                  <Calendar className="w-4 h-4 text-white/40" />
                  <span className="text-sm text-white/70">Joined</span>
                </div>
                <span className="text-sm text-white/90">{formatDate(profile?.created_at || user?.created_at)}</span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-3">
                  <Key className="w-4 h-4 text-white/40" />
                  <span className="text-sm text-white/70">User ID</span>
                </div>
                <span className="text-xs text-white/50 font-mono truncate max-w-[140px]">{user?.id}</span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-3">
                  <Zap className="w-4 h-4 text-emerald-400" />
                  <span className="text-sm text-white/70">Status</span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded-full text-xs text-emerald-300 font-medium">
                  <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
                  Active
                </span>
              </div>
            </div>
          </div>

          {/* Divider */}
          <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

          {/* Actions */}
          <div className="space-y-2.5">
            {onNavigateToSettings && (
              <Button
                variant="outline"
                className="w-full h-11 bg-gradient-to-r from-white/5 to-white/[0.02] border-white/15 text-white/80 hover:from-white/10 hover:to-white/5 hover:text-white hover:border-white/25 transition-all duration-300 justify-start group/btn"
                onClick={onNavigateToSettings}
              >
                <Settings className="w-4 h-4 mr-3 group-hover/btn:rotate-90 transition-transform duration-300" />
                App Settings
              </Button>
            )}

            <Button
              variant="outline"
              className="w-full h-11 bg-gradient-to-r from-white/5 to-white/[0.02] border-white/15 text-white/80 hover:from-white/10 hover:to-white/5 hover:text-white hover:border-white/25 transition-all duration-300 justify-start group/btn"
              onClick={() => window.electronAPI?.openExternal('https://www.nexus-v.tech/account')}
            >
              <Globe className="w-4 h-4 mr-3" />
              Manage Account on Web
              <ExternalLink className="w-3.5 h-3.5 ml-auto opacity-50 group-hover/btn:opacity-100 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-all" />
            </Button>

            <Button
              variant="outline"
              className="w-full h-11 bg-gradient-to-r from-red-500/10 to-red-500/5 border-red-500/25 text-red-400 hover:from-red-500/20 hover:to-red-500/10 hover:text-red-300 hover:border-red-500/40 transition-all duration-300 justify-start group/btn"
              onClick={handleSignOut}
              disabled={isSigningOut}
            >
              {isSigningOut ? (
                <Loader2 className="w-4 h-4 animate-spin mr-3" />
              ) : (
                <LogOut className="w-4 h-4 mr-3 group-hover/btn:translate-x-0.5 transition-transform duration-300" />
              )}
              {isSigningOut ? 'Signing out...' : 'Sign Out'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default AccountPage

