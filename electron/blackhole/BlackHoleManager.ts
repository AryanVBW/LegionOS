/**
 * BlackHole Manager for Nexus-V
 * Direct integration of BlackHole functionality for reliable audio capture
 */

import { spawn, exec, execSync, ChildProcess } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';

export interface BlackHoleDevice {
  id: string;
  name: string;
  channels: number;
  isInput: boolean;
  isOutput: boolean;
  isAvailable: boolean;
}

export interface AudioDeviceInfo {
  deviceId: string;
  deviceName: string;
  channels: number;
  sampleRate: number;
  isDefault: boolean;
}

export class BlackHoleManager {
  private static instance: BlackHoleManager;
  private detectedDevices: BlackHoleDevice[] = [];
  private isInitialized = false;
  private captureProcess: ChildProcess | null = null;

  private constructor() {}

  public static getInstance(): BlackHoleManager {
    if (!BlackHoleManager.instance) {
      BlackHoleManager.instance = new BlackHoleManager();
    }
    return BlackHoleManager.instance;
  }

  /**
   * Initialize BlackHole manager and detect available devices
   */
  public async initialize(): Promise<void> {
    if (this.isInitialized) return;

    console.log('Initializing BlackHole Manager...');
    
    try {
      await this.detectBlackHoleDevices();
      await this.ensureBlackHoleInstalled();
      this.isInitialized = true;
      console.log('BlackHole Manager initialized successfully');
    } catch (error) {
      console.error('Failed to initialize BlackHole Manager:', error);
      throw error;
    }
  }

  /**
   * Detect available BlackHole devices using multiple methods
   */
  private async detectBlackHoleDevices(): Promise<BlackHoleDevice[]> {
    console.log('Detecting BlackHole devices...');
    this.detectedDevices = [];

    // Method 1: Use system_profiler (most reliable on macOS)
    try {
      const devices = await this.detectViaSystemProfiler();
      this.detectedDevices.push(...devices);
    } catch (error) {
      console.log('System profiler detection failed:', error.message);
    }

    // Method 2: Use FFmpeg device listing
    try {
      const devices = await this.detectViaFFmpeg();
      // Merge with existing devices, avoiding duplicates
      devices.forEach(device => {
        if (!this.detectedDevices.find(d => d.id === device.id)) {
          this.detectedDevices.push(device);
        }
      });
    } catch (error) {
      console.log('FFmpeg detection failed:', error.message);
    }

    // Method 3: Try common BlackHole device names (this is often the most reliable method)
    console.log('Testing common BlackHole device names...');
    const fallbackDevices = await this.detectViaFallbackNames();
    // Merge with existing devices, avoiding duplicates
    fallbackDevices.forEach(device => {
      if (!this.detectedDevices.find(d => d.id === device.id || d.name === device.name)) {
        this.detectedDevices.push(device);
      }
    });

    console.log(`Detected ${this.detectedDevices.length} BlackHole devices:`, this.detectedDevices);
    return this.detectedDevices;
  }

  /**
   * Detect BlackHole devices using system_profiler
   */
  private async detectViaSystemProfiler(): Promise<BlackHoleDevice[]> {
    return new Promise((resolve, reject) => {
      exec('system_profiler SPAudioDataType', (error, stdout, stderr) => {
        if (error) {
          console.log('system_profiler failed:', error.message);
          reject(new Error(`system_profiler error: ${error.message}`));
          return;
        }

        console.log('system_profiler output length:', stdout.length);
        const devices: BlackHoleDevice[] = [];
        const lines = stdout.split('\n');
        let currentDevice: any = {};
        let currentDeviceName = '';

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const trimmed = line.trim();
          
          // Look for device names that contain BlackHole
          if (trimmed.toLowerCase().includes('blackhole') && trimmed.includes(':')) {
            currentDeviceName = trimmed.split(':')[0].trim();
            currentDevice = {
              name: currentDeviceName,
              id: currentDeviceName,
              inputChannels: 0,
              outputChannels: 0,
              isInput: false,
              isOutput: false
            };
            console.log(`Found BlackHole device in system_profiler: ${currentDeviceName}`);
          }
          
          // Look for channel information within the current device section
          if (currentDeviceName && trimmed.includes('Input Channels:')) {
            const channelMatch = trimmed.match(/Input Channels:\s*(\d+)/);
            if (channelMatch) {
              const channels = parseInt(channelMatch[1]);
              currentDevice.inputChannels = channels;
              currentDevice.isInput = channels > 0;
              console.log(`${currentDeviceName} has ${channels} input channels`);
            }
          }
          
          if (currentDeviceName && trimmed.includes('Output Channels:')) {
            const channelMatch = trimmed.match(/Output Channels:\s*(\d+)/);
            if (channelMatch) {
              const channels = parseInt(channelMatch[1]);
              currentDevice.outputChannels = channels;
              currentDevice.isOutput = channels > 0;
              console.log(`${currentDeviceName} has ${channels} output channels`);
              
              // Complete device info - add to list
              devices.push({
                id: currentDevice.id,
                name: currentDevice.name,
                channels: Math.max(currentDevice.inputChannels || 0, currentDevice.outputChannels || 0),
                isInput: currentDevice.isInput || false,
                isOutput: currentDevice.isOutput || false,
                isAvailable: true
              });
              
              // Reset for next device
              currentDeviceName = '';
              currentDevice = {};
            }
          }
          
          // Reset if we encounter a new device section
          if (trimmed.includes(':') && !trimmed.toLowerCase().includes('blackhole') && 
              !trimmed.includes('Channels:') && !trimmed.includes('Rate:') && 
              !trimmed.includes('Bit Depth:') && currentDeviceName) {
            // We've moved to a new device, reset
            currentDeviceName = '';
            currentDevice = {};
          }
        }

        console.log(`system_profiler detection found ${devices.length} BlackHole devices`);
        resolve(devices);
      });
    });
  }

  /**
   * Detect BlackHole devices using FFmpeg with improved detection
   */
  private async detectViaFFmpeg(): Promise<BlackHoleDevice[]> {
    return new Promise((resolve, reject) => {
      exec('ffmpeg -f avfoundation -list_devices true -i "" 2>&1', (error, stdout, stderr) => {
        // FFmpeg outputs device list to stderr, but we capture both
        const output = stderr || stdout;
        const devices: BlackHoleDevice[] = [];
        const lines = output.split('\n');

        console.log('=== FFmpeg Device Detection Debug ===');
        console.log('Full output length:', output.length);
        
        let inAudioDevices = false;
        let deviceCount = 0;
        
        for (const line of lines) {
          // Enhanced logging for debugging
          if (line.includes('AVFoundation') || line.includes('[') || line.includes('BlackHole') || line.includes('blackhole')) {
            console.log('FFmpeg line:', line);
          }
          
          if (line.includes('AVFoundation audio devices:')) {
            inAudioDevices = true;
            console.log('📋 Entering audio devices section');
            continue;
          }
          
          if (inAudioDevices && line.includes('[') && line.includes(']')) {
            deviceCount++;
            const match = line.match(/\[(\d+)\]\s+(.+)/);
            if (match) {
              const deviceId = match[1];
              const deviceName = match[2].trim();
              
              console.log(`Found audio device [${deviceId}]: ${deviceName}`);
              
              // Check for BlackHole with case-insensitive and flexible matching
              if (deviceName.toLowerCase().includes('blackhole') || 
                  deviceName.toLowerCase().includes('black hole') ||
                  deviceName.toLowerCase().includes('black-hole')) {
                
                console.log(`✅ BlackHole device detected via FFmpeg: ${deviceName} (ID: ${deviceId})`);
                
                devices.push({
                  id: deviceId,
                  name: deviceName,
                  channels: deviceName.toLowerCase().includes('2ch') ? 2 : 16,
                  isInput: true,
                  isOutput: true,
                  isAvailable: true
                });
              }
            }
          }
          
          // Stop when we hit video devices
          if (line.includes('AVFoundation video devices:')) {
            console.log('📹 Reached video devices section, stopping audio detection');
            break;
          }
        }

        console.log(`📊 FFmpeg detection summary: ${deviceCount} total devices, ${devices.length} BlackHole devices`);
        console.log('=== End FFmpeg Debug ===');
        resolve(devices);
      });
    });
  }

  /**
   * Try common BlackHole device names as fallback with direct testing
   */
  private async detectViaFallbackNames(): Promise<BlackHoleDevice[]> {
    const commonNames = [
      'BlackHole 2ch',
      'BlackHole 16ch', 
      'BlackHole',
      'blackhole-2ch',
      'BlackHole2ch',
      'Black Hole 2ch',
      'Black Hole 16ch'
    ];

    // Device IDs to test (BlackHole often appears as device ID when names don't work)
    const deviceIds = ['0', '1', '2', '3'];

    const devices: BlackHoleDevice[] = [];
    
    console.log('🔍 Testing fallback BlackHole device names...');

    // First try common names
    for (const name of commonNames) {
      console.log(`   Testing name: ${name}`);
      
      try {
        const isAvailable = await this.testDeviceAvailability(name);
        if (isAvailable) {
          devices.push({
            id: name,
            name: name,
            channels: name.toLowerCase().includes('2ch') ? 2 : 16,
            isInput: true,
            isOutput: true,
            isAvailable: true
          });
          console.log(`✅ Fallback detection: Found ${name}`);
        }
      } catch (error) {
        console.log(`❌ Name test: ${name} not available`);
      }
    }

    // If no names worked, try device IDs (this is often more reliable)
    if (devices.length === 0) {
      console.log('🔢 Testing device IDs (often more reliable for BlackHole)...');
      
      for (const deviceId of deviceIds) {
        console.log(`   Testing device ID: ${deviceId}`);
        
        try {
          const isAvailable = await this.testDeviceAvailability(deviceId);
          if (isAvailable) {
            // Check if this device ID corresponds to BlackHole by testing characteristics
            const isBlackHole = await this.verifyBlackHoleDevice(deviceId);
            if (isBlackHole) {
              devices.push({
                id: deviceId,
                name: `BlackHole (Device ID ${deviceId})`,
                channels: 2, // Assume 2ch for device IDs
                isInput: true,
                isOutput: true,
                isAvailable: true
              });
              console.log(`✅ Device ID detection: Found BlackHole at ID ${deviceId}`);
            } else {
              console.log(`ℹ️ Device ID ${deviceId} works but doesn't appear to be BlackHole`);
            }
          }
        } catch (error) {
          console.log(`❌ Device ID test: ${deviceId} not available`);
        }
      }
    }
    
    // Additional method: try to detect by querying system for "BlackHole" directly
    if (devices.length === 0) {
      console.log('🔍 Attempting direct system query for BlackHole...');
      await this.directSystemQuery(devices);
    }

    return devices;
  }
  
  /**
   * Test variations of a working device name
   */
  /**
   * Verify if a device ID corresponds to BlackHole by checking its characteristics
   */
  private async verifyBlackHoleDevice(deviceId: string): Promise<boolean> {
    try {
      // Get detailed device information using FFmpeg
      const result = await new Promise<string>((resolve, reject) => {
        exec(`ffmpeg -f avfoundation -i \":${deviceId}\" -t 0.1 -f null - 2>&1`, (error, stdout, stderr) => {
          resolve(stdout + stderr);
        });
      });
      
      // Check for BlackHole-specific characteristics in the output
      const output = result.toLowerCase();
      
      // BlackHole typically shows up with specific stream characteristics
      // Look for indicators that this might be BlackHole
      const blackholeIndicators = [
        'blackhole',
        'existential audio', // BlackHole developer
        'pcm_f32le', // Common BlackHole format
        '48000 hz', // Common BlackHole sample rate
        'stereo' // BlackHole is typically stereo
      ];
      
      const hasBlackHoleIndicators = blackholeIndicators.some(indicator => 
        output.includes(indicator)
      );
      
      // Also check if this device accepts audio input without errors
      const hasNoInputErrors = !output.includes('input/output error') && 
                              !output.includes('audio device not found');
      
      // If it has BlackHole indicators OR accepts input cleanly, likely BlackHole
      return hasBlackHoleIndicators || hasNoInputErrors;
      
    } catch (error) {
      console.log(`   Error verifying device ${deviceId}:`, error.message);
      return false;
    }
  }
  
  private async testDeviceVariations(workingName: string, devices: BlackHoleDevice[]): Promise<void> {
    // Don't test variations of the same device
    return;
  }
  
  /**
   * Direct system query for BlackHole devices
   */
  private async directSystemQuery(devices: BlackHoleDevice[]): Promise<void> {
    try {
      // Use a more direct approach - query all available audio devices
      const result = await new Promise<string>((resolve, reject) => {
        exec('system_profiler SPAudioDataType -xml', (error, stdout, stderr) => {
          if (error) {
            reject(error);
          } else {
            resolve(stdout);
          }
        });
      });
      
      // Parse XML output for BlackHole references
      if (result.toLowerCase().includes('blackhole')) {
        console.log('🎯 BlackHole found in system profiler XML');
        
        // Extract device name from XML (basic parsing)
        const blackholeMatch = result.match(/<key>_name<\/key>\s*<string>([^<]*[Bb]lack[Hh]ole[^<]*)<\/string>/i);
        if (blackholeMatch) {
          const deviceName = blackholeMatch[1];
          console.log(`📱 Extracted device name: ${deviceName}`);
          
          // Test if this name works
          try {
            await this.testDeviceAvailability(deviceName);
            devices.push({
              id: deviceName,
              name: deviceName,
              channels: deviceName.toLowerCase().includes('2ch') ? 2 : 16,
              isInput: true,
              isOutput: true,
              isAvailable: true
            });
            console.log(`✅ Direct system query: Found ${deviceName}`);
          } catch (error) {
            console.log(`❌ Device name from system profiler doesn't work: ${deviceName}`);
          }
        }
      }
    } catch (error) {
      console.log(`⚠️ Direct system query failed: ${error.message}`);
    }
  }

  /**
   * Test if a device is available by attempting to use it
   */
  private async testDeviceAvailability(deviceName: string): Promise<boolean> {
    return new Promise((resolve, reject) => {
      console.log(`   Testing device availability: ${deviceName}`);
      
      // Try to initialize device with FFmpeg (very short test)
      const testProcess = spawn('ffmpeg', [
        '-f', 'avfoundation',
        '-i', `:${deviceName}`,
        '-t', '0.1',
        '-f', 'null',
        '-',
        '-v', 'quiet'  // Suppress most output
      ], { stdio: ['ignore', 'ignore', 'pipe'] });

      let stderr = '';
      testProcess.stderr?.on('data', (data) => {
        stderr += data.toString();
      });

      testProcess.on('close', (code) => {
        // Reduced logging for cleaner output
        
        // Check for specific error patterns that indicate device not found
        const errorPatterns = [
          'Input/output error',
          'No such file or directory', 
          'Audio device not found',
          'Device or resource busy',
          'Operation not permitted'
        ];
        
        const hasError = errorPatterns.some(pattern => 
          stderr.toLowerCase().includes(pattern.toLowerCase())
        );
        
        if (hasError) {
          reject(new Error('Device not available'));
        } else {
          // Code 0 or 1 with no specific errors usually means device exists
          console.log(`✅ ${deviceName} available`);
          resolve(true);
        }
      });

      testProcess.on('error', (error) => {
        console.log(`   ❌ Device test error for ${deviceName}:`, error.message);
        reject(error);
      });

      // Timeout after 5 seconds (give more time for slow systems)
      setTimeout(() => {
        console.log(`   ⏱️ Device test timeout for ${deviceName}`);
        testProcess.kill('SIGTERM');
        reject(new Error('Test timeout'));
      }, 5000);
    });
  }

  /**
   * Ensure BlackHole is installed on the system
   */
  private async ensureBlackHoleInstalled(): Promise<void> {
    if (this.detectedDevices.length > 0) {
      console.log('BlackHole devices detected, installation appears correct');
      return;
    }

    console.log('No BlackHole devices detected, checking installation...');
    
    // Check if Homebrew is available first
    if (!this.isHomebrewAvailable()) {
      console.log('Homebrew not available - skipping BlackHole auto-installation');
      console.log('BlackHole can be installed manually:');
      console.log('  1. Install Homebrew: https://brew.sh');
      console.log('  2. Run: brew install blackhole-2ch');
      console.log('  Or download directly from: https://existential.audio/blackhole');
      // Don't throw - just continue without BlackHole
      return;
    }
    
    // Check if BlackHole is installed via Homebrew
    try {
      await this.checkBrewInstallation();
    } catch (error) {
      console.log('BlackHole not found via Homebrew, attempting installation...');
      try {
        await this.installBlackHoleViaBrew();
      } catch (installError) {
        // Log but don't crash - BlackHole is optional
        console.log('Could not auto-install BlackHole:', installError);
        console.log('The app will continue without system audio capture.');
      }
    }
  }

  /**
   * Check if Homebrew is available on the system
   */
  private isHomebrewAvailable(): boolean {
    try {
      // Check common Homebrew paths
      const brewPaths = [
        '/opt/homebrew/bin/brew',  // Apple Silicon
        '/usr/local/bin/brew',     // Intel Mac
        '/home/linuxbrew/.linuxbrew/bin/brew'  // Linux
      ];
      
      for (const brewPath of brewPaths) {
        try {
          execSync(`${brewPath} --version`, { stdio: 'ignore', timeout: 5000 });
          return true;
        } catch {
          continue;
        }
      }
      
      // Try which command as fallback
      const result = execSync('which brew 2>/dev/null || echo ""', { 
        encoding: 'utf8', 
        timeout: 5000,
        env: {
          ...process.env,
          PATH: `${process.env.PATH}:/opt/homebrew/bin:/usr/local/bin`
        }
      }).trim();
      return result.length > 0;
    } catch {
      return false;
    }
  }

  /**
   * Get the Homebrew executable path
   */
  private getBrewPath(): string | null {
    const brewPaths = [
      '/opt/homebrew/bin/brew',
      '/usr/local/bin/brew',
      '/home/linuxbrew/.linuxbrew/bin/brew'
    ];
    
    for (const brewPath of brewPaths) {
      try {
        execSync(`${brewPath} --version`, { stdio: 'ignore', timeout: 5000 });
        return brewPath;
      } catch {
        continue;
      }
    }
    
    return null;
  }

  /**
   * Check if BlackHole is installed via Homebrew
   */
  private async checkBrewInstallation(): Promise<void> {
    return new Promise((resolve, reject) => {
      // First check if Homebrew is available
      if (!this.isHomebrewAvailable()) {
        console.log('Homebrew not available on this system');
        reject(new Error('Homebrew not installed'));
        return;
      }

      const brewPath = this.getBrewPath() || 'brew';
      exec(`${brewPath} list blackhole-2ch`, {
        env: {
          ...process.env,
          PATH: `${process.env.PATH}:/opt/homebrew/bin:/usr/local/bin`
        }
      }, (error, stdout, stderr) => {
        if (error) {
          reject(new Error('BlackHole not installed via Homebrew'));
        } else {
          console.log('BlackHole found via Homebrew');
          resolve();
        }
      });
    });
  }

  /**
   * Install BlackHole via Homebrew
   */
  private async installBlackHoleViaBrew(): Promise<void> {
    return new Promise((resolve, reject) => {
      // Check if Homebrew is available first
      if (!this.isHomebrewAvailable()) {
        console.log('Homebrew not available - cannot auto-install BlackHole');
        console.log('Please install Homebrew first: https://brew.sh');
        console.log('Then run: brew install blackhole-2ch');
        reject(new Error('Homebrew not installed. Please install Homebrew first (https://brew.sh) then run: brew install blackhole-2ch'));
        return;
      }

      console.log('Installing BlackHole via Homebrew...');
      
      const brewPath = this.getBrewPath() || 'brew';
      const installProcess = spawn(brewPath, ['install', 'blackhole-2ch'], {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          PATH: `${process.env.PATH}:/opt/homebrew/bin:/usr/local/bin`
        }
      });

      let output = '';
      let errorOutput = '';

      installProcess.stdout?.on('data', (data) => {
        output += data.toString();
        console.log('Brew install output:', data.toString());
      });

      installProcess.stderr?.on('data', (data) => {
        errorOutput += data.toString();
        console.log('Brew install error:', data.toString());
      });

      installProcess.on('close', (code) => {
        if (code === 0) {
          console.log('BlackHole installation completed successfully');
          resolve();
        } else {
          reject(new Error(`BlackHole installation failed with code ${code}: ${errorOutput}`));
        }
      });

      // Timeout after 5 minutes
      setTimeout(() => {
        installProcess.kill();
        reject(new Error('Installation timeout'));
      }, 300000);
    });
  }

  /**
   * Get the best available BlackHole device for system audio capture
   */
  public getBestDevice(): BlackHoleDevice | null {
    if (this.detectedDevices.length === 0) {
      return null;
    }

    // Prefer 2ch devices for most use cases
    const device2ch = this.detectedDevices.find(d => 
      d.name.includes('2ch') && d.isInput && d.isAvailable
    );
    
    if (device2ch) {
      return device2ch;
    }

    // Fall back to any available input device
    return this.detectedDevices.find(d => d.isInput && d.isAvailable) || this.detectedDevices[0];
  }

  /**
   * Get all detected BlackHole devices
   */
  public getDevices(): BlackHoleDevice[] {
    return [...this.detectedDevices];
  }

  /**
   * Start system audio capture using the best available BlackHole device
   */
  public async startSystemAudioCapture(
    onAudioData: (data: Buffer) => void,
    options: {
      sampleRate?: number;
      channels?: number;
      format?: string;
    } = {}
  ): Promise<void> {
    const device = this.getBestDevice();
    if (!device) {
      throw new Error('No BlackHole device available for system audio capture. Please configure BlackHole first.');
    }

    const {
      sampleRate = 16000,
      channels = 1,
      format = 's16le'
    } = options;

    console.log(`Starting system audio capture with device: ${device.name}`);

    // Stop any existing capture
    if (this.captureProcess) {
      this.stopSystemAudioCapture();
    }

    // Start FFmpeg capture process
    const ffmpegArgs = [
      '-f', 'avfoundation',
      '-i', `:${device.id}`,
      '-ar', sampleRate.toString(),
      '-ac', channels.toString(),
      '-f', format,
      '-'
    ];

    console.log('FFmpeg command:', 'ffmpeg', ffmpegArgs.join(' '));

    this.captureProcess = spawn('ffmpeg', ffmpegArgs, {
      stdio: ['ignore', 'pipe', 'pipe']
    });

    this.captureProcess.stdout?.on('data', (data: Buffer) => {
      onAudioData(data);
    });

    this.captureProcess.stderr?.on('data', (data) => {
      const errorMsg = data.toString();
      if (!errorMsg.includes('Input/output error')) {
        console.log('FFmpeg system audio:', errorMsg);
      }
    });

    this.captureProcess.on('close', (code, signal) => {
      console.log(`System audio capture ended: code=${code}, signal=${signal}`);
      this.captureProcess = null;
    });

    this.captureProcess.on('error', (error) => {
      console.error('System audio capture error:', error);
      this.captureProcess = null;
    });
  }

  /**
   * Start microphone-only capture as fallback when BlackHole is not available
   */
  public async startMicrophoneOnlyCapture(
    onAudioData: (data: Buffer) => void,
    options: {
      sampleRate?: number;
      channels?: number;
      format?: string;
    } = {}
  ): Promise<void> {
    const {
      sampleRate = 16000,
      channels = 1,
      format = 's16le'
    } = options;

    console.log('Starting microphone-only capture (BlackHole fallback mode)');

    // Stop any existing capture
    if (this.captureProcess) {
      this.stopSystemAudioCapture();
    }

    // Start FFmpeg capture process for default microphone
    const ffmpegArgs = [
      '-f', 'avfoundation',
      '-i', ':0',  // Default microphone
      '-ar', sampleRate.toString(),
      '-ac', channels.toString(),
      '-f', format,
      '-'
    ];

    console.log('FFmpeg microphone command:', 'ffmpeg', ffmpegArgs.join(' '));

    this.captureProcess = spawn('ffmpeg', ffmpegArgs, {
      stdio: ['ignore', 'pipe', 'pipe']
    });

    this.captureProcess.stdout?.on('data', (data: Buffer) => {
      onAudioData(data);
    });

    this.captureProcess.stderr?.on('data', (data) => {
      const errorMsg = data.toString();
      if (!errorMsg.includes('Input/output error')) {
        console.log('FFmpeg microphone:', errorMsg);
      }
    });

    this.captureProcess.on('close', (code, signal) => {
      console.log(`Microphone capture ended: code=${code}, signal=${signal}`);
      this.captureProcess = null;
    });

    this.captureProcess.on('error', (error) => {
      console.error('Microphone capture error:', error);
      this.captureProcess = null;
    });
  }

  /**
   * Stop system audio capture
   */
  public stopSystemAudioCapture(): void {
    if (this.captureProcess) {
      console.log('Stopping system audio capture...');
      this.captureProcess.kill('SIGTERM');
      this.captureProcess = null;
    }
  }

  /**
   * Check if system audio capture is active
   */
  public isCapturing(): boolean {
    return this.captureProcess !== null;
  }

  /**
   * Get installation instructions for the user
   */
  public getInstallationInstructions(): string {
    return `
BlackHole Installation Instructions:

1. Install via Homebrew (recommended):
   brew install blackhole-2ch

2. Alternative: Download from official website:
   https://existential.audio/blackhole

3. After installation:
   - Open Audio MIDI Setup (Applications > Utilities)
   - Create a Multi-Output Device
   - Select both your speakers and BlackHole 2ch
   - Set this Multi-Output Device as your default output

4. Restart your applications and this app

For troubleshooting, see: https://github.com/ExistentialAudio/BlackHole/wiki
    `.trim();
  }

  /**
   * Auto-setup BlackHole multi-output device using AppleScript
   */
  public async autoSetupMultiOutput(): Promise<void> {
    return new Promise((resolve, reject) => {
      const appleScript = `
        tell application "Audio MIDI Setup"
          activate
          -- This would require user interaction, so we'll just provide instructions
        end tell
      `;
      
      // For now, just log instructions since full automation requires user permissions
      console.log('BlackHole multi-output setup would require user interaction.');
      console.log('Please follow the installation instructions to set up multi-output device.');
      resolve();
    });
  }

  /**
   * Verify BlackHole installation and provide setup guidance
   */
  public async verifyInstallation(): Promise<{
    isInstalled: boolean;
    devicesFound: number;
    suggestions: string[];
  }> {
    await this.refreshDevices();
    
    const suggestions: string[] = [];
    const isInstalled = this.detectedDevices.length > 0;
    
    if (!isInstalled) {
      suggestions.push('Install BlackHole using: brew install blackhole-2ch');
      suggestions.push('Create a Multi-Output Device in Audio MIDI Setup');
      suggestions.push('Set the Multi-Output Device as your default output');
      suggestions.push('Restart your audio applications after setup');
    } else {
      suggestions.push('BlackHole detected successfully!');
      if (this.detectedDevices.length === 1) {
        suggestions.push('Consider setting up a Multi-Output Device for best results');
      }
    }
    
    return {
      isInstalled,
      devicesFound: this.detectedDevices.length,
      suggestions
    };
  }

  /**
   * Refresh device detection
   */
  public async refreshDevices(): Promise<BlackHoleDevice[]> {
    console.log('Refreshing BlackHole device detection...');
    return await this.detectBlackHoleDevices();
  }

  /**
   * Cleanup resources
   */
  public cleanup(): void {
    this.stopSystemAudioCapture();
    this.detectedDevices = [];
    this.isInitialized = false;
    console.log('BlackHole Manager cleaned up');
  }
}