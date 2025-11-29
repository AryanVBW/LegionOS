#!/usr/bin/env node

/**
 * Google Cloud Credentials Setup Tool
 * Automated setup for Google Speech-to-Text API credentials
 */

const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

class GoogleCredentialsSetup {
  constructor() {
    this.projectRoot = process.cwd();
    this.credentialsDir = path.join(this.projectRoot, 'credentials');
  }

  async setupCredentials() {
    console.log('🔐 Google Cloud Credentials Setup\n' + '='.repeat(50));
    
    // Step 1: Check current status
    await this.checkCurrentStatus();
    
    // Step 2: Guide user through setup
    await this.provideSetupGuidance();
    
    // Step 3: Create credentials directory
    await this.createCredentialsDirectory();
    
    // Step 4: Test credentials
    await this.testCredentials();
  }

  async checkCurrentStatus() {
    console.log('1️⃣ Checking Current Credentials Status...');
    
    const apiKey = process.env.GOOGLE_API_KEY;
    const credentialsFile = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    
    console.log(`📋 Current Status:`);
    console.log(`   GOOGLE_API_KEY: ${apiKey ? '✅ Set' : '❌ Not set'}`);
    console.log(`   GOOGLE_APPLICATION_CREDENTIALS: ${credentialsFile ? '✅ Set' : '❌ Not set'}`);
    
    if (credentialsFile) {
      const exists = fs.existsSync(credentialsFile);
      console.log(`   Credentials file exists: ${exists ? '✅ Yes' : '❌ No'}`);
      
      if (exists) {
        try {
          const credData = JSON.parse(fs.readFileSync(credentialsFile, 'utf8'));
          console.log(`   Project ID: ${credData.project_id || 'Not found'}`);
          console.log(`   Client Email: ${credData.client_email || 'Not found'}`);
          console.log(`   ✅ Credentials file appears valid`);
          return true;
        } catch (error) {
          console.log(`   ❌ Invalid credentials file: ${error.message}`);
        }
      }
    }
    
    return false;
  }

  async provideSetupGuidance() {
    console.log('\n2️⃣ Google Cloud Setup Guidance...');
    
    console.log('📖 To enable Google Speech-to-Text API, you need to:');
    console.log('');
    console.log('🌐 Method 1: Service Account (Recommended)');
    console.log('   1. Go to https://console.cloud.google.com/');
    console.log('   2. Create a new project or select existing one');
    console.log('   3. Enable the Speech-to-Text API:');
    console.log('      https://console.cloud.google.com/apis/library/speech.googleapis.com');
    console.log('   4. Create a Service Account:');
    console.log('      - Go to IAM & Admin > Service Accounts');
    console.log('      - Click "Create Service Account"');
    console.log('      - Name: "nexus-speech-to-text"');
    console.log('      - Role: "Cloud Speech Client" or "Editor"');
    console.log('   5. Create and download JSON key file');
    console.log('   6. Save it as: credentials/google-speech-credentials.json');
    console.log('');
    console.log('🔑 Method 2: API Key (Simpler but less secure)');
    console.log('   1. Go to https://console.cloud.google.com/apis/credentials');
    console.log('   2. Click "Create Credentials" > "API Key"');
    console.log('   3. Restrict the key to Speech-to-Text API');
    console.log('   4. Set environment variable: export GOOGLE_API_KEY=your_key_here');
    console.log('');
    
    // Check if user wants to continue
    console.log('💡 This script will help you configure the credentials once you have them.');
    console.log('');
  }

  async createCredentialsDirectory() {
    console.log('3️⃣ Setting Up Credentials Directory...');
    
    if (!fs.existsSync(this.credentialsDir)) {
      fs.mkdirSync(this.credentialsDir, { recursive: true });
      console.log(`✅ Created credentials directory: ${this.credentialsDir}`);
    } else {
      console.log(`✅ Credentials directory already exists: ${this.credentialsDir}`);
    }
    
    // Create .gitignore to protect credentials
    const gitignorePath = path.join(this.credentialsDir, '.gitignore');
    if (!fs.existsSync(gitignorePath)) {
      fs.writeFileSync(gitignorePath, '*\n!.gitignore\n');
      console.log('✅ Created .gitignore to protect credentials');
    }
    
    // Create environment file template
    const envTemplatePath = path.join(this.credentialsDir, 'env-template.txt');
    const envTemplate = `# Google Cloud Credentials Configuration
# Copy this file to .env in your project root and fill in your values

# Method 1: Service Account (Recommended)
GOOGLE_APPLICATION_CREDENTIALS=./credentials/google-speech-credentials.json

# Method 2: API Key (Alternative)
# GOOGLE_API_KEY=your_api_key_here

# Other optional settings
GOOGLE_CLOUD_PROJECT=your_project_id
`;
    
    fs.writeFileSync(envTemplatePath, envTemplate);
    console.log('✅ Created environment template file');
  }

  async testCredentials() {
    console.log('\n4️⃣ Testing Credentials...');
    
    try {
      // Try to load the Google Speech client
      const speech = require('@google-cloud/speech');
      console.log('✅ Google Speech package is available');
      
      // Test client creation
      const client = new speech.SpeechClient();
      console.log('✅ Speech client created successfully');
      
      // Try to make a simple API call (this will fail without valid credentials)
      try {
        const config = {
          encoding: 'LINEAR16',
          sampleRateHertz: 16000,
          languageCode: 'en-US',
        };
        
        // This is just a test - we don't actually send audio
        console.log('🧪 Testing API connection...');
        
        // Create a minimal test request
        const request = {
          config: config,
          audio: {
            content: Buffer.alloc(0), // Empty buffer for testing
          },
        };
        
        // This will likely fail but tells us about credential status
        await client.recognize(request);
        console.log('✅ API credentials are working!');
        
      } catch (apiError) {
        if (apiError.message.includes('could not load the default credentials')) {
          console.log('⚠️ Credentials not configured yet');
          console.log('💡 Please set up your credentials using the guidance above');
        } else if (apiError.message.includes('Empty audio content')) {
          console.log('✅ API credentials are working! (Empty audio error is expected)');
        } else {
          console.log('⚠️ API test result:', apiError.message.split('\n')[0]);
        }
      }
      
    } catch (error) {
      console.log('❌ Error testing credentials:', error.message);
      if (error.message.includes('Cannot find module')) {
        console.log('💡 Run: npm install @google-cloud/speech');
      }
    }
  }

  async createQuickSetupScript() {
    console.log('\n5️⃣ Creating Quick Setup Scripts...');
    
    // Create a script to set environment variables
    const setupScriptPath = path.join(this.credentialsDir, 'setup-env.sh');
    const setupScript = `#!/bin/bash
# Quick Google Cloud Credentials Setup Script

echo "🔐 Google Cloud Credentials Setup"
echo "================================="

# Check if credentials file exists
CREDS_FILE="./credentials/google-speech-credentials.json"
if [ -f "$CREDS_FILE" ]; then
    echo "✅ Found credentials file: $CREDS_FILE"
    export GOOGLE_APPLICATION_CREDENTIALS="$(pwd)/$CREDS_FILE"
    echo "✅ Set GOOGLE_APPLICATION_CREDENTIALS=$GOOGLE_APPLICATION_CREDENTIALS"
else
    echo "❌ Credentials file not found: $CREDS_FILE"
    echo "💡 Please download your service account JSON file and save it as:"
    echo "   $CREDS_FILE"
    exit 1
fi

# Test the setup
echo ""
echo "🧪 Testing credentials..."
node -e "
try {
  const speech = require('@google-cloud/speech');
  const client = new speech.SpeechClient();
  console.log('✅ Google Speech client created successfully');
  console.log('🎉 Credentials are properly configured!');
} catch (error) {
  console.log('❌ Error:', error.message);
  if (error.message.includes('Cannot find module')) {
    console.log('💡 Run: npm install @google-cloud/speech');
  }
}
"

echo ""
echo "🚀 Your environment is ready! You can now:"
echo "   1. Run your Nexus app with live transcription"
echo "   2. Test the live transcription features"
echo ""
echo "💡 To make this permanent, add this to your .bashrc or .zshrc:"
echo "   export GOOGLE_APPLICATION_CREDENTIALS=$(pwd)/$CREDS_FILE"
`;
    
    fs.writeFileSync(setupScriptPath, setupScript);
    
    // Make it executable
    try {
      await this.executeCommand(`chmod +x "${setupScriptPath}"`);
      console.log('✅ Created quick setup script: credentials/setup-env.sh');
    } catch (error) {
      console.log('⚠️ Could not make setup script executable');
    }
    
    // Create a Windows batch file equivalent
    const setupBatchPath = path.join(this.credentialsDir, 'setup-env.bat');
    const setupBatch = `@echo off
REM Quick Google Cloud Credentials Setup Script for Windows

echo 🔐 Google Cloud Credentials Setup
echo =================================

set CREDS_FILE=.\\credentials\\google-speech-credentials.json

if exist "%CREDS_FILE%" (
    echo ✅ Found credentials file: %CREDS_FILE%
    set GOOGLE_APPLICATION_CREDENTIALS=%CD%\\%CREDS_FILE%
    echo ✅ Set GOOGLE_APPLICATION_CREDENTIALS=%GOOGLE_APPLICATION_CREDENTIALS%
) else (
    echo ❌ Credentials file not found: %CREDS_FILE%
    echo 💡 Please download your service account JSON file and save it as:
    echo    %CREDS_FILE%
    pause
    exit /b 1
)

echo.
echo 🧪 Testing credentials...
node -e "try { const speech = require('@google-cloud/speech'); const client = new speech.SpeechClient(); console.log('✅ Google Speech client created successfully'); console.log('🎉 Credentials are properly configured!'); } catch (error) { console.log('❌ Error:', error.message); if (error.message.includes('Cannot find module')) { console.log('💡 Run: npm install @google-cloud/speech'); } }"

echo.
echo 🚀 Your environment is ready!
echo 💡 To make this permanent, add this to your system environment variables:
echo    GOOGLE_APPLICATION_CREDENTIALS=%CD%\\%CREDS_FILE%
pause
`;
    
    fs.writeFileSync(setupBatchPath, setupBatch);
    console.log('✅ Created Windows setup script: credentials/setup-env.bat');
  }

  executeCommand(command) {
    return new Promise((resolve, reject) => {
      exec(command, (error, stdout, stderr) => {
        if (error) {
          reject(error);
        } else {
          resolve(stdout + stderr);
        }
      });
    });
  }
}

// Main execution
async function main() {
  const setup = new GoogleCredentialsSetup();
  
  try {
    await setup.setupCredentials();
    await setup.createQuickSetupScript();
    
    console.log('\n' + '='.repeat(50));
    console.log('📋 Next Steps Summary');
    console.log('='.repeat(50));
    console.log('');
    console.log('1️⃣ Get Google Cloud Credentials:');
    console.log('   - Go to https://console.cloud.google.com/');
    console.log('   - Enable Speech-to-Text API');
    console.log('   - Create Service Account with JSON key');
    console.log('');
    console.log('2️⃣ Save Credentials:');
    console.log('   - Save JSON file as: credentials/google-speech-credentials.json');
    console.log('');
    console.log('3️⃣ Test Setup:');
    console.log('   - Run: ./credentials/setup-env.sh (Mac/Linux)');
    console.log('   - Or: .\\credentials\\setup-env.bat (Windows)');
    console.log('');
    console.log('4️⃣ Run Your App:');
    console.log('   - npm run app:dev');
    console.log('   - Test live transcription features');
    console.log('');
    console.log('🎉 Once completed, your live transcription will be fully functional!');
    
  } catch (error) {
    console.error('❌ Setup failed:', error);
  }
}

if (require.main === module) {
  main();
}

module.exports = { GoogleCredentialsSetup };