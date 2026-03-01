/**
 * Supabase Configuration Module
 * 
 * Provides centralized configuration for all Supabase clients with:
 * - Custom fetch with timeout support via AbortController
 * - Retry logic with exponential backoff for transient failures
 * - Shared configuration constants
 */

// Supabase configuration — loaded from environment variables
// Set SUPABASE_URL and SUPABASE_ANON_KEY in your .env file (see .env.example)
export const SUPABASE_URL: string = process.env.SUPABASE_URL || ''
export const SUPABASE_ANON_KEY: string = process.env.SUPABASE_ANON_KEY || ''

/**
 * Returns true only when both required env vars are set.
 * Use this before creating any Supabase client to avoid crashes.
 */
export function isSupabaseConfigured(): boolean {
    return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
}

if (!isSupabaseConfigured()) {
    console.warn(
        '[SupabaseConfig] Supabase is not configured — auth/logging features will be disabled.\n' +
        'Set SUPABASE_URL and SUPABASE_ANON_KEY in your .env file to enable them.\n' +
        'See .env.example for reference.'
    )
}

// Timeout configuration (in milliseconds)
export const SUPABASE_TIMEOUT_MS = 30000 // 30 seconds
export const SUPABASE_RETRY_COUNT = 3
export const SUPABASE_RETRY_DELAY_MS = 1000 // Initial delay, doubles each retry

/**
 * Retry configuration for exponential backoff
 */
export interface RetryConfig {
    maxRetries: number
    initialDelayMs: number
    maxDelayMs: number
    jitterFactor: number
}

export const DEFAULT_RETRY_CONFIG: RetryConfig = {
    maxRetries: SUPABASE_RETRY_COUNT,
    initialDelayMs: SUPABASE_RETRY_DELAY_MS,
    maxDelayMs: 30000,
    jitterFactor: 0.1
}

/**
 * Calculate delay for retry attempt with exponential backoff and jitter
 */
export function calculateRetryDelay(attempt: number, config: RetryConfig = DEFAULT_RETRY_CONFIG): number {
    const baseDelay = Math.min(
        config.initialDelayMs * Math.pow(2, attempt),
        config.maxDelayMs
    )
    const jitter = baseDelay * config.jitterFactor * (Math.random() * 2 - 1)
    return Math.max(0, baseDelay + jitter)
}

/**
 * Check if an error is a timeout or transient network error worth retrying
 */
export function isRetryableError(error: any): boolean {
    if (!error) return false

    const message = error.message?.toLowerCase() || ''
    const code = error.code?.toString() || ''

    // Check for timeout-related errors
    if (message.includes('timeout') || message.includes('408') || message.includes('aborted')) {
        return true
    }

    // Check for network-related errors
    if (message.includes('network') || message.includes('fetch') || message.includes('econnreset')) {
        return true
    }

    // Check for gRPC UNKNOWN status (code 2)
    if (code === '2' || message.includes('unknown')) {
        return true
    }

    // Check for HTTP 5xx server errors
    if (error.status && error.status >= 500 && error.status < 600) {
        return true
    }

    // Check for specific Supabase error codes
    if (code === 'PGRST301' || code === 'ETIMEDOUT' || code === 'ECONNREFUSED') {
        return true
    }

    return false
}

/**
 * Create a custom fetch function with timeout support
 * Uses AbortController for reliable timeout handling
 */
export function createTimeoutFetch(timeoutMs: number = SUPABASE_TIMEOUT_MS): typeof fetch {
    return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

        try {
            const response = await fetch(input, {
                ...init,
                signal: controller.signal
            })
            return response
        } catch (error: any) {
            // Convert AbortError to a more descriptive timeout error
            if (error.name === 'AbortError') {
                const timeoutError = new Error(`Request timeout after ${timeoutMs}ms`)
                timeoutError.name = 'TimeoutError'
                throw timeoutError
            }
            throw error
        } finally {
            clearTimeout(timeoutId)
        }
    }
}

/**
 * Execute an async operation with retry logic
 * 
 * @param operation - The async operation to execute
 * @param config - Retry configuration
 * @param operationName - Name for logging purposes
 * @returns The result of the operation
 */
export async function withRetry<T>(
    operation: () => Promise<T>,
    config: RetryConfig = DEFAULT_RETRY_CONFIG,
    operationName: string = 'operation'
): Promise<T> {
    let lastError: Error | null = null

    for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
        try {
            return await operation()
        } catch (error: any) {
            lastError = error

            // Don't retry on last attempt or if error is not retryable
            if (attempt === config.maxRetries || !isRetryableError(error)) {
                throw error
            }

            const delay = calculateRetryDelay(attempt, config)
            console.warn(
                `[SupabaseConfig] ${operationName} failed (attempt ${attempt + 1}/${config.maxRetries + 1}), ` +
                `retrying in ${delay}ms: ${error.message}`
            )

            await new Promise(resolve => setTimeout(resolve, delay))
        }
    }

    // This should never be reached, but TypeScript needs it
    throw lastError || new Error(`${operationName} failed after ${config.maxRetries + 1} attempts`)
}

/**
 * Execute an async operation with retry, returning null on failure instead of throwing
 * Useful for non-critical operations like logging
 */
export async function withRetryOrNull<T>(
    operation: () => Promise<T>,
    config: RetryConfig = DEFAULT_RETRY_CONFIG,
    operationName: string = 'operation'
): Promise<T | null> {
    try {
        return await withRetry(operation, config, operationName)
    } catch (error: any) {
        console.warn(`[SupabaseConfig] ${operationName} failed after all retries: ${error.message}`)
        return null
    }
}

/**
 * Create Supabase client options with timeout-enabled fetch
 */
export function createSupabaseClientOptions(additionalHeaders?: Record<string, string>) {
    return {
        global: {
            fetch: createTimeoutFetch(SUPABASE_TIMEOUT_MS),
            headers: {
                'X-Client-Info': 'nexus-v-electron',
                ...additionalHeaders
            }
        }
    }
}
