/**
 * User Profile Card Component for Nexus-V
 *
 * Enhanced user profile with premium animations, visual effects,
 * and improved UX for the signed-in user experience.
 */

import React, { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { Button } from '../ui/button'
import {
  Card,
  CardContent,
  CardHeader,
} from '../ui/card'
import {
  Mail,
  LogOut,
  Loader2,
  Shield,
  Calendar,
  Settings,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Clock,
  CheckCircle2,
  Crown,
  Zap,
  ExternalLink,
  Copy,
  Check
} from 'lucide-react'

interface UserProfileCardProps {
  compact?: boolean
  onSignOut?: () => void
  showSettings?: boolean
  onOpenSettings?: () => void
}

const UserProfileCard: React.FC<UserProfileCardProps> = ({
  compact = false,
  onSignOut,
  showSettings = false,
  onOpenSettings
}) => {
  const { user, profile, signOut, isAuthenticated } = useAuth()
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [expanded, setExpanded] = useState(!compact)
  const [copied, setCopied] = useState(false)
  const [showWelcome, setShowWelcome] = useState(true)

  // Hide welcome message after 3 seconds
  useEffect(() => {
    if (showWelcome) {
      const timer = setTimeout(() => setShowWelcome(false), 3000)
      return () => clearTimeout(timer)
    }
  }, [showWelcome])

  const handleSignOut = async () => {
    setIsSigningOut(true)
    try {
      await signOut()
      onSignOut?.()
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

  if (!isAuthenticated || !user) {
    return null
  }

  // Get display name from profile or user metadata
  const displayName = profile?.full_name ||
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split('@')[0] ||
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
    const now = new Date()
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))

    if (diffDays === 0) return 'Today'
    if (diffDays === 1) return 'Yesterday'
    if (diffDays < 7) return `${diffDays} days ago`
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`

    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  // Calculate membership duration
  const getMembershipDuration = () => {
    const joinDate = profile?.created_at || user.created_at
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

  // Compact collapsed view with enhanced styling
  if (compact && !expanded) {
    return (
      <button
        onClick={() => setExpanded(true)}
        className="profile-card-compact flex items-center gap-3 p-2.5 rounded-xl bg-gradient-to-r from-white/5 to-white/[0.02] hover:from-white/10 hover:to-white/5 border border-white/10 hover:border-white/20 transition-all duration-300 w-full group relative overflow-hidden"
      >
        {/* Subtle gradient overlay on hover */}
        <div className="absolute inset-0 bg-gradient-to-r from-blue-500/0 via-purple-500/0 to-blue-500/0 group-hover:from-blue-500/5 group-hover:via-purple-500/5 group-hover:to-blue-500/5 transition-all duration-500" />

        {/* Avatar with status indicator */}
        <div className="relative">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-600 flex items-center justify-center text-white font-semibold text-sm shadow-lg shadow-blue-500/25 ring-2 ring-white/10 group-hover:ring-white/20 transition-all duration-300 group-hover:scale-105">
            {initials}
          </div>
          {/* Online status indicator */}
          <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-black/80 shadow-lg shadow-emerald-500/50">
            <div className="absolute inset-0 bg-emerald-400 rounded-full animate-ping opacity-75" />
          </div>
        </div>

        <div className="flex-1 text-left min-w-0 relative z-10">
          <div className="flex items-center gap-1.5">
            <p className="font-semibold text-white/95 text-sm truncate">{displayName}</p>
            {isAdmin && (
              <Crown className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
            )}
          </div>
          <p className="text-xs text-white/50 truncate flex items-center gap-1">
            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full" />
            Active now
          </p>
        </div>
        <ChevronDown className="w-4 h-4 text-white/40 group-hover:text-white/70 transition-all duration-300 group-hover:translate-y-0.5 flex-shrink-0 relative z-10" />
      </button>
    )
  }

  return (
    <Card className="profile-card w-full bg-black/90 backdrop-blur-2xl border-white/15 shadow-2xl shadow-black/50 overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300">
      {/* Animated gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 via-transparent to-purple-500/5 animate-gradient-shift" />
      <div className="absolute top-0 left-0 right-0 h-24 bg-gradient-to-b from-blue-500/10 to-transparent" />

      {/* Header */}
      <CardHeader className="pb-4 relative z-10">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-4">
            {/* Enhanced Avatar */}
            <div className="relative group/avatar">
              <div className="absolute -inset-1 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 rounded-full opacity-50 blur group-hover/avatar:opacity-75 transition-opacity duration-300 animate-pulse-slow" />
              <div className="relative w-14 h-14 rounded-full bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-xl shadow-xl ring-2 ring-white/20 transition-transform duration-300 group-hover/avatar:scale-105">
                {initials}
              </div>
              {/* Status badge */}
              <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full border-[3px] border-black/90 flex items-center justify-center shadow-lg shadow-emerald-500/50">
                <CheckCircle2 className="w-3 h-3 text-white" />
              </div>
            </div>

            <div className="min-w-0 pt-1">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-lg font-bold text-white truncate">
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
                <span className="text-sm truncate max-w-[180px]">{user.email}</span>
                {copied ? (
                  <Check className="w-3 h-3 text-emerald-400 flex-shrink-0" />
                ) : (
                  <Copy className="w-3 h-3 opacity-0 group-hover/email:opacity-100 transition-opacity flex-shrink-0" />
                )}
              </button>
            </div>
          </div>

          {compact && (
            <button
              onClick={() => setExpanded(false)}
              className="p-2 hover:bg-white/10 rounded-lg transition-all duration-200 hover:scale-105 active:scale-95"
            >
              <ChevronUp className="w-4 h-4 text-white/50" />
            </button>
          )}
        </div>

        {/* Welcome message - appears briefly */}
        {showWelcome && (
          <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-emerald-500/20 to-blue-500/20 border border-emerald-500/20 rounded-lg animate-in fade-in slide-in-from-top-2 duration-300">
            <Sparkles className="w-4 h-4 text-emerald-400 animate-pulse" />
            <span className="text-sm text-emerald-300">Welcome back!</span>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4 pt-0 relative z-10">
        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="profile-stat-card group flex items-center gap-2.5 bg-gradient-to-br from-white/[0.08] to-white/[0.02] hover:from-white/[0.12] hover:to-white/[0.05] rounded-xl px-3.5 py-3 border border-white/10 hover:border-white/20 transition-all duration-300 cursor-default">
            <div className="p-2 bg-blue-500/20 rounded-lg group-hover:bg-blue-500/30 transition-colors">
              <Shield className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <p className="text-[10px] text-white/40 uppercase tracking-wide font-medium">Role</p>
              <p className="text-sm font-semibold text-white/90 capitalize">{profile?.role || 'User'}</p>
            </div>
          </div>

          <div className="profile-stat-card group flex items-center gap-2.5 bg-gradient-to-br from-white/[0.08] to-white/[0.02] hover:from-white/[0.12] hover:to-white/[0.05] rounded-xl px-3.5 py-3 border border-white/10 hover:border-white/20 transition-all duration-300 cursor-default">
            <div className="p-2 bg-purple-500/20 rounded-lg group-hover:bg-purple-500/30 transition-colors">
              <Clock className="w-4 h-4 text-purple-400" />
            </div>
            <div>
              <p className="text-[10px] text-white/40 uppercase tracking-wide font-medium">Member for</p>
              <p className="text-sm font-semibold text-white/90">{getMembershipDuration()}</p>
            </div>
          </div>
        </div>

        {/* Joined date detail */}
        <div className="flex items-center justify-between px-1 text-xs">
          <div className="flex items-center gap-1.5 text-white/40">
            <Calendar className="w-3.5 h-3.5" />
            <span>Joined {formatDate(profile?.created_at || user.created_at)}</span>
          </div>
          <div className="flex items-center gap-1.5 text-emerald-400/80">
            <Zap className="w-3.5 h-3.5" />
            <span>Account active</span>
          </div>
        </div>

        {/* Divider */}
        <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

        {/* Actions */}
        <div className="flex gap-2.5">
          {showSettings && onOpenSettings && (
            <Button
              variant="outline"
              size="sm"
              className="flex-1 h-10 bg-gradient-to-r from-white/5 to-white/[0.02] border-white/15 text-white/80 hover:from-white/10 hover:to-white/5 hover:text-white hover:border-white/25 transition-all duration-300 group/btn"
              onClick={onOpenSettings}
            >
              <Settings className="w-4 h-4 mr-2 group-hover/btn:rotate-90 transition-transform duration-300" />
              Settings
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="flex-1 h-10 bg-gradient-to-r from-red-500/10 to-red-500/5 border-red-500/25 text-red-400 hover:from-red-500/20 hover:to-red-500/10 hover:text-red-300 hover:border-red-500/40 transition-all duration-300 group/btn"
            onClick={handleSignOut}
            disabled={isSigningOut}
          >
            {isSigningOut ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <LogOut className="w-4 h-4 mr-2 group-hover/btn:translate-x-0.5 transition-transform duration-300" />
            )}
            {isSigningOut ? 'Signing out...' : 'Sign Out'}
          </Button>
        </div>

        {/* Quick link to manage account */}
        <button
          onClick={() => window.electronAPI?.openExternal('https://www.nexus-v.tech/account')}
          className="w-full flex items-center justify-center gap-2 py-2.5 text-xs text-white/40 hover:text-white/60 transition-colors group/link"
        >
          <span>Manage account on web</span>
          <ExternalLink className="w-3 h-3 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5 transition-transform" />
        </button>
      </CardContent>
    </Card>
  )
}

export default UserProfileCard
