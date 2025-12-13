/**
 * Figma OAuth Manager
 * 
 * Handles OAuth 2.0 authentication flow for Figma API access.
 * Follows Figma's official OAuth documentation:
 * https://developers.figma.com/docs/rest-api/authentication
 */

import { shell, BrowserWindow } from 'electron';
import { store } from './store';

// Figma OAuth Configuration
const FIGMA_OAUTH_CONFIG = {
  authorizationUrl: 'https://www.figma.com/oauth',
  tokenUrl: 'https://api.figma.com/v1/oauth/token',
  refreshUrl: 'https://api.figma.com/v1/oauth/refresh',
  // Scopes needed for MCP server functionality
  scopes: ['file_content:read', 'file_variables:read', 'file_dev_resources:read'],
  // Default redirect URI for Electron apps
  redirectUri: 'nexus-v://oauth/figma/callback',
};

export interface FigmaOAuthCredentials {
  clientId: string;
  clientSecret: string;
}

export interface FigmaOAuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenExpiresAt: number; // Unix timestamp in ms
  userId: string;
}

export interface FigmaOAuthState {
  credentials?: FigmaOAuthCredentials;
  tokens?: FigmaOAuthTokens;
  isConfigured: boolean;
  isAuthenticated: boolean;
}

// Store key for Figma OAuth data
const FIGMA_OAUTH_STORE_KEY = 'figma-oauth';

/**
 * Get Figma OAuth state from store
 */
export function getFigmaOAuthState(): FigmaOAuthState {
  const stored = (store as any).get(FIGMA_OAUTH_STORE_KEY) as Partial<FigmaOAuthState> | undefined;
  return {
    credentials: stored?.credentials,
    tokens: stored?.tokens,
    isConfigured: !!stored?.credentials?.clientId && !!stored?.credentials?.clientSecret,
    isAuthenticated: !!stored?.tokens?.accessToken && 
      (stored?.tokens?.tokenExpiresAt ? Date.now() < stored.tokens.tokenExpiresAt : true),
  };
}

/**
 * Save Figma OAuth credentials (client ID and secret)
 */
export function saveFigmaOAuthCredentials(credentials: FigmaOAuthCredentials): void {
  const current = getFigmaOAuthState();
  (store as any).set(FIGMA_OAUTH_STORE_KEY, {
    ...current,
    credentials,
  });
}

/**
 * Save Figma OAuth tokens after successful authorization
 */
export function saveFigmaOAuthTokens(tokens: FigmaOAuthTokens): void {
  const current = getFigmaOAuthState();
  (store as any).set(FIGMA_OAUTH_STORE_KEY, {
    ...current,
    tokens,
  });
}

/**
 * Clear Figma OAuth tokens (logout)
 */
export function clearFigmaOAuthTokens(): void {
  const current = getFigmaOAuthState();
  (store as any).set(FIGMA_OAUTH_STORE_KEY, {
    ...current,
    tokens: undefined,
  });
}

/**
 * Clear all Figma OAuth data
 */
export function clearFigmaOAuth(): void {
  (store as any).delete(FIGMA_OAUTH_STORE_KEY);
}

/**
 * Generate a random state parameter for OAuth security
 */
function generateState(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

// Store pending OAuth state for verification
let pendingOAuthState: string | null = null;

/**
 * Start Figma OAuth authorization flow
 * Opens the Figma authorization page in the default browser
 */
export async function startFigmaOAuthFlow(): Promise<{ success: boolean; error?: string }> {
  const state = getFigmaOAuthState();
  
  if (!state.credentials?.clientId) {
    return { success: false, error: 'Figma OAuth client ID not configured' };
  }

  // Generate and store state for CSRF protection
  pendingOAuthState = generateState();

  const params = new URLSearchParams({
    client_id: state.credentials.clientId,
    redirect_uri: FIGMA_OAUTH_CONFIG.redirectUri,
    scope: FIGMA_OAUTH_CONFIG.scopes.join(','),
    state: pendingOAuthState,
    response_type: 'code',
  });

  const authUrl = `${FIGMA_OAUTH_CONFIG.authorizationUrl}?${params.toString()}`;

  try {
    await shell.openExternal(authUrl);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Handle OAuth callback from Figma
 * Exchanges authorization code for access tokens
 */
export async function handleFigmaOAuthCallback(
  code: string,
  state: string
): Promise<{ success: boolean; error?: string }> {
  // Verify state parameter
  if (state !== pendingOAuthState) {
    return { success: false, error: 'Invalid OAuth state - possible CSRF attack' };
  }
  pendingOAuthState = null;

  const oauthState = getFigmaOAuthState();
  if (!oauthState.credentials?.clientId || !oauthState.credentials?.clientSecret) {
    return { success: false, error: 'Figma OAuth credentials not configured' };
  }

  return await exchangeFigmaAuthCode(code, oauthState.credentials);
}

/**
 * Exchange authorization code for access tokens
 */
async function exchangeFigmaAuthCode(
  code: string,
  credentials: FigmaOAuthCredentials
): Promise<{ success: boolean; error?: string }> {
  try {
    // Build Basic Auth header as per Figma docs
    const basicAuth = Buffer.from(`${credentials.clientId}:${credentials.clientSecret}`).toString('base64');

    const body = new URLSearchParams({
      redirect_uri: FIGMA_OAUTH_CONFIG.redirectUri,
      code,
      grant_type: 'authorization_code',
    });

    const response = await fetch(FIGMA_OAUTH_CONFIG.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${basicAuth}`,
      },
      body: body.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return { success: false, error: `Token exchange failed: ${response.status} - ${errorText}` };
    }

    const data = await response.json();

    // Save tokens
    saveFigmaOAuthTokens({
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      tokenExpiresAt: Date.now() + (data.expires_in * 1000),
      userId: data.user_id_string || data.user_id?.toString() || '',
    });

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Refresh Figma OAuth access token
 */
export async function refreshFigmaOAuthToken(): Promise<{ success: boolean; error?: string }> {
  const state = getFigmaOAuthState();

  if (!state.tokens?.refreshToken) {
    return { success: false, error: 'No refresh token available' };
  }

  if (!state.credentials?.clientId || !state.credentials?.clientSecret) {
    return { success: false, error: 'Figma OAuth credentials not configured' };
  }

  try {
    // Build Basic Auth header
    const basicAuth = Buffer.from(
      `${state.credentials.clientId}:${state.credentials.clientSecret}`
    ).toString('base64');

    const body = new URLSearchParams({
      refresh_token: state.tokens.refreshToken,
    });

    const response = await fetch(FIGMA_OAUTH_CONFIG.refreshUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${basicAuth}`,
      },
      body: body.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return { success: false, error: `Token refresh failed: ${response.status} - ${errorText}` };
    }

    const data = await response.json();

    // Update tokens (refresh token stays the same unless a new one is provided)
    saveFigmaOAuthTokens({
      accessToken: data.access_token,
      refreshToken: state.tokens.refreshToken, // Keep existing refresh token
      tokenExpiresAt: Date.now() + (data.expires_in * 1000),
      userId: state.tokens.userId,
    });

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Get current Figma access token, refreshing if necessary
 */
export async function getFigmaAccessToken(): Promise<{ token?: string; error?: string }> {
  const state = getFigmaOAuthState();

  if (!state.tokens?.accessToken) {
    return { error: 'Not authenticated with Figma' };
  }

  // Check if token is expired or about to expire (within 5 minutes)
  if (state.tokens.tokenExpiresAt && Date.now() > state.tokens.tokenExpiresAt - 300000) {
    const refreshResult = await refreshFigmaOAuthToken();
    if (!refreshResult.success) {
      return { error: refreshResult.error };
    }
    // Get updated state
    const newState = getFigmaOAuthState();
    return { token: newState.tokens?.accessToken };
  }

  return { token: state.tokens.accessToken };
}

/**
 * Get Figma OAuth configuration
 */
export function getFigmaOAuthConfig() {
  return { ...FIGMA_OAUTH_CONFIG };
}

/**
 * Get Figma OAuth credentials (client ID and secret)
 */
export function getFigmaOAuthCredentials(): FigmaOAuthCredentials | undefined {
  const state = getFigmaOAuthState();
  return state.credentials;
}

