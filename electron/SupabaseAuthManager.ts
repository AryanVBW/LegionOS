/**
 * Supabase Auth Manager for Electron Main Process
 * 
 * Handles authentication operations from the main process,
 * including deep link handling for OAuth callbacks.
 */

import { createClient, SupabaseClient, Session, User } from '@supabase/supabase-js'
import { store } from './store'
import { BrowserWindow, shell } from 'electron'

// Supabase configuration
const SUPABASE_URL = 'https://gphosaydqszbtwibxpkx.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdwaG9zYXlkcXN6YnR3aWJ4cGt4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ5OTA4NjksImV4cCI6MjA3MDU2Njg2OX0.GugjT_Oc6kO3MI-ThcuHyJVMkBqjKwQPiF0ucUkauTk'

// Storage keys
const STORAGE_KEYS = {
  SESSION: 'supabase_session',
  USER: 'supabase_user',
  ACCESS_TOKEN: 'supabase_access_token',
  REFRESH_TOKEN: 'supabase_refresh_token'
}

export class SupabaseAuthManager {
  private supabase: SupabaseClient
  private currentSession: Session | null = null
  private currentUser: User | null = null

  constructor() {
    // Create Supabase client for main process
    this.supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        autoRefreshToken: true,
        persistSession: false, // We handle persistence manually in electron-store
        detectSessionInUrl: false
      }
    })

    // Load persisted session on startup
    this.loadPersistedSession()
  }

  /**
   * Load session from electron-store
   */
  private async loadPersistedSession(): Promise<void> {
    try {
      const accessToken = (store as any).get(STORAGE_KEYS.ACCESS_TOKEN) as string | null
      const refreshToken = (store as any).get(STORAGE_KEYS.REFRESH_TOKEN) as string | null

      if (accessToken && refreshToken) {
        const { data, error } = await this.supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken
        })

        if (!error && data.session) {
          this.currentSession = data.session
          this.currentUser = data.user
          console.log('[SupabaseAuth] Session restored for user:', data.user?.email)
        } else {
          // Clear invalid session
          this.clearPersistedSession()
        }
      }
    } catch (error) {
      console.error('[SupabaseAuth] Failed to load persisted session:', error)
      this.clearPersistedSession()
    }
  }

  /**
   * Persist session to electron-store
   */
  private persistSession(session: Session): void {
    try {
      ;(store as any).set(STORAGE_KEYS.ACCESS_TOKEN, session.access_token)
      ;(store as any).set(STORAGE_KEYS.REFRESH_TOKEN, session.refresh_token)
      ;(store as any).set(STORAGE_KEYS.SESSION, JSON.stringify(session))
      ;(store as any).set(STORAGE_KEYS.USER, JSON.stringify(session.user))
    } catch (error) {
      console.error('[SupabaseAuth] Failed to persist session:', error)
    }
  }

  /**
   * Clear persisted session
   */
  private clearPersistedSession(): void {
    try {
      ;(store as any).delete(STORAGE_KEYS.ACCESS_TOKEN)
      ;(store as any).delete(STORAGE_KEYS.REFRESH_TOKEN)
      ;(store as any).delete(STORAGE_KEYS.SESSION)
      ;(store as any).delete(STORAGE_KEYS.USER)
    } catch (error) {
      console.error('[SupabaseAuth] Failed to clear persisted session:', error)
    }
  }

  /**
   * Sign in with email and password
   */
  async signInWithPassword(email: string, password: string): Promise<{
    success: boolean
    user?: User
    session?: Session
    error?: string
  }> {
    try {
      const { data, error } = await this.supabase.auth.signInWithPassword({
        email,
        password
      })

      if (error) {
        return { success: false, error: error.message }
      }

      if (data.session) {
        this.currentSession = data.session
        this.currentUser = data.user
        this.persistSession(data.session)
      }

      return { success: true, user: data.user, session: data.session }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  }

  /**
   * Sign up with email and password
   */
  async signUp(email: string, password: string, metadata?: { full_name?: string }): Promise<{
    success: boolean
    user?: User
    session?: Session
    needsVerification?: boolean
    error?: string
  }> {
    try {
      const { data, error } = await this.supabase.auth.signUp({
        email,
        password,
        options: {
          data: metadata,
          emailRedirectTo: 'nexus-v://auth/callback'
        }
      })

      if (error) {
        return { success: false, error: error.message }
      }

      // Check if email confirmation is required
      if (data.user && !data.session) {
        return { success: true, user: data.user, needsVerification: true }
      }

      if (data.session) {
        this.currentSession = data.session
        this.currentUser = data.user
        this.persistSession(data.session)
      }

      return { success: true, user: data.user, session: data.session }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  }

  /**
   * Sign in with OAuth provider
   * Opens the OAuth URL in the default browser
   */
  async signInWithOAuth(provider: 'google' | 'github' | 'apple'): Promise<{
    success: boolean
    url?: string
    error?: string
  }> {
    try {
      const { data, error } = await this.supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: 'nexus-v://auth/callback',
          skipBrowserRedirect: true
        }
      })

      if (error) {
        return { success: false, error: error.message }
      }

      if (data.url) {
        // Open OAuth URL in default browser
        await shell.openExternal(data.url)
        return { success: true, url: data.url }
      }

      return { success: false, error: 'Failed to get OAuth URL' }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  }

  /**
   * Handle OAuth callback from deep link
   * Supports:
   * - Tokens in hash (implicit flow from OAuth)
   * - Tokens in query params (from website redirect)
   * - Code in query params (PKCE flow)
   */
  async handleOAuthCallback(url: string): Promise<{
    success: boolean
    user?: User
    session?: Session
    error?: string
  }> {
    try {
      const urlObj = new URL(url)
      
      // Extract tokens from URL hash or query params
      const hashParams = new URLSearchParams(urlObj.hash.substring(1))
      const queryParams = urlObj.searchParams

      // Try to get access token from hash (implicit flow) or query params (website redirect)
      const accessToken = hashParams.get('access_token') || queryParams.get('access_token')
      const refreshToken = hashParams.get('refresh_token') || queryParams.get('refresh_token')
      const code = queryParams.get('code')

      console.log('[SupabaseAuth] Processing callback URL:', url)
      console.log('[SupabaseAuth] Found tokens:', { hasAccessToken: !!accessToken, hasRefreshToken: !!refreshToken, hasCode: !!code })

      if (accessToken && refreshToken) {
        // Set session directly from tokens (implicit flow or website redirect)
        console.log('[SupabaseAuth] Setting session from tokens...')
        const { data, error } = await this.supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken
        })

        if (error) {
          console.error('[SupabaseAuth] Failed to set session:', error.message)
          return { success: false, error: error.message }
        }

        if (data.session) {
          this.currentSession = data.session
          this.currentUser = data.user
          this.persistSession(data.session)
          console.log('[SupabaseAuth] Session established for:', data.user?.email)
        }

        return { success: true, user: data.user, session: data.session }
      } else if (code) {
        // PKCE flow - exchange code for session
        console.log('[SupabaseAuth] Exchanging code for session...')
        const { data, error } = await this.supabase.auth.exchangeCodeForSession(code)

        if (error) {
          console.error('[SupabaseAuth] Code exchange failed:', error.message)
          return { success: false, error: error.message }
        }

        if (data.session) {
          this.currentSession = data.session
          this.currentUser = data.user
          this.persistSession(data.session)
          console.log('[SupabaseAuth] Session established for:', data.user?.email)
        }

        return { success: true, user: data.user, session: data.session }
      }

      console.error('[SupabaseAuth] No valid tokens or code in callback URL')
      return { success: false, error: 'No valid tokens or code in callback URL' }
    } catch (error: any) {
      console.error('[SupabaseAuth] Callback handling error:', error.message)
      return { success: false, error: error.message }
    }
  }

  /**
   * Sign out
   */
  async signOut(): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await this.supabase.auth.signOut()

      if (error) {
        return { success: false, error: error.message }
      }

      this.currentSession = null
      this.currentUser = null
      this.clearPersistedSession()

      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  }

  /**
   * Get current session
   */
  async getSession(): Promise<{
    session: Session | null
    user: User | null
    error?: string
  }> {
    try {
      // Try to get fresh session from Supabase
      const { data, error } = await this.supabase.auth.getSession()

      if (error) {
        return { session: null, user: null, error: error.message }
      }

      if (data.session) {
        this.currentSession = data.session
        this.currentUser = data.session.user
        this.persistSession(data.session)
      }

      return { session: data.session, user: data.session?.user || null }
    } catch (error: any) {
      return { session: this.currentSession, user: this.currentUser, error: error.message }
    }
  }

  /**
   * Refresh session
   */
  async refreshSession(): Promise<{
    success: boolean
    session?: Session
    error?: string
  }> {
    try {
      const { data, error } = await this.supabase.auth.refreshSession()

      if (error) {
        return { success: false, error: error.message }
      }

      if (data.session) {
        this.currentSession = data.session
        this.currentUser = data.user
        this.persistSession(data.session)
      }

      return { success: true, session: data.session }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  }

  /**
   * Reset password
   */
  async resetPassword(email: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await this.supabase.auth.resetPasswordForEmail(email, {
        redirectTo: 'nexus-v://auth/reset-password'
      })

      if (error) {
        return { success: false, error: error.message }
      }

      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  }

  /**
   * Update password
   */
  async updatePassword(newPassword: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await this.supabase.auth.updateUser({
        password: newPassword
      })

      if (error) {
        return { success: false, error: error.message }
      }

      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  }

  /**
   * Resend verification email
   */
  async resendVerificationEmail(email: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await this.supabase.auth.resend({
        type: 'signup',
        email,
        options: {
          emailRedirectTo: 'nexus-v://auth/callback'
        }
      })

      if (error) {
        return { success: false, error: error.message }
      }

      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  }

  /**
   * Get the Supabase client instance
   */
  getClient(): SupabaseClient {
    return this.supabase
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    return this.currentSession !== null && this.currentUser !== null
  }

  /**
   * Get current user
   */
  getCurrentUser(): User | null {
    return this.currentUser
  }

  /**
   * Get current session
   */
  getCurrentSession(): Session | null {
    return this.currentSession
  }

  /**
   * Log usage to database
   */
  async logUsage(action: string, metadata?: Record<string, any>): Promise<void> {
    if (!this.currentUser) return

    try {
      await this.supabase.from('app_usage_logs').insert({
        user_id: this.currentUser.id,
        action,
        metadata: metadata || {}
      })
    } catch (error) {
      console.warn('[SupabaseAuth] Failed to log usage:', error)
    }
  }
}

// Export singleton instance
export const supabaseAuth = new SupabaseAuthManager()
