/**
 * Live Transcription Manager for Real-time Audio Transcription
 * Optimized for minimal latency using streaming APIs
 */

import { EventEmitter } from 'events';
import * as fs from 'fs';
import * as path from 'path';
import { spawn, ChildProcess } from 'child_process';

export interface LiveTranscriptionResult {
  text: string;
  isFinal: boolean;
  confidence: number;
  timestamp: number;
  alternatives?: Array<{
    text: string;
    confidence: number;
  }>;
}

export interface StreamingConfig {
  provider: 'google' | 'azure' | 'aws' | 'openai-realtime';
  apiKey: string;
  language: string;
  sampleRate: number;
  channels: number;
  enableInterimResults: boolean;
  maxLatencyMs: number;
}

export class LiveTranscriptionManager extends EventEmitter {
  private static instance: LiveTranscriptionManager;
  private config: StreamingConfig;
  private isStreaming = false;
  private audioBuffer: Buffer[] = [];
  private streamingProcess: ChildProcess | null = null;
  private googleStreamClient: any = null;
  private lastTranscriptionTime = 0;
  private transcriptionLatencies: number[] = [];

  private constructor() {
    super();
    this.config = {
      provider: 'google',
      apiKey: '',
      language: 'en-US',
      sampleRate: 16000,
      channels: 1,
      enableInterimResults: true,
      maxLatencyMs: 100 // Target 100ms latency
    };
  }

  public static getInstance(): LiveTranscriptionManager {
    if (!LiveTranscriptionManager.instance) {
      LiveTranscriptionManager.instance = new LiveTranscriptionManager();
    }
    return LiveTranscriptionManager.instance;
  }

  /**
   * Initialize the live transcription system
   */
  public async initialize(config: Partial<StreamingConfig>): Promise<void> {
    this.config = { ...this.config, ...config };
    
    console.log('🎙️ Initializing Live Transcription Manager...');
    console.log(`🌐 Primary Provider: Google Speech-to-Text (${this.config.provider})`);
    console.log(`🎯 Target Latency: ${this.config.maxLatencyMs}ms (Google optimized)`);
    console.log('🚀 Google Speech-to-Text provides the best real-time performance!');
    
    try {
      switch (this.config.provider) {
        case 'google':
          await this.initializeGoogleStreaming();
          break;
        case 'azure':
          await this.initializeAzureStreaming();
          break;
        case 'aws':
          await this.initializeAWSStreaming();
          break;
        case 'openai-realtime':
          await this.initializeOpenAIRealtime();
          break;
        default:
          throw new Error(`Unsupported provider: ${this.config.provider}`);
      }
      
      console.log('✅ Live Transcription Manager initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize Live Transcription Manager:', error);
      throw error;
    }
  }

  /**
   * Initialize Google Speech-to-Text streaming with better error handling
   */
  private async initializeGoogleStreaming(): Promise<void> {
    try {
      // Check if API key is available first
      if (!this.config.apiKey && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        throw new Error('Google Speech API requires either API key or service account credentials');
      }

      // Check if Google Speech client is available
      try {
        require('@google-cloud/speech');
        console.log('✅ Google Speech client module found');
      } catch (error) {
        console.warn('⚠️ Google Speech client not found, installing...');
        try {
          await this.installGoogleSpeechClient();
        } catch (installError) {
          throw new Error(`Failed to install Google Speech client: ${installError.message}`);
        }
      }

      const speech = require('@google-cloud/speech');
      
      // Create client with proper configuration
      const clientConfig: any = {};
      
      if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        clientConfig.keyFilename = process.env.GOOGLE_APPLICATION_CREDENTIALS;
        console.log('Using Google service account credentials');
      } else if (this.config.apiKey) {
        clientConfig.apiKey = this.config.apiKey;
        console.log('Using Google API key authentication');
      }
      
      const client = new speech.SpeechClient(clientConfig);

      // Test the client connection with a simple operation
      try {
        console.log('Testing Google Speech API connection...');
        // Test with a minimal request to check if API is enabled
        await this.testGoogleSpeechConnection(client);
        console.log('✅ Google Speech API connection test successful');
      } catch (testError) {
        console.error('Google Speech API test failed:', testError.message);
        
        if (testError.message.includes('PERMISSION_DENIED') || testError.message.includes('API has not been used')) {
          throw new Error('Google Speech-to-Text API is not enabled. Please enable it in Google Cloud Console: https://console.developers.google.com/apis/api/speech.googleapis.com/overview');
        }
        
        if (testError.message.includes('quota') || testError.message.includes('QUOTA_EXCEEDED')) {
          throw new Error('Google Speech API quota exceeded. Please check your quota limits.');
        }
        
        throw testError;
      }

      this.googleStreamClient = client;
      console.log('✅ Google Speech client initialized successfully');
      
    } catch (error) {
      console.error('Failed to initialize Google Speech streaming:', error);
      throw error;
    }
  }

  /**
   * Install Google Speech client dynamically
   */
  private async installGoogleSpeechClient(): Promise<void> {
    return new Promise((resolve, reject) => {
      const { spawn } = require('child_process');
      const npmProcess = spawn('npm', ['install', '@google-cloud/speech'], {
        stdio: ['ignore', 'pipe', 'pipe']
      });

      npmProcess.on('close', (code: any) => {
        if (code === 0) {
          console.log('✅ Google Speech client installed');
          resolve();
        } else {
          reject(new Error('Failed to install Google Speech client'));
        }
      });
    });
  }

  /**
   * Start real-time streaming transcription with continuous operation
   */
  public async startStreaming(): Promise<void> {
    if (this.isStreaming) {
      console.log('⚠️ Streaming already active');
      return;
    }

    console.log('🎤 Starting continuous live transcription streaming...');
    this.isStreaming = true;
    this.audioBuffer = [];
    this.transcriptionLatencies = [];

    try {
      switch (this.config.provider) {
        case 'google':
          await this.startGoogleStreaming();
          break;
        case 'azure':
          await this.startAzureStreaming();
          break;
        case 'aws':
          await this.startAWSStreaming();
          break;
        case 'openai-realtime':
          await this.startOpenAIRealtime();
          break;
      }

      // Set up continuous streaming with auto-restart
      this.setupContinuousStreaming();
      
      this.emit('streamingStarted');
      console.log('✅ Continuous live transcription streaming started');
      
    } catch (error) {
      this.isStreaming = false;
      console.error('❌ Failed to start streaming:', error);
      this.emit('streamingError', error);
      throw error;
    }
  }

  /**
   * Start Google Speech-to-Text streaming with enhanced error handling
   */
  private async startGoogleStreaming(): Promise<void> {
    if (!this.googleStreamClient) {
      throw new Error('Google Speech client not initialized');
    }

    const request = {
      config: {
        encoding: 'LINEAR16',
        sampleRateHertz: this.config.sampleRate,
        languageCode: this.config.language,
        enableAutomaticPunctuation: true,
        enableWordTimeOffsets: true,
        enableWordConfidence: true,
        maxAlternatives: 3, // More alternatives for better accuracy
        profanityFilter: false,
        speechContexts: [{
          phrases: [
            'interview', 'coding', 'algorithm', 'function', 'variable', 'array', 'loop',
            'data structure', 'binary tree', 'sorting', 'complexity', 'time complexity',
            'space complexity', 'Big O', 'hash table', 'linked list', 'recursion',
            'dynamic programming', 'API', 'database', 'SQL', 'React', 'JavaScript',
            'Python', 'Java', 'C++', 'system design', 'microservices'
          ]
        }],
        // Enable streaming recognition with enhanced settings
        useEnhanced: true,
        model: 'latest_long', // Use the latest model for better accuracy
        enableSpeakerDiarization: false, // Disable for faster processing
        enableSeparateRecognitionPerChannel: false
      },
      interimResults: this.config.enableInterimResults,
      singleUtterance: false, // Keep listening continuously
      enableVoiceActivityDetection: true
    };

    console.log('🌐 Creating continuous Google Speech streaming recognition...');
    
    try {
      // Create streaming recognition with error handling
      const recognizeStream = this.googleStreamClient.streamingRecognize(request);

      // Handle recognition results
      recognizeStream.on('data', (data: any) => {
        this.handleGoogleStreamingResult(data);
      });

      // Enhanced error handling
      recognizeStream.on('error', (error: any) => {
        console.error('Google streaming error:', error);
        
        // Handle specific error types
        if (error.message && error.message.includes('PERMISSION_DENIED')) {
          console.error('❌ Google Speech API permission denied. Please check API key or enable the API.');
          this.emit('streamingError', new Error('Google Speech API not enabled or invalid credentials'));
          return; // Don't auto-restart on permission errors
        }
        
        if (error.message && error.message.includes('QUOTA_EXCEEDED')) {
          console.error('❌ Google Speech API quota exceeded.');
          this.emit('streamingError', new Error('Google Speech API quota exceeded'));
          return; // Don't auto-restart on quota errors
        }
        
        this.emit('streamingError', error);
        
        // Auto-restart on other errors for continuous operation
        if (this.isStreaming) {
          console.log('🔄 Auto-restarting streaming after error...');
          setTimeout(() => this.restartStreaming(), 2000); // Longer delay after errors
        }
      });

      // Handle stream end with restart for continuous operation
      recognizeStream.on('end', () => {
        console.log('Google streaming ended - restarting for continuous operation');
        if (this.isStreaming) {
          setTimeout(() => this.restartStreaming(), 1000);
        }
      });

      this.streamingProcess = recognizeStream;
      
    } catch (error) {
      console.error('Failed to create Google streaming recognition:', error);
      throw error;
    }
  }

  /**
   * Handle Google Speech streaming results
   */
  private handleGoogleStreamingResult(data: any): void {
    const currentTime = Date.now();
    
    if (data.results && data.results.length > 0) {
      const result = data.results[0];
      const alternative = result.alternatives[0];
      
      if (alternative && alternative.transcript) {
        const latency = currentTime - this.lastTranscriptionTime;
        this.transcriptionLatencies.push(latency);
        
        const transcriptionResult: LiveTranscriptionResult = {
          text: alternative.transcript,
          isFinal: result.isFinal,
          confidence: alternative.confidence || 0.9,
          timestamp: currentTime,
          alternatives: result.alternatives.slice(1).map((alt: any) => ({
            text: alt.transcript,
            confidence: alt.confidence || 0.5
          }))
        };

        // Emit the result immediately for real-time display
        this.emit('transcription', transcriptionResult);
        
        // Log performance metrics
        if (result.isFinal) {
          console.log(`📝 Final: "${alternative.transcript}" (${latency}ms latency)`);
        } else if (this.config.enableInterimResults) {
          console.log(`⏳ Interim: "${alternative.transcript}" (${latency}ms latency)`);
        }
      }
    }
    
    this.lastTranscriptionTime = currentTime;
  }

  /**
   * Process incoming audio data for streaming
   */
  public processAudioData(audioData: Buffer): void {
    if (!this.isStreaming) {
      return;
    }

    // Add timestamp to audio data for latency tracking
    const timestamp = Date.now();
    
    try {
      switch (this.config.provider) {
        case 'google':
          this.processGoogleAudioData(audioData, timestamp);
          break;
        case 'azure':
          this.processAzureAudioData(audioData, timestamp);
          break;
        case 'aws':
          this.processAWSAudioData(audioData, timestamp);
          break;
        case 'openai-realtime':
          this.processOpenAIAudioData(audioData, timestamp);
          break;
      }
    } catch (error) {
      console.error('Error processing audio data:', error);
      this.emit('processingError', error);
    }
  }

  /**
   * Process audio data for Google Speech streaming
   */
  private processGoogleAudioData(audioData: Buffer, timestamp: number): void {
    if (this.streamingProcess && !(this.streamingProcess as any).destroyed) {
      // Send audio data directly to the streaming API
      (this.streamingProcess as any).write(audioData);
      
      // Track processing metrics
      const bufferLatency = Date.now() - timestamp;
      if (bufferLatency > this.config.maxLatencyMs) {
        console.warn(`⚠️ Audio buffer latency: ${bufferLatency}ms (target: ${this.config.maxLatencyMs}ms)`);
      }
    }
  }

  /**
   * Stop streaming transcription
   */
  public async stopStreaming(): Promise<void> {
    if (!this.isStreaming) {
      return;
    }

    console.log('🛑 Stopping live transcription streaming...');
    this.isStreaming = false;

    try {
      if (this.streamingProcess && !(this.streamingProcess as any).destroyed) {
        (this.streamingProcess as any).end();
        this.streamingProcess = null;
      }

      // Log performance summary
      this.logPerformanceMetrics();
      
      this.emit('streamingStopped');
      console.log('✅ Live transcription streaming stopped');
      
    } catch (error) {
      console.error('Error stopping streaming:', error);
      this.emit('streamingError', error);
    }
  }

  /**
   * Log performance metrics
   */
  private logPerformanceMetrics(): void {
    if (this.transcriptionLatencies.length > 0) {
      const avgLatency = this.transcriptionLatencies.reduce((a, b) => a + b, 0) / this.transcriptionLatencies.length;
      const minLatency = Math.min(...this.transcriptionLatencies);
      const maxLatency = Math.max(...this.transcriptionLatencies);
      
      console.log('\n📊 Performance Metrics:');
      console.log(`Average Latency: ${avgLatency.toFixed(1)}ms`);
      console.log(`Min Latency: ${minLatency}ms`);
      console.log(`Max Latency: ${maxLatency}ms`);
      console.log(`Total Transcriptions: ${this.transcriptionLatencies.length}`);
      console.log(`Target Latency: ${this.config.maxLatencyMs}ms`);
    }
  }

  /**
   * Restart streaming for continuous operation
   */
  private async restartStreaming(): Promise<void> {
    if (!this.isStreaming) {
      return;
    }

    console.log('🔄 Restarting streaming for continuous operation...');
    try {
      // Clean up current stream without stopping the overall streaming state
      if (this.streamingProcess && !(this.streamingProcess as any).destroyed) {
        (this.streamingProcess as any).removeAllListeners();
        (this.streamingProcess as any).end();
        this.streamingProcess = null;
      }
      
      // Brief pause to prevent rapid restart loops
      await new Promise(resolve => setTimeout(resolve, 200));
      
      // Restart the specific provider streaming
      switch (this.config.provider) {
        case 'google':
          await this.startGoogleStreaming();
          break;
        case 'azure':
          await this.startAzureStreaming();
          break;
        case 'aws':
          await this.startAWSStreaming();
          break;
        case 'openai-realtime':
          await this.startOpenAIRealtime();
          break;
      }
      
      console.log('✅ Streaming restarted successfully');
      this.emit('streamingRestarted');
    } catch (error) {
      console.error('Failed to restart streaming:', error);
      this.emit('streamingError', error);
      // Try again after a longer delay
      if (this.isStreaming) {
        setTimeout(() => this.restartStreaming(), 2000);
      }
    }
  }

  // Placeholder methods for other providers
  private async initializeAzureStreaming(): Promise<void> {
    throw new Error('Azure streaming not yet implemented');
  }

  private async initializeAWSStreaming(): Promise<void> {
    throw new Error('AWS streaming not yet implemented');
  }

  private async initializeOpenAIRealtime(): Promise<void> {
    throw new Error('OpenAI realtime not yet implemented');
  }

  private async startAzureStreaming(): Promise<void> {
    throw new Error('Azure streaming not yet implemented');
  }

  private async startAWSStreaming(): Promise<void> {
    throw new Error('AWS streaming not yet implemented');
  }

  private async startOpenAIRealtime(): Promise<void> {
    throw new Error('OpenAI realtime not yet implemented');
  }

  private processAzureAudioData(audioData: Buffer, timestamp: number): void {
    // Placeholder
  }

  private processAWSAudioData(audioData: Buffer, timestamp: number): void {
    // Placeholder
  }

  private processOpenAIAudioData(audioData: Buffer, timestamp: number): void {
    // Placeholder
  }

  /**
   * Get current streaming status
   */
  public getStatus(): {
    isStreaming: boolean;
    provider: string;
    avgLatency?: number;
    totalTranscriptions: number;
  } {
    const avgLatency = this.transcriptionLatencies.length > 0
      ? this.transcriptionLatencies.reduce((a, b) => a + b, 0) / this.transcriptionLatencies.length
      : undefined;

    return {
      isStreaming: this.isStreaming,
      provider: this.config.provider,
      avgLatency,
      totalTranscriptions: this.transcriptionLatencies.length
    };
  }

  /**
   * Update configuration
   */
  public updateConfig(config: Partial<StreamingConfig>): void {
    this.config = { ...this.config, ...config };
    console.log('Updated streaming config:', this.config);
  }

  /**
   * Setup continuous streaming with automatic management
   */
  private setupContinuousStreaming(): void {
    // Monitor streaming health and restart if needed
    const healthCheckInterval = setInterval(() => {
      if (this.isStreaming) {
        // Check if we haven't received any transcription for a while
        const timeSinceLastTranscription = Date.now() - this.lastTranscriptionTime;
        if (timeSinceLastTranscription > 30000) { // 30 seconds without transcription
          console.log('⚠️ No transcription activity detected, restarting stream...');
          this.restartStreaming();
        }
      } else {
        clearInterval(healthCheckInterval);
      }
    }, 10000); // Check every 10 seconds
  }

  /**
   * Force restart streaming (public method)
   */
  public async forceRestart(): Promise<void> {
    console.log('🔄 Force restarting streaming...');
    await this.restartStreaming();
  }

  /**
   * Check if streaming is healthy
   */
  public isStreamingHealthy(): boolean {
    const timeSinceLastTranscription = Date.now() - this.lastTranscriptionTime;
    return this.isStreaming && timeSinceLastTranscription < 30000;
  }

  /**
   * Test Google Speech API connection
   */
  private async testGoogleSpeechConnection(client: any): Promise<void> {
    // This is a minimal test to check if the API is accessible
    // We don't actually need to process audio, just verify the connection
    try {
      // Create a simple recognition config to test API access
      const request = {
        config: {
          encoding: 'LINEAR16',
          sampleRateHertz: 16000,
          languageCode: 'en-US',
        },
        interimResults: false,
      };
      
      // Create a stream but don't send any data - just test the connection
      const recognizeStream = client.streamingRecognize(request);
      
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          recognizeStream.destroy();
          resolve(); // If we get here without error, API is accessible
        }, 2000);
        
        recognizeStream.on('error', (error: any) => {
          clearTimeout(timeout);
          recognizeStream.destroy();
          reject(error);
        });
        
        recognizeStream.on('data', () => {
          // We don't expect data since we're not sending audio
          clearTimeout(timeout);
          recognizeStream.destroy();
          resolve();
        });
        
        // End the stream immediately to test connection
        recognizeStream.end();
      });
    } catch (error) {
      throw error;
    }
  }

  /**
   * Cleanup resources
   */
  public async cleanup(): Promise<void> {
    await this.stopStreaming();
    this.removeAllListeners();
    console.log('🧹 Live Transcription Manager cleaned up');
  }
}