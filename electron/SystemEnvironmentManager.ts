// electron/SystemEnvironmentManager.ts
// Comprehensive macOS System Environment Detection and CLI Integration Manager
// Detects, verifies, and caches all CLI tools, package managers, and system capabilities

import { exec, execSync, spawn } from 'child_process';
import { promisify } from 'util';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';
import { EventEmitter } from 'events';
import { getStore, StoredSystemEnvironment } from './store';

const execAsync = promisify(exec);

// Control logging - silent mode for background operations
const LOG_ENABLED = process.type === 'browser';
const SILENT_MODE = true; // Set to false for debugging

// ============================================================================
// Type Definitions
// ============================================================================

export interface CLITool {
  name: string;
  command: string;
  version: string | null;
  path: string | null;
  available: boolean;
  category: CLIToolCategory;
  description: string;
  installCommand?: string;
  lastChecked: number;
}

export type CLIToolCategory = 
  | 'package_manager'
  | 'shell'
  | 'version_control'
  | 'language_runtime'
  | 'build_tool'
  | 'container'
  | 'database'
  | 'network'
  | 'system'
  | 'editor'
  | 'cloud'
  | 'utility';

export interface ShellInfo {
  name: string;
  path: string;
  version: string | null;
  isDefault: boolean;
  isAvailable: boolean;
  configFiles: string[];
}

export interface PackageManagerInfo {
  name: string;
  available: boolean;
  version: string | null;
  path: string | null;
  packages?: number;
  lastUpdated?: number;
}

export interface SystemEnvironment {
  // System Info
  platform: string;
  arch: string;
  hostname: string;
  username: string;
  homeDir: string;
  tempDir: string;
  shell: string;
  termProgram: string | null;
  
  // Hardware
  cpuModel: string;
  cpuCores: number;
  totalMemoryGB: number;
  freeMemoryGB: number;
  
  // macOS Specific
  macOSVersion: string | null;
  macOSBuild: string | null;
  xcodeCLTInstalled: boolean;
  rosettaInstalled: boolean;
  sipEnabled: boolean | null;
  
  // Environment
  pathDirs: string[];
  envVars: Record<string, string>;
  
  // Shells
  shells: ShellInfo[];
  defaultShell: string;
  
  // Package Managers
  packageManagers: PackageManagerInfo[];
  
  // CLI Tools
  cliTools: CLITool[];
  
  // Detailed tool categorization
  availableTools: CLITool[];
  unavailableTools: CLITool[];
  essentialTools: CLITool[];
  missingEssentialTools: CLITool[];
  
  // Statistics
  stats: {
    totalTools: number;
    availableCount: number;
    unavailableCount: number;
    essentialCount: number;
    missingEssentialCount: number;
    packageManagerCount: number;
    shellCount: number;
    scanDurationMs: number;
  };
  
  // Timestamps
  lastFullScan: number;
  lastQuickCheck: number;
  scanStatus: 'idle' | 'scanning' | 'completed' | 'error';
  scanError?: string;
}

// ============================================================================
// CLI Tool Definitions for Detection
// ============================================================================

const CLI_TOOL_DEFINITIONS: Array<{
  name: string;
  command: string;
  versionFlag: string;
  category: CLIToolCategory;
  description: string;
  installCommand?: string;
}> = [
  // Package Managers
  { name: 'Homebrew', command: 'brew', versionFlag: '--version', category: 'package_manager', description: 'macOS package manager', installCommand: '/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"' },
  { name: 'MacPorts', command: 'port', versionFlag: 'version', category: 'package_manager', description: 'macOS package manager' },
  { name: 'npm', command: 'npm', versionFlag: '--version', category: 'package_manager', description: 'Node.js package manager' },
  { name: 'yarn', command: 'yarn', versionFlag: '--version', category: 'package_manager', description: 'Fast Node.js package manager' },
  { name: 'pnpm', command: 'pnpm', versionFlag: '--version', category: 'package_manager', description: 'Efficient Node.js package manager' },
  { name: 'pip', command: 'pip3', versionFlag: '--version', category: 'package_manager', description: 'Python package manager' },
  { name: 'pipx', command: 'pipx', versionFlag: '--version', category: 'package_manager', description: 'Python app installer' },
  { name: 'cargo', command: 'cargo', versionFlag: '--version', category: 'package_manager', description: 'Rust package manager' },
  { name: 'gem', command: 'gem', versionFlag: '--version', category: 'package_manager', description: 'Ruby package manager' },
  { name: 'composer', command: 'composer', versionFlag: '--version', category: 'package_manager', description: 'PHP package manager' },
  { name: 'go modules', command: 'go', versionFlag: 'version', category: 'package_manager', description: 'Go module manager' },
  
  // Shells
  { name: 'Bash', command: 'bash', versionFlag: '--version', category: 'shell', description: 'Bourne Again Shell' },
  { name: 'Zsh', command: 'zsh', versionFlag: '--version', category: 'shell', description: 'Z Shell (macOS default)' },
  { name: 'Fish', command: 'fish', versionFlag: '--version', category: 'shell', description: 'Friendly Interactive Shell' },
  { name: 'Dash', command: 'dash', versionFlag: '--version', category: 'shell', description: 'Debian Almquist Shell' },
  
  // Version Control
  { name: 'Git', command: 'git', versionFlag: '--version', category: 'version_control', description: 'Distributed version control' },
  { name: 'GitHub CLI', command: 'gh', versionFlag: '--version', category: 'version_control', description: 'GitHub command line tool' },
  { name: 'GitLab CLI', command: 'glab', versionFlag: '--version', category: 'version_control', description: 'GitLab command line tool' },
  { name: 'SVN', command: 'svn', versionFlag: '--version', category: 'version_control', description: 'Subversion' },
  { name: 'Mercurial', command: 'hg', versionFlag: '--version', category: 'version_control', description: 'Mercurial SCM' },
  
  // Language Runtimes
  { name: 'Node.js', command: 'node', versionFlag: '--version', category: 'language_runtime', description: 'JavaScript runtime' },
  { name: 'Python 3', command: 'python3', versionFlag: '--version', category: 'language_runtime', description: 'Python interpreter' },
  { name: 'Python 2', command: 'python', versionFlag: '--version', category: 'language_runtime', description: 'Python 2 interpreter (legacy)' },
  { name: 'Ruby', command: 'ruby', versionFlag: '--version', category: 'language_runtime', description: 'Ruby interpreter' },
  { name: 'Rust', command: 'rustc', versionFlag: '--version', category: 'language_runtime', description: 'Rust compiler' },
  { name: 'Go', command: 'go', versionFlag: 'version', category: 'language_runtime', description: 'Go programming language' },
  { name: 'Java', command: 'java', versionFlag: '-version', category: 'language_runtime', description: 'Java runtime' },
  { name: 'PHP', command: 'php', versionFlag: '--version', category: 'language_runtime', description: 'PHP interpreter' },
  { name: 'Perl', command: 'perl', versionFlag: '--version', category: 'language_runtime', description: 'Perl interpreter' },
  { name: 'Swift', command: 'swift', versionFlag: '--version', category: 'language_runtime', description: 'Swift compiler' },
  { name: 'Deno', command: 'deno', versionFlag: '--version', category: 'language_runtime', description: 'Deno JavaScript runtime' },
  { name: 'Bun', command: 'bun', versionFlag: '--version', category: 'language_runtime', description: 'Bun JavaScript runtime' },
  
  // Build Tools
  { name: 'Make', command: 'make', versionFlag: '--version', category: 'build_tool', description: 'Build automation tool' },
  { name: 'CMake', command: 'cmake', versionFlag: '--version', category: 'build_tool', description: 'Cross-platform build system' },
  { name: 'Gradle', command: 'gradle', versionFlag: '--version', category: 'build_tool', description: 'Build automation tool' },
  { name: 'Maven', command: 'mvn', versionFlag: '--version', category: 'build_tool', description: 'Java build tool' },
  { name: 'Xcode Build', command: 'xcodebuild', versionFlag: '-version', category: 'build_tool', description: 'Xcode command line tools' },
  { name: 'Bazel', command: 'bazel', versionFlag: '--version', category: 'build_tool', description: 'Build and test tool' },
  
  // Containers & Virtualization
  { name: 'Docker', command: 'docker', versionFlag: '--version', category: 'container', description: 'Container platform' },
  { name: 'Docker Compose', command: 'docker-compose', versionFlag: '--version', category: 'container', description: 'Multi-container Docker' },
  { name: 'Podman', command: 'podman', versionFlag: '--version', category: 'container', description: 'Container engine' },
  { name: 'Kubernetes CLI', command: 'kubectl', versionFlag: 'version --client', category: 'container', description: 'Kubernetes CLI' },
  { name: 'Minikube', command: 'minikube', versionFlag: 'version', category: 'container', description: 'Local Kubernetes' },
  { name: 'Helm', command: 'helm', versionFlag: 'version', category: 'container', description: 'Kubernetes package manager' },
  
  // Databases
  { name: 'PostgreSQL', command: 'psql', versionFlag: '--version', category: 'database', description: 'PostgreSQL client' },
  { name: 'MySQL', command: 'mysql', versionFlag: '--version', category: 'database', description: 'MySQL client' },
  { name: 'SQLite', command: 'sqlite3', versionFlag: '--version', category: 'database', description: 'SQLite database' },
  { name: 'MongoDB', command: 'mongosh', versionFlag: '--version', category: 'database', description: 'MongoDB shell' },
  { name: 'Redis CLI', command: 'redis-cli', versionFlag: '--version', category: 'database', description: 'Redis client' },
  
  // Network Tools
  { name: 'curl', command: 'curl', versionFlag: '--version', category: 'network', description: 'URL transfer tool' },
  { name: 'wget', command: 'wget', versionFlag: '--version', category: 'network', description: 'Network downloader', installCommand: 'brew install wget' },
  { name: 'httpie', command: 'http', versionFlag: '--version', category: 'network', description: 'HTTP client' },
  { name: 'ssh', command: 'ssh', versionFlag: '-V', category: 'network', description: 'Secure shell' },
  { name: 'scp', command: 'scp', versionFlag: '-V', category: 'network', description: 'Secure copy' },
  { name: 'rsync', command: 'rsync', versionFlag: '--version', category: 'network', description: 'Remote sync' },
  { name: 'netcat', command: 'nc', versionFlag: '-h', category: 'network', description: 'Network utility' },
  { name: 'nmap', command: 'nmap', versionFlag: '--version', category: 'network', description: 'Network scanner' },
  
  // System Utilities
  { name: 'htop', command: 'htop', versionFlag: '--version', category: 'system', description: 'Interactive process viewer' },
  { name: 'tmux', command: 'tmux', versionFlag: '-V', category: 'system', description: 'Terminal multiplexer' },
  { name: 'screen', command: 'screen', versionFlag: '--version', category: 'system', description: 'Terminal multiplexer' },
  { name: 'tree', command: 'tree', versionFlag: '--version', category: 'system', description: 'Directory tree viewer' },
  { name: 'jq', command: 'jq', versionFlag: '--version', category: 'system', description: 'JSON processor' },
  { name: 'yq', command: 'yq', versionFlag: '--version', category: 'system', description: 'YAML processor' },
  { name: 'fzf', command: 'fzf', versionFlag: '--version', category: 'system', description: 'Fuzzy finder' },
  { name: 'ripgrep', command: 'rg', versionFlag: '--version', category: 'system', description: 'Fast grep alternative' },
  { name: 'fd', command: 'fd', versionFlag: '--version', category: 'system', description: 'Fast find alternative' },
  { name: 'bat', command: 'bat', versionFlag: '--version', category: 'system', description: 'Cat with syntax highlighting' },
  { name: 'exa', command: 'exa', versionFlag: '--version', category: 'system', description: 'Modern ls replacement' },
  { name: 'eza', command: 'eza', versionFlag: '--version', category: 'system', description: 'Modern ls replacement' },
  
  // Editors
  { name: 'Vim', command: 'vim', versionFlag: '--version', category: 'editor', description: 'Vi Improved editor' },
  { name: 'Neovim', command: 'nvim', versionFlag: '--version', category: 'editor', description: 'Neovim editor' },
  { name: 'Nano', command: 'nano', versionFlag: '--version', category: 'editor', description: 'Nano editor' },
  { name: 'Emacs', command: 'emacs', versionFlag: '--version', category: 'editor', description: 'Emacs editor' },
  { name: 'VS Code', command: 'code', versionFlag: '--version', category: 'editor', description: 'Visual Studio Code' },
  { name: 'Sublime Text', command: 'subl', versionFlag: '--version', category: 'editor', description: 'Sublime Text editor' },
  
  // Cloud CLIs
  { name: 'AWS CLI', command: 'aws', versionFlag: '--version', category: 'cloud', description: 'Amazon Web Services CLI' },
  { name: 'Google Cloud', command: 'gcloud', versionFlag: '--version', category: 'cloud', description: 'Google Cloud CLI' },
  { name: 'Azure CLI', command: 'az', versionFlag: '--version', category: 'cloud', description: 'Microsoft Azure CLI' },
  { name: 'Terraform', command: 'terraform', versionFlag: '--version', category: 'cloud', description: 'Infrastructure as code' },
  { name: 'Pulumi', command: 'pulumi', versionFlag: 'version', category: 'cloud', description: 'Infrastructure as code' },
  { name: 'Vercel', command: 'vercel', versionFlag: '--version', category: 'cloud', description: 'Vercel CLI' },
  { name: 'Netlify', command: 'netlify', versionFlag: '--version', category: 'cloud', description: 'Netlify CLI' },
  { name: 'Heroku', command: 'heroku', versionFlag: '--version', category: 'cloud', description: 'Heroku CLI' },
  { name: 'Fly.io', command: 'flyctl', versionFlag: 'version', category: 'cloud', description: 'Fly.io CLI' },
  { name: 'Railway', command: 'railway', versionFlag: '--version', category: 'cloud', description: 'Railway CLI' },
  { name: 'Supabase', command: 'supabase', versionFlag: '--version', category: 'cloud', description: 'Supabase CLI' },
  
  // Utility
  { name: 'ffmpeg', command: 'ffmpeg', versionFlag: '-version', category: 'utility', description: 'Media processing' },
  { name: 'ImageMagick', command: 'convert', versionFlag: '--version', category: 'utility', description: 'Image processing' },
  { name: 'pandoc', command: 'pandoc', versionFlag: '--version', category: 'utility', description: 'Document converter' },
  { name: 'gpg', command: 'gpg', versionFlag: '--version', category: 'utility', description: 'GNU Privacy Guard' },
  { name: 'openssl', command: 'openssl', versionFlag: 'version', category: 'utility', description: 'SSL/TLS toolkit' },
];

// ============================================================================
// System Environment Manager Class
// ============================================================================

export class SystemEnvironmentManager extends EventEmitter {
  private environment: SystemEnvironment | null = null;
  private isScanning: boolean = false;
  private scanPromise: Promise<SystemEnvironment> | null = null;
  private readonly CACHE_DURATION = 30 * 60 * 1000; // 30 minutes
  private readonly QUICK_CHECK_DURATION = 5 * 60 * 1000; // 5 minutes
  private backgroundScanTriggered: boolean = false;

  constructor() {
    super();
    this.loadFromStore();
  }

  /**
   * Initialize background scan on app launch - call this from main.ts
   * Runs silently without blocking the app startup
   */
  public async initializeOnAppLaunch(): Promise<void> {
    if (this.backgroundScanTriggered) {
      return; // Already triggered
    }
    this.backgroundScanTriggered = true;

    // Run in background without blocking
    setImmediate(async () => {
      try {
        if (!SILENT_MODE && LOG_ENABLED) {
          console.log('[SystemEnv] Starting silent background scan on app launch...');
        }
        
        // Check if we have valid cached data
        if (this.environment && this.isCacheValid()) {
          if (!SILENT_MODE && LOG_ENABLED) {
            console.log('[SystemEnv] Using cached environment data');
          }
          this.emit('environmentReady', this.environment);
          return;
        }

        // Perform full scan silently
        await this.performFullScan();
        
        if (!SILENT_MODE && LOG_ENABLED) {
          console.log('[SystemEnv] Background scan completed successfully');
        }
      } catch (error) {
        if (!SILENT_MODE && LOG_ENABLED) {
          console.error('[SystemEnv] Background scan failed:', error);
        }
        this.emit('scanError', error);
      }
    });
  }

  // ============================================================================
  // Core Methods
  // ============================================================================

  /**
   * Get the current system environment, performing a scan if needed
   */
  public async getEnvironment(forceRefresh: boolean = false): Promise<SystemEnvironment> {
    // Return cached if valid and not forcing refresh
    if (!forceRefresh && this.environment && this.isCacheValid()) {
      return this.environment;
    }

    // If already scanning, wait for that scan
    if (this.isScanning && this.scanPromise) {
      return this.scanPromise;
    }

    // Perform full scan
    return this.performFullScan();
  }

  /**
   * Perform a quick check of essential tools only
   */
  public async quickCheck(): Promise<{ brew: boolean; wget: boolean; git: boolean; node: boolean }> {
    const essentialTools = ['brew', 'wget', 'git', 'node'];
    const results: Record<string, boolean> = {};

    await Promise.all(
      essentialTools.map(async (tool) => {
        results[tool] = await this.isCommandAvailable(tool);
      })
    );

    return results as { brew: boolean; wget: boolean; git: boolean; node: boolean };
  }

  /**
   * Check if a specific command is available
   */
  public async isCommandAvailable(command: string): Promise<boolean> {
    try {
      const { stdout } = await execAsync(`which ${command}`, { timeout: 5000 });
      return stdout.trim().length > 0;
    } catch {
      return false;
    }
  }

  /**
   * Get version of a specific command
   */
  public async getCommandVersion(command: string, versionFlag: string = '--version'): Promise<string | null> {
    try {
      const { stdout, stderr } = await execAsync(`${command} ${versionFlag}`, { timeout: 10000 });
      const output = stdout || stderr;
      // Extract version number from output
      const versionMatch = output.match(/(\d+\.\d+(?:\.\d+)?(?:-[a-zA-Z0-9.]+)?)/);
      return versionMatch ? versionMatch[1] : output.trim().split('\n')[0];
    } catch {
      return null;
    }
  }

  /**
   * Get the path of a command
   */
  public async getCommandPath(command: string): Promise<string | null> {
    try {
      const { stdout } = await execAsync(`which ${command}`, { timeout: 5000 });
      return stdout.trim() || null;
    } catch {
      return null;
    }
  }

  // ============================================================================
  // Full System Scan
  // ============================================================================

  private async performFullScan(): Promise<SystemEnvironment> {
    this.isScanning = true;
    this.emit('scanStart');

    this.scanPromise = (async () => {
      try {
        if (!SILENT_MODE && LOG_ENABLED) console.log('[SystemEnv] Starting full system environment scan...');
        const startTime = Date.now();

        // Gather all information in parallel where possible
        const [
          systemInfo,
          macOSInfo,
          shells,
          packageManagers,
          cliTools,
          pathDirs,
          envVars,
        ] = await Promise.all([
          this.gatherSystemInfo(),
          this.gatherMacOSInfo(),
          this.detectShells(),
          this.detectPackageManagers(),
          this.detectCLITools(),
          this.getPathDirectories(),
          this.getEnvironmentVariables(),
        ]);

        // Categorize tools
        const availableTools = cliTools.filter(t => t.available);
        const unavailableTools = cliTools.filter(t => !t.available);
        const essentialCommands = ['brew', 'git', 'node', 'npm', 'curl', 'wget', 'python3', 'ssh'];
        const essentialTools = cliTools.filter(t => essentialCommands.includes(t.command));
        const missingEssentialTools = essentialTools.filter(t => !t.available);
        
        const scanDuration = Date.now() - startTime;

        // Build complete environment object with all required fields
        this.environment = {
          platform: systemInfo.platform!,
          arch: systemInfo.arch!,
          hostname: systemInfo.hostname!,
          username: systemInfo.username!,
          homeDir: systemInfo.homeDir!,
          tempDir: systemInfo.tempDir!,
          shell: systemInfo.shell!,
          termProgram: systemInfo.termProgram ?? null,
          cpuModel: systemInfo.cpuModel!,
          cpuCores: systemInfo.cpuCores!,
          totalMemoryGB: systemInfo.totalMemoryGB!,
          freeMemoryGB: systemInfo.freeMemoryGB!,
          macOSVersion: macOSInfo.macOSVersion ?? null,
          macOSBuild: macOSInfo.macOSBuild ?? null,
          xcodeCLTInstalled: macOSInfo.xcodeCLTInstalled ?? false,
          rosettaInstalled: macOSInfo.rosettaInstalled ?? false,
          sipEnabled: macOSInfo.sipEnabled ?? null,
          shells,
          defaultShell: process.env.SHELL || '/bin/zsh',
          packageManagers,
          cliTools,
          pathDirs,
          envVars,
          // Detailed categorization
          availableTools,
          unavailableTools,
          essentialTools,
          missingEssentialTools,
          // Statistics
          stats: {
            totalTools: cliTools.length,
            availableCount: availableTools.length,
            unavailableCount: unavailableTools.length,
            essentialCount: essentialTools.length,
            missingEssentialCount: missingEssentialTools.length,
            packageManagerCount: packageManagers.filter(pm => pm.available).length,
            shellCount: shells.filter(s => s.isAvailable).length,
            scanDurationMs: scanDuration,
          },
          lastFullScan: Date.now(),
          lastQuickCheck: Date.now(),
          scanStatus: 'completed',
        };

        // Save to store
        this.saveToStore();

        if (!SILENT_MODE && LOG_ENABLED) {
          console.log(`[SystemEnv] Full scan completed in ${scanDuration}ms`);
          console.log(`[SystemEnv] Found ${availableTools.length}/${cliTools.length} CLI tools available`);
          if (missingEssentialTools.length > 0) {
            console.log(`[SystemEnv] Missing essential tools: ${missingEssentialTools.map(t => t.name).join(', ')}`);
          }
        }

        this.emit('scanComplete', this.environment);
        this.emit('environmentReady', this.environment);
        return this.environment;
      } catch (error) {
        if (!SILENT_MODE && LOG_ENABLED) console.error('[SystemEnv] Scan failed:', error);
        
        // Create error state environment
        if (this.environment) {
          this.environment.scanStatus = 'error';
          this.environment.scanError = error instanceof Error ? error.message : 'Unknown error';
        }
        
        this.emit('scanError', error);
        throw error;
      } finally {
        this.isScanning = false;
        this.scanPromise = null;
      }
    })();

    return this.scanPromise;
  }

  private async gatherSystemInfo(): Promise<Partial<SystemEnvironment>> {
    return {
      platform: os.platform(),
      arch: os.arch(),
      hostname: os.hostname(),
      username: os.userInfo().username,
      homeDir: os.homedir(),
      tempDir: os.tmpdir(),
      shell: process.env.SHELL || '/bin/zsh',
      termProgram: process.env.TERM_PROGRAM || null,
      cpuModel: os.cpus()[0]?.model || 'Unknown',
      cpuCores: os.cpus().length,
      totalMemoryGB: Math.round(os.totalmem() / (1024 * 1024 * 1024) * 100) / 100,
      freeMemoryGB: Math.round(os.freemem() / (1024 * 1024 * 1024) * 100) / 100,
    };
  }

  private async gatherMacOSInfo(): Promise<Partial<SystemEnvironment>> {
    if (os.platform() !== 'darwin') {
      return {
        macOSVersion: null,
        macOSBuild: null,
        xcodeCLTInstalled: false,
        rosettaInstalled: false,
        sipEnabled: null,
      };
    }

    const [macOSVersion, macOSBuild, xcodeCLT, rosetta, sip] = await Promise.all([
      this.getMacOSVersion(),
      this.getMacOSBuild(),
      this.checkXcodeCLT(),
      this.checkRosetta(),
      this.checkSIP(),
    ]);

    return {
      macOSVersion,
      macOSBuild,
      xcodeCLTInstalled: xcodeCLT,
      rosettaInstalled: rosetta,
      sipEnabled: sip,
    };
  }

  private async getMacOSVersion(): Promise<string | null> {
    try {
      const { stdout } = await execAsync('sw_vers -productVersion', { timeout: 5000 });
      return stdout.trim();
    } catch {
      return null;
    }
  }

  private async getMacOSBuild(): Promise<string | null> {
    try {
      const { stdout } = await execAsync('sw_vers -buildVersion', { timeout: 5000 });
      return stdout.trim();
    } catch {
      return null;
    }
  }

  private async checkXcodeCLT(): Promise<boolean> {
    try {
      await execAsync('xcode-select -p', { timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  private async checkRosetta(): Promise<boolean> {
    if (os.arch() !== 'arm64') return false;
    try {
      const { stdout } = await execAsync('pgrep -q oahd && echo "yes" || echo "no"', { timeout: 5000 });
      return stdout.trim() === 'yes';
    } catch {
      // Alternative check
      try {
        await execAsync('/usr/bin/arch -x86_64 /usr/bin/true', { timeout: 5000 });
        return true;
      } catch {
        return false;
      }
    }
  }

  private async checkSIP(): Promise<boolean | null> {
    try {
      const { stdout } = await execAsync('csrutil status', { timeout: 5000 });
      return stdout.includes('enabled');
    } catch {
      return null;
    }
  }

  private async detectShells(): Promise<ShellInfo[]> {
    const shellDefs = [
      { name: 'zsh', path: '/bin/zsh', configFiles: ['~/.zshrc', '~/.zprofile', '~/.zshenv'] },
      { name: 'bash', path: '/bin/bash', configFiles: ['~/.bashrc', '~/.bash_profile', '~/.profile'] },
      { name: 'fish', path: '/usr/local/bin/fish', configFiles: ['~/.config/fish/config.fish'] },
      { name: 'sh', path: '/bin/sh', configFiles: ['~/.profile'] },
    ];

    const defaultShell = process.env.SHELL || '/bin/zsh';
    const shells: ShellInfo[] = [];

    for (const def of shellDefs) {
      const isAvailable = await this.isCommandAvailable(def.name);
      const version = isAvailable ? await this.getCommandVersion(def.name, '--version') : null;
      const actualPath = isAvailable ? await this.getCommandPath(def.name) : def.path;

      shells.push({
        name: def.name,
        path: actualPath || def.path,
        version,
        isDefault: defaultShell.includes(def.name),
        isAvailable,
        configFiles: def.configFiles.map(f => f.replace('~', os.homedir())),
      });
    }

    return shells;
  }

  private async detectPackageManagers(): Promise<PackageManagerInfo[]> {
    const managers: PackageManagerInfo[] = [];

    // Homebrew
    const brewAvailable = await this.isCommandAvailable('brew');
    if (brewAvailable) {
      const [version, path, packages] = await Promise.all([
        this.getCommandVersion('brew', '--version'),
        this.getCommandPath('brew'),
        this.getBrewPackageCount(),
      ]);
      managers.push({
        name: 'Homebrew',
        available: true,
        version,
        path,
        packages,
      });
    } else {
      managers.push({ name: 'Homebrew', available: false, version: null, path: null });
    }

    // npm
    const npmAvailable = await this.isCommandAvailable('npm');
    if (npmAvailable) {
      const [version, path] = await Promise.all([
        this.getCommandVersion('npm', '--version'),
        this.getCommandPath('npm'),
      ]);
      managers.push({ name: 'npm', available: true, version, path });
    }

    // yarn
    const yarnAvailable = await this.isCommandAvailable('yarn');
    if (yarnAvailable) {
      const [version, path] = await Promise.all([
        this.getCommandVersion('yarn', '--version'),
        this.getCommandPath('yarn'),
      ]);
      managers.push({ name: 'yarn', available: true, version, path });
    }

    // pip
    const pipAvailable = await this.isCommandAvailable('pip3');
    if (pipAvailable) {
      const [version, path] = await Promise.all([
        this.getCommandVersion('pip3', '--version'),
        this.getCommandPath('pip3'),
      ]);
      managers.push({ name: 'pip3', available: true, version, path });
    }

    return managers;
  }

  private async getBrewPackageCount(): Promise<number> {
    try {
      const { stdout } = await execAsync('brew list --formula | wc -l', { timeout: 10000 });
      return parseInt(stdout.trim(), 10) || 0;
    } catch {
      return 0;
    }
  }

  private async detectCLITools(): Promise<CLITool[]> {
    const tools: CLITool[] = [];
    const now = Date.now();

    // Process tools in batches to avoid overwhelming the system
    const batchSize = 10;
    for (let i = 0; i < CLI_TOOL_DEFINITIONS.length; i += batchSize) {
      const batch = CLI_TOOL_DEFINITIONS.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(async (def) => {
          const available = await this.isCommandAvailable(def.command);
          let version: string | null = null;
          let toolPath: string | null = null;

          if (available) {
            [version, toolPath] = await Promise.all([
              this.getCommandVersion(def.command, def.versionFlag),
              this.getCommandPath(def.command),
            ]);
          }

          return {
            name: def.name,
            command: def.command,
            version,
            path: toolPath,
            available,
            category: def.category,
            description: def.description,
            installCommand: def.installCommand,
            lastChecked: now,
          };
        })
      );
      tools.push(...batchResults);
    }

    return tools;
  }

  private async getPathDirectories(): Promise<string[]> {
    const pathEnv = process.env.PATH || '';
    return pathEnv.split(':').filter(p => p.length > 0);
  }

  private getEnvironmentVariables(): Record<string, string> {
    // Return a subset of important environment variables
    const importantVars = [
      'PATH', 'HOME', 'USER', 'SHELL', 'TERM', 'TERM_PROGRAM',
      'LANG', 'LC_ALL', 'EDITOR', 'VISUAL', 'PAGER',
      'NODE_ENV', 'GOPATH', 'GOROOT', 'JAVA_HOME', 'PYTHONPATH',
      'NVM_DIR', 'HOMEBREW_PREFIX', 'HOMEBREW_CELLAR',
    ];

    const vars: Record<string, string> = {};
    for (const key of importantVars) {
      if (process.env[key]) {
        vars[key] = process.env[key]!;
      }
    }
    return vars;
  }

  // ============================================================================
  // Cache Management
  // ============================================================================

  private isCacheValid(): boolean {
    if (!this.environment) return false;
    const now = Date.now();
    return (now - this.environment.lastFullScan) < this.CACHE_DURATION;
  }

  private loadFromStore(): void {
    try {
      const store = getStore() as any;
      const cached = store.get('systemEnvironment') as StoredSystemEnvironment | null;
      if (cached && (Date.now() - cached.lastFullScan) < this.CACHE_DURATION) {
        // Ensure all new fields exist (for backwards compatibility)
        this.environment = {
          ...cached,
          availableTools: cached.availableTools || cached.cliTools?.filter((t: any) => t.available) || [],
          unavailableTools: cached.unavailableTools || cached.cliTools?.filter((t: any) => !t.available) || [],
          essentialTools: cached.essentialTools || [],
          missingEssentialTools: cached.missingEssentialTools || [],
          stats: cached.stats || {
            totalTools: cached.cliTools?.length || 0,
            availableCount: cached.cliTools?.filter((t: any) => t.available).length || 0,
            unavailableCount: cached.cliTools?.filter((t: any) => !t.available).length || 0,
            essentialCount: 0,
            missingEssentialCount: 0,
            packageManagerCount: cached.packageManagers?.filter((pm: any) => pm.available).length || 0,
            shellCount: cached.shells?.filter((s: any) => s.isAvailable).length || 0,
            scanDurationMs: 0,
          },
          scanStatus: 'completed',
        } as SystemEnvironment;
        if (!SILENT_MODE && LOG_ENABLED) console.log('[SystemEnv] Loaded cached environment from store');
      }
    } catch (error) {
      if (!SILENT_MODE && LOG_ENABLED) console.error('[SystemEnv] Failed to load from store:', error);
    }
  }

  private saveToStore(): void {
    try {
      const store = getStore() as any;
      store.set('systemEnvironment', this.environment);
      if (!SILENT_MODE && LOG_ENABLED) console.log('[SystemEnv] Saved environment to store');
    } catch (error) {
      if (!SILENT_MODE && LOG_ENABLED) console.error('[SystemEnv] Failed to save to store:', error);
    }
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  /**
   * Get tools by category
   */
  public getToolsByCategory(category: CLIToolCategory): CLITool[] {
    if (!this.environment) return [];
    return this.environment.cliTools.filter(t => t.category === category);
  }

  /**
   * Get available tools only
   */
  public getAvailableTools(): CLITool[] {
    if (!this.environment) return [];
    return this.environment.cliTools.filter(t => t.available);
  }

  /**
   * Get missing essential tools
   */
  public getMissingEssentialTools(): CLITool[] {
    const essentialCommands = ['brew', 'git', 'node', 'npm', 'curl', 'wget'];
    if (!this.environment) return [];
    return this.environment.cliTools.filter(
      t => essentialCommands.includes(t.command) && !t.available
    );
  }

  /**
   * Check if Homebrew is available
   */
  public isBrewAvailable(): boolean {
    if (!this.environment) return false;
    return this.environment.packageManagers.some(pm => pm.name === 'Homebrew' && pm.available);
  }

  /**
   * Get installation command for a tool
   */
  public getInstallCommand(toolName: string): string | null {
    const def = CLI_TOOL_DEFINITIONS.find(d => d.name === toolName || d.command === toolName);
    if (def?.installCommand) return def.installCommand;
    
    // Default to brew install if brew is available
    if (this.isBrewAvailable()) {
      return `brew install ${toolName.toLowerCase()}`;
    }
    return null;
  }

  /**
   * Get a summary of the system environment
   */
  public getSummary(): string {
    if (!this.environment) return 'System environment not scanned yet.';

    const availableTools = this.environment.cliTools.filter(t => t.available).length;
    const totalTools = this.environment.cliTools.length;
    const brewStatus = this.isBrewAvailable() ? '✓' : '✗';
    const missingEssential = this.getMissingEssentialTools();

    let summary = `
## System Environment Summary

**Platform:** ${this.environment.platform} (${this.environment.arch})
**macOS Version:** ${this.environment.macOSVersion || 'N/A'} (${this.environment.macOSBuild || 'N/A'})
**Shell:** ${this.environment.defaultShell}
**Xcode CLT:** ${this.environment.xcodeCLTInstalled ? '✓ Installed' : '✗ Not installed'}
**Homebrew:** ${brewStatus} ${this.isBrewAvailable() ? 'Available' : 'Not installed'}

**CLI Tools:** ${availableTools}/${totalTools} available
`;

    if (missingEssential.length > 0) {
      summary += `\n**Missing Essential Tools:** ${missingEssential.map(t => t.name).join(', ')}`;
    }

    return summary.trim();
  }

  /**
   * Export environment as JSON
   */
  public exportAsJSON(): string {
    return JSON.stringify(this.environment, null, 2);
  }

  /**
   * Clear cached environment
   */
  public clearCache(): void {
    this.environment = null;
    this.backgroundScanTriggered = false;
    try {
      const store = getStore() as any;
      store.delete('systemEnvironment');
    } catch (error) {
      if (!SILENT_MODE && LOG_ENABLED) console.error('[SystemEnv] Failed to clear cache:', error);
    }
  }

  /**
   * Get detailed statistics about the system environment
   */
  public getStats(): SystemEnvironment['stats'] | null {
    return this.environment?.stats || null;
  }

  /**
   * Get all unavailable tools with install hints
   */
  public getUnavailableToolsWithHints(): Array<CLITool & { installHint: string | null }> {
    if (!this.environment) return [];
    return this.environment.unavailableTools.map(tool => ({
      ...tool,
      installHint: this.getInstallCommand(tool.name) || this.getInstallCommand(tool.command),
    }));
  }

  /**
   * Get a detailed report of the system environment
   */
  public getDetailedReport(): {
    summary: string;
    stats: SystemEnvironment['stats'] | null;
    availableTools: string[];
    unavailableTools: string[];
    missingEssential: string[];
    packageManagers: string[];
    shells: string[];
  } {
    if (!this.environment) {
      return {
        summary: 'System environment not scanned yet.',
        stats: null,
        availableTools: [],
        unavailableTools: [],
        missingEssential: [],
        packageManagers: [],
        shells: [],
      };
    }

    return {
      summary: this.getSummary(),
      stats: this.environment.stats,
      availableTools: this.environment.availableTools.map(t => `${t.name} (${t.version || 'unknown'})`),
      unavailableTools: this.environment.unavailableTools.map(t => t.name),
      missingEssential: this.environment.missingEssentialTools.map(t => t.name),
      packageManagers: this.environment.packageManagers
        .filter(pm => pm.available)
        .map(pm => `${pm.name} ${pm.version || ''}`),
      shells: this.environment.shells
        .filter(s => s.isAvailable)
        .map(s => `${s.name} (${s.version || 'unknown'})`),
    };
  }

  /**
   * Check if the system has all essential tools
   */
  public hasAllEssentialTools(): boolean {
    if (!this.environment) return false;
    return this.environment.missingEssentialTools.length === 0;
  }

  /**
   * Get scan status
   */
  public getScanStatus(): 'idle' | 'scanning' | 'completed' | 'error' {
    if (this.isScanning) return 'scanning';
    return this.environment?.scanStatus || 'idle';
  }

  /**
   * Check if environment is ready
   */
  public isReady(): boolean {
    return this.environment !== null && this.environment.scanStatus === 'completed';
  }

  /**
   * Wait for environment to be ready
   */
  public async waitForReady(timeoutMs: number = 30000): Promise<SystemEnvironment | null> {
    if (this.isReady()) {
      return this.environment;
    }

    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        resolve(this.environment);
      }, timeoutMs);

      const onReady = (env: SystemEnvironment) => {
        clearTimeout(timeout);
        resolve(env);
      };

      this.once('environmentReady', onReady);
      this.once('scanError', () => {
        clearTimeout(timeout);
        resolve(this.environment);
      });
    });
  }
}

// Singleton instance
export const systemEnvironmentManager = new SystemEnvironmentManager();

/**
 * Initialize system environment manager on app launch
 * Call this from main.ts after app.whenReady()
 */
export async function initializeSystemEnvironment(): Promise<void> {
  return systemEnvironmentManager.initializeOnAppLaunch();
}
