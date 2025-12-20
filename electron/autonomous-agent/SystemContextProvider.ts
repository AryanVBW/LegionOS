// electron/autonomous-agent/SystemContextProvider.ts
// Deep System Awareness Module - Provides comprehensive system context
// Inspired by how Gemini CLI and Cursor understand the user's environment

import { exec, execSync } from 'child_process';
import { promisify } from 'util';
import * as os from 'os';
import * as fs from 'fs';
import * as path from 'path';
import { EventEmitter } from 'events';
import {
  SystemSnapshot,
  ProcessInfo,
  AppInfo,
  ToolInfo,
  GitStatus,
  WindowInfo,
} from './types';

const execAsync = promisify(exec);

// ============================================================================
// SystemContextProvider Class
// ============================================================================

export class SystemContextProvider extends EventEmitter {
  private cachedSnapshot: SystemSnapshot | null = null;
  private cacheTimestamp: number = 0;
  private readonly CACHE_TTL = 5000; // 5 seconds cache
  private isRefreshing: boolean = false;
  private refreshPromise: Promise<SystemSnapshot> | null = null;

  constructor() {
    super();
  }

  // ============================================================================
  // Main Context Methods
  // ============================================================================

  /**
   * Get a comprehensive system snapshot
   */
  async getSystemSnapshot(forceRefresh: boolean = false): Promise<SystemSnapshot> {
    // Return cached if valid
    if (!forceRefresh && this.cachedSnapshot && (Date.now() - this.cacheTimestamp) < this.CACHE_TTL) {
      return this.cachedSnapshot;
    }

    // If already refreshing, wait for that
    if (this.isRefreshing && this.refreshPromise) {
      return this.refreshPromise;
    }

    this.isRefreshing = true;
    this.refreshPromise = this.buildSnapshot();

    try {
      this.cachedSnapshot = await this.refreshPromise;
      this.cacheTimestamp = Date.now();
      this.emit('snapshot-updated', this.cachedSnapshot);
      return this.cachedSnapshot;
    } finally {
      this.isRefreshing = false;
      this.refreshPromise = null;
    }
  }

  /**
   * Get a quick summary for AI context (lighter weight)
   */
  async getQuickContext(): Promise<string> {
    const snapshot = await this.getSystemSnapshot();
    
    return `## System Context
- **OS**: ${snapshot.os.platform} ${snapshot.os.version} (${snapshot.os.arch})
- **User**: ${snapshot.os.username}@${snapshot.os.hostname}
- **Shell**: ${snapshot.environment.shell}
- **Working Dir**: ${snapshot.workingDirectory}
- **Memory**: ${this.formatBytes(snapshot.memory.used)} / ${this.formatBytes(snapshot.memory.total)} (${snapshot.memory.percentUsed.toFixed(1)}%)
- **Disk**: ${this.formatBytes(snapshot.disk[0]?.free || 0)} free
- **Network**: ${snapshot.network.connected ? `Connected (${snapshot.network.type})` : 'Disconnected'}
${snapshot.gitStatus?.isRepo ? `- **Git**: ${snapshot.gitStatus.branch} (${snapshot.gitStatus.modified || 0} modified, ${snapshot.gitStatus.untracked || 0} untracked)` : ''}

### Running Apps (${snapshot.activeApps.filter(a => a.isRunning).length})
${snapshot.activeApps.filter(a => a.isRunning).slice(0, 10).map(a => `- ${a.name}${a.isFrontmost ? ' (active)' : ''}`).join('\n')}

### Available Tools
${snapshot.availableTools.filter(t => t.available).slice(0, 20).map(t => `- ${t.name}${t.version ? ` (${t.version})` : ''}`).join('\n')}
`;
  }

  /**
   * Get context relevant to a specific task
   */
  async getTaskRelevantContext(taskDescription: string): Promise<Record<string, unknown>> {
    const snapshot = await this.getSystemSnapshot();
    const context: Record<string, unknown> = {
      os: snapshot.os,
      workingDirectory: snapshot.workingDirectory,
    };

    const lowerTask = taskDescription.toLowerCase();

    // Add relevant context based on task keywords
    if (lowerTask.includes('git') || lowerTask.includes('commit') || lowerTask.includes('branch')) {
      context.gitStatus = snapshot.gitStatus;
    }

    if (lowerTask.includes('memory') || lowerTask.includes('ram') || lowerTask.includes('performance')) {
      context.memory = snapshot.memory;
      context.cpu = snapshot.cpu;
    }

    if (lowerTask.includes('disk') || lowerTask.includes('storage') || lowerTask.includes('space')) {
      context.disk = snapshot.disk;
    }

    if (lowerTask.includes('network') || lowerTask.includes('internet') || lowerTask.includes('wifi')) {
      context.network = snapshot.network;
    }

    if (lowerTask.includes('process') || lowerTask.includes('running') || lowerTask.includes('kill')) {
      context.processes = snapshot.processes.slice(0, 20);
    }

    if (lowerTask.includes('app') || lowerTask.includes('application') || lowerTask.includes('open')) {
      context.activeApps = snapshot.activeApps;
    }

    if (lowerTask.includes('install') || lowerTask.includes('brew') || lowerTask.includes('npm')) {
      context.availableTools = snapshot.availableTools;
      context.environment = snapshot.environment;
    }

    return context;
  }

  // ============================================================================
  // Snapshot Building
  // ============================================================================

  private async buildSnapshot(): Promise<SystemSnapshot> {
    const startTime = Date.now();

    // Gather all information in parallel
    const [
      cpuInfo,
      memoryInfo,
      diskInfo,
      batteryInfo,
      networkInfo,
      osInfo,
      processes,
      activeApps,
      environment,
      availableTools,
      gitStatus,
    ] = await Promise.all([
      this.getCPUInfo(),
      this.getMemoryInfo(),
      this.getDiskInfo(),
      this.getBatteryInfo(),
      this.getNetworkInfo(),
      this.getOSInfo(),
      this.getProcesses(),
      this.getActiveApps(),
      this.getEnvironment(),
      this.getAvailableTools(),
      this.getGitStatus(process.cwd()),
    ]);

    return {
      timestamp: Date.now(),
      cpu: cpuInfo,
      memory: memoryInfo,
      disk: diskInfo,
      battery: batteryInfo,
      network: networkInfo,
      os: osInfo,
      processes,
      activeApps,
      environment,
      availableTools,
      workingDirectory: process.cwd(),
      gitStatus,
    };
  }

  // ============================================================================
  // CPU Information
  // ============================================================================

  private async getCPUInfo(): Promise<SystemSnapshot['cpu']> {
    const cpus = os.cpus();
    let usage = 0;

    try {
      if (process.platform === 'darwin') {
        const { stdout } = await execAsync("top -l 1 -n 0 | grep 'CPU usage'", { timeout: 5000 });
        const match = stdout.match(/(\d+\.\d+)%\s+user/);
        if (match) {
          usage = parseFloat(match[1]);
        }
      }
    } catch {
      // Fallback: calculate from os.cpus()
      const totalIdle = cpus.reduce((acc, cpu) => acc + cpu.times.idle, 0);
      const totalTick = cpus.reduce((acc, cpu) => 
        acc + cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.idle + cpu.times.irq, 0);
      usage = 100 - (totalIdle / totalTick * 100);
    }

    return {
      model: cpus[0]?.model || 'Unknown',
      cores: cpus.length,
      usage: Math.round(usage * 10) / 10,
    };
  }

  // ============================================================================
  // Memory Information
  // ============================================================================

  private getMemoryInfo(): SystemSnapshot['memory'] {
    const total = os.totalmem();
    const free = os.freemem();
    const used = total - free;

    return {
      total,
      used,
      free,
      percentUsed: Math.round((used / total) * 1000) / 10,
    };
  }

  // ============================================================================
  // Disk Information
  // ============================================================================

  private async getDiskInfo(): Promise<SystemSnapshot['disk']> {
    const disks: SystemSnapshot['disk'] = [];

    try {
      if (process.platform === 'darwin' || process.platform === 'linux') {
        const { stdout } = await execAsync('df -k / 2>/dev/null', { timeout: 5000 });
        const lines = stdout.trim().split('\n');
        if (lines.length > 1) {
          const parts = lines[1].split(/\s+/);
          if (parts.length >= 6) {
            const total = parseInt(parts[1]) * 1024;
            const used = parseInt(parts[2]) * 1024;
            const free = parseInt(parts[3]) * 1024;
            disks.push({
              total,
              used,
              free,
              percentUsed: Math.round((used / total) * 1000) / 10,
              mountPoint: parts[5] || '/',
            });
          }
        }
      }
    } catch {
      // Fallback
      disks.push({
        total: 0,
        used: 0,
        free: 0,
        percentUsed: 0,
        mountPoint: '/',
      });
    }

    return disks;
  }

  // ============================================================================
  // Battery Information
  // ============================================================================

  private async getBatteryInfo(): Promise<SystemSnapshot['battery'] | undefined> {
    if (process.platform !== 'darwin') return undefined;

    try {
      const { stdout } = await execAsync('pmset -g batt', { timeout: 5000 });
      const levelMatch = stdout.match(/(\d+)%/);
      const chargingMatch = stdout.match(/AC Power|charging|charged/i);
      
      if (levelMatch) {
        return {
          level: parseInt(levelMatch[1]),
          charging: !!chargingMatch,
        };
      }
    } catch {
      // No battery or error
    }

    return undefined;
  }

  // ============================================================================
  // Network Information
  // ============================================================================

  private async getNetworkInfo(): Promise<SystemSnapshot['network']> {
    const info: SystemSnapshot['network'] = {
      connected: false,
      type: 'unknown',
    };

    try {
      // Check connectivity
      const interfaces = os.networkInterfaces();
      for (const [name, addrs] of Object.entries(interfaces)) {
        if (!addrs) continue;
        for (const addr of addrs) {
          if (addr.family === 'IPv4' && !addr.internal) {
            info.connected = true;
            info.localIP = addr.address;
            
            if (name.includes('en0') || name.includes('Wi-Fi') || name.includes('wlan')) {
              info.type = 'wifi';
            } else if (name.includes('en') || name.includes('eth')) {
              info.type = 'ethernet';
            }
            break;
          }
        }
        if (info.connected) break;
      }

      // Get WiFi SSID on macOS
      if (process.platform === 'darwin' && info.type === 'wifi') {
        try {
          const { stdout } = await execAsync(
            '/System/Library/PrivateFrameworks/Apple80211.framework/Versions/Current/Resources/airport -I | grep " SSID"',
            { timeout: 3000 }
          );
          const match = stdout.match(/SSID:\s*(.+)/);
          if (match) {
            info.ssid = match[1].trim();
          }
        } catch {
          // Ignore
        }
      }

      // Get public IP (with timeout)
      if (info.connected) {
        try {
          const { stdout } = await execAsync('curl -s --max-time 2 ifconfig.me', { timeout: 3000 });
          info.publicIP = stdout.trim();
        } catch {
          // Ignore
        }
      }
    } catch {
      // Network info unavailable
    }

    return info;
  }

  // ============================================================================
  // OS Information
  // ============================================================================

  private async getOSInfo(): Promise<SystemSnapshot['os']> {
    const info: SystemSnapshot['os'] = {
      platform: os.platform(),
      version: os.release(),
      arch: os.arch(),
      hostname: os.hostname(),
      username: os.userInfo().username,
      uptime: os.uptime(),
    };

    if (process.platform === 'darwin') {
      try {
        const { stdout: version } = await execAsync('sw_vers -productVersion', { timeout: 3000 });
        const { stdout: build } = await execAsync('sw_vers -buildVersion', { timeout: 3000 });
        info.version = version.trim();
        info.build = build.trim();
      } catch {
        // Use default
      }
    }

    return info;
  }

  // ============================================================================
  // Process Information
  // ============================================================================

  private async getProcesses(): Promise<ProcessInfo[]> {
    const processes: ProcessInfo[] = [];

    try {
      if (process.platform === 'darwin' || process.platform === 'linux') {
        const { stdout } = await execAsync(
          'ps aux --sort=-%cpu 2>/dev/null | head -21 || ps aux | head -21',
          { timeout: 5000 }
        );
        
        const lines = stdout.trim().split('\n').slice(1); // Skip header
        for (const line of lines) {
          const parts = line.split(/\s+/);
          if (parts.length >= 11) {
            processes.push({
              user: parts[0],
              pid: parseInt(parts[1]),
              cpu: parseFloat(parts[2]),
              memory: parseFloat(parts[3]),
              name: parts[10],
              command: parts.slice(10).join(' '),
            });
          }
        }
      }
    } catch {
      // Process list unavailable
    }

    return processes;
  }

  // ============================================================================
  // Active Applications
  // ============================================================================

  private async getActiveApps(): Promise<AppInfo[]> {
    const apps: AppInfo[] = [];

    if (process.platform === 'darwin') {
      try {
        const script = `
          const se = Application('System Events');
          const procs = se.processes.whose({backgroundOnly: false})();
          return JSON.stringify(procs.map(p => ({
            name: p.name(),
            bundleId: p.bundleIdentifier() || '',
            path: p.file() ? p.file().posixPath() : '',
            isRunning: true,
            isFrontmost: p.frontmost(),
            pid: p.unixId()
          })));
        `;
        
        const { stdout } = await execAsync(`osascript -l JavaScript -e '${script}'`, { timeout: 5000 });
        const parsed = JSON.parse(stdout);
        apps.push(...parsed);
      } catch {
        // Fallback: use ps
        try {
          const { stdout } = await execAsync(
            "ps aux | grep -E '/Applications/.*\\.app' | grep -v grep | awk '{print $11}'",
            { timeout: 3000 }
          );
          const appPaths = stdout.trim().split('\n').filter(Boolean);
          for (const appPath of appPaths) {
            const name = path.basename(appPath).replace('.app', '');
            apps.push({
              name,
              path: appPath,
              isRunning: true,
              isFrontmost: false,
            });
          }
        } catch {
          // Ignore
        }
      }
    }

    return apps;
  }

  // ============================================================================
  // Environment Information
  // ============================================================================

  private async getEnvironment(): Promise<SystemSnapshot['environment']> {
    const importantVars: Record<string, string> = {};
    const varNames = [
      'PATH', 'HOME', 'USER', 'SHELL', 'TERM', 'EDITOR', 'VISUAL',
      'LANG', 'LC_ALL', 'NODE_ENV', 'GOPATH', 'JAVA_HOME', 'PYTHONPATH',
      'NVM_DIR', 'HOMEBREW_PREFIX', 'CARGO_HOME', 'RUSTUP_HOME',
    ];

    for (const name of varNames) {
      if (process.env[name]) {
        importantVars[name] = process.env[name]!;
      }
    }

    return {
      shell: process.env.SHELL || '/bin/zsh',
      terminal: process.env.TERM_PROGRAM,
      editor: process.env.EDITOR || process.env.VISUAL,
      pathDirs: (process.env.PATH || '').split(':').filter(Boolean),
      importantVars,
    };
  }

  // ============================================================================
  // Available Tools Detection
  // ============================================================================

  private async getAvailableTools(): Promise<ToolInfo[]> {
    const tools: ToolInfo[] = [];
    
    const toolsToCheck = [
      // Package managers
      { name: 'brew', cmd: 'brew', versionFlag: '--version' },
      { name: 'npm', cmd: 'npm', versionFlag: '--version' },
      { name: 'yarn', cmd: 'yarn', versionFlag: '--version' },
      { name: 'pnpm', cmd: 'pnpm', versionFlag: '--version' },
      { name: 'pip', cmd: 'pip3', versionFlag: '--version' },
      { name: 'cargo', cmd: 'cargo', versionFlag: '--version' },
      
      // Version control
      { name: 'git', cmd: 'git', versionFlag: '--version' },
      { name: 'gh', cmd: 'gh', versionFlag: '--version' },
      
      // Languages
      { name: 'node', cmd: 'node', versionFlag: '--version' },
      { name: 'python', cmd: 'python3', versionFlag: '--version' },
      { name: 'ruby', cmd: 'ruby', versionFlag: '--version' },
      { name: 'go', cmd: 'go', versionFlag: 'version' },
      { name: 'rust', cmd: 'rustc', versionFlag: '--version' },
      { name: 'java', cmd: 'java', versionFlag: '-version' },
      
      // Build tools
      { name: 'make', cmd: 'make', versionFlag: '--version' },
      { name: 'cmake', cmd: 'cmake', versionFlag: '--version' },
      
      // Containers
      { name: 'docker', cmd: 'docker', versionFlag: '--version' },
      { name: 'kubectl', cmd: 'kubectl', versionFlag: 'version --client' },
      
      // Utilities
      { name: 'curl', cmd: 'curl', versionFlag: '--version' },
      { name: 'wget', cmd: 'wget', versionFlag: '--version' },
      { name: 'jq', cmd: 'jq', versionFlag: '--version' },
      { name: 'ripgrep', cmd: 'rg', versionFlag: '--version' },
      { name: 'fd', cmd: 'fd', versionFlag: '--version' },
      { name: 'fzf', cmd: 'fzf', versionFlag: '--version' },
      
      // Cloud
      { name: 'aws', cmd: 'aws', versionFlag: '--version' },
      { name: 'gcloud', cmd: 'gcloud', versionFlag: '--version' },
      { name: 'vercel', cmd: 'vercel', versionFlag: '--version' },
    ];

    // Check tools in parallel batches
    const batchSize = 10;
    for (let i = 0; i < toolsToCheck.length; i += batchSize) {
      const batch = toolsToCheck.slice(i, i + batchSize);
      const results = await Promise.all(
        batch.map(async (tool) => {
          try {
            const { stdout, stderr } = await execAsync(`${tool.cmd} ${tool.versionFlag} 2>&1`, { timeout: 3000 });
            const output = stdout || stderr;
            const versionMatch = output.match(/(\d+\.\d+(?:\.\d+)?)/);
            return {
              name: tool.name,
              type: 'cli' as const,
              available: true,
              version: versionMatch ? versionMatch[1] : undefined,
            };
          } catch {
            return {
              name: tool.name,
              type: 'cli' as const,
              available: false,
            };
          }
        })
      );
      tools.push(...results);
    }

    return tools;
  }

  // ============================================================================
  // Git Status
  // ============================================================================

  async getGitStatus(directory: string): Promise<GitStatus | undefined> {
    try {
      // Check if it's a git repo
      await execAsync('git rev-parse --git-dir', { cwd: directory, timeout: 3000 });
      
      const status: GitStatus = { isRepo: true };

      // Get branch
      try {
        const { stdout: branch } = await execAsync('git branch --show-current', { cwd: directory, timeout: 3000 });
        status.branch = branch.trim();
      } catch {
        // Detached HEAD or other state
      }

      // Get status counts
      try {
        const { stdout } = await execAsync('git status --porcelain', { cwd: directory, timeout: 3000 });
        const lines = stdout.trim().split('\n').filter(Boolean);
        status.staged = lines.filter(l => l[0] !== ' ' && l[0] !== '?').length;
        status.modified = lines.filter(l => l[1] === 'M').length;
        status.untracked = lines.filter(l => l.startsWith('??')).length;
        status.hasConflicts = lines.some(l => l.startsWith('UU') || l.startsWith('AA'));
      } catch {
        // Ignore
      }

      // Get ahead/behind
      try {
        const { stdout } = await execAsync('git rev-list --left-right --count HEAD...@{upstream} 2>/dev/null', {
          cwd: directory,
          timeout: 3000,
        });
        const [ahead, behind] = stdout.trim().split(/\s+/).map(Number);
        status.ahead = ahead || 0;
        status.behind = behind || 0;
      } catch {
        // No upstream or error
      }

      // Get remote URL
      try {
        const { stdout } = await execAsync('git remote get-url origin 2>/dev/null', { cwd: directory, timeout: 3000 });
        status.remoteUrl = stdout.trim();
      } catch {
        // No remote
      }

      return status;
    } catch {
      return { isRepo: false };
    }
  }

  // ============================================================================
  // Real-time Monitoring
  // ============================================================================

  /**
   * Watch for system changes and emit events
   */
  startMonitoring(intervalMs: number = 10000): void {
    setInterval(async () => {
      try {
        const snapshot = await this.getSystemSnapshot(true);
        this.emit('system-update', snapshot);
      } catch (error) {
        this.emit('monitor-error', error);
      }
    }, intervalMs);
  }

  /**
   * Watch a specific directory for changes
   */
  watchDirectory(directory: string, callback: (event: string, filename: string | null) => void): fs.FSWatcher {
    return fs.watch(directory, { recursive: true }, callback);
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
  }

  /**
   * Check if a command is available
   */
  async isCommandAvailable(command: string): Promise<boolean> {
    try {
      await execAsync(`which ${command}`, { timeout: 3000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get the path of a command
   */
  async getCommandPath(command: string): Promise<string | null> {
    try {
      const { stdout } = await execAsync(`which ${command}`, { timeout: 3000 });
      return stdout.trim() || null;
    } catch {
      return null;
    }
  }

  /**
   * Get file info
   */
  async getFileInfo(filePath: string): Promise<{
    exists: boolean;
    isFile: boolean;
    isDirectory: boolean;
    size: number;
    modified: Date;
    permissions: string;
  } | null> {
    try {
      const stats = await fs.promises.stat(filePath);
      return {
        exists: true,
        isFile: stats.isFile(),
        isDirectory: stats.isDirectory(),
        size: stats.size,
        modified: stats.mtime,
        permissions: (stats.mode & 0o777).toString(8),
      };
    } catch {
      return null;
    }
  }

  /**
   * Search for files matching a pattern
   */
  async findFiles(directory: string, pattern: string, maxResults: number = 100): Promise<string[]> {
    try {
      const { stdout } = await execAsync(
        `find "${directory}" -name "${pattern}" -type f 2>/dev/null | head -${maxResults}`,
        { timeout: 10000 }
      );
      return stdout.trim().split('\n').filter(Boolean);
    } catch {
      return [];
    }
  }

  /**
   * Get directory contents
   */
  async listDirectory(directory: string): Promise<{
    name: string;
    type: 'file' | 'directory' | 'symlink';
    size: number;
  }[]> {
    try {
      const entries = await fs.promises.readdir(directory, { withFileTypes: true });
      const results = [];
      
      for (const entry of entries) {
        const fullPath = path.join(directory, entry.name);
        let size = 0;
        
        try {
          const stats = await fs.promises.stat(fullPath);
          size = stats.size;
        } catch {
          // Ignore
        }

        results.push({
          name: entry.name,
          type: entry.isDirectory() ? 'directory' as const : 
                entry.isSymbolicLink() ? 'symlink' as const : 'file' as const,
          size,
        });
      }

      return results;
    } catch {
      return [];
    }
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

let systemContextProviderInstance: SystemContextProvider | null = null;

export function getSystemContextProvider(): SystemContextProvider {
  if (!systemContextProviderInstance) {
    systemContextProviderInstance = new SystemContextProvider();
  }
  return systemContextProviderInstance;
}
