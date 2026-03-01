/**
 * LoggingService - Centralized logging service for application telemetry
 * 
 * Tracks:
 * - App lifecycle events (launch, close, focus, blur)
 * - User authentication activity (login, logout)
 * - Crashes and runtime errors
 * - Session duration and platform info
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { app } from 'electron'
import os from 'os'
import { v4 as uuidv4 } from 'uuid'

import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from './SupabaseConfig'

// Logging configuration
const LOG_ENABLED = process.env.NODE_ENV !== 'test'
const LOG_PREFIX = '[LoggingService]'

// Types
type Platform = 'windows' | 'macos' | 'linux' | 'unknown'
type EventType = 'app_launch' | 'app_close' | 'app_focus' | 'app_blur' | 'login' | 'logout'
type ErrorType = 'crash' | 'uncaught_exception' | 'unhandled_rejection' | 'runtime_error'
type Component = 'main' | 'renderer' | 'preload' | 'unknown'

interface SessionLogData {
    user_id?: string
    session_id: string
    event_type: EventType
    platform: Platform
    os_version: string
    app_version: string
    session_started_at?: string
    session_ended_at?: string
    session_duration_ms?: number
    metadata?: Record<string, any>
}

interface CrashLogData {
    user_id?: string
    session_id: string
    error_type: ErrorType
    error_message: string
    error_stack?: string
    component: Component
    platform: Platform
    os_version: string
    app_version: string
    metadata?: Record<string, any>
}

/**
 * LoggingService class - Singleton service for application telemetry
 */
export class LoggingService {
    private static instance: LoggingService | null = null
    private supabase: SupabaseClient | null = null   // null when Supabase is not configured
    private sessionId: string
    private sessionStartTime: number
    private currentUserId: string | null = null
    private platform: Platform
    private osVersion: string
    private appVersion: string
    private isInitialized: boolean = false
    private pendingLogs: Array<{ table: string; data: any }> = []

    private constructor() {
        // Only create Supabase client if credentials are configured
        if (isSupabaseConfigured()) {
            this.supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false
                }
            })
        } else {
            console.info('[LoggingService] Supabase not configured — telemetry logging disabled.')
        }

        // Generate unique session ID for this app instance
        this.sessionId = uuidv4()
        this.sessionStartTime = Date.now()

        // Detect platform and OS info
        this.platform = this.detectPlatform()
        this.osVersion = this.getOsVersion()
        this.appVersion = this.getAppVersion()

        this.isInitialized = true

        if (LOG_ENABLED) {
            console.log(`${LOG_PREFIX} Initialized - Session: ${this.sessionId}, Platform: ${this.platform}`)
        }
    }

    /**
     * Get singleton instance
     */
    static getInstance(): LoggingService {
        if (!LoggingService.instance) {
            LoggingService.instance = new LoggingService()
        }
        return LoggingService.instance
    }

    /**
     * Detect current platform
     */
    private detectPlatform(): Platform {
        const platform = process.platform
        switch (platform) {
            case 'win32':
                return 'windows'
            case 'darwin':
                return 'macos'
            case 'linux':
                return 'linux'
            default:
                return 'unknown'
        }
    }

    /**
     * Get OS version string
     */
    private getOsVersion(): string {
        try {
            return `${os.type()} ${os.release()}`
        } catch {
            return 'unknown'
        }
    }

    /**
     * Get app version from Electron
     */
    private getAppVersion(): string {
        try {
            return app?.getVersion() || 'unknown'
        } catch {
            return 'unknown'
        }
    }

    /**
     * Set the current user ID (called after login)
     */
    setUserId(userId: string | null): void {
        this.currentUserId = userId
        if (LOG_ENABLED) {
            console.log(`${LOG_PREFIX} User ID set: ${userId ? 'authenticated' : 'anonymous'}`)
        }
    }

    /**
     * Get current session ID
     */
    getSessionId(): string {
        return this.sessionId
    }

    /**
     * Log app launch event
     */
    async logAppLaunch(metadata?: Record<string, any>): Promise<void> {
        const data: SessionLogData = {
            user_id: this.currentUserId || undefined,
            session_id: this.sessionId,
            event_type: 'app_launch',
            platform: this.platform,
            os_version: this.osVersion,
            app_version: this.appVersion,
            session_started_at: new Date(this.sessionStartTime).toISOString(),
            metadata: {
                ...metadata,
                node_version: process.version,
                electron_version: process.versions.electron,
                chrome_version: process.versions.chrome
            }
        }

        await this.insertSessionLog(data)
    }

    /**
     * Log app close event with session duration
     */
    async logAppClose(metadata?: Record<string, any>): Promise<void> {
        const endTime = Date.now()
        const durationMs = endTime - this.sessionStartTime

        const data: SessionLogData = {
            user_id: this.currentUserId || undefined,
            session_id: this.sessionId,
            event_type: 'app_close',
            platform: this.platform,
            os_version: this.osVersion,
            app_version: this.appVersion,
            session_started_at: new Date(this.sessionStartTime).toISOString(),
            session_ended_at: new Date(endTime).toISOString(),
            session_duration_ms: durationMs,
            metadata
        }

        await this.insertSessionLog(data)
    }

    /**
     * Log user login event
     */
    async logLogin(userId: string, metadata?: Record<string, any>): Promise<void> {
        this.setUserId(userId)

        const data: SessionLogData = {
            user_id: userId,
            session_id: this.sessionId,
            event_type: 'login',
            platform: this.platform,
            os_version: this.osVersion,
            app_version: this.appVersion,
            metadata
        }

        await this.insertSessionLog(data)
    }

    /**
     * Log user logout event
     */
    async logLogout(userId?: string, metadata?: Record<string, any>): Promise<void> {
        const data: SessionLogData = {
            user_id: userId || this.currentUserId || undefined,
            session_id: this.sessionId,
            event_type: 'logout',
            platform: this.platform,
            os_version: this.osVersion,
            app_version: this.appVersion,
            metadata
        }

        await this.insertSessionLog(data)
        this.setUserId(null)
    }

    /**
     * Log app focus event
     */
    async logAppFocus(metadata?: Record<string, any>): Promise<void> {
        const data: SessionLogData = {
            user_id: this.currentUserId || undefined,
            session_id: this.sessionId,
            event_type: 'app_focus',
            platform: this.platform,
            os_version: this.osVersion,
            app_version: this.appVersion,
            metadata
        }

        await this.insertSessionLog(data)
    }

    /**
     * Log app blur event
     */
    async logAppBlur(metadata?: Record<string, any>): Promise<void> {
        const data: SessionLogData = {
            user_id: this.currentUserId || undefined,
            session_id: this.sessionId,
            event_type: 'app_blur',
            platform: this.platform,
            os_version: this.osVersion,
            app_version: this.appVersion,
            metadata
        }

        await this.insertSessionLog(data)
    }

    /**
     * Log a crash or error
     */
    async logCrash(
        error: Error | string,
        errorType: ErrorType = 'runtime_error',
        component: Component = 'main',
        metadata?: Record<string, any>
    ): Promise<void> {
        const errorMessage = error instanceof Error ? error.message : String(error)
        const errorStack = error instanceof Error ? error.stack : undefined

        const data: CrashLogData = {
            user_id: this.currentUserId || undefined,
            session_id: this.sessionId,
            error_type: errorType,
            error_message: errorMessage,
            error_stack: errorStack,
            component,
            platform: this.platform,
            os_version: this.osVersion,
            app_version: this.appVersion,
            metadata: {
                ...metadata,
                timestamp: new Date().toISOString()
            }
        }

        await this.insertCrashLog(data)
    }

    /**
     * Log uncaught exception
     */
    async logUncaughtException(error: Error, metadata?: Record<string, any>): Promise<void> {
        await this.logCrash(error, 'uncaught_exception', 'main', metadata)
    }

    /**
     * Log unhandled promise rejection
     */
    async logUnhandledRejection(reason: any, metadata?: Record<string, any>): Promise<void> {
        const error = reason instanceof Error ? reason : new Error(String(reason))
        await this.logCrash(error, 'unhandled_rejection', 'main', metadata)
    }

    /**
     * Insert session log to database
     */
    private async insertSessionLog(data: SessionLogData): Promise<void> {
        if (!this.supabase) return  // Supabase not configured — skip silently
        try {
            const { error } = await this.supabase
                .from('app_sessions')
                .insert(data)

            if (error) {
                if (LOG_ENABLED) {
                    console.warn(`${LOG_PREFIX} Failed to insert session log:`, error.message)
                }
                // Queue for retry
                this.pendingLogs.push({ table: 'app_sessions', data })
            } else if (LOG_ENABLED) {
                console.log(`${LOG_PREFIX} Session event logged: ${data.event_type}`)
            }
        } catch (err) {
            if (LOG_ENABLED) {
                console.warn(`${LOG_PREFIX} Error inserting session log:`, err)
            }
            this.pendingLogs.push({ table: 'app_sessions', data })
        }
    }

    /**
     * Insert crash log to database
     */
    private async insertCrashLog(data: CrashLogData): Promise<void> {
        if (!this.supabase) return  // Supabase not configured — skip silently
        try {
            const { error } = await this.supabase
                .from('app_crashes')
                .insert(data)

            if (error) {
                if (LOG_ENABLED) {
                    console.warn(`${LOG_PREFIX} Failed to insert crash log:`, error.message)
                }
                // Queue for retry
                this.pendingLogs.push({ table: 'app_crashes', data })
            } else if (LOG_ENABLED) {
                console.log(`${LOG_PREFIX} Crash logged: ${data.error_type} - ${data.error_message.substring(0, 50)}...`)
            }
        } catch (err) {
            if (LOG_ENABLED) {
                console.warn(`${LOG_PREFIX} Error inserting crash log:`, err)
            }
            this.pendingLogs.push({ table: 'app_crashes', data })
        }
    }

    /**
     * Flush pending logs (call before app quit)
     */
    async flushPendingLogs(): Promise<void> {
        if (!this.supabase || this.pendingLogs.length === 0) return

        if (LOG_ENABLED) {
            console.log(`${LOG_PREFIX} Flushing ${this.pendingLogs.length} pending logs...`)
        }

        const logs = [...this.pendingLogs]
        this.pendingLogs = []

        for (const log of logs) {
            try {
                const { error } = await this.supabase.from(log.table).insert(log.data)
                if (error && LOG_ENABLED) {
                    console.warn(`${LOG_PREFIX} Failed to flush log to ${log.table}:`, error.message)
                }
            } catch (err) {
                if (LOG_ENABLED) {
                    console.warn(`${LOG_PREFIX} Error flushing log:`, err)
                }
            }
        }
    }

    /**
     * Get platform info for external use
     */
    getPlatformInfo(): { platform: Platform; osVersion: string; appVersion: string } {
        return {
            platform: this.platform,
            osVersion: this.osVersion,
            appVersion: this.appVersion
        }
    }
}

// Export singleton instance
export const loggingService = LoggingService.getInstance()
