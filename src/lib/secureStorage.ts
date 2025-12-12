/**
 * Secure Storage for Renderer Process
 * 
 * Provides encrypted storage for authentication tokens and session data in the renderer.
 * Uses a combination of localStorage for quick access and encryption for sensitive data.
 */

import type { Session, User } from '@supabase/supabase-js'
import CryptoJS from 'crypto-js'

// Storage keys
const SECURE_KEYS = {
  ACCESS_TOKEN: 'secure_access_token',
  REFRESH_TOKEN: 'secure_refresh_token',
  SESSION_DATA: 'secure_session_data',
  USER_DATA: 'secure_user_data',
  PROFILE_DATA: 'secure_profile_data',
  ENCRYPTION_KEY: 'secure_encryption_key',
}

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

class SecureStorage {
  private encryptionKey: string

  constructor() {
    // Get or create encryption key
    this.encryptionKey = this.getOrCreateEncryptionKey()
  }

  /**
   * Get or create a persistent encryption key
   */
  private getOrCreateEncryptionKey(): string {
    try {
      let key = localStorage.getItem(SECURE_KEYS.ENCRYPTION_KEY)
      
      if (!key) {
        // Generate a new encryption key
        key = CryptoJS.lib.WordArray.random(256 / 8).toString()
        localStorage.setItem(SECURE_KEYS.ENCRYPTION_KEY, key)
        console.log('[SecureStorage] Generated new encryption key')
      }
      
      return key
    } catch (error) {
      console.error('[SecureStorage] Failed to get/create encryption key:', error)
      // Fallback to a session-only key
      return CryptoJS.lib.WordArray.random(256 / 8).toString()
    }
  }

  /**
   * Encrypt a string value
   */
  private encrypt(value: string): string {
    try {
      return CryptoJS.AES.encrypt(value, this.encryptionKey).toString()
    } catch (error) {
      console.error('[SecureStorage] Encryption failed:', error)
      throw error
    }
  }

  /**
   * Decrypt a string value
   */
  private decrypt(encryptedValue: string): string {
    try {
      const bytes = CryptoJS.AES.decrypt(encryptedValue, this.encryptionKey)
      return bytes.toString(CryptoJS.enc.Utf8)
    } catch (error) {
      console.error('[SecureStorage] Decryption failed:', error)
      throw error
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
      localStorage.setItem(SECURE_KEYS.ACCESS_TOKEN, encryptedAccessToken)
      localStorage.setItem(SECURE_KEYS.REFRESH_TOKEN, encryptedRefreshToken)
      localStorage.setItem(SECURE_KEYS.SESSION_DATA, encryptedSession)
      localStorage.setItem(SECURE_KEYS.USER_DATA, encryptedUser)
      
      // Store profile if provided
      if (data.profile) {
        const encryptedProfile = this.encrypt(JSON.stringify(data.profile))
        localStorage.setItem(SECURE_KEYS.PROFILE_DATA, encryptedProfile)
      }
      
      // Store non-sensitive metadata (for quick checks without decryption)
      localStorage.setItem(METADATA_KEYS.USER_ID, data.user.id)
      localStorage.setItem(METADATA_KEYS.USER_EMAIL, data.user.email || '')
      localStorage.setItem(METADATA_KEYS.SESSION_EXPIRES_AT, data.expiresAt.toString())
      localStorage.setItem(METADATA_KEYS.CACHED_AT, data.cachedAt.toString())
      
      console.log('[SecureStorage] Session saved securely for user:', data.user.email)
    } catch (error) {
      console.error('[SecureStorage] Failed to save session:', error)
      throw error
    }
  }

  /**
   * Load session data securely
   */
  loadSession(): SecureSessionData | null {
    try {
      const encryptedAccessToken = localStorage.getItem(SECURE_KEYS.ACCESS_TOKEN)
      const encryptedRefreshToken = localStorage.getItem(SECURE_KEYS.REFRESH_TOKEN)
      const encryptedSession = localStorage.getItem(SECURE_KEYS.SESSION_DATA)
      const encryptedUser = localStorage.getItem(SECURE_KEYS.USER_DATA)
      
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
      const encryptedProfile = localStorage.getItem(SECURE_KEYS.PROFILE_DATA)
      if (encryptedProfile) {
        profile = JSON.parse(this.decrypt(encryptedProfile))
      }

      // Load metadata
      const expiresAt = parseInt(localStorage.getItem(METADATA_KEYS.SESSION_EXPIRES_AT) || '0', 10)
      const cachedAt = parseInt(localStorage.getItem(METADATA_KEYS.CACHED_AT) || '0', 10)

      console.log('[SecureStorage] Session loaded for user:', user.email)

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
      console.error('[SecureStorage] Failed to load session:', error)
      return null
    }
  }

  /**
   * Check if a valid session exists (without decrypting)
   */
  hasValidSession(): boolean {
    try {
      const expiresAtStr = localStorage.getItem(METADATA_KEYS.SESSION_EXPIRES_AT)
      const cachedAtStr = localStorage.getItem(METADATA_KEYS.CACHED_AT)

      if (!expiresAtStr || !cachedAtStr) {
        return false
      }

      const expiresAt = parseInt(expiresAtStr, 10)
      const cachedAt = parseInt(cachedAtStr, 10)

      // Check if session is expired
      const now = Date.now()
      if (now >= expiresAt) {
        console.log('[SecureStorage] Session expired')
        return false
      }

      // Check if cache is too old (7 days)
      const maxCacheAge = 7 * 24 * 60 * 60 * 1000 // 7 days
      if (now - cachedAt > maxCacheAge) {
        console.log('[SecureStorage] Cache too old')
        return false
      }

      return true
    } catch (error) {
      console.error('[SecureStorage] Failed to check session validity:', error)
      return false
    }
  }

  /**
   * Get session metadata without decrypting tokens
   */
  getSessionMetadata(): { userId: string; email: string; expiresAt: number; cachedAt: number } | null {
    try {
      const userId = localStorage.getItem(METADATA_KEYS.USER_ID)
      const email = localStorage.getItem(METADATA_KEYS.USER_EMAIL)
      const expiresAtStr = localStorage.getItem(METADATA_KEYS.SESSION_EXPIRES_AT)
      const cachedAtStr = localStorage.getItem(METADATA_KEYS.CACHED_AT)

      if (!userId || !expiresAtStr || !cachedAtStr) {
        return null
      }

      return {
        userId,
        email: email || '',
        expiresAt: parseInt(expiresAtStr, 10),
        cachedAt: parseInt(cachedAtStr, 10)
      }
    } catch (error) {
      console.error('[SecureStorage] Failed to get session metadata:', error)
      return null
    }
  }

  /**
   * Clear all session data
   */
  clearSession(): void {
    try {
      // Clear encrypted data
      localStorage.removeItem(SECURE_KEYS.ACCESS_TOKEN)
      localStorage.removeItem(SECURE_KEYS.REFRESH_TOKEN)
      localStorage.removeItem(SECURE_KEYS.SESSION_DATA)
      localStorage.removeItem(SECURE_KEYS.USER_DATA)
      localStorage.removeItem(SECURE_KEYS.PROFILE_DATA)

      // Clear metadata
      localStorage.removeItem(METADATA_KEYS.USER_ID)
      localStorage.removeItem(METADATA_KEYS.USER_EMAIL)
      localStorage.removeItem(METADATA_KEYS.SESSION_EXPIRES_AT)
      localStorage.removeItem(METADATA_KEYS.CACHED_AT)

      console.log('[SecureStorage] Session cleared')
    } catch (error) {
      console.error('[SecureStorage] Failed to clear session:', error)
    }
  }
}

// Export singleton instance
export const secureStorage = new SecureStorage()


