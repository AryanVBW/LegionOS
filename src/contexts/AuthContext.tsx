/**
 * Authentication Context for Nexus-V
 *
 * Provides authentication state and methods throughout the React app.
 * Handles session persistence with encryption, auth state changes, and user profile management.
 */

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react'
import { supabase, auth, profiles, Session, User, AuthChangeEvent } from '../lib/supabase'
import { secureStorage } from '../lib/secureStorage'

// Profile type based on the database schema
interface Profile {
  id: string
  full_name: string | null
  email: string | null
  role: 'user' | 'admin'
  os_type: string | null
  created_at: string
}

// Auth context state
interface AuthState {
  user: User | null
  session: Session | null
  profile: Profile | null
  isLoading: boolean
  isAuthenticated: boolean
  error: string | null
}

// Auth context methods
interface AuthContextType extends AuthState {
  // Sign in methods
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string }>
  signUp: (email: string, password: string, fullName?: string) => Promise<{ success: boolean; error?: string; needsVerification?: boolean }>
  signInWithOAuth: (provider: 'google' | 'github' | 'apple') => Promise<{ success: boolean; url?: string; error?: string }>
  signInWithMagicLink: (email: string) => Promise<{ success: boolean; error?: string }>

  // Sign out
  signOut: () => Promise<{ success: boolean; error?: string }>

  // Password management
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>
  updatePassword: (newPassword: string) => Promise<{ success: boolean; error?: string }>

  // Profile management
  updateProfile: (updates: { full_name?: string; os_type?: string }) => Promise<{ success: boolean; error?: string }>
  refreshProfile: () => Promise<void>

  // Session management
  refreshSession: () => Promise<{ success: boolean; error?: string }>

  // Email verification
  resendVerificationEmail: (email: string) => Promise<{ success: boolean; error?: string }>

  // Clear error
  clearError: () => void
}

// Create the context
const AuthContext = createContext<AuthContextType | undefined>(undefined)

// Legacy cache keys (kept for migration)
const LEGACY_CACHE_KEYS = {
  USER: 'nexus_cached_user',
  SESSION: 'nexus_cached_session',
  PROFILE: 'nexus_cached_profile',
  TIMESTAMP: 'nexus_cache_timestamp'
}

// Secure cache helper functions using encrypted storage
const authCache = {
  save: (user: User | null, session: Session | null, profile: Profile | null) => {
    try {
      if (user && session) {
        // Calculate expiration timestamp
        const expiresAt = session.expires_at
          ? new Date(session.expires_at * 1000).getTime()
          : Date.now() + (60 * 60 * 1000) // Default 1 hour if not provided

        // Save to secure storage with encryption
        secureStorage.saveSession({
          accessToken: session.access_token,
          refreshToken: session.refresh_token,
          session,
          user,
          profile,
          expiresAt,
          cachedAt: Date.now()
        })

        // Clear legacy cache
        authCache.clearLegacyCache()

        console.log('[Auth] Session cached securely with encryption')
      }
    } catch (error) {
      console.warn('[Auth] Failed to cache session:', error)
    }
  },

  load: (): { user: User | null; session: Session | null; profile: Profile | null; isValid: boolean } => {
    try {
      // Try to load from secure storage first
      const secureData = secureStorage.loadSession()

      if (secureData) {
        // Validate session is not expired
        const isValid = secureStorage.hasValidSession()

        if (isValid) {
          const age = Math.round((Date.now() - secureData.cachedAt) / 1000 / 60)
          console.log('[Auth] Loaded encrypted session from secure storage, age:', age, 'minutes')

          return {
            user: secureData.user,
            session: secureData.session,
            profile: secureData.profile,
            isValid: true
          }
        } else {
          console.log('[Auth] Secure session expired or invalid')
          secureStorage.clearSession()
        }
      }

      // Fallback: Try legacy cache for migration
      const userStr = localStorage.getItem(LEGACY_CACHE_KEYS.USER)
      const sessionStr = localStorage.getItem(LEGACY_CACHE_KEYS.SESSION)
      const profileStr = localStorage.getItem(LEGACY_CACHE_KEYS.PROFILE)
      const timestampStr = localStorage.getItem(LEGACY_CACHE_KEYS.TIMESTAMP)

      if (userStr && sessionStr) {
        console.log('[Auth] Migrating from legacy cache to secure storage')
        const user = JSON.parse(userStr) as User
        const session = JSON.parse(sessionStr) as Session
        const profile = profileStr ? JSON.parse(profileStr) as Profile : null
        const timestamp = timestampStr ? parseInt(timestampStr, 10) : 0

        // Check if cache is less than 7 days old
        const maxAge = 7 * 24 * 60 * 60 * 1000 // 7 days
        const isValid = (Date.now() - timestamp) < maxAge

        if (isValid) {
          // Migrate to secure storage
          authCache.save(user, session, profile)

          return { user, session, profile, isValid: true }
        }
      }

      return { user: null, session: null, profile: null, isValid: false }
    } catch (error) {
      console.warn('[Auth] Failed to load cached session:', error)
      return { user: null, session: null, profile: null, isValid: false }
    }
  },

  clear: () => {
    try {
      secureStorage.clearSession()
      authCache.clearLegacyCache()
      console.log('[Auth] Session cache cleared (secure + legacy)')
    } catch (error) {
      console.warn('[Auth] Failed to clear cache:', error)
    }
  },

  clearLegacyCache: () => {
    try {
      localStorage.removeItem(LEGACY_CACHE_KEYS.USER)
      localStorage.removeItem(LEGACY_CACHE_KEYS.SESSION)
      localStorage.removeItem(LEGACY_CACHE_KEYS.PROFILE)
      localStorage.removeItem(LEGACY_CACHE_KEYS.TIMESTAMP)
    } catch (error) {
      // Ignore errors
    }
  }
}

// Provider component
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Try to load from cache immediately for instant UI
  const cachedData = authCache.load()

  const [state, setState] = useState<AuthState>(() => {
    // If we have valid cached data, start with it (instant auth)
    if (cachedData.user && cachedData.session && cachedData.isValid) {
      console.log('[Auth] Starting with cached session for instant auth')
      return {
        user: cachedData.user,
        session: cachedData.session,
        profile: cachedData.profile,
        isLoading: false, // Not loading, we have cached data
        isAuthenticated: true,
        error: null
      }
    }

    // No cache, start loading
    return {
      user: null,
      session: null,
      profile: null,
      isLoading: true,
      isAuthenticated: false,
      error: null
    }
  })

  // Fetch user profile
  const fetchProfile = useCallback(async (userId: string): Promise<Profile | null> => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()

      if (error) {
        console.warn('[Auth] Failed to fetch profile:', error.message)
        return null
      }

      return data as Profile
    } catch (error) {
      console.warn('[Auth] Profile fetch error:', error)
      return null
    }
  }, [])

  // Initialize auth state
  useEffect(() => {
    let mounted = true

    const initializeAuth = async () => {
      // If we already have cached auth, just do a silent background refresh
      if (cachedData.user && cachedData.session && cachedData.isValid) {
        console.log('[Auth] Using cached session, doing silent background refresh')

        // Silent background refresh - don't change loading state
        try {
          // Add timeout to prevent hanging
          const sessionPromise = auth.getSession()
          const timeoutPromise = new Promise<{ session: null; error: { message: string } }>((resolve) => {
            setTimeout(() => resolve({ session: null, error: { message: 'Session refresh timeout' } }), 5000)
          })

          const { session, error } = await Promise.race([sessionPromise, timeoutPromise])

          if (!mounted) return

          if (error || !session) {
            // Session invalid - clear cache and show login
            console.log('[Auth] Cached session invalid, clearing cache')
            authCache.clear()
            setState({
              user: null,
              session: null,
              profile: null,
              isLoading: false,
              isAuthenticated: false,
              error: null
            })
          } else {
            // Session still valid - update cache with fresh data
            const profile = await fetchProfile(session.user.id)
            authCache.save(session.user, session, profile)

            if (!mounted) return

            setState({
              user: session.user,
              session,
              profile,
              isLoading: false,
              isAuthenticated: true,
              error: null
            })
          }
        } catch (error) {
          // Network error during refresh - keep using cached data
          console.log('[Auth] Background refresh failed, using cached data')
        }
        return
      }

      // No cache - need to check session from API
      try {
        // Add timeout to prevent infinite loading
        const sessionPromise = auth.getSession()
        const timeoutPromise = new Promise<{ session: null; error: { message: string } }>((resolve) => {
          setTimeout(() => resolve({ session: null, error: { message: 'Session check timeout' } }), 5000)
        })

        const { session, error } = await Promise.race([sessionPromise, timeoutPromise])

        if (!mounted) return

        if (error) {
          console.warn('[Auth] Session error:', error.message)
          // Don't show error, just show login
          setState({
            user: null,
            session: null,
            profile: null,
            isLoading: false,
            isAuthenticated: false,
            error: null
          })
          return
        }

        if (session?.user) {
          const profile = await fetchProfile(session.user.id)

          if (!mounted) return

          // Cache the session
          authCache.save(session.user, session, profile)

          setState({
            user: session.user,
            session,
            profile,
            isLoading: false,
            isAuthenticated: true,
            error: null
          })

          // Log app open
          try {
            await supabase.from('app_usage_logs').insert({
              user_id: session.user.id,
              action: 'app_open',
              metadata: { timestamp: new Date().toISOString() }
            })
          } catch {
            // Ignore logging errors
          }
        } else {
          setState({
            user: null,
            session: null,
            profile: null,
            isLoading: false,
            isAuthenticated: false,
            error: null
          })
        }
      } catch (error: any) {
        if (!mounted) return
        console.error('[Auth] Initialization error:', error)
        // Don't show error, just show login immediately
        setState({
          user: null,
          session: null,
          profile: null,
          isLoading: false,
          isAuthenticated: false,
          error: null
        })
      }
    }

    initializeAuth()

    // Subscribe to auth state changes
    const subscription = auth.onAuthStateChange(async (event: AuthChangeEvent, session: Session | null) => {
      if (!mounted) return

      console.log('[Auth] State change:', event)

      if (event === 'SIGNED_IN' && session?.user) {
        const profile = await fetchProfile(session.user.id)

        if (!mounted) return

        // Save to cache for instant restoration on next app start
        authCache.save(session.user, session, profile)

        setState({
          user: session.user,
          session,
          profile,
          isLoading: false,
          isAuthenticated: true,
          error: null
        })
      } else if (event === 'SIGNED_OUT') {
        // Clear cache on sign out
        authCache.clear()

        setState({
          user: null,
          session: null,
          profile: null,
          isLoading: false,
          isAuthenticated: false,
          error: null
        })
      } else if (event === 'TOKEN_REFRESHED' && session) {
        setState(prev => ({
          ...prev,
          session,
          user: session.user
        }))
      } else if (event === 'USER_UPDATED' && session?.user) {
        const profile = await fetchProfile(session.user.id)

        if (!mounted) return

        setState(prev => ({
          ...prev,
          user: session.user,
          profile
        }))
      }
    })

    // Listen for OAuth callback URL from deep link (main process -> renderer)
    // This is needed because the renderer's Supabase client has the PKCE code verifier
    let oauthUrlCleanup: (() => void) | undefined
    if (window.supabaseAuthAPI?.onOAuthCallbackUrl) {
      oauthUrlCleanup = window.supabaseAuthAPI.onOAuthCallbackUrl(async (data) => {
        if (!mounted) return

        console.log('[Auth] OAuth callback URL received from main process:', data.url)

        try {
          const urlObj = new URL(data.url)
          const code = urlObj.searchParams.get('code')

          if (code) {
            console.log('[Auth] Exchanging OAuth code for session...')
            // Exchange code for session using renderer's client (has PKCE code verifier)
            const { session, error } = await auth.exchangeCodeForSession(code)

            if (error) {
              console.error('[Auth] OAuth code exchange failed:', error.message)
              setState(prev => ({ ...prev, isLoading: false, error: error.message }))
              return
            }

            if (session?.user) {
              const profile = await fetchProfile(session.user.id)

              if (!mounted) return

              setState({
                user: session.user,
                session,
                profile,
                isLoading: false,
                isAuthenticated: true,
                error: null
              })

              console.log('[Auth] OAuth sign-in successful:', session.user.email)
            }
          } else {
            // Check for access_token in hash (implicit flow fallback)
            const hashParams = new URLSearchParams(urlObj.hash.substring(1))
            const accessToken = hashParams.get('access_token')
            const refreshToken = hashParams.get('refresh_token')

            if (accessToken && refreshToken) {
              console.log('[Auth] Found tokens in hash, setting session...')
              const { data: sessionData, error } = await supabase.auth.setSession({
                access_token: accessToken,
                refresh_token: refreshToken
              })

              if (error) {
                console.error('[Auth] Failed to set session from tokens:', error.message)
                setState(prev => ({ ...prev, isLoading: false, error: error.message }))
                return
              }

              if (sessionData.session?.user) {
                const profile = await fetchProfile(sessionData.session.user.id)

                if (!mounted) return

                setState({
                  user: sessionData.session.user,
                  session: sessionData.session,
                  profile,
                  isLoading: false,
                  isAuthenticated: true,
                  error: null
                })

                console.log('[Auth] OAuth sign-in successful (implicit flow):', sessionData.session.user.email)
              }
            } else {
              console.error('[Auth] No valid code or tokens in callback URL')
              setState(prev => ({ ...prev, isLoading: false, error: 'OAuth callback failed: No valid code or tokens' }))
            }
          }
        } catch (error: any) {
          console.error('[Auth] OAuth callback error:', error)
          setState(prev => ({ ...prev, isLoading: false, error: error.message }))
        }
      })
    }

    // Listen for OAuth callback success from deep link (main process -> renderer) - legacy/fallback
    let oauthCleanup: (() => void) | undefined
    if (window.supabaseAuthAPI?.onOAuthCallbackSuccess) {
      oauthCleanup = window.supabaseAuthAPI.onOAuthCallbackSuccess(async (data) => {
        if (!mounted) return

        console.log('[Auth] OAuth callback success received from main process:', data.user?.email)

        // Fetch the session from main process (which has the tokens)
        try {
          const sessionResult = await window.supabaseAuthAPI.getSession()
          if (sessionResult.session && sessionResult.user) {
            const profile = await fetchProfile(sessionResult.user.id)

            if (!mounted) return

            setState({
              user: sessionResult.user as any,
              session: sessionResult.session as any,
              profile,
              isLoading: false,
              isAuthenticated: true,
              error: null
            })

            console.log('[Auth] Session synced from main process, user authenticated')
          }
        } catch (error) {
          console.error('[Auth] Failed to sync session from main process:', error)
        }
      })
    }

    // Listen for direct auth tokens from website deep link (main process -> renderer)
    // This is the PRIMARY flow when user signs in on the website and returns to the app
    let authTokensCleanup: (() => void) | undefined
    if (window.supabaseAuthAPI?.onAuthTokens) {
      authTokensCleanup = window.supabaseAuthAPI.onAuthTokens(async (data) => {
        if (!mounted) return

        console.log('[Auth] Received auth tokens from website deep link:', data.email)

        try {
          // Set session directly from tokens received from website
          const { data: sessionData, error } = await supabase.auth.setSession({
            access_token: data.accessToken,
            refresh_token: data.refreshToken
          })

          if (error) {
            console.error('[Auth] Failed to set session from website tokens:', error.message)
            setState(prev => ({ ...prev, isLoading: false, error: error.message }))
            return
          }

          if (sessionData.session?.user) {
            const profile = await fetchProfile(sessionData.session.user.id)

            if (!mounted) return

            // Cache the session for instant restoration on next app start
            authCache.save(sessionData.session.user, sessionData.session, profile)

            setState({
              user: sessionData.session.user,
              session: sessionData.session,
              profile,
              isLoading: false,
              isAuthenticated: true,
              error: null
            })

            console.log('[Auth] Successfully signed in from website:', sessionData.session.user.email)
          }
        } catch (error: any) {
          console.error('[Auth] Website token handling error:', error)
          setState(prev => ({ ...prev, isLoading: false, error: error.message }))
        }
      })
    }

    return () => {
      mounted = false
      subscription.unsubscribe()
      if (oauthUrlCleanup) oauthUrlCleanup()
      if (oauthCleanup) oauthCleanup()
      if (authTokensCleanup) authTokensCleanup()
    }
  }, [fetchProfile])

  // Sign in with email and password
  const signIn = useCallback(async (email: string, password: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }))

    try {
      const { data, error } = await auth.signIn(email, password)

      if (error) {
        setState(prev => ({ ...prev, isLoading: false, error: error.message }))
        return { success: false, error: error.message }
      }

      if (data.user) {
        const profile = await fetchProfile(data.user.id)

        setState({
          user: data.user,
          session: data.session,
          profile,
          isLoading: false,
          isAuthenticated: true,
          error: null
        })

        return { success: true }
      }

      setState(prev => ({ ...prev, isLoading: false }))
      return { success: false, error: 'Sign in failed' }
    } catch (error: any) {
      setState(prev => ({ ...prev, isLoading: false, error: error.message }))
      return { success: false, error: error.message }
    }
  }, [fetchProfile])

  // Sign up with email and password
  const signUp = useCallback(async (email: string, password: string, fullName?: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }))

    try {
      const { data, error } = await auth.signUp(email, password, { full_name: fullName })

      if (error) {
        setState(prev => ({ ...prev, isLoading: false, error: error.message }))
        return { success: false, error: error.message }
      }

      // Check if email confirmation is required
      if (data.user && !data.session) {
        setState(prev => ({ ...prev, isLoading: false }))
        return { success: true, needsVerification: true }
      }

      if (data.user && data.session) {
        const profile = await fetchProfile(data.user.id)

        setState({
          user: data.user,
          session: data.session,
          profile,
          isLoading: false,
          isAuthenticated: true,
          error: null
        })

        return { success: true }
      }

      setState(prev => ({ ...prev, isLoading: false }))
      return { success: false, error: 'Sign up failed' }
    } catch (error: any) {
      setState(prev => ({ ...prev, isLoading: false, error: error.message }))
      return { success: false, error: error.message }
    }
  }, [fetchProfile])

  // Sign in with OAuth
  const signInWithOAuth = useCallback(async (provider: 'google' | 'github' | 'apple') => {
    setState(prev => ({ ...prev, isLoading: true, error: null }))

    try {
      const { data, error } = await auth.signInWithOAuth(provider)

      if (error) {
        setState(prev => ({ ...prev, isLoading: false, error: error.message }))
        return { success: false, error: error.message }
      }

      if (data.url) {
        // Open the OAuth URL in the default browser
        window.electronAPI?.openExternal(data.url)
        setState(prev => ({ ...prev, isLoading: false }))
        return { success: true, url: data.url }
      }

      setState(prev => ({ ...prev, isLoading: false }))
      return { success: false, error: 'OAuth initialization failed' }
    } catch (error: any) {
      setState(prev => ({ ...prev, isLoading: false, error: error.message }))
      return { success: false, error: error.message }
    }
  }, [])

  // Sign in with magic link
  const signInWithMagicLink = useCallback(async (email: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }))

    try {
      const { error } = await auth.signInWithMagicLink(email)

      if (error) {
        setState(prev => ({ ...prev, isLoading: false, error: error.message }))
        return { success: false, error: error.message }
      }

      setState(prev => ({ ...prev, isLoading: false }))
      return { success: true }
    } catch (error: any) {
      setState(prev => ({ ...prev, isLoading: false, error: error.message }))
      return { success: false, error: error.message }
    }
  }, [])

  // Sign out
  const signOut = useCallback(async () => {
    setState(prev => ({ ...prev, isLoading: true, error: null }))

    try {
      const { error } = await auth.signOut()

      if (error) {
        setState(prev => ({ ...prev, isLoading: false, error: error.message }))
        return { success: false, error: error.message }
      }

      // Clear cache on sign out
      authCache.clear()

      setState({
        user: null,
        session: null,
        profile: null,
        isLoading: false,
        isAuthenticated: false,
        error: null
      })

      return { success: true }
    } catch (error: any) {
      setState(prev => ({ ...prev, isLoading: false, error: error.message }))
      return { success: false, error: error.message }
    }
  }, [])

  // Reset password
  const resetPassword = useCallback(async (email: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }))

    try {
      const { error } = await auth.resetPassword(email)

      if (error) {
        setState(prev => ({ ...prev, isLoading: false, error: error.message }))
        return { success: false, error: error.message }
      }

      setState(prev => ({ ...prev, isLoading: false }))
      return { success: true }
    } catch (error: any) {
      setState(prev => ({ ...prev, isLoading: false, error: error.message }))
      return { success: false, error: error.message }
    }
  }, [])

  // Update password
  const updatePassword = useCallback(async (newPassword: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }))

    try {
      const { error } = await auth.updatePassword(newPassword)

      if (error) {
        setState(prev => ({ ...prev, isLoading: false, error: error.message }))
        return { success: false, error: error.message }
      }

      setState(prev => ({ ...prev, isLoading: false }))
      return { success: true }
    } catch (error: any) {
      setState(prev => ({ ...prev, isLoading: false, error: error.message }))
      return { success: false, error: error.message }
    }
  }, [])

  // Update profile
  const updateProfile = useCallback(async (updates: { full_name?: string; os_type?: string }) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }))

    try {
      const { profile, error } = await profiles.updateProfile(updates)

      if (error) {
        setState(prev => ({ ...prev, isLoading: false, error: error.message }))
        return { success: false, error: error.message }
      }

      setState(prev => ({ ...prev, profile: profile as Profile, isLoading: false }))
      return { success: true }
    } catch (error: any) {
      setState(prev => ({ ...prev, isLoading: false, error: error.message }))
      return { success: false, error: error.message }
    }
  }, [])

  // Refresh profile
  const refreshProfile = useCallback(async () => {
    if (!state.user) return

    const profile = await fetchProfile(state.user.id)
    setState(prev => ({ ...prev, profile }))
  }, [state.user, fetchProfile])

  // Refresh session
  const refreshSession = useCallback(async () => {
    try {
      const { session, error } = await auth.refreshSession()

      if (error) {
        return { success: false, error: error.message }
      }

      if (session) {
        setState(prev => ({ ...prev, session, user: session.user }))
        return { success: true }
      }

      return { success: false, error: 'Session refresh failed' }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  }, [])

  // Resend verification email
  const resendVerificationEmail = useCallback(async (email: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }))

    try {
      const { error } = await auth.resendConfirmation(email)

      if (error) {
        setState(prev => ({ ...prev, isLoading: false, error: error.message }))
        return { success: false, error: error.message }
      }

      setState(prev => ({ ...prev, isLoading: false }))
      return { success: true }
    } catch (error: any) {
      setState(prev => ({ ...prev, isLoading: false, error: error.message }))
      return { success: false, error: error.message }
    }
  }, [])

  // Clear error
  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }))
  }, [])

  // Memoize the context value
  const value = useMemo<AuthContextType>(() => ({
    ...state,
    signIn,
    signUp,
    signInWithOAuth,
    signInWithMagicLink,
    signOut,
    resetPassword,
    updatePassword,
    updateProfile,
    refreshProfile,
    refreshSession,
    resendVerificationEmail,
    clearError
  }), [
    state,
    signIn,
    signUp,
    signInWithOAuth,
    signInWithMagicLink,
    signOut,
    resetPassword,
    updatePassword,
    updateProfile,
    refreshProfile,
    refreshSession,
    resendVerificationEmail,
    clearError
  ])

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

// Hook to use the auth context
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

// Export the context for testing
export { AuthContext }
