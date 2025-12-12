/**
 * Secure Session Storage for Nexus-V
 * 
 * Provides encrypted storage for authentication tokens and session data
 * using Electron's safeStorage API (macOS Keychain, Windows Credential Vault, Linux Secret Service)
 */

import { safeStorage } from 'electron'
import { store } from './store'
import type { Session, User } from '@supabase/supabase-js'

// Storage keys for encrypted data
const SECURE_KEYS = {
  ACCESS_TOKEN: 'secure_access_token',
  REFRESH_TOKEN: 'secure_refresh_token',
  SESSION_DATA: 'secure_session_data',
  USER_DATA: 'secure_user_data',
  PROFILE_DATA: 'secure_profile_data',
}

// Storage keys for non-sensitive metadata
const METADATA_KEYS = {
  USER_ID: 'session_user_id',
  USER_EMAIL: 'session_user_email',
  SESSION_EXPIRES_AT: 'session_expires_at',
  CACHED_AT: 'session_cached_at',
}

export interface SecureSessionData {
  accessToken: string
  refreshToken: string
  session: Session
  user: User
  profile?: any
  expiresAt: number
  cachedAt: number
}

export class SecureSessionStorage {
  private encryptionAvailable: boolean

  constructor() {
    // Check if encryption is available on this platform
    this.encryptionAvailable = safeStorage.isEncryptionAvailable()
    
    if (!this.encryptionAvailable) {
      console.warn('[SecureSession] Encryption not available, using fallback encoding')
    } else {
      console.log('[SecureSession] Encryption available and enabled')
    }
  }

  /**
   * Encrypt a string value
   */
  private encrypt(value: string): string {
    if (this.encryptionAvailable) {
      const encrypted = safeStorage.encryptString(value)
      return encrypted.toString('base64')
    } else {
      // Fallback: base64 encode (not truly secure, but obfuscated)
      return Buffer.from(value).toString('base64')
    }
  }

  /**
   * Decrypt a string value
   */
  private decrypt(encryptedValue: string): string {
    if (this.encryptionAvailable) {
      const buffer = Buffer.from(encryptedValue, 'base64')
      return safeStorage.decryptString(buffer)
    } else {
      // Fallback: base64 decode
      return Buffer.from(encryptedValue, 'base64').toString('utf-8')
    }
  }

  /**
   * Save session data securely
   */
  saveSession(data: SecureSessionData): void {
    try {
      // Encrypt sensitive tokens
      const encryptedAccessToken = this.encrypt(data.accessToken)
      const encryptedRefreshToken = this.encrypt(data.refreshToken)
      const encryptedSession = this.encrypt(JSON.stringify(data.session))
      const encryptedUser = this.encrypt(JSON.stringify(data.user))
      
      // Store encrypted data
      ;(store as any).set(SECURE_KEYS.ACCESS_TOKEN, encryptedAccessToken)
      ;(store as any).set(SECURE_KEYS.REFRESH_TOKEN, encryptedRefreshToken)
      ;(store as any).set(SECURE_KEYS.SESSION_DATA, encryptedSession)
      ;(store as any).set(SECURE_KEYS.USER_DATA, encryptedUser)
      
      // Store profile if provided
      if (data.profile) {
        const encryptedProfile = this.encrypt(JSON.stringify(data.profile))
        ;(store as any).set(SECURE_KEYS.PROFILE_DATA, encryptedProfile)
      }
      
      // Store non-sensitive metadata (for quick checks without decryption)
      ;(store as any).set(METADATA_KEYS.USER_ID, data.user.id)
      ;(store as any).set(METADATA_KEYS.USER_EMAIL, data.user.email || '')
      ;(store as any).set(METADATA_KEYS.SESSION_EXPIRES_AT, data.expiresAt)
      ;(store as any).set(METADATA_KEYS.CACHED_AT, data.cachedAt)
      
      console.log('[SecureSession] Session saved securely for user:', data.user.email)
    } catch (error) {
      console.error('[SecureSession] Failed to save session:', error)
      throw error
    }
  }

  /**
   * Load session data securely
   */
  loadSession(): SecureSessionData | null {
    try {
      const encryptedAccessToken = (store as any).get(SECURE_KEYS.ACCESS_TOKEN) as string | null
      const encryptedRefreshToken = (store as any).get(SECURE_KEYS.REFRESH_TOKEN) as string | null
      const encryptedSession = (store as any).get(SECURE_KEYS.SESSION_DATA) as string | null
      const encryptedUser = (store as any).get(SECURE_KEYS.USER_DATA) as string | null
      
      if (!encryptedAccessToken || !encryptedRefreshToken || !encryptedSession || !encryptedUser) {
        return null
      }
      
      // Decrypt sensitive data
      const accessToken = this.decrypt(encryptedAccessToken)
      const refreshToken = this.decrypt(encryptedRefreshToken)
      const session = JSON.parse(this.decrypt(encryptedSession)) as Session
      const user = JSON.parse(this.decrypt(encryptedUser)) as User
      
      // Load profile if exists
      let profile = null
      const encryptedProfile = (store as any).get(SECURE_KEYS.PROFILE_DATA) as string | null
      if (encryptedProfile) {
        profile = JSON.parse(this.decrypt(encryptedProfile))
      }
      
      // Load metadata
      const expiresAt = (store as any).get(METADATA_KEYS.SESSION_EXPIRES_AT) as number
      const cachedAt = (store as any).get(METADATA_KEYS.CACHED_AT) as number
      
      console.log('[SecureSession] Session loaded for user:', user.email)
      
      return {
        accessToken,
        refreshToken,
        session,
        user,
        profile,
        expiresAt,
        cachedAt,
      }
    } catch (error) {
      console.error('[SecureSession] Failed to load session:', error)
      return null
    }
  }

  /**
   * Check if a valid session exists (without decrypting)
   */
  hasValidSession(): boolean {
    try {
      const expiresAt = (store as any).get(METADATA_KEYS.SESSION_EXPIRES_AT) as number | null
      const cachedAt = (store as any).get(METADATA_KEYS.CACHED_AT) as number | null

      if (!expiresAt || !cachedAt) {
        return false
      }

      // Check if session is expired
      const now = Date.now()
      if (now >= expiresAt) {
        console.log('[SecureSession] Session expired')
        return false
      }

      // Check if cache is too old (7 days)
      const maxCacheAge = 7 * 24 * 60 * 60 * 1000 // 7 days
      if (now - cachedAt > maxCacheAge) {
        console.log('[SecureSession] Cache too old')
        return false
      }

      return true
    } catch (error) {
      console.error('[SecureSession] Failed to check session validity:', error)
      return false
    }
  }

  /**
   * Get session metadata without decrypting tokens
   */
  getSessionMetadata(): { userId: string; email: string; expiresAt: number; cachedAt: number } | null {
    try {
      const userId = (store as any).get(METADATA_KEYS.USER_ID) as string | null
      const email = (store as any).get(METADATA_KEYS.USER_EMAIL) as string | null
      const expiresAt = (store as any).get(METADATA_KEYS.SESSION_EXPIRES_AT) as number | null
      const cachedAt = (store as any).get(METADATA_KEYS.CACHED_AT) as number | null

      if (!userId || !expiresAt || !cachedAt) {
        return null
      }

      return { userId, email: email || '', expiresAt, cachedAt }
    } catch (error) {
      console.error('[SecureSession] Failed to get session metadata:', error)
      return null
    }
  }

  /**
   * Clear all session data
   */
  clearSession(): void {
    try {
      // Clear encrypted data
      ;(store as any).delete(SECURE_KEYS.ACCESS_TOKEN)
      ;(store as any).delete(SECURE_KEYS.REFRESH_TOKEN)
      ;(store as any).delete(SECURE_KEYS.SESSION_DATA)
      ;(store as any).delete(SECURE_KEYS.USER_DATA)
      ;(store as any).delete(SECURE_KEYS.PROFILE_DATA)

      // Clear metadata
      ;(store as any).delete(METADATA_KEYS.USER_ID)
      ;(store as any).delete(METADATA_KEYS.USER_EMAIL)
      ;(store as any).delete(METADATA_KEYS.SESSION_EXPIRES_AT)
      ;(store as any).delete(METADATA_KEYS.CACHED_AT)

      console.log('[SecureSession] Session cleared')
    } catch (error) {
      console.error('[SecureSession] Failed to clear session:', error)
    }
  }

  /**
   * Check if encryption is available on this platform
   */
  isEncryptionAvailable(): boolean {
    return this.encryptionAvailable
  }
}

// Export singleton instance
export const secureSessionStorage = new SecureSessionStorage()

