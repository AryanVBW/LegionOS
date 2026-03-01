/**
 * Supabase Client Configuration for Nexus-V
 * 
 * This module provides the Supabase client for authentication and database operations.
 * It's configured to work in an Electron environment with proper session persistence.
 */

import { createClient, SupabaseClient, Session, User, AuthChangeEvent } from '@supabase/supabase-js'

// Supabase configuration — loaded from environment variables
// Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file (see .env.example)
const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? ''
const SUPABASE_ANON_KEY: string = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.warn(
    '[Supabase] Missing configuration.\n' +
    'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.\n' +
    'See .env.example for reference.'
  )
}

// Custom storage adapter for Electron using localStorage with fallback
const electronStorage = {
  getItem: (key: string): string | null => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value)
    } catch (error) {
      console.warn('[Supabase] Failed to save to localStorage:', error)
    }
  },
  removeItem: (key: string): void => {
    try {
      localStorage.removeItem(key)
    } catch (error) {
      console.warn('[Supabase] Failed to remove from localStorage:', error)
    }
  }
}

// Create the Supabase client with custom configuration for Electron
export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: electronStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false, // Disable for Electron - we handle deep links separately
    flowType: 'pkce', // Use PKCE for better security
  },
  global: {
    headers: {
      'X-Client-Info': 'nexus-v-electron'
    }
  }
})

// Export types for use throughout the app
export type { Session, User, AuthChangeEvent }

// Auth helper functions
export const auth = {
  /**
   * Sign up with email and password
   */
  signUp: async (email: string, password: string, metadata?: { full_name?: string }) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: metadata,
        emailRedirectTo: 'nexus-v://auth/callback'
      }
    })
    return { data, error }
  },

  /**
   * Sign in with email and password
   */
  signIn: async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    })
    return { data, error }
  },

  /**
   * Sign in with OAuth provider (Google, GitHub, Apple)
   */
  signInWithOAuth: async (provider: 'google' | 'github' | 'apple') => {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: 'nexus-v://auth/callback',
        skipBrowserRedirect: true // We'll handle the redirect in Electron
      }
    })
    return { data, error }
  },

  /**
   * Sign in with magic link (passwordless)
   */
  signInWithMagicLink: async (email: string) => {
    const { data, error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: 'nexus-v://auth/callback'
      }
    })
    return { data, error }
  },

  /**
   * Sign out the current user
   */
  signOut: async () => {
    const { error } = await supabase.auth.signOut()
    return { error }
  },

  /**
   * Get the current session
   */
  getSession: async () => {
    const { data, error } = await supabase.auth.getSession()
    return { session: data.session, error }
  },

  /**
   * Get the current user
   */
  getUser: async () => {
    const { data, error } = await supabase.auth.getUser()
    return { user: data.user, error }
  },

  /**
   * Refresh the session
   */
  refreshSession: async () => {
    const { data, error } = await supabase.auth.refreshSession()
    return { session: data.session, error }
  },

  /**
   * Reset password - sends reset email
   */
  resetPassword: async (email: string) => {
    const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: 'nexus-v://auth/reset-password'
    })
    return { data, error }
  },

  /**
   * Update password (when user is logged in or has reset token)
   */
  updatePassword: async (newPassword: string) => {
    const { data, error } = await supabase.auth.updateUser({
      password: newPassword
    })
    return { data, error }
  },

  /**
   * Update user metadata
   */
  updateUser: async (updates: { email?: string; password?: string; data?: Record<string, any> }) => {
    const { data, error } = await supabase.auth.updateUser(updates)
    return { data, error }
  },

  /**
   * Verify OTP (for email verification, password reset, etc.)
   */
  verifyOtp: async (email: string, token: string, type: 'signup' | 'recovery' | 'email') => {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type
    })
    return { data, error }
  },

  /**
   * Exchange code for session (for OAuth callbacks)
   */
  exchangeCodeForSession: async (code: string) => {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    return { session: data.session, error }
  },

  /**
   * Subscribe to auth state changes
   */
  onAuthStateChange: (callback: (event: AuthChangeEvent, session: Session | null) => void) => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(callback)
    return subscription
  },

  /**
   * Resend confirmation email
   */
  resendConfirmation: async (email: string) => {
    const { data, error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: {
        emailRedirectTo: 'nexus-v://auth/callback'
      }
    })
    return { data, error }
  }
}

// Profile helper functions
export const profiles = {
  /**
   * Get the current user's profile
   */
  getCurrentProfile: async () => {
    const { user, error: userError } = await auth.getUser()
    if (userError || !user) return { profile: null, error: userError }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    return { profile: data, error }
  },

  /**
   * Update the current user's profile
   */
  updateProfile: async (updates: { full_name?: string; os_type?: string }) => {
    const { user, error: userError } = await auth.getUser()
    if (userError || !user) return { profile: null, error: userError }

    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .select()
      .single()

    return { profile: data, error }
  },

  /**
   * Get a profile by ID
   */
  getProfile: async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()

    return { profile: data, error }
  }
}

// Device token management for app pairing
export const deviceTokens = {
  /**
   * Create a new device token for the current user
   */
  createToken: async (deviceInfo?: string, osType?: string) => {
    const { user, error: userError } = await auth.getUser()
    if (userError || !user) return { token: null, error: userError }

    // Generate a secure random token
    const tokenValue = crypto.randomUUID() + '-' + crypto.randomUUID()

    // Set expiration to 30 days from now
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 30)

    const { data, error } = await supabase
      .from('device_tokens')
      .insert({
        user_id: user.id,
        token: tokenValue,
        device_info: deviceInfo || navigator.userAgent,
        os_type: osType || 'unknown',
        expires_at: expiresAt.toISOString()
      })
      .select()
      .single()

    return { token: data, error }
  },

  /**
   * Validate a device token
   */
  validateToken: async (token: string) => {
    const { data, error } = await supabase
      .from('device_tokens')
      .select('*, profiles(*)')
      .eq('token', token)
      .eq('revoked', false)
      .gt('expires_at', new Date().toISOString())
      .single()

    if (error || !data) {
      return { valid: false, userId: null, profile: null }
    }

    // Update last_used_at
    await supabase
      .from('device_tokens')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', data.id)

    return { valid: true, userId: data.user_id, profile: data.profiles }
  },

  /**
   * Revoke a device token
   */
  revokeToken: async (tokenId: string) => {
    const { error } = await supabase
      .from('device_tokens')
      .update({ revoked: true })
      .eq('id', tokenId)

    return { error }
  },

  /**
   * Get all device tokens for the current user
   */
  getUserTokens: async () => {
    const { user, error: userError } = await auth.getUser()
    if (userError || !user) return { tokens: [], error: userError }

    const { data, error } = await supabase
      .from('device_tokens')
      .select('*')
      .eq('user_id', user.id)
      .eq('revoked', false)
      .order('created_at', { ascending: false })

    return { tokens: data || [], error }
  }
}

// Usage logging
export const usageLogs = {
  /**
   * Log an action for the current user
   */
  log: async (action: string, metadata?: Record<string, any>) => {
    const { user } = await auth.getUser()
    if (!user) return { error: new Error('Not authenticated') }

    const { error } = await supabase
      .from('app_usage_logs')
      .insert({
        user_id: user.id,
        action,
        metadata: metadata || {}
      })

    return { error }
  }
}

export default supabase
