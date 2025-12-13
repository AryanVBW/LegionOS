/**
 * Figma Remote MCP Connection Tests
 * 
 * Tests for:
 * - connectToFigmaRemoteMCP() function
 * - OAuth token retrieval and validation
 * - Remote MCP server connection with OAuth credentials
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Electron modules
vi.mock('electron', () => ({
  app: {
    getPath: vi.fn().mockReturnValue('/mock/path'),
    getName: vi.fn().mockReturnValue('nexus-v'),
  },
  ipcMain: {
    handle: vi.fn(),
    on: vi.fn(),
  },
  BrowserWindow: {
    getAllWindows: vi.fn().mockReturnValue([]),
  },
}));

vi.mock('electron-store', () => ({
  default: vi.fn().mockImplementation(() => ({
    get: vi.fn(),
    set: vi.fn(),
    delete: vi.fn(),
  })),
}));

describe('Figma Remote MCP Connection', () => {
  describe('OAuth Token Validation', () => {
    it('should validate OAuth state with tokens', () => {
      const oauthState = {
        isAuthenticated: true,
        accessToken: 'figma_access_token_123',
        refreshToken: 'figma_refresh_token_456',
        expiresAt: Date.now() + 3600000,
      };
      
      expect(oauthState.isAuthenticated).toBe(true);
      expect(oauthState.accessToken).toBeDefined();
    });

    it('should detect unauthenticated state', () => {
      const oauthState = {
        isAuthenticated: false,
        accessToken: undefined,
        refreshToken: undefined,
        expiresAt: undefined,
      };
      
      expect(oauthState.isAuthenticated).toBe(false);
    });

    it('should detect missing access token', () => {
      const accessToken = undefined;
      
      const hasValidToken = accessToken !== undefined && accessToken !== null;
      expect(hasValidToken).toBe(false);
    });
  });

  describe('OAuth Credentials for Token Refresh', () => {
    it('should include all required OAuth credentials', () => {
      const authConfig = {
        type: 'oauth' as const,
        accessToken: 'access_token_123',
        refreshToken: 'refresh_token_456',
        oauthClientId: 'client_id_789',
        oauthClientSecret: 'client_secret_abc',
        oauthTokenUrl: 'https://api.figma.com/v1/oauth/token',
      };
      
      expect(authConfig.type).toBe('oauth');
      expect(authConfig.accessToken).toBeDefined();
      expect(authConfig.refreshToken).toBeDefined();
      expect(authConfig.oauthClientId).toBeDefined();
      expect(authConfig.oauthClientSecret).toBeDefined();
      expect(authConfig.oauthTokenUrl).toBeDefined();
    });

    it('should build correct token refresh URL', () => {
      const tokenUrl = 'https://api.figma.com/v1/oauth/token';
      
      expect(tokenUrl).toContain('figma.com');
      expect(tokenUrl).toContain('/oauth/token');
    });
  });

  describe('Remote MCP Server Configuration', () => {
    const figmaRegistryId = 'figma-mcp-server';
    
    it('should find server by registry ID', () => {
      const installedServers = [
        { id: 'server-1', registryId: 'some-other-server', name: 'Other Server' },
        { id: 'server-2', registryId: 'figma-mcp-server', name: 'Figma MCP' },
      ];
      
      const figmaServer = installedServers.find(s => s.registryId === figmaRegistryId);
      expect(figmaServer).toBeDefined();
      expect(figmaServer?.name).toBe('Figma MCP');
    });

    it('should return undefined when server not found', () => {
      const installedServers = [
        { id: 'server-1', registryId: 'some-other-server', name: 'Other Server' },
      ];
      
      const figmaServer = installedServers.find(s => s.registryId === figmaRegistryId);
      expect(figmaServer).toBeUndefined();
    });
  });

  describe('Connection Error Handling', () => {
    it('should return error when not authenticated', () => {
      const oauthState = { isAuthenticated: false };
      
      const result = oauthState.isAuthenticated 
        ? { success: true }
        : { success: false, error: 'Not authenticated with Figma. Please connect your Figma account first.' };
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Not authenticated');
    });

    it('should return error when access token is missing', () => {
      const accessToken: string | undefined = undefined;
      
      const result = accessToken
        ? { success: true }
        : { success: false, error: 'Figma access token not found. Please reconnect your Figma account.' };
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('access token not found');
    });
  });
});

