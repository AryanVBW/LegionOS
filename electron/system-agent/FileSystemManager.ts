// electron/system-agent/FileSystemManager.ts
// Safe file system operations with permission checks and protected path enforcement
// Provides controlled access to files and directories

import * as fs from 'fs/promises';
import * as fsSync from 'fs';
import * as path from 'path';
import * as os from 'os';
import * as crypto from 'crypto';
import { shell } from 'electron';
import { getPermissionManager } from './PermissionManager';
import { getSecureStorage } from './SecureStorageManager';

// ============================================================================
// Types
// ============================================================================

export interface FileInfo {
  path: string;
  name: string;
  extension: string;
  size: number;
  isDirectory: boolean;
  isFile: boolean;
  isSymlink: boolean;
  created: Date;
  modified: Date;
  accessed: Date;
  permissions: string;
  owner?: string;
  group?: string;
}

export interface DirectoryContents {
  path: string;
  files: FileInfo[];
  directories: FileInfo[];
  totalItems: number;
  totalSize: number;
}

export interface SearchOptions {
  pattern?: string;           // Glob or regex pattern
  extensions?: string[];      // File extensions to include
  excludeExtensions?: string[]; // File extensions to exclude
  excludePatterns?: string[]; // Patterns to exclude
  maxDepth?: number;          // Maximum directory depth
  includeHidden?: boolean;    // Include hidden files
  maxResults?: number;        // Maximum results to return
  minSize?: number;           // Minimum file size
  maxSize?: number;           // Maximum file size
  modifiedAfter?: Date;       // Modified after date
  modifiedBefore?: Date;      // Modified before date
  type?: 'file' | 'directory' | 'all'; // Type filter
}

export interface CopyOptions {
  overwrite?: boolean;
  preserveTimestamps?: boolean;
  filter?: (src: string) => boolean;
}

export interface WatchOptions {
  recursive?: boolean;
  persistent?: boolean;
  encoding?: BufferEncoding;
}

export type FileEventType = 'add' | 'change' | 'unlink' | 'addDir' | 'unlinkDir';

// ============================================================================
// Protected Paths
// ============================================================================

// Paths that should NEVER be modified
const PROTECTED_PATHS = [
  '/System',
  '/usr',
  '/bin',
  '/sbin',
  '/private/var',
  '/private/etc',
  '/Library/System',
  '/Library/Preferences/SystemConfiguration',
  '/cores',
  '/dev',
  '/net',
  '/home',
];

// Paths that require elevated permissions
const SENSITIVE_PATHS = [
  '/Library',
  '/Applications',
  '/Users/Shared',
  '/opt',
  '/usr/local',
];

// ============================================================================
// FileSystemManager Class
// ============================================================================

export class FileSystemManager {
  private permissionManager = getPermissionManager();
  private storage = getSecureStorage();
  private watchers: Map<string, fsSync.FSWatcher> = new Map();
  private homeDir = os.homedir();

  // ============================================================================
  // Path Validation
  // ============================================================================

  /**
   * Check if a path is protected (cannot be modified)
   */
  isProtectedPath(targetPath: string): boolean {
    const normalized = path.normalize(path.resolve(targetPath));
    return PROTECTED_PATHS.some(p => normalized === p || normalized.startsWith(p + '/'));
  }

  /**
   * Check if a path is sensitive (requires extra confirmation)
   */
  isSensitivePath(targetPath: string): boolean {
    const normalized = path.normalize(path.resolve(targetPath));
    return SENSITIVE_PATHS.some(p => normalized === p || normalized.startsWith(p + '/'));
  }

  /**
   * Validate a path for write operations
   */
  private validateWritePath(targetPath: string): void {
    const normalized = path.normalize(path.resolve(targetPath));

    if (this.isProtectedPath(normalized)) {
      throw new Error(`Cannot modify protected system path: ${normalized}`);
    }
  }

  /**
   * Expand ~ to home directory
   */
  private expandPath(inputPath: string): string {
    if (inputPath.startsWith('~')) {
      return path.join(this.homeDir, inputPath.slice(1));
    }
    return inputPath;
  }

  // ============================================================================
  // File Information
  // ============================================================================

  /**
   * Get detailed file information
   */
  async getFileInfo(filePath: string): Promise<FileInfo> {
    const expandedPath = this.expandPath(filePath);
    const stats = await fs.lstat(expandedPath);

    return {
      path: expandedPath,
      name: path.basename(expandedPath),
      extension: path.extname(expandedPath).slice(1),
      size: stats.size,
      isDirectory: stats.isDirectory(),
      isFile: stats.isFile(),
      isSymlink: stats.isSymbolicLink(),
      created: stats.birthtime,
      modified: stats.mtime,
      accessed: stats.atime,
      permissions: this.formatPermissions(stats.mode)
    };
  }

  /**
   * Check if a path exists
   */
  async exists(targetPath: string): Promise<boolean> {
    try {
      await fs.access(this.expandPath(targetPath));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Check if a path is a file
   */
  async isFile(targetPath: string): Promise<boolean> {
    try {
      const stats = await fs.stat(this.expandPath(targetPath));
      return stats.isFile();
    } catch {
      return false;
    }
  }

  /**
   * Check if a path is a directory
   */
  async isDirectory(targetPath: string): Promise<boolean> {
    try {
      const stats = await fs.stat(this.expandPath(targetPath));
      return stats.isDirectory();
    } catch {
      return false;
    }
  }

  // ============================================================================
  // Directory Operations
  // ============================================================================

  /**
   * List directory contents
   */
  async listDirectory(
    dirPath: string,
    options: { showHidden?: boolean; sortBy?: 'name' | 'size' | 'modified' } = {}
  ): Promise<DirectoryContents> {
    const expandedPath = this.expandPath(dirPath);
    const { showHidden = false, sortBy = 'name' } = options;

    // Check read permission
    const permResult = await this.permissionManager.checkAndRequest({
      category: 'file-read',
      resource: expandedPath,
      reason: `List directory: ${expandedPath}`,
      requestedBy: 'FileSystemManager'
    });

    if (!permResult.granted) {
      throw new Error(`Permission denied: ${permResult.reason}`);
    }

    const entries = await fs.readdir(expandedPath, { withFileTypes: true });
    const files: FileInfo[] = [];
    const directories: FileInfo[] = [];
    let totalSize = 0;

    for (const entry of entries) {
      if (!showHidden && entry.name.startsWith('.')) continue;

      const fullPath = path.join(expandedPath, entry.name);
      try {
        const info = await this.getFileInfo(fullPath);
        totalSize += info.size;

        if (info.isDirectory) {
          directories.push(info);
        } else {
          files.push(info);
        }
      } catch {
        // Skip files we can't access
      }
    }

    // Sort results
    const sortFn = (a: FileInfo, b: FileInfo) => {
      switch (sortBy) {
        case 'size': return b.size - a.size;
        case 'modified': return b.modified.getTime() - a.modified.getTime();
        default: return a.name.localeCompare(b.name);
      }
    };

    files.sort(sortFn);
    directories.sort(sortFn);

    return {
      path: expandedPath,
      files,
      directories,
      totalItems: files.length + directories.length,
      totalSize
    };
  }

  /**
   * Create a directory
   */
  async createDirectory(dirPath: string, options: { recursive?: boolean } = {}): Promise<boolean> {
    const expandedPath = this.expandPath(dirPath);
    this.validateWritePath(expandedPath);

    const permResult = await this.permissionManager.checkAndRequest({
      category: 'file-write',
      resource: expandedPath,
      reason: `Create directory: ${expandedPath}`,
      requestedBy: 'FileSystemManager'
    });

    if (!permResult.granted) {
      throw new Error(`Permission denied: ${permResult.reason}`);
    }

    await fs.mkdir(expandedPath, { recursive: options.recursive ?? true });

    await this.storage.logOperation({
      id: this.generateId(),
      taskId: 'fs-create-dir',
      type: 'filesystem',
      action: 'create-directory',
      timestamp: new Date().toISOString(),
      success: true,
      details: { path: expandedPath }
    });

    return true;
  }

  // ============================================================================
  // File Reading
  // ============================================================================

  /**
   * Read a file as text
   */
  async readFile(filePath: string, encoding: BufferEncoding = 'utf-8'): Promise<string> {
    const expandedPath = this.expandPath(filePath);

    const permResult = await this.permissionManager.checkAndRequest({
      category: 'file-read',
      resource: expandedPath,
      reason: `Read file: ${expandedPath}`,
      requestedBy: 'FileSystemManager'
    });

    if (!permResult.granted) {
      throw new Error(`Permission denied: ${permResult.reason}`);
    }

    return fs.readFile(expandedPath, encoding);
  }

  /**
   * Read a file as buffer
   */
  async readFileBuffer(filePath: string): Promise<Buffer> {
    const expandedPath = this.expandPath(filePath);

    const permResult = await this.permissionManager.checkAndRequest({
      category: 'file-read',
      resource: expandedPath,
      reason: `Read file: ${expandedPath}`,
      requestedBy: 'FileSystemManager'
    });

    if (!permResult.granted) {
      throw new Error(`Permission denied: ${permResult.reason}`);
    }

    return fs.readFile(expandedPath);
  }

  /**
   * Read a JSON file
   */
  async readJSON<T = unknown>(filePath: string): Promise<T> {
    const content = await this.readFile(filePath);
    return JSON.parse(content) as T;
  }

  /**
   * Read file lines
   */
  async readLines(filePath: string, options: { start?: number; end?: number } = {}): Promise<string[]> {
    const content = await this.readFile(filePath);
    const lines = content.split('\n');
    
    const { start = 0, end = lines.length } = options;
    return lines.slice(start, end);
  }

  // ============================================================================
  // File Writing
  // ============================================================================

  /**
   * Write content to a file
   */
  async writeFile(
    filePath: string,
    content: string | Buffer,
    options: { backup?: boolean; encoding?: BufferEncoding } = {}
  ): Promise<boolean> {
    const expandedPath = this.expandPath(filePath);
    this.validateWritePath(expandedPath);

    const permResult = await this.permissionManager.checkAndRequest({
      category: 'file-write',
      resource: expandedPath,
      reason: `Write file: ${expandedPath}`,
      requestedBy: 'FileSystemManager'
    });

    if (!permResult.granted) {
      throw new Error(`Permission denied: ${permResult.reason}`);
    }

    // Create backup if requested
    if (options.backup) {
      try {
        await fs.access(expandedPath);
        const backupPath = `${expandedPath}.backup.${Date.now()}`;
        await fs.copyFile(expandedPath, backupPath);
      } catch {
        // File doesn't exist, no backup needed
      }
    }

    // Ensure parent directory exists
    await fs.mkdir(path.dirname(expandedPath), { recursive: true });

    await fs.writeFile(expandedPath, content, options.encoding || 'utf-8');

    await this.storage.logOperation({
      id: this.generateId(),
      taskId: 'fs-write',
      type: 'filesystem',
      action: 'write-file',
      timestamp: new Date().toISOString(),
      success: true,
      details: { path: expandedPath, size: Buffer.byteLength(content) }
    });

    return true;
  }

  /**
   * Write JSON to a file
   */
  async writeJSON(filePath: string, data: unknown, options: { pretty?: boolean } = {}): Promise<boolean> {
    const content = options.pretty
      ? JSON.stringify(data, null, 2)
      : JSON.stringify(data);
    return this.writeFile(filePath, content);
  }

  /**
   * Append content to a file
   */
  async appendFile(filePath: string, content: string): Promise<boolean> {
    const expandedPath = this.expandPath(filePath);
    this.validateWritePath(expandedPath);

    const permResult = await this.permissionManager.checkAndRequest({
      category: 'file-write',
      resource: expandedPath,
      reason: `Append to file: ${expandedPath}`,
      requestedBy: 'FileSystemManager'
    });

    if (!permResult.granted) {
      throw new Error(`Permission denied: ${permResult.reason}`);
    }

    await fs.appendFile(expandedPath, content, 'utf-8');
    return true;
  }

  // ============================================================================
  // File Operations
  // ============================================================================

  /**
   * Copy a file or directory
   */
  async copy(source: string, destination: string, options: CopyOptions = {}): Promise<boolean> {
    const srcPath = this.expandPath(source);
    const destPath = this.expandPath(destination);
    this.validateWritePath(destPath);

    const permResult = await this.permissionManager.checkAndRequest({
      category: 'file-write',
      resource: destPath,
      reason: `Copy to: ${destPath}`,
      requestedBy: 'FileSystemManager'
    });

    if (!permResult.granted) {
      throw new Error(`Permission denied: ${permResult.reason}`);
    }

    const srcStats = await fs.stat(srcPath);

    if (srcStats.isDirectory()) {
      await this.copyDirectory(srcPath, destPath, options);
    } else {
      // Check if destination exists
      if (!options.overwrite) {
        try {
          await fs.access(destPath);
          throw new Error(`Destination already exists: ${destPath}`);
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
        }
      }

      await fs.mkdir(path.dirname(destPath), { recursive: true });
      await fs.copyFile(srcPath, destPath);

      if (options.preserveTimestamps) {
        await fs.utimes(destPath, srcStats.atime, srcStats.mtime);
      }
    }

    await this.storage.logOperation({
      id: this.generateId(),
      taskId: 'fs-copy',
      type: 'filesystem',
      action: 'copy',
      timestamp: new Date().toISOString(),
      success: true,
      details: { source: srcPath, destination: destPath }
    });

    return true;
  }

  private async copyDirectory(source: string, destination: string, options: CopyOptions): Promise<void> {
    await fs.mkdir(destination, { recursive: true });
    const entries = await fs.readdir(source, { withFileTypes: true });

    for (const entry of entries) {
      const srcPath = path.join(source, entry.name);
      const destPath = path.join(destination, entry.name);

      if (options.filter && !options.filter(srcPath)) continue;

      if (entry.isDirectory()) {
        await this.copyDirectory(srcPath, destPath, options);
      } else {
        await fs.copyFile(srcPath, destPath);
      }
    }
  }

  /**
   * Move a file or directory
   */
  async move(source: string, destination: string): Promise<boolean> {
    const srcPath = this.expandPath(source);
    const destPath = this.expandPath(destination);
    this.validateWritePath(srcPath);
    this.validateWritePath(destPath);

    const permResult = await this.permissionManager.checkAndRequest({
      category: 'file-write',
      resource: srcPath,
      reason: `Move: ${srcPath} to ${destPath}`,
      requestedBy: 'FileSystemManager'
    });

    if (!permResult.granted) {
      throw new Error(`Permission denied: ${permResult.reason}`);
    }

    await fs.mkdir(path.dirname(destPath), { recursive: true });
    await fs.rename(srcPath, destPath);

    await this.storage.logOperation({
      id: this.generateId(),
      taskId: 'fs-move',
      type: 'filesystem',
      action: 'move',
      timestamp: new Date().toISOString(),
      success: true,
      details: { source: srcPath, destination: destPath }
    });

    return true;
  }

  /**
   * Delete a file
   */
  async deleteFile(filePath: string, options: { trash?: boolean } = {}): Promise<boolean> {
    const expandedPath = this.expandPath(filePath);
    this.validateWritePath(expandedPath);

    const permResult = await this.permissionManager.checkAndRequest({
      category: 'file-delete',
      resource: expandedPath,
      reason: `Delete file: ${expandedPath}`,
      requestedBy: 'FileSystemManager'
    });

    if (!permResult.granted) {
      throw new Error(`Permission denied: ${permResult.reason}`);
    }

    if (options.trash) {
      await shell.trashItem(expandedPath);
    } else {
      await fs.unlink(expandedPath);
    }

    await this.storage.logOperation({
      id: this.generateId(),
      taskId: 'fs-delete',
      type: 'filesystem',
      action: 'delete-file',
      timestamp: new Date().toISOString(),
      success: true,
      details: { path: expandedPath, trash: options.trash }
    });

    return true;
  }

  /**
   * Delete a directory
   */
  async deleteDirectory(
    dirPath: string,
    options: { recursive?: boolean; trash?: boolean } = {}
  ): Promise<boolean> {
    const expandedPath = this.expandPath(dirPath);
    this.validateWritePath(expandedPath);

    const permResult = await this.permissionManager.checkAndRequest({
      category: 'file-delete',
      resource: expandedPath,
      reason: `Delete directory: ${expandedPath}`,
      requestedBy: 'FileSystemManager'
    });

    if (!permResult.granted) {
      throw new Error(`Permission denied: ${permResult.reason}`);
    }

    if (options.trash) {
      await shell.trashItem(expandedPath);
    } else {
      await fs.rm(expandedPath, { recursive: options.recursive ?? false });
    }

    await this.storage.logOperation({
      id: this.generateId(),
      taskId: 'fs-delete-dir',
      type: 'filesystem',
      action: 'delete-directory',
      timestamp: new Date().toISOString(),
      success: true,
      details: { path: expandedPath, recursive: options.recursive, trash: options.trash }
    });

    return true;
  }

  // ============================================================================
  // File Search
  // ============================================================================

  /**
   * Search for files
   */
  async search(rootPath: string, options: SearchOptions = {}): Promise<string[]> {
    const expandedRoot = this.expandPath(rootPath);
    const results: string[] = [];
    const maxResults = options.maxResults ?? 1000;

    const permResult = await this.permissionManager.checkAndRequest({
      category: 'file-read',
      resource: expandedRoot,
      reason: `Search in: ${expandedRoot}`,
      requestedBy: 'FileSystemManager'
    });

    if (!permResult.granted) {
      throw new Error(`Permission denied: ${permResult.reason}`);
    }

    await this.searchRecursive(expandedRoot, options, results, 0, maxResults);
    return results;
  }

  private async searchRecursive(
    currentPath: string,
    options: SearchOptions,
    results: string[],
    depth: number,
    maxResults: number
  ): Promise<void> {
    if (results.length >= maxResults) return;
    if (options.maxDepth !== undefined && depth > options.maxDepth) return;

    try {
      const entries = await fs.readdir(currentPath, { withFileTypes: true });

      for (const entry of entries) {
        if (results.length >= maxResults) break;
        if (!options.includeHidden && entry.name.startsWith('.')) continue;

        const fullPath = path.join(currentPath, entry.name);

        // Check exclude patterns
        if (options.excludePatterns?.some(p => this.matchPattern(entry.name, p))) {
          continue;
        }

        const isDir = entry.isDirectory();
        const isFile = entry.isFile();

        // Type filter
        if (options.type === 'file' && !isFile) {
          if (isDir) await this.searchRecursive(fullPath, options, results, depth + 1, maxResults);
          continue;
        }
        if (options.type === 'directory' && !isDir) continue;

        // Pattern match
        if (options.pattern && !this.matchPattern(entry.name, options.pattern)) {
          if (isDir) await this.searchRecursive(fullPath, options, results, depth + 1, maxResults);
          continue;
        }

        // Extension filter
        if (options.extensions && options.extensions.length > 0) {
          const ext = path.extname(entry.name).slice(1).toLowerCase();
          if (!options.extensions.includes(ext)) {
            if (isDir) await this.searchRecursive(fullPath, options, results, depth + 1, maxResults);
            continue;
          }
        }

        // Exclude extension filter
        if (options.excludeExtensions && options.excludeExtensions.length > 0) {
          const ext = path.extname(entry.name).slice(1).toLowerCase();
          if (options.excludeExtensions.includes(ext)) {
            if (isDir) await this.searchRecursive(fullPath, options, results, depth + 1, maxResults);
            continue;
          }
        }

        // Size and date filters (for files only)
        if (isFile) {
          try {
            const stats = await fs.stat(fullPath);

            if (options.minSize !== undefined && stats.size < options.minSize) continue;
            if (options.maxSize !== undefined && stats.size > options.maxSize) continue;
            if (options.modifiedAfter && stats.mtime < options.modifiedAfter) continue;
            if (options.modifiedBefore && stats.mtime > options.modifiedBefore) continue;
          } catch {
            continue;
          }
        }

        results.push(fullPath);

        if (isDir) {
          await this.searchRecursive(fullPath, options, results, depth + 1, maxResults);
        }
      }
    } catch {
      // Skip directories we can't access
    }
  }

  private matchPattern(name: string, pattern: string): boolean {
    // Simple glob-like pattern matching
    const regexPattern = pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');
    return new RegExp(`^${regexPattern}$`, 'i').test(name);
  }

  // ============================================================================
  // File Hashing
  // ============================================================================

  /**
   * Calculate file hash
   */
  async getFileHash(filePath: string, algorithm: 'md5' | 'sha1' | 'sha256' = 'sha256'): Promise<string> {
    const expandedPath = this.expandPath(filePath);

    const permResult = await this.permissionManager.checkAndRequest({
      category: 'file-read',
      resource: expandedPath,
      reason: `Calculate hash: ${expandedPath}`,
      requestedBy: 'FileSystemManager'
    });

    if (!permResult.granted) {
      throw new Error(`Permission denied: ${permResult.reason}`);
    }

    return new Promise((resolve, reject) => {
      const hash = crypto.createHash(algorithm);
      const stream = fsSync.createReadStream(expandedPath);

      stream.on('data', (data) => hash.update(data));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', reject);
    });
  }

  // ============================================================================
  // File Watching
  // ============================================================================

  /**
   * Watch a path for changes
   */
  watch(
    targetPath: string,
    callback: (event: FileEventType, filename: string) => void,
    options: WatchOptions = {}
  ): string {
    const expandedPath = this.expandPath(targetPath);
    const watchId = this.generateId();

    const watcher = fsSync.watch(
      expandedPath,
      { recursive: options.recursive ?? true, persistent: options.persistent ?? true },
      (eventType, filename) => {
        if (filename) {
          const fullPath = path.join(expandedPath, filename);
          const event: FileEventType = eventType === 'rename' ? 'add' : 'change';
          callback(event, fullPath);
        }
      }
    );

    this.watchers.set(watchId, watcher);
    return watchId;
  }

  /**
   * Stop watching a path
   */
  unwatch(watchId: string): boolean {
    const watcher = this.watchers.get(watchId);
    if (watcher) {
      watcher.close();
      this.watchers.delete(watchId);
      return true;
    }
    return false;
  }

  /**
   * Stop all watchers
   */
  unwatchAll(): void {
    for (const watcher of this.watchers.values()) {
      watcher.close();
    }
    this.watchers.clear();
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  /**
   * Get directory size
   */
  async getDirectorySize(dirPath: string): Promise<number> {
    const expandedPath = this.expandPath(dirPath);
    let totalSize = 0;

    const calculateSize = async (currentPath: string): Promise<void> => {
      const entries = await fs.readdir(currentPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(currentPath, entry.name);
        try {
          if (entry.isDirectory()) {
            await calculateSize(fullPath);
          } else {
            const stats = await fs.stat(fullPath);
            totalSize += stats.size;
          }
        } catch {
          // Skip files we can't access
        }
      }
    };

    await calculateSize(expandedPath);
    return totalSize;
  }

  /**
   * Get available disk space
   */
  async getDiskSpace(targetPath: string = '/'): Promise<{ total: number; free: number; used: number }> {
    const { exec } = await import('child_process');
    const { promisify } = await import('util');
    const execAsync = promisify(exec);

    const { stdout } = await execAsync(`df -k "${this.expandPath(targetPath)}"`);
    const lines = stdout.trim().split('\n');
    const parts = lines[1].split(/\s+/);

    const total = parseInt(parts[1], 10) * 1024;
    const used = parseInt(parts[2], 10) * 1024;
    const free = parseInt(parts[3], 10) * 1024;

    return { total, free, used };
  }

  /**
   * Create a temporary file
   */
  async createTempFile(prefix: string = 'nexus', extension: string = ''): Promise<string> {
    const tempDir = os.tmpdir();
    const filename = `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${extension ? '.' + extension : ''}`;
    const tempPath = path.join(tempDir, filename);
    await fs.writeFile(tempPath, '');
    return tempPath;
  }

  /**
   * Create a temporary directory
   */
  async createTempDirectory(prefix: string = 'nexus'): Promise<string> {
    const tempDir = os.tmpdir();
    const dirname = `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const tempPath = path.join(tempDir, dirname);
    await fs.mkdir(tempPath, { recursive: true });
    return tempPath;
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  private formatPermissions(mode: number): string {
    return (mode & 0o777).toString(8).padStart(3, '0');
  }

  private generateId(): string {
    return `fs_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

let fileSystemManagerInstance: FileSystemManager | null = null;

export function getFileSystemManager(): FileSystemManager {
  if (!fileSystemManagerInstance) {
    fileSystemManagerInstance = new FileSystemManager();
  }
  return fileSystemManagerInstance;
}
