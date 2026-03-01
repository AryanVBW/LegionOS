/**
 * Supabase Auth Manager for Electron Main Process
 *
 * Handles authentication operations from the main process,
 * including deep link handling for OAuth callbacks.
 * Uses SecureSessionStorage for encrypted token storage.
 */

import { createClient, SupabaseClient, Session, User } from '@supabase/supabase-js'
import { store } from './store'
import { BrowserWindow, shell } from 'electron'
import { secureSessionStorage } from './SecureSessionStorage'
import { loggingService } from './LoggingService'

import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from './SupabaseConfig'

// Legacy storage keys (kept for backward compatibility during migration)
const STORAGE_KEYS = {
  SESSION: 'supabase_session',
  USER: 'supabase_user',
  ACCESS_TOKEN: 'supabase_access_token',
  REFRESH_TOKEN: 'supabase_refresh_token'
}

export class SupabaseAuthManager {
  private supabase: SupabaseClient | null = null   // null when Supabase is not configured
  private currentSession: Session | null = null
  private currentUser: User | null = null

  constructor() {
    if (isSupabaseConfigured()) {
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
    } else {
      console.info('[SupabaseAuth] Supabase not configured — authentication disabled.')
    }
  }

  /**
   * Load session from secure storage
   */
  private async loadPersistedSession(): Promise<void> {
    if (!this.supabase) return   // Supabase not configured
    try {
      // Try to load from new secure storage first
      const secureData = secureSessionStorage.loadSession()

      if (secureData) {
        const { data, error } = await this.supabase.auth.setSession({
          access_token: secureData.accessToken,
          refresh_token: secureData.refreshToken
        })

        if (!error && data.session) {
          this.currentSession = data.session
          this.currentUser = data.user
          console.log('[SupabaseAuth] Session restored from secure storage for user:', data.user?.email)
          return
        }
      }

      // Fallback: Try legacy storage for backward compatibility
      const accessToken = (store as any).get(STORAGE_KEYS.ACCESS_TOKEN) as string | null
      const refreshToken = (store as any).get(STORAGE_KEYS.REFRESH_TOKEN) as string | null

      if (accessToken && refreshToken) {
        console.log('[SupabaseAuth] Migrating from legacy storage to secure storage')
        const { data, error } = await this.supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken
        })

        if (!error && data.session) {
          this.currentSession = data.session
          this.currentUser = data.user

          // Migrate to secure storage
          this.persistSession(data.session)

          // Clear legacy storage
          this.clearLegacyStorage()

          console.log('[SupabaseAuth] Session migrated to secure storage for user:', data.user?.email)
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
   * Persist session to secure storage
   */
  private persistSession(session: Session, profile?: any): void {
    try {
      // Calculate expiration timestamp
      const expiresAt = session.expires_at
        ? new Date(session.expires_at * 1000).getTime()
        : Date.now() + (60 * 60 * 1000) // Default 1 hour if not provided

      // Save to secure storage with encryption
      secureSessionStorage.saveSession({
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        session,
        user: session.user,
        profile,
        expiresAt,
        cachedAt: Date.now()
      })

      console.log('[SupabaseAuth] Session persisted securely')
    } catch (error) {
      console.error('[SupabaseAuth] Failed to persist session:', error)
    }
  }

  /**
   * Clear persisted session from secure storage
   */
  private clearPersistedSession(): void {
    try {
      secureSessionStorage.clearSession()
      this.clearLegacyStorage()
      console.log('[SupabaseAuth] Session cleared from secure storage')
    } catch (error) {
      console.error('[SupabaseAuth] Failed to clear persisted session:', error)
    }
  }

  /**
   * Clear legacy storage (for migration)
   */
  private clearLegacyStorage(): void {
    try {
      ; (store as any).delete(STORAGE_KEYS.ACCESS_TOKEN)
        ; (store as any).delete(STORAGE_KEYS.REFRESH_TOKEN)
        ; (store as any).delete(STORAGE_KEYS.SESSION)
        ; (store as any).delete(STORAGE_KEYS.USER)
    } catch (error) {
      console.error('[SupabaseAuth] Failed to clear legacy storage:', error)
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
    if (!this.supabase) return { success: false, error: 'Supabase is not configured.' }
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

        // Log login event
        if (data.user) {
          loggingService.logLogin(data.user.id, {
            email: data.user.email,
            provider: 'password'
          }).catch(err => {
            console.warn('[SupabaseAuth] Failed to log login:', err)
          })
        }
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
    if (!this.supabase) return { success: false, error: 'Supabase is not configured.' }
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
    if (!this.supabase) return { success: false, error: 'Supabase is not configured.' }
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

          // Log login event for OAuth
          if (data.user) {
            loggingService.logLogin(data.user.id, {
              email: data.user.email,
              provider: 'oauth'
            }).catch(err => {
              console.warn('[SupabaseAuth] Failed to log OAuth login:', err)
            })
          }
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

          // Log login event for PKCE flow
          if (data.user) {
            loggingService.logLogin(data.user.id, {
              email: data.user.email,
              provider: 'oauth_pkce'
            }).catch(err => {
              console.warn('[SupabaseAuth] Failed to log PKCE login:', err)
            })
          }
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
    if (!this.supabase) return { success: true }  // no-op when not configured
    try {
      // Capture user ID before sign out for logging
      const userId = this.currentUser?.id

      const { error } = await this.supabase.auth.signOut()

      if (error) {
        return { success: false, error: error.message }
      }

      // Log logout event before clearing session
      if (userId) {
        loggingService.logLogout(userId).catch(err => {
          console.warn('[SupabaseAuth] Failed to log logout:', err)
        })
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
    if (!this.supabase) return { session: null, user: null, error: 'Supabase is not configured.' }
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
    if (!this.supabase || !this.currentUser) return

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
