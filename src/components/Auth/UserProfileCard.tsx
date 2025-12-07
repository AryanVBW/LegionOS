/**
 * User Profile Card Component for Nexus-V
 * 
 * Displays user profile information with sign out option.
 * Premium dark theme with glassmorphism to match app styling.
 */

import React, { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { Button } from '../ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '../ui/card'
import {
  User,
  Mail,
  LogOut,
  Loader2,
  Shield,
  Calendar,
  Settings,
  ChevronDown,
  ChevronUp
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
  const { user, profile, isLoading, signOut, isAuthenticated } = useAuth()
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [expanded, setExpanded] = useState(!compact)

  const handleSignOut = async () => {
    setIsSigningOut(true)
    try {
      await signOut()
      onSignOut?.()
    } finally {
      setIsSigningOut(false)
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

  // Format date
  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Unknown'
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  // Compact collapsed view - dark theme styled
  if (compact && !expanded) {
    return (
      <button
        onClick={() => setExpanded(true)}
        className="flex items-center gap-3 p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 transition-all w-full group"
      >
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-medium text-sm shadow-lg shadow-blue-500/20 ring-2 ring-white/10">
          {initials}
        </div>
        <div className="flex-1 text-left min-w-0">
          <p className="font-medium text-white/90 text-sm truncate">{displayName}</p>
          <p className="text-xs text-white/50 truncate">{user.email}</p>
        </div>
        <ChevronDown className="w-4 h-4 text-white/40 group-hover:text-white/60 transition-colors flex-shrink-0" />
      </button>
    )
  }

  return (
    <Card className="w-full bg-black/85 backdrop-blur-xl border-white/15 shadow-2xl">
      <CardHeader className="pb-3 border-b border-white/10">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-semibold text-lg shadow-lg shadow-blue-500/25 ring-2 ring-white/10">
              {initials}
            </div>
            <div className="min-w-0">
              <CardTitle className="text-lg font-semibold text-white truncate">
                {displayName}
              </CardTitle>
              <CardDescription className="text-white/50 flex items-center gap-1 truncate">
                <Mail className="w-3 h-3 flex-shrink-0" />
                <span className="truncate">{user.email}</span>
              </CardDescription>
            </div>
          </div>
          {compact && (
            <button
              onClick={() => setExpanded(false)}
              className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
            >
              <ChevronUp className="w-4 h-4 text-white/50" />
            </button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {/* Profile Details */}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-center gap-2 text-white/60 bg-white/5 rounded-lg px-3 py-2">
            <Shield className="w-4 h-4 text-blue-400 flex-shrink-0" />
            <span className="capitalize truncate">{profile?.role || 'User'}</span>
          </div>
          <div className="flex items-center gap-2 text-white/60 bg-white/5 rounded-lg px-3 py-2">
            <Calendar className="w-4 h-4 text-blue-400 flex-shrink-0" />
            <span className="truncate">{formatDate(profile?.created_at || user.created_at)}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          {showSettings && onOpenSettings && (
            <Button
              variant="outline"
              size="sm"
              className="flex-1 bg-white/5 border-white/15 text-white/80 hover:bg-white/10 hover:text-white hover:border-white/25"
              onClick={onOpenSettings}
            >
              <Settings className="w-4 h-4 mr-2" />
              Settings
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="flex-1 bg-red-500/10 border-red-500/25 text-red-400 hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/40"
            onClick={handleSignOut}
            disabled={isSigningOut}
          >
            {isSigningOut ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <LogOut className="w-4 h-4 mr-2" />
            )}
            Sign Out
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export default UserProfileCard
