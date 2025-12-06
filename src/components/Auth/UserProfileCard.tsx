/**
 * User Profile Card Component for Nexus-V
 * 
 * Displays user profile information with sign out option.
 * Can be used in settings or as a dropdown menu.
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

  if (compact && !expanded) {
    return (
      <button
        onClick={() => setExpanded(true)}
        className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-100 transition-colors w-full"
      >
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white font-medium text-sm shadow-md">
          {initials}
        </div>
        <div className="flex-1 text-left">
          <p className="font-medium text-gray-800 text-sm truncate">{displayName}</p>
          <p className="text-xs text-gray-500 truncate">{user.email}</p>
        </div>
        <ChevronDown className="w-4 h-4 text-gray-400" />
      </button>
    )
  }

  return (
    <Card className="w-full shadow-lg border-0 bg-white/90 backdrop-blur-sm">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white font-semibold text-lg shadow-lg">
              {initials}
            </div>
            <div>
              <CardTitle className="text-lg font-semibold text-gray-800">
                {displayName}
              </CardTitle>
              <CardDescription className="text-gray-500 flex items-center gap-1">
                <Mail className="w-3 h-3" />
                {user.email}
              </CardDescription>
            </div>
          </div>
          {compact && (
            <button
              onClick={() => setExpanded(false)}
              className="p-1 hover:bg-gray-100 rounded transition-colors"
            >
              <ChevronUp className="w-4 h-4 text-gray-400" />
            </button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Profile Details */}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-center gap-2 text-gray-600">
            <Shield className="w-4 h-4 text-violet-500" />
            <span className="capitalize">{profile?.role || 'User'}</span>
          </div>
          <div className="flex items-center gap-2 text-gray-600">
            <Calendar className="w-4 h-4 text-violet-500" />
            <span>{formatDate(profile?.created_at || user.created_at)}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          {showSettings && onOpenSettings && (
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={onOpenSettings}
            >
              <Settings className="w-4 h-4 mr-2" />
              Settings
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="flex-1 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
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
