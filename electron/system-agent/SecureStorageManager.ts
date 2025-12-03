// electron/system-agent/SecureStorageManager.ts
// Secure storage using Electron's safeStorage (macOS Keychain integration)
// Provides encrypted storage for credentials, permissions, and audit logging

import { safeStorage, app } from 'electron';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';

// ============================================================================
// Types
// ============================================================================

export interface AuditLogEntry {
  id: string;
  taskId: string;
  type: string;
  action: string;
  timestamp: string;
  success: boolean;
  duration?: number;
  details?: Record<string, unknown>;
  error?: string;
}

export interface StoredCredential {
  service: string;
  account: string;
  password: string;
  storedAt: string;
  lastAccessed?: string;
  metadata?: Record<string, unknown>;
}

export interface SecureStorageStats {
  totalCredentials: number;
  totalAuditEntries: number;
  oldestAuditEntry?: string;
  newestAuditEntry?: string;
  storageSize: number;
  encryptionAvailable: boolean;
}

// ============================================================================
// SecureStorageManager Class
// ============================================================================

export class SecureStorageManager {
  private storagePath: string;
  private auditLogPath: string;
  private encryptionAvailable: boolean;
  private initialized: boolean = false;

  // Audit log rotation settings
  private readonly MAX_AUDIT_AGE_DAYS = 30;
  private readonly MAX_AUDIT_ENTRIES_PER_FILE = 10000;

  constructor() {
    const userDataPath = app.getPath('userData');
    this.storagePath = path.join(userDataPath, 'secure-storage');
    this.auditLogPath = path.join(userDataPath, 'audit-logs');
    this.encryptionAvailable = safeStorage.isEncryptionAvailable();
  }

  // ============================================================================
  // Initialization
  // ============================================================================

  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      await fs.mkdir(this.storagePath, { recursive: true });
      await fs.mkdir(this.auditLogPath, { recursive: true });
      this.initialized = true;

      // Run initial cleanup
      await this.rotateAuditLogs();
    } catch (error) {
      console.error('[SecureStorage] Failed to initialize:', error);
      throw error;
    }
  }

  // ============================================================================
  // Generic Secure Storage (Key-Value)
  // ============================================================================

  /**
   * Store a value securely (encrypted if available)
   */
  async set<T>(key: string, value: T): Promise<void> {
    await this.ensureInitialized();

    const data = JSON.stringify(value);
    const filePath = path.join(this.storagePath, this.hashKey(key));

    try {
      if (this.encryptionAvailable) {
        const encrypted = safeStorage.encryptString(data);
        await fs.writeFile(filePath, encrypted);
      } else {
        // Fallback: base64 encode (not truly secure, but obfuscated)
        console.warn('[SecureStorage] Encryption not available, using fallback encoding');
        const encoded = Buffer.from(data).toString('base64');
        await fs.writeFile(filePath, encoded, 'utf-8');
      }
    } catch (error) {
      console.error(`[SecureStorage] Failed to store key ${key}:`, error);
      throw error;
    }
  }

  /**
   * Retrieve a securely stored value
   */
  async get<T>(key: string): Promise<T | null> {
    await this.ensureInitialized();

    const filePath = path.join(this.storagePath, this.hashKey(key));

    try {
      const fileContent = await fs.readFile(filePath);

      if (this.encryptionAvailable) {
        const decrypted = safeStorage.decryptString(fileContent);
        return JSON.parse(decrypted) as T;
      } else {
        const decoded = Buffer.from(fileContent.toString(), 'base64').toString('utf-8');
        return JSON.parse(decoded) as T;
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return null;
      }
      console.error(`[SecureStorage] Failed to retrieve key ${key}:`, error);
      throw error;
    }
  }

  /**
   * Delete a securely stored value
   */
  async delete(key: string): Promise<boolean> {
    await this.ensureInitialized();

    const filePath = path.join(this.storagePath, this.hashKey(key));

    try {
      await fs.unlink(filePath);
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return false;
      }
      throw error;
    }
  }

  /**
   * Check if a key exists
   */
  async has(key: string): Promise<boolean> {
    await this.ensureInitialized();

    const filePath = path.join(this.storagePath, this.hashKey(key));

    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  // ============================================================================
  // Credential Management (Keychain-like)
  // ============================================================================

  /**
   * Store a credential securely
   */
  async storeCredential(
    service: string,
    account: string,
    password: string,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    const credential: StoredCredential = {
      service,
      account,
      password,
      storedAt: new Date().toISOString(),
      metadata
    };

    const key = this.getCredentialKey(service, account);
    await this.set(key, credential);

    // Log the credential storage (without the actual password)
    await this.logOperation({
      id: this.generateId(),
      taskId: 'credential-store',
      type: 'credential',
      action: 'store',
      timestamp: new Date().toISOString(),
      success: true,
      details: { service, account }
    });
  }

  /**
   * Retrieve a credential
   */
  async getCredential(service: string, account: string): Promise<string | null> {
    const key = this.getCredentialKey(service, account);
    const credential = await this.get<StoredCredential>(key);

    if (credential) {
      // Update last accessed time
      credential.lastAccessed = new Date().toISOString();
      await this.set(key, credential);
      return credential.password;
    }

    return null;
  }

  /**
   * Delete a credential
   */
  async deleteCredential(service: string, account: string): Promise<boolean> {
    const key = this.getCredentialKey(service, account);
    const deleted = await this.delete(key);

    if (deleted) {
      await this.logOperation({
        id: this.generateId(),
        taskId: 'credential-delete',
        type: 'credential',
        action: 'delete',
        timestamp: new Date().toISOString(),
        success: true,
        details: { service, account }
      });
    }

    return deleted;
  }

  /**
   * List all credentials for a service
   */
  async listCredentials(service?: string): Promise<Array<{ service: string; account: string; storedAt: string }>> {
    await this.ensureInitialized();

    const credentials: Array<{ service: string; account: string; storedAt: string }> = [];

    try {
      const files = await fs.readdir(this.storagePath);

      for (const file of files) {
        if (file.startsWith('cred_')) {
          try {
            const filePath = path.join(this.storagePath, file);
            const content = await fs.readFile(filePath);
            
            let data: StoredCredential;
            if (this.encryptionAvailable) {
              data = JSON.parse(safeStorage.decryptString(content));
            } else {
              data = JSON.parse(Buffer.from(content.toString(), 'base64').toString('utf-8'));
            }

            if (!service || data.service === service) {
              credentials.push({
                service: data.service,
                account: data.account,
                storedAt: data.storedAt
              });
            }
          } catch {
            // Skip corrupted entries
          }
        }
      }
    } catch (error) {
      console.error('[SecureStorage] Failed to list credentials:', error);
    }

    return credentials;
  }

  // ============================================================================
  // Audit Logging
  // ============================================================================

  /**
   * Log an operation for audit purposes
   */
  async logOperation(entry: AuditLogEntry): Promise<void> {
    await this.ensureInitialized();

    const date = new Date().toISOString().split('T')[0];
    const logFile = path.join(this.auditLogPath, `${date}.jsonl`);

    try {
      const line = JSON.stringify(entry) + '\n';
      await fs.appendFile(logFile, line, 'utf-8');
    } catch (error) {
      console.error('[SecureStorage] Failed to write audit log:', error);
    }
  }

  /**
   * Get audit logs for a time period
   */
  async getAuditLogs(options: {
    days?: number;
    type?: string;
    action?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<AuditLogEntry[]> {
    await this.ensureInitialized();

    const { days = 7, type, action, limit = 1000, offset = 0 } = options;
    const entries: AuditLogEntry[] = [];
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    try {
      const files = await fs.readdir(this.auditLogPath);
      const sortedFiles = files
        .filter(f => f.endsWith('.jsonl'))
        .sort()
        .reverse();

      for (const file of sortedFiles) {
        const dateStr = file.replace('.jsonl', '');
        if (new Date(dateStr) < cutoff) break;

        const content = await fs.readFile(path.join(this.auditLogPath, file), 'utf-8');
        const lines = content.trim().split('\n').filter(Boolean);

        for (const line of lines.reverse()) {
          try {
            const entry = JSON.parse(line) as AuditLogEntry;

            // Apply filters
            if (type && entry.type !== type) continue;
            if (action && entry.action !== action) continue;

            entries.push(entry);

            if (entries.length >= limit + offset) break;
          } catch {
            // Skip malformed lines
          }
        }

        if (entries.length >= limit + offset) break;
      }
    } catch (error) {
      console.error('[SecureStorage] Failed to read audit logs:', error);
    }

    return entries.slice(offset, offset + limit);
  }

  /**
   * Search audit logs
   */
  async searchAuditLogs(query: string, days: number = 7): Promise<AuditLogEntry[]> {
    const allLogs = await this.getAuditLogs({ days, limit: 10000 });
    const lowerQuery = query.toLowerCase();

    return allLogs.filter(entry => {
      const searchable = JSON.stringify(entry).toLowerCase();
      return searchable.includes(lowerQuery);
    });
  }

  /**
   * Clear audit logs older than specified days
   */
  async rotateAuditLogs(maxAgeDays: number = this.MAX_AUDIT_AGE_DAYS): Promise<number> {
    await this.ensureInitialized();

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - maxAgeDays);
    let deletedCount = 0;

    try {
      const files = await fs.readdir(this.auditLogPath);

      for (const file of files) {
        if (!file.endsWith('.jsonl')) continue;

        const dateStr = file.replace('.jsonl', '');
        if (new Date(dateStr) < cutoff) {
          await fs.unlink(path.join(this.auditLogPath, file));
          deletedCount++;
        }
      }
    } catch (error) {
      console.error('[SecureStorage] Failed to rotate audit logs:', error);
    }

    return deletedCount;
  }

  /**
   * Clear all audit logs
   */
  async clearAuditLogs(): Promise<void> {
    await this.ensureInitialized();

    try {
      const files = await fs.readdir(this.auditLogPath);

      for (const file of files) {
        if (file.endsWith('.jsonl')) {
          await fs.unlink(path.join(this.auditLogPath, file));
        }
      }
    } catch (error) {
      console.error('[SecureStorage] Failed to clear audit logs:', error);
    }
  }

  // ============================================================================
  // Statistics & Maintenance
  // ============================================================================

  /**
   * Get storage statistics
   */
  async getStats(): Promise<SecureStorageStats> {
    await this.ensureInitialized();

    let totalCredentials = 0;
    let totalAuditEntries = 0;
    let storageSize = 0;
    let oldestAuditEntry: string | undefined;
    let newestAuditEntry: string | undefined;

    try {
      // Count credentials
      const storageFiles = await fs.readdir(this.storagePath);
      totalCredentials = storageFiles.filter(f => f.startsWith('cred_')).length;

      // Calculate storage size
      for (const file of storageFiles) {
        const stat = await fs.stat(path.join(this.storagePath, file));
        storageSize += stat.size;
      }

      // Count audit entries and find date range
      const auditFiles = await fs.readdir(this.auditLogPath);
      const jsonlFiles = auditFiles.filter(f => f.endsWith('.jsonl')).sort();

      if (jsonlFiles.length > 0) {
        oldestAuditEntry = jsonlFiles[0].replace('.jsonl', '');
        newestAuditEntry = jsonlFiles[jsonlFiles.length - 1].replace('.jsonl', '');

        for (const file of jsonlFiles) {
          const content = await fs.readFile(path.join(this.auditLogPath, file), 'utf-8');
          totalAuditEntries += content.trim().split('\n').filter(Boolean).length;
          
          const stat = await fs.stat(path.join(this.auditLogPath, file));
          storageSize += stat.size;
        }
      }
    } catch (error) {
      console.error('[SecureStorage] Failed to get stats:', error);
    }

    return {
      totalCredentials,
      totalAuditEntries,
      oldestAuditEntry,
      newestAuditEntry,
      storageSize,
      encryptionAvailable: this.encryptionAvailable
    };
  }

  /**
   * Export all data (for backup)
   */
  async exportData(): Promise<{
    credentials: Array<{ service: string; account: string; storedAt: string }>;
    auditLogs: AuditLogEntry[];
    exportedAt: string;
  }> {
    const credentials = await this.listCredentials();
    const auditLogs = await this.getAuditLogs({ days: 365, limit: 100000 });

    return {
      credentials,
      auditLogs,
      exportedAt: new Date().toISOString()
    };
  }

  /**
   * Clear all secure storage data
   */
  async clearAll(): Promise<void> {
    await this.ensureInitialized();

    try {
      // Clear storage
      const storageFiles = await fs.readdir(this.storagePath);
      for (const file of storageFiles) {
        await fs.unlink(path.join(this.storagePath, file));
      }

      // Clear audit logs
      await this.clearAuditLogs();

      await this.logOperation({
        id: this.generateId(),
        taskId: 'storage-clear',
        type: 'maintenance',
        action: 'clear-all',
        timestamp: new Date().toISOString(),
        success: true
      });
    } catch (error) {
      console.error('[SecureStorage] Failed to clear all data:', error);
      throw error;
    }
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private async ensureInitialized(): Promise<void> {
    if (!this.initialized) {
      await this.initialize();
    }
  }

  private hashKey(key: string): string {
    return crypto.createHash('sha256').update(key).digest('hex');
  }

  private getCredentialKey(service: string, account: string): string {
    return `cred_${this.hashKey(`${service}:${account}`)}`;
  }

  private generateId(): string {
    return `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  }

  /**
   * Check if encryption is available
   */
  isEncryptionAvailable(): boolean {
    return this.encryptionAvailable;
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

let secureStorageInstance: SecureStorageManager | null = null;

export function getSecureStorage(): SecureStorageManager {
  if (!secureStorageInstance) {
    secureStorageInstance = new SecureStorageManager();
  }
  return secureStorageInstance;
}

export async function initializeSecureStorage(): Promise<SecureStorageManager> {
  const storage = getSecureStorage();
  await storage.initialize();
  return storage;
}
