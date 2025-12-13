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
    console.log('[AuthCache] save() called with:', {
      hasUser: !!user,
      userId: user?.id,
      userEmail: user?.email,
      hasSession: !!session,
      hasAccessToken: !!session?.access_token,
      accessTokenLength: session?.access_token?.length,
      hasRefreshToken: !!session?.refresh_token,
      refreshTokenLength: session?.refresh_token?.length,
      sessionExpiresAt: session?.expires_at,
      hasProfile: !!profile
    })

    try {
      if (user && session) {
        // Validate required fields
        if (!session.access_token) {
          console.error('[AuthCache] Cannot save: missing access_token')
          return
        }
        if (!session.refresh_token) {
          console.error('[AuthCache] Cannot save: missing refresh_token')
          return
        }

        // Calculate expiration timestamp
        const expiresAt = session.expires_at
          ? new Date(session.expires_at * 1000).getTime()
          : Date.now() + (60 * 60 * 1000) // Default 1 hour if not provided

        console.log('[AuthCache] Calculated expiresAt:', expiresAt, 'from session.expires_at:', session.expires_at)
        console.log('[AuthCache] Calling secureStorage.saveSession...')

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

        console.log('[AuthCache] secureStorage.saveSession completed')

        // Clear legacy cache
        authCache.clearLegacyCache()

        // Verify the save worked by checking metadata
        const metadata = secureStorage.getSessionMetadata()
        console.log('[AuthCache] Verification - stored metadata:', metadata)

        console.log('[Auth] Session cached securely with encryption')
      } else {
        console.warn('[AuthCache] save() called with null user or session, skipping')
      }
    } catch (error) {
      console.error('[Auth] Failed to cache session:', error)
      console.error('[Auth] Cache error details:', {
        name: (error as Error)?.name,
        message: (error as Error)?.message
      })
    }
  },

  load: (): { user: User | null; session: Session | null; profile: Profile | null; isValid: boolean } => {
    console.log('[AuthCache] load() called - checking for cached session')

    try {
      // Try to load from secure storage first
      console.log('[AuthCache] Attempting to load from secure storage...')
      const secureData = secureStorage.loadSession()

      if (secureData) {
        console.log('[AuthCache] Secure data found:', {
          userId: secureData.user?.id,
          userEmail: secureData.user?.email,
          hasSession: !!secureData.session,
          hasAccessToken: !!secureData.accessToken,
          expiresAt: secureData.expiresAt,
          cachedAt: secureData.cachedAt
        })

        // Validate session is not expired
        const isValid = secureStorage.hasValidSession()
        console.log('[AuthCache] Session validity check:', isValid)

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
          console.log('[Auth] Secure session expired or invalid, clearing...')
          secureStorage.clearSession()
        }
      } else {
        console.log('[AuthCache] No secure data found in storage')
      }

      // Fallback: Try legacy cache for migration
      console.log('[AuthCache] Checking legacy cache...')
      const userStr = localStorage.getItem(LEGACY_CACHE_KEYS.USER)
      const sessionStr = localStorage.getItem(LEGACY_CACHE_KEYS.SESSION)
      const profileStr = localStorage.getItem(LEGACY_CACHE_KEYS.PROFILE)
      const timestampStr = localStorage.getItem(LEGACY_CACHE_KEYS.TIMESTAMP)

      console.log('[AuthCache] Legacy cache check:', {
        hasUser: !!userStr,
        hasSession: !!sessionStr,
        hasProfile: !!profileStr,
        hasTimestamp: !!timestampStr
      })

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
        } else {
          console.log('[AuthCache] Legacy cache too old, ignoring')
        }
      }

      console.log('[AuthCache] No valid cached session found')
      return { user: null, session: null, profile: null, isValid: false }
    } catch (error) {
      console.error('[Auth] Failed to load cached session:', error)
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
  console.log('[Auth] AuthProvider rendering...')

  // Try to load from cache immediately for instant UI
  const cachedData = authCache.load()
  console.log('[Auth] authCache.load() returned:', {
    hasUser: !!cachedData.user,
    hasSession: !!cachedData.session,
    isValid: cachedData.isValid,
    userEmail: cachedData.user?.email
  })

  const [state, setState] = useState<AuthState>(() => {
    // If we have valid cached data, start with it (instant auth)
    if (cachedData.user && cachedData.session && cachedData.isValid) {
      console.log('[Auth] Starting with cached session for INSTANT auth - user:', cachedData.user.email)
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
    console.log('[Auth] No valid cache, starting in loading state')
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
    console.log('[Auth] useEffect initializing, cachedData:', {
      hasUser: !!cachedData.user,
      hasSession: !!cachedData.session,
      isValid: cachedData.isValid,
      userEmail: cachedData.user?.email
    })

    const initializeAuth = async () => {
      console.log('[Auth] initializeAuth() starting...')

      // If we already have cached auth, just do a silent background refresh
      if (cachedData.user && cachedData.session && cachedData.isValid) {
        console.log('[Auth] Using cached session for instant auth, doing silent background refresh')
        console.log('[Auth] Cached user:', cachedData.user.email)

        // Silent background refresh - don't change loading state
        try {
          console.log('[Auth] Calling auth.getSession() for background refresh...')
          // Add timeout to prevent hanging
          const sessionPromise = auth.getSession()
          const timeoutPromise = new Promise<{ session: null; error: { message: string } }>((resolve) => {
            setTimeout(() => resolve({ session: null, error: { message: 'Session refresh timeout' } }), 5000)
          })

          const { session, error } = await Promise.race([sessionPromise, timeoutPromise])
          console.log('[Auth] Background refresh result:', { hasSession: !!session, error: error?.message })

          if (!mounted) return

          if (error || !session) {
            // Session invalid - clear cache and show login
            console.log('[Auth] Cached session invalid after background check, clearing cache')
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
            console.log('[Auth] Session validated, updating cache with fresh data')
            const profile = await fetchProfile(session.user.id)
            authCache.save(session.user, session, profile)

            if (!mounted) return

            console.log('[Auth] Setting authenticated state after background refresh')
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
      console.log('[Auth] No cached session found, checking API for existing session...')
      try {
        // Add timeout to prevent infinite loading
        const sessionPromise = auth.getSession()
        const timeoutPromise = new Promise<{ session: null; error: { message: string } }>((resolve) => {
          setTimeout(() => resolve({ session: null, error: { message: 'Session check timeout' } }), 5000)
        })

        const { session, error } = await Promise.race([sessionPromise, timeoutPromise])
        console.log('[Auth] API session check result:', { hasSession: !!session, error: error?.message })

        if (!mounted) return

        if (error) {
          console.warn('[Auth] Session error:', error.message)
          // Don't show error, just show login
          console.log('[Auth] Setting state to unauthenticated (session error)')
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
          console.log('[Auth] Found existing session from API for:', session.user.email)
          const profile = await fetchProfile(session.user.id)

          if (!mounted) return

          // Cache the session
          console.log('[Auth] Caching session from API')
          authCache.save(session.user, session, profile)

          console.log('[Auth] Setting state to authenticated from API session')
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
          console.log('[Auth] No session found, showing login screen')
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
        console.log('[Auth] Token refreshed, updating cache with new tokens')
        // Update cache with new tokens
        const currentProfile = state.profile
        authCache.save(session.user, session, currentProfile)
        console.log('[Auth] Cache updated after token refresh')

        setState(prev => ({
          ...prev,
          session,
          user: session.user
        }))
      } else if (event === 'USER_UPDATED' && session?.user) {
        console.log('[Auth] User updated, refreshing profile and updating cache')
        const profile = await fetchProfile(session.user.id)

        if (!mounted) return

        // Update cache with new user data
        authCache.save(session.user, session, profile)
        console.log('[Auth] Cache updated after user update')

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

              // Persist session to cache for restoration on app restart
              console.log('[Auth] Persisting OAuth session to cache')
              authCache.save(session.user, session, profile)
              console.log('[Auth] OAuth session cached successfully')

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

                // Persist session to cache for restoration on app restart
                console.log('[Auth] Persisting OAuth implicit flow session to cache')
                authCache.save(sessionData.session.user, sessionData.session, profile)
                console.log('[Auth] OAuth implicit flow session cached successfully')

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

            // Persist session to cache for restoration on app restart
            console.log('[Auth] Persisting legacy OAuth callback session to cache')
            authCache.save(sessionResult.user as any, sessionResult.session as any, profile)
            console.log('[Auth] Legacy OAuth callback session cached successfully')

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
      console.log('[Auth] Registering onAuthTokens listener')
      authTokensCleanup = window.supabaseAuthAPI.onAuthTokens(async (data) => {
        const callbackStartTime = Date.now()
        console.log(`[Auth] onAuthTokens callback invoked at: ${callbackStartTime}, mounted:`, mounted, 'email:', data?.email)

        if (!mounted) {
          console.log('[Auth] Component not mounted, ignoring auth tokens')
          return
        }

        if (!data || !data.accessToken || !data.refreshToken) {
          console.error('[Auth] Invalid auth token data received:', data)
          return
        }

        console.log('[Auth] Received auth tokens from website deep link:', data.email)

        try {
          const setSessionStart = Date.now()
          console.log('[Auth] Calling supabase.auth.setSession...')
          // Set session directly from tokens received from website
          const { data: sessionData, error } = await supabase.auth.setSession({
            access_token: data.accessToken,
            refresh_token: data.refreshToken
          })
          console.log(`[Auth] setSession completed in ${Date.now() - setSessionStart}ms`)

          console.log('[Auth] setSession result:', { hasSession: !!sessionData?.session, error: error?.message })

          if (error) {
            console.error('[Auth] Failed to set session from website tokens:', error.message)
            setState(prev => ({ ...prev, isLoading: false, error: error.message }))
            return
          }

          if (sessionData.session?.user) {
            const profileStart = Date.now()
            console.log('[Auth] Session established, fetching profile for:', sessionData.session.user.id)
            const profile = await fetchProfile(sessionData.session.user.id)
            console.log(`[Auth] Profile fetch completed in ${Date.now() - profileStart}ms`)

            if (!mounted) {
              console.log('[Auth] Component unmounted during profile fetch, aborting')
              return
            }

            // Cache the session for instant restoration on next app start
            const cacheStart = Date.now()
            console.log('[Auth] Caching session for instant restoration')
            authCache.save(sessionData.session.user, sessionData.session, profile)
            console.log(`[Auth] Session cached in ${Date.now() - cacheStart}ms`)

            console.log('[Auth] Updating state to authenticated')
            setState({
              user: sessionData.session.user,
              session: sessionData.session,
              profile,
              isLoading: false,
              isAuthenticated: true,
              error: null
            })

            console.log(`[Auth] Successfully signed in from website: ${sessionData.session.user.email} (total callback time: ${Date.now() - callbackStartTime}ms)`)
          } else {
            console.error('[Auth] setSession succeeded but no session/user in result')
          }
        } catch (error: any) {
          console.error('[Auth] Website token handling error:', error)
          setState(prev => ({ ...prev, isLoading: false, error: error.message }))
        }
      })
    } else {
      console.warn('[Auth] supabaseAuthAPI.onAuthTokens not available')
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
    console.log('[Auth] signIn() called for:', email)
    setState(prev => ({ ...prev, isLoading: true, error: null }))

    try {
      const { data, error } = await auth.signIn(email, password)

      if (error) {
        console.error('[Auth] signIn error:', error.message)
        setState(prev => ({ ...prev, isLoading: false, error: error.message }))
        return { success: false, error: error.message }
      }

      if (data.user && data.session) {
        console.log('[Auth] signIn successful, fetching profile...')
        const profile = await fetchProfile(data.user.id)

        // Persist session to cache for restoration on app restart
        console.log('[Auth] Persisting session to cache after email/password sign in')
        authCache.save(data.user, data.session, profile)
        console.log('[Auth] Session cached successfully after sign in')

        setState({
          user: data.user,
          session: data.session,
          profile,
          isLoading: false,
          isAuthenticated: true,
          error: null
        })

        console.log('[Auth] Sign in complete for:', data.user.email)
        return { success: true }
      }

      console.warn('[Auth] signIn: No user or session in response')
      setState(prev => ({ ...prev, isLoading: false }))
      return { success: false, error: 'Sign in failed' }
    } catch (error: any) {
      console.error('[Auth] signIn exception:', error.message)
      setState(prev => ({ ...prev, isLoading: false, error: error.message }))
      return { success: false, error: error.message }
    }
  }, [fetchProfile])

  // Sign up with email and password
  const signUp = useCallback(async (email: string, password: string, fullName?: string) => {
    console.log('[Auth] signUp() called for:', email)
    setState(prev => ({ ...prev, isLoading: true, error: null }))

    try {
      const { data, error } = await auth.signUp(email, password, { full_name: fullName })

      if (error) {
        console.error('[Auth] signUp error:', error.message)
        setState(prev => ({ ...prev, isLoading: false, error: error.message }))
        return { success: false, error: error.message }
      }

      // Check if email confirmation is required
      if (data.user && !data.session) {
        console.log('[Auth] signUp: Email verification required')
        setState(prev => ({ ...prev, isLoading: false }))
        return { success: true, needsVerification: true }
      }

      if (data.user && data.session) {
        console.log('[Auth] signUp successful (no email verification needed), fetching profile...')
        const profile = await fetchProfile(data.user.id)

        // Persist session to cache for restoration on app restart
        console.log('[Auth] Persisting session to cache after sign up')
        authCache.save(data.user, data.session, profile)
        console.log('[Auth] Session cached successfully after sign up')

        setState({
          user: data.user,
          session: data.session,
          profile,
          isLoading: false,
          isAuthenticated: true,
          error: null
        })

        console.log('[Auth] Sign up complete for:', data.user.email)
        return { success: true }
      }

      console.warn('[Auth] signUp: No user or session in response')
      setState(prev => ({ ...prev, isLoading: false }))
      return { success: false, error: 'Sign up failed' }
    } catch (error: any) {
      console.error('[Auth] signUp exception:', error.message)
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
    console.log('[Auth] refreshSession() called')
    try {
      const { session, error } = await auth.refreshSession()

      if (error) {
        console.error('[Auth] refreshSession error:', error.message)
        return { success: false, error: error.message }
      }

      if (session) {
        console.log('[Auth] Session refreshed successfully, updating cache')
        // Update cache with new session tokens
        const currentProfile = state.profile
        authCache.save(session.user, session, currentProfile)
        console.log('[Auth] Cache updated after manual session refresh')

        setState(prev => ({ ...prev, session, user: session.user }))
        return { success: true }
      }

      console.warn('[Auth] refreshSession: No session returned')
      return { success: false, error: 'Session refresh failed' }
    } catch (error: any) {
      console.error('[Auth] refreshSession exception:', error.message)
      return { success: false, error: error.message }
    }
  }, [state.profile])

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
