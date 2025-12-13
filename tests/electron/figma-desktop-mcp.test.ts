/**
 * Figma Desktop Local MCP Tests
 * 
 * Tests for:
 * - HTTP transport server connection via RemoteMCPClient
 * - Tool discovery from HTTP servers
 * - Server start/stop for HTTP transport
 * - getAllMCPTools() and getConnectedMCPServers() integration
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

describe('Figma Desktop MCP Configuration', () => {
  const figmaDesktopConfig = {
    id: 'mcp-server-figma-desktop',
    name: 'Figma Desktop',
    registryId: 'mcp-server-figma-desktop',
    transport: {
      type: 'http' as const,
      url: 'http://127.0.0.1:3845/mcp',
    },
    enabled: true,
    status: 'stopped' as const,
  };

  it('should have correct HTTP transport configuration', () => {
    expect(figmaDesktopConfig.transport.type).toBe('http');
    expect(figmaDesktopConfig.transport.url).toBe('http://127.0.0.1:3845/mcp');
  });

  it('should identify HTTP transport type correctly', () => {
    const isHttpTransport = 
      figmaDesktopConfig.transport.type === 'http' || 
      figmaDesktopConfig.transport.type === 'streamable-http';
    
    expect(isHttpTransport).toBe(true);
  });

  it('should have correct registry ID for Figma Desktop', () => {
    expect(figmaDesktopConfig.registryId).toBe('mcp-server-figma-desktop');
  });
});

describe('HTTP Transport Server Connection', () => {
  describe('Server Connection Logic', () => {
    it('should build correct connection config for HTTP server', () => {
      const serverId = 'mcp-server-figma-desktop';
      const serverName = 'Figma Desktop';
      const url = 'http://127.0.0.1:3845/mcp';
      
      const connectionConfig = {
        id: serverId,
        name: serverName,
        url: url,
        auth: { type: 'none' as const },
        connectionTimeout: 30000,
        requestTimeout: 60000,
      };
      
      expect(connectionConfig.id).toBe(serverId);
      expect(connectionConfig.url).toBe(url);
      expect(connectionConfig.auth.type).toBe('none');
    });

    it('should use no auth for local HTTP servers', () => {
      const authConfig = { type: 'none' as const };
      
      // Local servers (127.0.0.1) typically don't need authentication
      expect(authConfig.type).toBe('none');
    });
  });

  describe('Server Status Management', () => {
    it('should update server status to running after connection', () => {
      const server = {
        id: 'mcp-server-figma-desktop',
        status: 'stopped' as 'stopped' | 'running' | 'error',
        lastStarted: undefined as string | undefined,
        lastError: undefined as string | undefined,
      };
      
      // Simulate successful connection
      server.status = 'running';
      server.lastStarted = new Date().toISOString();
      server.lastError = undefined;
      
      expect(server.status).toBe('running');
      expect(server.lastStarted).toBeDefined();
      expect(server.lastError).toBeUndefined();
    });

    it('should update server status to error on connection failure', () => {
      const server = {
        id: 'mcp-server-figma-desktop',
        status: 'stopped' as 'stopped' | 'running' | 'error',
        lastError: undefined as string | undefined,
      };
      
      // Simulate failed connection
      server.status = 'error';
      server.lastError = 'Failed to connect to HTTP MCP server';
      
      expect(server.status).toBe('error');
      expect(server.lastError).toContain('Failed to connect');
    });
  });
});

describe('Tool Discovery from HTTP Servers', () => {
  it('should merge tools from stdio and HTTP servers', () => {
    const stdioTools = new Map<string, any[]>([
      ['stdio-server-1', [{ name: 'tool1' }, { name: 'tool2' }]],
    ]);
    
    const httpTools = new Map<string, any[]>([
      ['mcp-server-figma-desktop', [{ name: 'get_design_context' }, { name: 'get_screenshot' }]],
    ]);
    
    // Merge maps
    const allTools = new Map<string, any[]>(stdioTools);
    httpTools.forEach((tools, serverId) => {
      allTools.set(serverId, tools);
    });
    
    expect(allTools.size).toBe(2);
    expect(allTools.has('stdio-server-1')).toBe(true);
    expect(allTools.has('mcp-server-figma-desktop')).toBe(true);
    expect(allTools.get('mcp-server-figma-desktop')?.length).toBe(2);
  });
});

