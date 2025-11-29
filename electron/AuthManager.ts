import axios from "axios"
import { store } from "./store"

export class AuthManager {
  private readonly portalBaseUrl: string

  constructor() {
    // Allow override via env; default to production website base on Vercel
    const defaultProd = "https://www.nexus-v.tech"
    const defaultDev = "http://localhost:3000"
    const envBase = process.env.NEXUS_PORTAL_BASE_URL
    this.portalBaseUrl = envBase || (process.env.NODE_ENV === 'development' ? defaultDev : defaultProd)
  }

  public getBaseUrl(): string {
    return this.portalBaseUrl
  }

  public getAuthToken(): string | null {
    return (store as any).get("authToken") || null
  }

  public setAuthState(params: { token: string; userId: string; deviceLabel?: string }): void {
    ;(store as any).set("authToken", params.token)
    ;(store as any).set("userId", params.userId)
    ;(store as any).set("deviceLabel", params.deviceLabel || null)
    ;(store as any).set("pairedAt", new Date().toISOString())
  }

  public clearAuth(): void {
    ;(store as any).set("authToken", null)
    ;(store as any).set("userId", null)
    ;(store as any).set("deviceLabel", null)
    ;(store as any).set("pairedAt", null)
  }

  public async requestPairing(deviceLabel?: string): Promise<{ id: string; code: string; expires_at: string }> {
    const url = `${this.portalBaseUrl}/api/pair/request`
    const { data } = await axios.post(url, { device_label: deviceLabel || null })
    return data
  }

  public async pollApproval(id: string, code: string): Promise<{ approved: boolean; token?: string }> {
    const url = `${this.portalBaseUrl}/api/pair/poll`
    const { data } = await axios.post(url, { id, code })
    if (data.status === "approved" && data.token) return { approved: true, token: data.token }
    return { approved: false }
  }

  public async validateToken(token: string): Promise<{ valid: boolean; userId?: string }> {
    const url = `${this.portalBaseUrl}/api/token/validate`
    const { data } = await axios.post(url, { token })
    return { valid: !!data.valid, userId: data.user_id }
  }

  public async exchangeLoginCode(code: string): Promise<{ success: boolean; token?: string; userId?: string; error?: string }> {
    try {
      const url = `${this.portalBaseUrl}/api/login-code/exchange`
      const { data } = await axios.post(url, { code })
      return { success: true, token: data.token, userId: data.user_id }
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  }

  public async validateAutoPairToken(token: string): Promise<{ valid: boolean; user?: any; error?: string }> {
    try {
      const url = `${this.portalBaseUrl}/api/auth/auto-pair?token=${encodeURIComponent(token)}`
      const { data } = await axios.get(url)
      return { valid: data.success, user: data.user }
    } catch (e: any) {
      return { valid: false, error: e.response?.data?.error || e.message }
    }
  }

  public async processAutoPairToken(token: string, userId: string, email: string): Promise<{ success: boolean; error?: string }> {
    try {
      // Validate the token first
      const validation = await this.validateAutoPairToken(token)
      if (!validation.valid) {
        return { success: false, error: validation.error || 'Invalid token' }
      }

      // Set auth state
      this.setAuthState({
        token,
        userId,
        deviceLabel: `Auto-paired device - ${email}`
      })

      // Log the successful auto-pair
      await this.logUsage('auto_pair_completed', {
        method: 'deep_link',
        email,
        timestamp: new Date().toISOString()
      })

      return { success: true }
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  }

  public async logUsage(action: string, metadata?: any): Promise<void> {
    const token = this.getAuthToken()
    if (!token) return
    const deviceLabel = (store as any).get("deviceLabel") || null
    const url = `${this.portalBaseUrl}/api/usage/log`
    try {
      await axios.post(url, { token, action, device_label: deviceLabel, metadata })
    } catch {
      // swallow for now
    }
  }
}


