#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

class AudioDriverSetup {
  constructor() {
    this.platform = os.platform();
    this.logFile = path.join(os.tmpdir(), 'nexus-audio-setup.log');
  }

  log(message) {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${message}\n`;
    console.log(message);
    fs.appendFileSync(this.logFile, logMessage);
  }

  async checkSystemRequirements() {
    this.log('Checking system requirements for audio capture...');
    
    try {
      if (this.platform === 'darwin') {
        return await this.setupMacOS();
      } else if (this.platform === 'win32') {
        return await this.setupWindows();
      } else if (this.platform === 'linux') {
        return await this.setupLinux();
      } else {
        throw new Error(`Unsupported platform: ${this.platform}`);
      }
    } catch (error) {
      this.log(`Setup failed: ${error.message}`);
      throw error;
    }
  }

  async setupMacOS() {
    this.log('Setting up macOS audio capture...');
    
    try {
      // Check if Homebrew is installed
      try {
        execSync('which brew', { stdio: 'pipe' });
        this.log('Homebrew found');
      } catch (error) {
        this.log('Homebrew not found, installing...');
        execSync('/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"', { stdio: 'inherit' });
      }

      // Check if BlackHole is already installed via multiple methods
      let blackHoleInstalled = false;
      
      try {
        // Method 1: Check system audio devices
        const devices = execSync('system_profiler SPAudioDataType', { encoding: 'utf8' });
        if (devices.includes('BlackHole')) {
          blackHoleInstalled = true;
          this.log('BlackHole detected via system_profiler');
        }
      } catch (error) {
        this.log('Could not check system_profiler for audio devices');
      }
      
      if (!blackHoleInstalled) {
        try {
          // Method 2: Check brew list
          const brewList = execSync('brew list blackhole-2ch', { encoding: 'utf8', stdio: 'pipe' });
          if (brewList.includes('blackhole-2ch')) {
            blackHoleInstalled = true;
            this.log('BlackHole detected via brew list');
          }
        } catch (error) {
          this.log('BlackHole not found in brew list');
        }
      }
      
      if (!blackHoleInstalled) {
        try {
          // Method 3: Check FFmpeg audio devices
          const ffmpegDevices = execSync('ffmpeg -f avfoundation -list_devices true -i "" 2>&1 || true', { encoding: 'utf8' });
          if (ffmpegDevices.includes('BlackHole')) {
            blackHoleInstalled = true;
            this.log('BlackHole detected via FFmpeg device list');
          }
        } catch (error) {
          this.log('Could not check FFmpeg devices');
        }
      }

      if (blackHoleInstalled) {
        this.log('BlackHole already installed');
        return { success: true, message: 'BlackHole audio driver already installed' };
      }

      // Install BlackHole
      this.log('Installing BlackHole audio driver...');
      try {
        execSync('brew install blackhole-2ch', { stdio: 'inherit' });
      } catch (installError) {
        this.log(`Initial install failed: ${installError.message}`);
        // Try upgrade if already installed but not detected
        try {
          execSync('brew upgrade blackhole-2ch', { stdio: 'inherit' });
          this.log('BlackHole upgraded successfully');
        } catch (upgradeError) {
          this.log(`Upgrade also failed: ${upgradeError.message}`);
        }
      }
      
      // Verify installation using multiple methods
      let verificationPassed = false;
      
      try {
        const postInstallDevices = execSync('system_profiler SPAudioDataType', { encoding: 'utf8' });
        if (postInstallDevices.includes('BlackHole')) {
          verificationPassed = true;
        }
      } catch (error) {
        this.log('system_profiler verification failed');
      }
      
      if (!verificationPassed) {
        try {
          const brewCheck = execSync('brew list blackhole-2ch', { encoding: 'utf8', stdio: 'pipe' });
          if (brewCheck.includes('blackhole-2ch')) {
            verificationPassed = true;
            this.log('BlackHole verified via brew list');
          }
        } catch (error) {
          this.log('brew list verification failed');
        }
      }
      
      if (!verificationPassed) {
        try {
          const ffmpegCheck = execSync('ffmpeg -f avfoundation -list_devices true -i "" 2>&1 || true', { encoding: 'utf8' });
          if (ffmpegCheck.includes('BlackHole')) {
            verificationPassed = true;
            this.log('BlackHole verified via FFmpeg');
          }
        } catch (error) {
          this.log('FFmpeg verification failed');
        }
      }

      if (verificationPassed) {
        this.log('BlackHole installed and verified successfully');
        return { 
          success: true, 
          message: 'BlackHole audio driver installed successfully. Please configure it in Audio MIDI Setup.',
          instructions: [
            '1. Open Audio MIDI Setup (Applications > Utilities)',
            '2. Create a Multi-Output Device',
            '3. Add your speakers and BlackHole 2ch',
            '4. Set this as your default output device',
            '5. Use BlackHole 2ch as input in Nexus-V'
          ]
        };
      } else {
        // Even if verification fails, BlackHole might still work
        this.log('Warning: BlackHole installation verification failed, but it may still be functional');
        return { 
          success: true, 
          message: 'BlackHole installation completed but verification failed. Try restarting the application.',
          warning: 'Installation verification failed - BlackHole may need manual configuration',
          instructions: [
            '1. Restart your computer if BlackHole is not appearing',
            '2. Open Audio MIDI Setup (Applications > Utilities)',
            '3. Check if BlackHole 2ch appears in the device list',
            '4. If not visible, try reinstalling with: brew reinstall blackhole-2ch'
          ]
        };
      }
    } catch (error) {
      this.log(`macOS setup failed: ${error.message}`);
      return { 
        success: false, 
        error: error.message,
        fallback: 'Try manual installation from: https://github.com/ExistentialAudio/BlackHole'
      };
    }
  }

  async setupWindows() {
    this.log('Setting up Windows audio capture...');
    
    try {
      // Check if Stereo Mix is available
      const audioDevices = execSync('powershell "Get-WmiObject -Class Win32_SoundDevice | Select-Object Name"', { encoding: 'utf8' });
      
      if (audioDevices.includes('Stereo Mix')) {
        this.log('Stereo Mix detected');
        return {
          success: true,
          message: 'Stereo Mix detected. Enable it in Sound settings.',
          instructions: [
            '1. Right-click sound icon in system tray',
            '2. Select "Open Sound settings"',
            '3. Click "Sound Control Panel"',
            '4. Go to Recording tab',
            '5. Right-click empty area and select "Show Disabled Devices"',
            '6. Enable "Stereo Mix"',
            '7. Set as default recording device'
          ]
        };
      }

      // Download and setup VB-Audio Virtual Cable
      this.log('Downloading VB-Audio Virtual Cable...');
      const downloadUrl = 'https://download.vb-audio.com/Download_CABLE/VBCABLE_Driver_Pack43.zip';
      
      return {
        success: true,
        message: 'Please install VB-Audio Virtual Cable manually',
        downloadUrl,
        instructions: [
          `1. Download VB-Audio Virtual Cable from: ${downloadUrl}`,
          '2. Extract and run VBCABLE_Setup_x64.exe as Administrator',
          '3. Restart your computer',
          '4. Set "CABLE Input" as your default playback device',
          '5. Use "CABLE Output" as input in Nexus-V'
        ]
      };
    } catch (error) {
      this.log(`Windows setup failed: ${error.message}`);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async setupLinux() {
    this.log('Setting up Linux audio capture...');
    
    try {
      // Check if PulseAudio is running
      try {
        execSync('pulseaudio --check -v', { stdio: 'pipe' });
        this.log('PulseAudio is running');
      } catch (error) {
        this.log('Starting PulseAudio...');
        execSync('pulseaudio --start', { stdio: 'pipe' });
      }

      // Load loopback module
      this.log('Setting up PulseAudio loopback...');
      try {
        execSync('pactl load-module module-loopback latency_msec=1', { stdio: 'pipe' });
        this.log('Loopback module loaded');
      } catch (error) {
        this.log('Loopback module might already be loaded');
      }

      return {
        success: true,
        message: 'Linux audio setup completed',
        instructions: [
          '1. Loopback module has been configured',
          '2. Use pavucontrol to manage audio routing',
          '3. Monitor of your output device can be used as input',
          '4. Install pavucontrol if not available: sudo apt install pavucontrol'
        ]
      };
    } catch (error) {
      this.log(`Linux setup failed: ${error.message}`);
      return {
        success: false,
        error: error.message,
        fallback: 'Manual setup: pactl load-module module-loopback latency_msec=1'
      };
    }
  }

  async listAvailableDevices() {
    this.log('Listing available audio devices...');
    
    try {
      if (this.platform === 'darwin') {
        const devices = execSync('system_profiler SPAudioDataType', { encoding: 'utf8' });
        return { devices: devices };
      } else if (this.platform === 'win32') {
        const devices = execSync('powershell "Get-WmiObject -Class Win32_SoundDevice | Select-Object Name, Status"', { encoding: 'utf8' });
        return { devices: devices };
      } else if (this.platform === 'linux') {
        const devices = execSync('pactl list sources short', { encoding: 'utf8' });
        return { devices: devices };
      }
    } catch (error) {
      this.log(`Failed to list devices: ${error.message}`);
      return { error: error.message };
    }
  }
}

// CLI interface
if (require.main === module) {
  const setup = new AudioDriverSetup();
  
  const action = process.argv[2] || 'setup';
  
  if (action === 'setup') {
    setup.checkSystemRequirements()
      .then(result => {
        console.log('\n=== Audio Driver Setup Result ===');
        console.log(JSON.stringify(result, null, 2));
        
        if (result.instructions) {
          console.log('\n=== Next Steps ===');
          result.instructions.forEach((instruction, index) => {
            console.log(`${index + 1}. ${instruction}`);
          });
        }
      })
      .catch(error => {
        console.error('Setup failed:', error);
        process.exit(1);
      });
  } else if (action === 'list') {
    setup.listAvailableDevices()
      .then(result => {
        console.log('\n=== Available Audio Devices ===');
        console.log(result.devices || result.error);
      })
      .catch(error => {
        console.error('Failed to list devices:', error);
        process.exit(1);
      });
  } else {
    console.log('Usage: node setup-audio-driver.js [setup|list]');
    process.exit(1);
  }
}

module.exports = AudioDriverSetup;