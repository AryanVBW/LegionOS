// electron/system-agent/AppAutomationBridge.ts
// macOS Application Automation via AppleScript and JavaScript for Automation (JXA)
// Provides controlled access to app automation, UI scripting, and system events

import { getCommandExecutor, CommandExecutor } from './CommandExecutor';
import { getPermissionManager } from './PermissionManager';
import { getSecureStorage } from './SecureStorageManager';

// ============================================================================
// Types
// ============================================================================

export interface AppInfo {
  name: string;
  bundleId: string;
  path: string;
  isRunning: boolean;
  isFrontmost: boolean;
  pid?: number;
}

export interface WindowInfo {
  name: string;
  title: string;
  index: number;
  id?: number;
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  minimized: boolean;
  fullscreen: boolean;
}

export interface MenuItemInfo {
  name: string;
  enabled: boolean;
  checked?: boolean;
  shortcut?: string;
}

export interface UIElementInfo {
  role: string;
  title?: string;
  value?: string;
  description?: string;
  position?: { x: number; y: number };
  size?: { width: number; height: number };
  enabled: boolean;
  focused: boolean;
}

export interface ClipboardContent {
  text?: string;
  html?: string;
  rtf?: string;
  filePaths?: string[];
  image?: boolean;
}

export interface NotificationOptions {
  title: string;
  message: string;
  subtitle?: string;
  sound?: string;
  actionButton?: string;
}

// ============================================================================
// AppleScript Key Codes
// ============================================================================

const KEY_CODES: Record<string, number> = {
  'return': 36, 'enter': 76, 'tab': 48, 'space': 49, 'delete': 51, 'backspace': 51,
  'escape': 53, 'esc': 53, 'command': 55, 'shift': 56, 'capslock': 57, 'option': 58,
  'alt': 58, 'control': 59, 'ctrl': 59, 'rightshift': 60, 'rightoption': 61,
  'rightcontrol': 62, 'function': 63, 'fn': 63, 'f17': 64, 'volumeup': 72,
  'volumedown': 73, 'mute': 74, 'f18': 79, 'f19': 80, 'f20': 90, 'f5': 96,
  'f6': 97, 'f7': 98, 'f3': 99, 'f8': 100, 'f9': 101, 'f11': 103, 'f13': 105,
  'f16': 106, 'f14': 107, 'f10': 109, 'f12': 111, 'f15': 113, 'help': 114,
  'home': 115, 'pageup': 116, 'forwarddelete': 117, 'f4': 118, 'end': 119,
  'f2': 120, 'pagedown': 121, 'f1': 122, 'left': 123, 'right': 124, 'down': 125,
  'up': 126,
  // Letters
  'a': 0, 's': 1, 'd': 2, 'f': 3, 'h': 4, 'g': 5, 'z': 6, 'x': 7, 'c': 8, 'v': 9,
  'b': 11, 'q': 12, 'w': 13, 'e': 14, 'r': 15, 'y': 16, 't': 17, '1': 18, '2': 19,
  '3': 20, '4': 21, '6': 22, '5': 23, '=': 24, '9': 25, '7': 26, '-': 27, '8': 28,
  '0': 29, ']': 30, 'o': 31, 'u': 32, '[': 33, 'i': 34, 'p': 35, 'l': 37, 'j': 38,
  "'": 39, 'k': 40, ';': 41, '\\': 42, ',': 43, '/': 44, 'n': 45, 'm': 46, '.': 47,
  '`': 50
};

// ============================================================================
// AppAutomationBridge Class
// ============================================================================

export class AppAutomationBridge {
  private executor: CommandExecutor;
  private permissionManager = getPermissionManager();
  private storage = getSecureStorage();

  constructor() {
    this.executor = getCommandExecutor();
  }

  // ============================================================================
  // Application Management
  // ============================================================================

  /**
   * Get list of running applications
   */
  async getRunningApps(): Promise<AppInfo[]> {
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

    const result = await this.executor.executeJXA(script, {
      description: 'Get running applications'
    });

    if (result.success) {
      try {
        return JSON.parse(result.stdout);
      } catch {
        return [];
      }
    }
    return [];
  }

  /**
   * Get information about a specific application
   */
  async getAppInfo(appName: string): Promise<AppInfo | null> {
    const script = `
      const se = Application('System Events');
      try {
        const proc = se.processes.byName('${this.escapeString(appName)}');
        return JSON.stringify({
          name: proc.name(),
          bundleId: proc.bundleIdentifier() || '',
          path: proc.file() ? proc.file().posixPath() : '',
          isRunning: true,
          isFrontmost: proc.frontmost(),
          pid: proc.unixId()
        });
      } catch(e) {
        return 'null';
      }
    `;

    const result = await this.executor.executeJXA(script, {
      description: `Get info for ${appName}`
    });

    if (result.success && result.stdout !== 'null') {
      try {
        return JSON.parse(result.stdout);
      } catch {
        return null;
      }
    }
    return null;
  }

  /**
   * Launch an application
   */
  async launchApp(appName: string, hide: boolean = false): Promise<boolean> {
    const permResult = await this.permissionManager.checkAndRequest({
      category: 'app-automation',
      resource: appName,
      reason: `Launch application: ${appName}`,
      requestedBy: 'AppAutomationBridge'
    });

    if (!permResult.granted) return false;

    const script = hide
      ? `tell application "${this.escapeString(appName)}" to launch`
      : `tell application "${this.escapeString(appName)}" to activate`;

    const result = await this.executor.executeAppleScript(script, {
      description: `Launch ${appName}`
    });

    return result.success;
  }

  /**
   * Activate (bring to front) an application
   */
  async activateApp(appName: string): Promise<boolean> {
    const script = `tell application "${this.escapeString(appName)}" to activate`;
    const result = await this.executor.executeAppleScript(script, {
      description: `Activate ${appName}`
    });
    return result.success;
  }

  /**
   * Quit an application
   */
  async quitApp(appName: string, saveChanges: boolean = true): Promise<boolean> {
    const permResult = await this.permissionManager.checkAndRequest({
      category: 'app-automation',
      resource: appName,
      reason: `Quit application: ${appName}`,
      requestedBy: 'AppAutomationBridge'
    });

    if (!permResult.granted) return false;

    const script = saveChanges
      ? `tell application "${this.escapeString(appName)}" to quit`
      : `tell application "${this.escapeString(appName)}" to quit saving no`;

    const result = await this.executor.executeAppleScript(script, {
      description: `Quit ${appName}`
    });

    return result.success;
  }

  /**
   * Force quit an application
   */
  async forceQuitApp(appName: string): Promise<boolean> {
    const permResult = await this.permissionManager.checkAndRequest({
      category: 'app-automation',
      resource: appName,
      reason: `Force quit application: ${appName}`,
      requestedBy: 'AppAutomationBridge'
    });

    if (!permResult.granted) return false;

    const result = await this.executor.execute('pkill', ['-9', appName], {
      description: `Force quit ${appName}`
    });

    return result.success;
  }

  /**
   * Hide an application
   */
  async hideApp(appName: string): Promise<boolean> {
    const script = `
      tell application "System Events"
        set visible of process "${this.escapeString(appName)}" to false
      end tell
    `;
    const result = await this.executor.executeAppleScript(script, {
      description: `Hide ${appName}`
    });
    return result.success;
  }

  /**
   * Check if an application is running
   */
  async isAppRunning(appName: string): Promise<boolean> {
    const script = `
      tell application "System Events"
        return (name of processes) contains "${this.escapeString(appName)}"
      end tell
    `;
    const result = await this.executor.executeAppleScript(script, {
      description: `Check if ${appName} is running`
    });
    return result.success && result.stdout.trim() === 'true';
  }

  // ============================================================================
  // Window Management
  // ============================================================================

  /**
   * Get windows of an application
   */
  async getAppWindows(appName: string): Promise<WindowInfo[]> {
    const script = `
      const se = Application('System Events');
      const proc = se.processes.byName('${this.escapeString(appName)}');
      const windows = proc.windows();
      return JSON.stringify(windows.map((w, i) => ({
        name: w.name() || '',
        title: w.title ? w.title() : (w.name() || ''),
        index: i + 1,
        bounds: {
          x: w.position()[0],
          y: w.position()[1],
          width: w.size()[0],
          height: w.size()[1]
        },
        minimized: w.minimized ? w.minimized() : false,
        fullscreen: false
      })));
    `;

    const result = await this.executor.executeJXA(script, {
      description: `Get windows of ${appName}`
    });

    if (result.success) {
      try {
        return JSON.parse(result.stdout);
      } catch {
        return [];
      }
    }
    return [];
  }

  /**
   * Get the frontmost window
   */
  async getFrontmostWindow(): Promise<{ app: string; window: WindowInfo } | null> {
    const script = `
      const se = Application('System Events');
      const frontApp = se.processes.whose({frontmost: true})[0];
      const win = frontApp.windows[0];
      return JSON.stringify({
        app: frontApp.name(),
        window: {
          name: win.name() || '',
          title: win.title ? win.title() : (win.name() || ''),
          index: 1,
          bounds: {
            x: win.position()[0],
            y: win.position()[1],
            width: win.size()[0],
            height: win.size()[1]
          },
          minimized: false,
          fullscreen: false
        }
      });
    `;

    const result = await this.executor.executeJXA(script, {
      description: 'Get frontmost window'
    });

    if (result.success) {
      try {
        return JSON.parse(result.stdout);
      } catch {
        return null;
      }
    }
    return null;
  }

  /**
   * Move a window
   */
  async moveWindow(appName: string, windowIndex: number, x: number, y: number): Promise<boolean> {
    const script = `
      tell application "System Events"
        tell process "${this.escapeString(appName)}"
          set position of window ${windowIndex} to {${x}, ${y}}
        end tell
      end tell
    `;
    const result = await this.executor.executeAppleScript(script, {
      description: `Move window of ${appName}`
    });
    return result.success;
  }

  /**
   * Resize a window
   */
  async resizeWindow(appName: string, windowIndex: number, width: number, height: number): Promise<boolean> {
    const script = `
      tell application "System Events"
        tell process "${this.escapeString(appName)}"
          set size of window ${windowIndex} to {${width}, ${height}}
        end tell
      end tell
    `;
    const result = await this.executor.executeAppleScript(script, {
      description: `Resize window of ${appName}`
    });
    return result.success;
  }

  /**
   * Minimize a window
   */
  async minimizeWindow(appName: string, windowIndex: number = 1): Promise<boolean> {
    const script = `
      tell application "System Events"
        tell process "${this.escapeString(appName)}"
          set miniaturized of window ${windowIndex} to true
        end tell
      end tell
    `;
    const result = await this.executor.executeAppleScript(script, {
      description: `Minimize window of ${appName}`
    });
    return result.success;
  }

  /**
   * Close a window
   */
  async closeWindow(appName: string, windowIndex: number = 1): Promise<boolean> {
    const script = `
      tell application "System Events"
        tell process "${this.escapeString(appName)}"
          click button 1 of window ${windowIndex}
        end tell
      end tell
    `;
    const result = await this.executor.executeAppleScript(script, {
      description: `Close window of ${appName}`
    });
    return result.success;
  }

  // ============================================================================
  // Keyboard & Mouse Input
  // ============================================================================

  /**
   * Type text
   */
  async typeText(text: string, delay: number = 0): Promise<boolean> {
    const escaped = this.escapeString(text);
    const script = delay > 0
      ? `tell application "System Events" to keystroke "${escaped}" using {} with delay ${delay / 1000}`
      : `tell application "System Events" to keystroke "${escaped}"`;

    const result = await this.executor.executeAppleScript(script, {
      description: 'Type text'
    });
    return result.success;
  }

  /**
   * Press a key
   */
  async pressKey(key: string, modifiers: Array<'command' | 'option' | 'control' | 'shift'> = []): Promise<boolean> {
    const keyCode = KEY_CODES[key.toLowerCase()];
    if (keyCode === undefined) {
      // Try as character
      const script = modifiers.length > 0
        ? `tell application "System Events" to keystroke "${key}" using {${modifiers.map(m => `${m} down`).join(', ')}}`
        : `tell application "System Events" to keystroke "${key}"`;
      const result = await this.executor.executeAppleScript(script, {
        description: `Press key: ${key}`
      });
      return result.success;
    }

    const modifierStr = modifiers.length > 0
      ? `using {${modifiers.map(m => `${m} down`).join(', ')}}`
      : '';

    const script = `tell application "System Events" to key code ${keyCode} ${modifierStr}`;
    const result = await this.executor.executeAppleScript(script, {
      description: `Press key code: ${keyCode}`
    });
    return result.success;
  }

  /**
   * Press a keyboard shortcut
   */
  async pressShortcut(key: string, ...modifiers: Array<'command' | 'option' | 'control' | 'shift'>): Promise<boolean> {
    return this.pressKey(key, modifiers);
  }

  /**
   * Click at coordinates
   */
  async clickAt(x: number, y: number, button: 'left' | 'right' = 'left'): Promise<boolean> {
    const clickType = button === 'right' ? 'right click' : 'click';
    const script = `
      tell application "System Events"
        ${clickType} at {${x}, ${y}}
      end tell
    `;
    const result = await this.executor.executeAppleScript(script, {
      description: `Click at (${x}, ${y})`
    });
    return result.success;
  }

  /**
   * Double click at coordinates
   */
  async doubleClickAt(x: number, y: number): Promise<boolean> {
    const script = `
      tell application "System Events"
        click at {${x}, ${y}}
        delay 0.1
        click at {${x}, ${y}}
      end tell
    `;
    const result = await this.executor.executeAppleScript(script, {
      description: `Double click at (${x}, ${y})`
    });
    return result.success;
  }

  /**
   * Move mouse to coordinates
   */
  async moveMouse(x: number, y: number): Promise<boolean> {
    // Use cliclick if available, otherwise AppleScript workaround
    const hasCliclick = await this.executor.commandExists('cliclick');
    
    if (hasCliclick) {
      const result = await this.executor.execute('cliclick', [`m:${x},${y}`], {
        description: `Move mouse to (${x}, ${y})`
      });
      return result.success;
    }

    // AppleScript doesn't have native mouse move, use Python if available
    const script = `
      import Quartz
      Quartz.CGEventPost(Quartz.kCGHIDEventTap, 
        Quartz.CGEventCreateMouseEvent(None, Quartz.kCGEventMouseMoved, (${x}, ${y}), 0))
    `;
    const result = await this.executor.execute('python3', ['-c', script], {
      description: `Move mouse to (${x}, ${y})`
    });
    return result.success;
  }

  // ============================================================================
  // Clipboard Operations
  // ============================================================================

  /**
   * Get clipboard content
   */
  async getClipboard(): Promise<string> {
    const script = `the clipboard`;
    const result = await this.executor.executeAppleScript(script, {
      description: 'Get clipboard'
    });
    return result.success ? result.stdout.trim() : '';
  }

  /**
   * Set clipboard content
   */
  async setClipboard(text: string): Promise<boolean> {
    const escaped = this.escapeString(text);
    const script = `set the clipboard to "${escaped}"`;
    const result = await this.executor.executeAppleScript(script, {
      description: 'Set clipboard'
    });
    return result.success;
  }

  /**
   * Get clipboard content with type info
   */
  async getClipboardContent(): Promise<ClipboardContent> {
    const script = `
      const app = Application.currentApplication();
      app.includeStandardAdditions = true;
      const cb = app.theClipboard();
      return JSON.stringify({
        text: typeof cb === 'string' ? cb : cb.toString()
      });
    `;
    const result = await this.executor.executeJXA(script, {
      description: 'Get clipboard content'
    });

    if (result.success) {
      try {
        return JSON.parse(result.stdout);
      } catch {
        return { text: result.stdout };
      }
    }
    return {};
  }

  // ============================================================================
  // Notifications & Dialogs
  // ============================================================================

  /**
   * Show a notification
   */
  async showNotification(options: NotificationOptions): Promise<boolean> {
    const { title, message, subtitle, sound } = options;
    let script = `display notification "${this.escapeString(message)}" with title "${this.escapeString(title)}"`;
    
    if (subtitle) {
      script += ` subtitle "${this.escapeString(subtitle)}"`;
    }
    if (sound) {
      script += ` sound name "${this.escapeString(sound)}"`;
    }

    const result = await this.executor.executeAppleScript(script, {
      description: 'Show notification'
    });
    return result.success;
  }

  /**
   * Show an alert dialog
   */
  async showAlert(title: string, message: string, buttons: string[] = ['OK']): Promise<string | null> {
    const buttonList = buttons.map(b => `"${this.escapeString(b)}"`).join(', ');
    const script = `
      display alert "${this.escapeString(title)}" message "${this.escapeString(message)}" buttons {${buttonList}} default button 1
      return button returned of result
    `;
    const result = await this.executor.executeAppleScript(script, {
      description: 'Show alert'
    });
    return result.success ? result.stdout.trim() : null;
  }

  /**
   * Show a text input dialog
   */
  async showPrompt(message: string, defaultAnswer: string = ''): Promise<string | null> {
    const script = `
      try
        set dialogResult to display dialog "${this.escapeString(message)}" default answer "${this.escapeString(defaultAnswer)}"
        return text returned of dialogResult
      on error
        return "CANCELLED"
      end try
    `;
    const result = await this.executor.executeAppleScript(script, {
      description: 'Show prompt'
    });

    if (result.success) {
      const output = result.stdout.trim();
      return output === 'CANCELLED' ? null : output;
    }
    return null;
  }

  /**
   * Show a file picker dialog
   */
  async showFilePicker(options: {
    prompt?: string;
    defaultLocation?: string;
    fileTypes?: string[];
    multiple?: boolean;
  } = {}): Promise<string[] | null> {
    const { prompt = 'Choose a file', defaultLocation, fileTypes, multiple = false } = options;

    let script = `choose file with prompt "${this.escapeString(prompt)}"`;
    
    if (defaultLocation) {
      script += ` default location POSIX file "${defaultLocation}"`;
    }
    if (fileTypes && fileTypes.length > 0) {
      script += ` of type {${fileTypes.map(t => `"${t}"`).join(', ')}}`;
    }
    if (multiple) {
      script += ` with multiple selections allowed`;
    }

    const result = await this.executor.executeAppleScript(script, {
      description: 'Show file picker'
    });

    if (result.success) {
      // Parse the result (alias format)
      const paths = result.stdout.split(', ').map(p => {
        const match = p.match(/alias "([^"]+)"/);
        return match ? match[1] : p;
      });
      return paths;
    }
    return null;
  }

  /**
   * Show a folder picker dialog
   */
  async showFolderPicker(prompt: string = 'Choose a folder'): Promise<string | null> {
    const script = `
      set chosenFolder to choose folder with prompt "${this.escapeString(prompt)}"
      return POSIX path of chosenFolder
    `;
    const result = await this.executor.executeAppleScript(script, {
      description: 'Show folder picker'
    });
    return result.success ? result.stdout.trim() : null;
  }

  // ============================================================================
  // Finder Operations
  // ============================================================================

  /**
   * Reveal a file in Finder
   */
  async revealInFinder(filePath: string): Promise<boolean> {
    const script = `
      tell application "Finder"
        reveal POSIX file "${this.escapeString(filePath)}"
        activate
      end tell
    `;
    const result = await this.executor.executeAppleScript(script, {
      description: `Reveal in Finder: ${filePath}`
    });
    return result.success;
  }

  /**
   * Get selected items in Finder
   */
  async getFinderSelection(): Promise<string[]> {
    const script = `
      tell application "Finder"
        set selectedItems to selection
        set itemPaths to {}
        repeat with anItem in selectedItems
          set end of itemPaths to POSIX path of (anItem as alias)
        end repeat
        return itemPaths
      end tell
    `;
    const result = await this.executor.executeAppleScript(script, {
      description: 'Get Finder selection'
    });

    if (result.success) {
      return result.stdout.split(', ').filter(Boolean);
    }
    return [];
  }

  /**
   * Open a file with default application
   */
  async openFile(filePath: string): Promise<boolean> {
    const result = await this.executor.execute('open', [filePath], {
      description: `Open file: ${filePath}`
    });
    return result.success;
  }

  /**
   * Open a file with a specific application
   */
  async openFileWith(filePath: string, appName: string): Promise<boolean> {
    const result = await this.executor.execute('open', ['-a', appName, filePath], {
      description: `Open ${filePath} with ${appName}`
    });
    return result.success;
  }

  /**
   * Open a URL in default browser
   */
  async openURL(url: string): Promise<boolean> {
    const script = `open location "${this.escapeString(url)}"`;
    const result = await this.executor.executeAppleScript(script, {
      description: `Open URL: ${url}`
    });
    return result.success;
  }

  // ============================================================================
  // System Operations
  // ============================================================================

  /**
   * Get system volume
   */
  async getVolume(): Promise<number> {
    const script = `output volume of (get volume settings)`;
    const result = await this.executor.executeAppleScript(script, {
      description: 'Get volume'
    });
    return result.success ? parseInt(result.stdout.trim(), 10) : 0;
  }

  /**
   * Set system volume
   */
  async setVolume(level: number): Promise<boolean> {
    const clampedLevel = Math.max(0, Math.min(100, level));
    const script = `set volume output volume ${clampedLevel}`;
    const result = await this.executor.executeAppleScript(script, {
      description: `Set volume to ${clampedLevel}`
    });
    return result.success;
  }

  /**
   * Mute/unmute system audio
   */
  async setMuted(muted: boolean): Promise<boolean> {
    const script = `set volume with output muted ${muted ? 'true' : 'false'}`;
    const result = await this.executor.executeAppleScript(script, {
      description: muted ? 'Mute audio' : 'Unmute audio'
    });
    return result.success;
  }

  /**
   * Get screen brightness (if supported)
   */
  async getBrightness(): Promise<number | null> {
    const result = await this.executor.execute('brightness', ['-l'], {
      description: 'Get brightness',
      timeout: 5000
    });

    if (result.success) {
      const match = result.stdout.match(/brightness\s+([\d.]+)/);
      return match ? parseFloat(match[1]) * 100 : null;
    }
    return null;
  }

  /**
   * Say text using text-to-speech
   */
  async say(text: string, voice?: string, rate?: number): Promise<boolean> {
    let script = `say "${this.escapeString(text)}"`;
    if (voice) {
      script += ` using "${voice}"`;
    }
    if (rate) {
      script += ` speaking rate ${rate}`;
    }

    const result = await this.executor.executeAppleScript(script, {
      description: 'Text to speech',
      timeout: 60000  // TTS can take a while
    });
    return result.success;
  }

  // ============================================================================
  // Menu Bar Interaction
  // ============================================================================

  /**
   * Click a menu item
   */
  async clickMenuItem(appName: string, menuPath: string[]): Promise<boolean> {
    if (menuPath.length < 2) return false;

    const menuScript = menuPath.slice(1).map((item, i) => 
      `menu item "${this.escapeString(item)}" of menu ${i === 0 ? `"${this.escapeString(menuPath[0])}"` : `1`} of menu bar item "${this.escapeString(menuPath[0])}"`
    ).join(' of ');

    const script = `
      tell application "System Events"
        tell process "${this.escapeString(appName)}"
          click ${menuScript} of menu bar 1
        end tell
      end tell
    `;

    const result = await this.executor.executeAppleScript(script, {
      description: `Click menu: ${menuPath.join(' > ')}`
    });
    return result.success;
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  private escapeString(str: string): string {
    return str
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '\\r')
      .replace(/\t/g, '\\t');
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

let appAutomationInstance: AppAutomationBridge | null = null;

export function getAppAutomation(): AppAutomationBridge {
  if (!appAutomationInstance) {
    appAutomationInstance = new AppAutomationBridge();
  }
  return appAutomationInstance;
}
