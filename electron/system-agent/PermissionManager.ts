// electron/system-agent/PermissionManager.ts
// Manages permissions, consent flows, and macOS system permission checks
// Provides secure, user-controlled access to system capabilities

import { systemPreferences, dialog, BrowserWindow, shell } from 'electron';
import { exec } from 'child_process';
import { promisify } from 'util';
import { getSecureStorage, SecureStorageManager } from './SecureStorageManager';

const execAsync = promisify(exec);

// ============================================================================
// Types
// ============================================================================

export type PermissionCategory =
  | 'file-read'
  | 'file-write'
  | 'file-delete'
  | 'command-execute'
  | 'command-elevated'
  | 'network-access'
  | 'app-automation'
  | 'system-settings'
  | 'accessibility'
  | 'screen-capture'
  | 'microphone'
  | 'camera'
  | 'location'
  | 'contacts'
  | 'calendar'
  | 'reminders'
  | 'full-disk-access';

export type PermissionScope = 'once' | 'session' | 'persistent' | 'timed';

export interface PermissionRequest {
  category: PermissionCategory;
  resource?: string;  // Specific file path, app name, command, etc.
  reason: string;
  requestedBy?: string;  // Component requesting the permission
  metadata?: Record<string, unknown>;
}

export interface PermissionGrant {
  id: string;
  category: PermissionCategory;
  resource?: string;
  resourcePattern?: string;  // Glob pattern for matching multiple resources
  grantedAt: string;
  expiresAt?: string;
  scope: PermissionScope;
  reason: string;
  grantedBy: 'user' | 'system' | 'auto';
}

export interface PermissionCheckResult {
  granted: boolean;
  reason?: string;
  requiresSystemPermission?: boolean;
  systemPermissionType?: string;
}

export interface MacOSPermissionStatus {
  accessibility: boolean;
  screenCapture: 'granted' | 'denied' | 'not-determined';
  microphone: 'granted' | 'denied' | 'not-determined';
  camera: 'granted' | 'denied' | 'not-determined';
  automation: boolean;
  fullDiskAccess: boolean;
}

// ============================================================================
// Permission Descriptions
// ============================================================================

const PERMISSION_DESCRIPTIONS: Record<PermissionCategory, {
  title: string;
  description: string;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
}> = {
  'file-read': {
    title: 'Read Files',
    description: 'Read files and directories from your system',
    riskLevel: 'low'
  },
  'file-write': {
    title: 'Write Files',
    description: 'Create or modify files on your system',
    riskLevel: 'medium'
  },
  'file-delete': {
    title: 'Delete Files',
    description: 'Delete files or directories from your system',
    riskLevel: 'high'
  },
  'command-execute': {
    title: 'Execute Commands',
    description: 'Run command-line tools and scripts',
    riskLevel: 'medium'
  },
  'command-elevated': {
    title: 'Administrator Access',
    description: 'Execute commands with administrator privileges',
    riskLevel: 'critical'
  },
  'network-access': {
    title: 'Network Access',
    description: 'Make network requests and connections',
    riskLevel: 'medium'
  },
  'app-automation': {
    title: 'Control Applications',
    description: 'Automate and control other applications',
    riskLevel: 'high'
  },
  'system-settings': {
    title: 'System Settings',
    description: 'Read or modify system preferences',
    riskLevel: 'high'
  },
  'accessibility': {
    title: 'Accessibility',
    description: 'Use accessibility features to control your Mac',
    riskLevel: 'high'
  },
  'screen-capture': {
    title: 'Screen Recording',
    description: 'Capture screen content',
    riskLevel: 'high'
  },
  'microphone': {
    title: 'Microphone',
    description: 'Access your microphone',
    riskLevel: 'medium'
  },
  'camera': {
    title: 'Camera',
    description: 'Access your camera',
    riskLevel: 'medium'
  },
  'location': {
    title: 'Location',
    description: 'Access your location',
    riskLevel: 'medium'
  },
  'contacts': {
    title: 'Contacts',
    description: 'Access your contacts',
    riskLevel: 'medium'
  },
  'calendar': {
    title: 'Calendar',
    description: 'Access your calendar',
    riskLevel: 'medium'
  },
  'reminders': {
    title: 'Reminders',
    description: 'Access your reminders',
    riskLevel: 'medium'
  },
  'full-disk-access': {
    title: 'Full Disk Access',
    description: 'Access all files on your system',
    riskLevel: 'critical'
  }
};

// ============================================================================
// PermissionManager Class
// ============================================================================

export class PermissionManager {
  private grants: Map<string, PermissionGrant> = new Map();
  private storage: SecureStorageManager;
  private mainWindow: BrowserWindow | null = null;
  private sessionGrants: Set<string> = new Set();
  private initialized: boolean = false;

  // Categories that always require user confirmation
  private readonly ALWAYS_CONFIRM: PermissionCategory[] = [
    'command-elevated',
    'file-delete',
    'system-settings',
    'full-disk-access'
  ];

  // Categories that require macOS system permissions
  private readonly SYSTEM_PERMISSION_CATEGORIES: PermissionCategory[] = [
    'accessibility',
    'screen-capture',
    'microphone',
    'camera',
    'location',
    'contacts',
    'calendar',
    'reminders',
    'full-disk-access'
  ];

  constructor() {
    this.storage = getSecureStorage();
  }

  // ============================================================================
  // Initialization
  // ============================================================================

  async initialize(): Promise<void> {
    if (this.initialized) return;

    await this.storage.initialize();
    await this.loadSavedPermissions();
    this.initialized = true;
  }

  setMainWindow(window: BrowserWindow): void {
    this.mainWindow = window;
  }

  // ============================================================================
  // Permission Checking
  // ============================================================================

  /**
   * Check if a permission is granted, optionally requesting it if not
   */
  async checkAndRequest(request: PermissionRequest): Promise<PermissionCheckResult> {
    await this.ensureInitialized();

    // First check macOS system permissions if applicable
    if (this.SYSTEM_PERMISSION_CATEGORIES.includes(request.category)) {
      const systemCheck = await this.checkSystemPermission(request.category);
      if (!systemCheck.granted) {
        return systemCheck;
      }
    }

    // Check existing grants
    const existingGrant = this.findMatchingGrant(request.category, request.resource);
    if (existingGrant) {
      // Check if not expired
      if (!existingGrant.expiresAt || new Date(existingGrant.expiresAt) > new Date()) {
        return { granted: true };
      }
      // Expired, remove it
      this.grants.delete(existingGrant.id);
    }

    // Check session grants
    const sessionKey = this.getGrantKey(request.category, request.resource);
    if (this.sessionGrants.has(sessionKey)) {
      return { granted: true };
    }

    // Request user consent
    return this.requestUserConsent(request);
  }

  /**
   * Check if a permission is currently granted (without requesting)
   */
  async isGranted(category: PermissionCategory, resource?: string): Promise<boolean> {
    await this.ensureInitialized();

    // Check system permissions first
    if (this.SYSTEM_PERMISSION_CATEGORIES.includes(category)) {
      const systemCheck = await this.checkSystemPermission(category);
      if (!systemCheck.granted) return false;
    }

    // Check existing grants
    const grant = this.findMatchingGrant(category, resource);
    if (grant) {
      if (!grant.expiresAt || new Date(grant.expiresAt) > new Date()) {
        return true;
      }
    }

    // Check session grants
    const sessionKey = this.getGrantKey(category, resource);
    return this.sessionGrants.has(sessionKey);
  }

  // ============================================================================
  // macOS System Permission Checks
  // ============================================================================

  /**
   * Check macOS system-level permissions
   */
  async checkSystemPermission(category: PermissionCategory): Promise<PermissionCheckResult> {
    switch (category) {
      case 'accessibility':
        return this.checkAccessibilityPermission();

      case 'screen-capture':
        return this.checkScreenCapturePermission();

      case 'microphone':
        return this.checkMediaPermission('microphone');

      case 'camera':
        return this.checkMediaPermission('camera');

      case 'app-automation':
        return this.checkAutomationPermission();

      case 'full-disk-access':
        return this.checkFullDiskAccess();

      default:
        return { granted: true };
    }
  }

  private async checkAccessibilityPermission(): Promise<PermissionCheckResult> {
    const isTrusted = systemPreferences.isTrustedAccessibilityClient(false);
    
    if (!isTrusted) {
      return {
        granted: false,
        reason: 'Accessibility permission required. Please grant access in System Settings > Privacy & Security > Accessibility',
        requiresSystemPermission: true,
        systemPermissionType: 'accessibility'
      };
    }
    
    return { granted: true };
  }

  private async checkScreenCapturePermission(): Promise<PermissionCheckResult> {
    const status = systemPreferences.getMediaAccessStatus('screen');
    
    if (status !== 'granted') {
      return {
        granted: false,
        reason: 'Screen recording permission required. Please grant access in System Settings > Privacy & Security > Screen Recording',
        requiresSystemPermission: true,
        systemPermissionType: 'screen-capture'
      };
    }
    
    return { granted: true };
  }

  private async checkMediaPermission(mediaType: 'microphone' | 'camera'): Promise<PermissionCheckResult> {
    const status = systemPreferences.getMediaAccessStatus(mediaType);
    
    if (status === 'not-determined') {
      // Request permission
      const granted = await systemPreferences.askForMediaAccess(mediaType);
      if (!granted) {
        return {
          granted: false,
          reason: `${mediaType.charAt(0).toUpperCase() + mediaType.slice(1)} access denied`,
          requiresSystemPermission: true,
          systemPermissionType: mediaType
        };
      }
    } else if (status !== 'granted') {
      return {
        granted: false,
        reason: `${mediaType.charAt(0).toUpperCase() + mediaType.slice(1)} permission required. Please grant access in System Settings > Privacy & Security > ${mediaType.charAt(0).toUpperCase() + mediaType.slice(1)}`,
        requiresSystemPermission: true,
        systemPermissionType: mediaType
      };
    }
    
    return { granted: true };
  }

  private async checkAutomationPermission(): Promise<PermissionCheckResult> {
    try {
      // Try to access System Events to check automation permission
      await execAsync('osascript -e \'tell application "System Events" to return name of first process\'', {
        timeout: 5000
      });
      return { granted: true };
    } catch {
      return {
        granted: false,
        reason: 'Automation permission required. Please grant access in System Settings > Privacy & Security > Automation',
        requiresSystemPermission: true,
        systemPermissionType: 'automation'
      };
    }
  }

  private async checkFullDiskAccess(): Promise<PermissionCheckResult> {
    try {
      // Try to read a protected location to check FDA
      await execAsync('ls ~/Library/Mail 2>/dev/null || echo "no-access"', {
        timeout: 5000
      });
      return { granted: true };
    } catch {
      return {
        granted: false,
        reason: 'Full Disk Access required. Please grant access in System Settings > Privacy & Security > Full Disk Access',
        requiresSystemPermission: true,
        systemPermissionType: 'full-disk-access'
      };
    }
  }

  /**
   * Get all macOS permission statuses
   */
  async getMacOSPermissionStatus(): Promise<MacOSPermissionStatus> {
    return {
      accessibility: systemPreferences.isTrustedAccessibilityClient(false),
      screenCapture: systemPreferences.getMediaAccessStatus('screen') as any,
      microphone: systemPreferences.getMediaAccessStatus('microphone') as any,
      camera: systemPreferences.getMediaAccessStatus('camera') as any,
      automation: (await this.checkAutomationPermission()).granted,
      fullDiskAccess: (await this.checkFullDiskAccess()).granted
    };
  }

  /**
   * Open System Preferences to the appropriate pane
   */
  async openSystemPreferences(permissionType: string): Promise<void> {
    const prefPanes: Record<string, string> = {
      'accessibility': 'x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility',
      'screen-capture': 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture',
      'microphone': 'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone',
      'camera': 'x-apple.systempreferences:com.apple.preference.security?Privacy_Camera',
      'automation': 'x-apple.systempreferences:com.apple.preference.security?Privacy_Automation',
      'full-disk-access': 'x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles',
      'location': 'x-apple.systempreferences:com.apple.preference.security?Privacy_LocationServices',
      'contacts': 'x-apple.systempreferences:com.apple.preference.security?Privacy_Contacts',
      'calendar': 'x-apple.systempreferences:com.apple.preference.security?Privacy_Calendars',
      'reminders': 'x-apple.systempreferences:com.apple.preference.security?Privacy_Reminders'
    };

    const url = prefPanes[permissionType] || 'x-apple.systempreferences:com.apple.preference.security?Privacy';
    await shell.openExternal(url);
  }

  /**
   * Request accessibility permission (shows system prompt)
   */
  requestAccessibilityPermission(): boolean {
    return systemPreferences.isTrustedAccessibilityClient(true);
  }

  // ============================================================================
  // User Consent Flow
  // ============================================================================

  private async requestUserConsent(request: PermissionRequest): Promise<PermissionCheckResult> {
    if (!this.mainWindow) {
      return { granted: false, reason: 'No window available for consent dialog' };
    }

    const permInfo = PERMISSION_DESCRIPTIONS[request.category];
    const scopeOptions = this.getScopeOptions(request.category);

    const result = await dialog.showMessageBox(this.mainWindow, {
      type: this.getDialogType(permInfo.riskLevel),
      title: 'Permission Request',
      message: `Nexus-V Agent: ${permInfo.title}`,
      detail: this.formatPermissionMessage(request, permInfo),
      buttons: ['Deny', ...scopeOptions.map(s => s.label)],
      defaultId: 0,
      cancelId: 0,
      icon: this.getDialogIcon(permInfo.riskLevel)
    });

    if (result.response === 0) {
      // Log denied permission
      await this.storage.logOperation({
        id: this.generateId(),
        taskId: request.requestedBy || 'unknown',
        type: 'permission',
        action: 'denied',
        timestamp: new Date().toISOString(),
        success: false,
        details: { category: request.category, resource: request.resource }
      });

      return { granted: false, reason: 'User denied permission' };
    }

    const selectedScope = scopeOptions[result.response - 1];
    await this.grantPermission(request, selectedScope.scope);

    return { granted: true };
  }

  private getScopeOptions(category: PermissionCategory): Array<{ label: string; scope: PermissionScope }> {
    // Critical permissions only allow one-time grants
    if (this.ALWAYS_CONFIRM.includes(category)) {
      return [
        { label: 'Allow Once', scope: 'once' }
      ];
    }

    return [
      { label: 'Allow Once', scope: 'once' },
      { label: 'Allow for Session', scope: 'session' },
      { label: 'Always Allow', scope: 'persistent' }
    ];
  }

  private formatPermissionMessage(
    request: PermissionRequest,
    permInfo: { title: string; description: string; riskLevel: string }
  ): string {
    let message = `${permInfo.description}\n\n`;

    if (request.resource) {
      message += `Resource: ${request.resource}\n\n`;
    }

    message += `Reason: ${request.reason}\n\n`;

    if (permInfo.riskLevel === 'high' || permInfo.riskLevel === 'critical') {
      message += `⚠️ This is a ${permInfo.riskLevel}-risk operation. Please review carefully.`;
    }

    return message;
  }

  private getDialogType(riskLevel: string): 'none' | 'info' | 'error' | 'question' | 'warning' {
    switch (riskLevel) {
      case 'critical': return 'warning';
      case 'high': return 'warning';
      case 'medium': return 'question';
      default: return 'question';
    }
  }

  private getDialogIcon(riskLevel: string): string | undefined {
    // Could return custom icon paths based on risk level
    return undefined;
  }

  // ============================================================================
  // Grant Management
  // ============================================================================

  private async grantPermission(request: PermissionRequest, scope: PermissionScope): Promise<void> {
    const grant: PermissionGrant = {
      id: this.generateId(),
      category: request.category,
      resource: request.resource,
      grantedAt: new Date().toISOString(),
      scope,
      reason: request.reason,
      grantedBy: 'user'
    };

    // Set expiration based on scope
    if (scope === 'session') {
      // Session grants expire in 24 hours or when app restarts
      grant.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      this.sessionGrants.add(this.getGrantKey(request.category, request.resource));
    } else if (scope === 'timed') {
      // Timed grants expire in 1 hour
      grant.expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    }

    if (scope !== 'once') {
      this.grants.set(grant.id, grant);

      if (scope === 'persistent') {
        await this.savePermissions();
      }
    }

    // Log the grant
    await this.storage.logOperation({
      id: this.generateId(),
      taskId: request.requestedBy || 'unknown',
      type: 'permission',
      action: 'granted',
      timestamp: new Date().toISOString(),
      success: true,
      details: {
        category: request.category,
        resource: request.resource,
        scope
      }
    });
  }

  private findMatchingGrant(category: PermissionCategory, resource?: string): PermissionGrant | null {
    for (const grant of this.grants.values()) {
      if (grant.category !== category) continue;

      // Exact resource match
      if (grant.resource === resource) return grant;

      // No resource specified in grant (applies to all)
      if (!grant.resource && !resource) return grant;

      // Pattern matching for file paths
      if (grant.resourcePattern && resource) {
        if (this.matchesPattern(resource, grant.resourcePattern)) {
          return grant;
        }
      }
    }

    return null;
  }

  private matchesPattern(resource: string, pattern: string): boolean {
    // Simple glob-like pattern matching
    const regexPattern = pattern
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');
    return new RegExp(`^${regexPattern}$`).test(resource);
  }

  // ============================================================================
  // Permission Revocation
  // ============================================================================

  async revokePermission(category: PermissionCategory, resource?: string): Promise<boolean> {
    await this.ensureInitialized();

    const grant = this.findMatchingGrant(category, resource);
    if (grant) {
      this.grants.delete(grant.id);
      await this.savePermissions();

      // Log revocation
      await this.storage.logOperation({
        id: this.generateId(),
        taskId: 'user-revoke',
        type: 'permission',
        action: 'revoked',
        timestamp: new Date().toISOString(),
        success: true,
        details: { category, resource }
      });

      return true;
    }

    // Also remove from session grants
    const sessionKey = this.getGrantKey(category, resource);
    if (this.sessionGrants.has(sessionKey)) {
      this.sessionGrants.delete(sessionKey);
      return true;
    }

    return false;
  }

  async revokeAllPermissions(): Promise<void> {
    await this.ensureInitialized();

    this.grants.clear();
    this.sessionGrants.clear();
    await this.storage.delete('agent-permissions');

    await this.storage.logOperation({
      id: this.generateId(),
      taskId: 'user-revoke-all',
      type: 'permission',
      action: 'revoked-all',
      timestamp: new Date().toISOString(),
      success: true
    });
  }

  async revokeByCategory(category: PermissionCategory): Promise<number> {
    await this.ensureInitialized();

    let count = 0;
    for (const [id, grant] of this.grants) {
      if (grant.category === category) {
        this.grants.delete(id);
        count++;
      }
    }

    if (count > 0) {
      await this.savePermissions();
    }

    return count;
  }

  // ============================================================================
  // Persistence
  // ============================================================================

  private async loadSavedPermissions(): Promise<void> {
    try {
      const saved = await this.storage.get<PermissionGrant[]>('agent-permissions');
      if (saved) {
        for (const grant of saved) {
          // Only load non-expired persistent grants
          if (grant.scope === 'persistent') {
            if (!grant.expiresAt || new Date(grant.expiresAt) > new Date()) {
              this.grants.set(grant.id, grant);
            }
          }
        }
      }
    } catch (error) {
      console.error('[PermissionManager] Failed to load saved permissions:', error);
    }
  }

  private async savePermissions(): Promise<void> {
    try {
      const persistentGrants = Array.from(this.grants.values())
        .filter(g => g.scope === 'persistent');
      await this.storage.set('agent-permissions', persistentGrants);
    } catch (error) {
      console.error('[PermissionManager] Failed to save permissions:', error);
    }
  }

  // ============================================================================
  // Getters
  // ============================================================================

  getGrantedPermissions(): PermissionGrant[] {
    return Array.from(this.grants.values());
  }

  getPermissionsByCategory(category: PermissionCategory): PermissionGrant[] {
    return Array.from(this.grants.values()).filter(g => g.category === category);
  }

  getPermissionInfo(category: PermissionCategory): typeof PERMISSION_DESCRIPTIONS[PermissionCategory] {
    return PERMISSION_DESCRIPTIONS[category];
  }

  getAllPermissionInfo(): typeof PERMISSION_DESCRIPTIONS {
    return PERMISSION_DESCRIPTIONS;
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  private async ensureInitialized(): Promise<void> {
    if (!this.initialized) {
      await this.initialize();
    }
  }

  private getGrantKey(category: PermissionCategory, resource?: string): string {
    return resource ? `${category}:${resource}` : category;
  }

  private generateId(): string {
    return `perm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

let permissionManagerInstance: PermissionManager | null = null;

export function getPermissionManager(): PermissionManager {
  if (!permissionManagerInstance) {
    permissionManagerInstance = new PermissionManager();
  }
  return permissionManagerInstance;
}

export async function initializePermissionManager(mainWindow?: BrowserWindow): Promise<PermissionManager> {
  const manager = getPermissionManager();
  await manager.initialize();
  if (mainWindow) {
    manager.setMainWindow(mainWindow);
  }
  return manager;
}
