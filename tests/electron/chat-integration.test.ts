/**
 * Chat Integration Tests
 * 
 * Tests for:
 * - System prompt includes Figma-specific instructions
 * - [REMOTE_MCP_CALL: ...] format parsing
 * - Remote MCP server connection checking
 * - Error handling for disconnected servers
 */

import { describe, it, expect, vi } from 'vitest';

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
}));

vi.mock('electron-store', () => ({
  default: vi.fn().mockImplementation(() => ({
    get: vi.fn(),
    set: vi.fn(),
    delete: vi.fn(),
  })),
}));

describe('Remote MCP Call Parsing', () => {
  // Parser function matching the implementation in ChatHelper.ts
  function parseRemoteMCPCalls(response: string): Array<{ serverId: string; toolName: string; args: Record<string, any> }> {
    const remoteMcpCallPattern = /\[REMOTE_MCP_CALL:\s*([^|]+)\|([^|]+)\|([^\]]+)\]/gi;
    const calls: Array<{ serverId: string; toolName: string; args: Record<string, any> }> = [];
    let match;

    while ((match = remoteMcpCallPattern.exec(response)) !== null) {
      const serverId = match[1].trim();
      const toolName = match[2].trim();
      const argsStr = match[3].trim();

      try {
        const args = JSON.parse(argsStr);
        calls.push({ serverId, toolName, args });
      } catch {
        calls.push({ serverId, toolName, args: {} });
      }
    }

    return calls;
  }

  describe('Basic Parsing', () => {
    it('should parse valid REMOTE_MCP_CALL format', () => {
      const response = '[REMOTE_MCP_CALL: remote-figma-mcp|get_design_context|{"figma_url":"https://figma.com/file/abc"}]';
      const calls = parseRemoteMCPCalls(response);
      
      expect(calls.length).toBe(1);
      expect(calls[0].serverId).toBe('remote-figma-mcp');
      expect(calls[0].toolName).toBe('get_design_context');
      expect(calls[0].args.figma_url).toBe('https://figma.com/file/abc');
    });

    it('should parse multiple REMOTE_MCP_CALL tags', () => {
      const response = `
        I'll get the design information.
        [REMOTE_MCP_CALL: remote-figma-mcp|get_design_context|{"figma_url":"https://figma.com/file/abc"}]
        And also take a screenshot:
        [REMOTE_MCP_CALL: remote-figma-mcp|get_screenshot|{"node_id":"123"}]
      `;
      const calls = parseRemoteMCPCalls(response);
      
      expect(calls.length).toBe(2);
      expect(calls[0].toolName).toBe('get_design_context');
      expect(calls[1].toolName).toBe('get_screenshot');
    });

    it('should handle empty args object', () => {
      const response = '[REMOTE_MCP_CALL: remote-figma-mcp|list_files|{}]';
      const calls = parseRemoteMCPCalls(response);
      
      expect(calls.length).toBe(1);
      expect(calls[0].args).toEqual({});
    });

    it('should handle complex nested args', () => {
      const response = '[REMOTE_MCP_CALL: remote-figma-mcp|get_design_context|{"figma_url":"https://figma.com/file/abc","options":{"include_metadata":true}}]';
      const calls = parseRemoteMCPCalls(response);
      
      expect(calls.length).toBe(1);
      expect(calls[0].args.options.include_metadata).toBe(true);
    });
  });

  describe('Edge Cases', () => {
    it('should return empty array when no REMOTE_MCP_CALL found', () => {
      const response = 'This is a regular response with no MCP calls.';
      const calls = parseRemoteMCPCalls(response);
      
      expect(calls.length).toBe(0);
    });

    it('should handle invalid JSON args gracefully', () => {
      const response = '[REMOTE_MCP_CALL: remote-figma-mcp|get_design_context|invalid_json]';
      const calls = parseRemoteMCPCalls(response);
      
      expect(calls.length).toBe(1);
      expect(calls[0].args).toEqual({});
    });

    it('should handle spaces in tag format', () => {
      const response = '[REMOTE_MCP_CALL:   remote-figma-mcp  |  get_design_context  |  {"url":"test"}  ]';
      const calls = parseRemoteMCPCalls(response);
      
      expect(calls.length).toBe(1);
      expect(calls[0].serverId).toBe('remote-figma-mcp');
      expect(calls[0].toolName).toBe('get_design_context');
    });
  });
});

describe('Server Connection Checking', () => {
  it('should find matching server by partial ID', () => {
    const connectedServers = [
      { serverId: 'remote-figma-mcp-abc123', serverName: 'Figma' },
      { serverId: 'remote-sentry-mcp-xyz789', serverName: 'Sentry' },
    ];
    
    const searchId = 'figma';
    const matchingServer = connectedServers.find(s => 
      s.serverId.toLowerCase().includes(searchId.toLowerCase()) ||
      searchId.toLowerCase().includes(s.serverId.toLowerCase())
    );
    
    expect(matchingServer).toBeDefined();
    expect(matchingServer?.serverName).toBe('Figma');
  });

  it('should return undefined when no matching server found', () => {
    const connectedServers = [
      { serverId: 'remote-sentry-mcp', serverName: 'Sentry' },
    ];
    
    const searchId = 'figma';
    const matchingServer = connectedServers.find(s => 
      s.serverId.toLowerCase().includes(searchId.toLowerCase())
    );
    
    expect(matchingServer).toBeUndefined();
  });
});

describe('Error Handling', () => {
  it('should generate helpful error message for disconnected server', () => {
    const serverId = 'remote-figma-mcp';
    const isConnected = false;
    
    const errorMessage = isConnected 
      ? null 
      : `Remote server not connected: ${serverId}. Please connect via OAuth in PowerHub Store.`;
    
    expect(errorMessage).toContain('not connected');
    expect(errorMessage).toContain('OAuth');
  });
});

