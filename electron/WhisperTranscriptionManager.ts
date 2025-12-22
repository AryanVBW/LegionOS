/**
 * Whisper.cpp Local Transcription Manager
 * Provides free, accurate, and offline speech-to-text transcription
 * using Whisper.cpp via Node.js bindings
 */

import { EventEmitter } from 'events';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { app } from 'electron';

// Whisper model sizes and their approximate download sizes
const WHISPER_MODELS = {
    'tiny': { size: '75MB', accuracy: 85, speed: 'fastest' },
    'tiny.en': { size: '75MB', accuracy: 86, speed: 'fastest' },
    'base': { size: '142MB', accuracy: 90, speed: 'fast' },
    'base.en': { size: '142MB', accuracy: 91, speed: 'fast' },
    'small': { size: '466MB', accuracy: 93, speed: 'balanced' },
    'small.en': { size: '466MB', accuracy: 94, speed: 'balanced' },
    'medium': { size: '1.5GB', accuracy: 95, speed: 'slow' },
    'medium.en': { size: '1.5GB', accuracy: 96, speed: 'slow' },
    'large': { size: '2.9GB', accuracy: 97, speed: 'slowest' },
} as const;

export type WhisperModelType = keyof typeof WHISPER_MODELS;

export interface WhisperTranscriptionResult {
    text: string;
    confidence: number;
    isFinal: boolean;
    timestamp: number;
    language?: string;
    processingTimeMs?: number;
}

export interface WhisperConfig {
    modelName: WhisperModelType;
    language: string;
    translateToEnglish: boolean;
    enableTimestamps: boolean;
    maxThreads: number;
}

export class WhisperTranscriptionManager extends EventEmitter {
    private static instance: WhisperTranscriptionManager;
    private config: WhisperConfig;
    private isInitialized: boolean = false;
    private isProcessing: boolean = false;
    private whisperInstance: any = null;
    private modelsDir: string;
    private audioBuffer: Buffer[] = [];
    private processingQueue: Buffer[] = [];
    private lastProcessedTime: number = 0;
    private minProcessingIntervalMs: number = 500; // Minimum time between transcriptions

    private constructor() {
        super();
        this.config = {
            modelName: 'small',
            language: 'en',
            translateToEnglish: false,
            enableTimestamps: false,
            maxThreads: Math.max(1, Math.floor(os.cpus().length / 2))
        };

        // Set up models directory in app data
        const appDataPath = app?.getPath('userData') || path.join(os.homedir(), '.nexus-v');
        this.modelsDir = path.join(appDataPath, 'whisper-models');
    }

    public static getInstance(): WhisperTranscriptionManager {
        if (!WhisperTranscriptionManager.instance) {
            WhisperTranscriptionManager.instance = new WhisperTranscriptionManager();
        }
        return WhisperTranscriptionManager.instance;
    }

    /**
     * Initialize the Whisper transcription system
     */
    public async initialize(config?: Partial<WhisperConfig>): Promise<boolean> {
        if (this.isInitialized) {
            console.log('🎙️ Whisper already initialized');
            return true;
        }

        if (config) {
            this.config = { ...this.config, ...config };
        }

        console.log('🎙️ Initializing Whisper.cpp Local Transcription...');
        console.log(`📦 Model: ${this.config.modelName}`);
        console.log(`🌐 Language: ${this.config.language}`);
        console.log(`🧵 Threads: ${this.config.maxThreads}`);

        try {
            // Ensure models directory exists
            if (!fs.existsSync(this.modelsDir)) {
                fs.mkdirSync(this.modelsDir, { recursive: true });
                console.log(`📁 Created models directory: ${this.modelsDir}`);
            }

            // Try to load the whisper-node module
            try {
                // The @lumen-labs-dev/whisper-node module exports a function directly
                const whisper = require('@lumen-labs-dev/whisper-node');

                // Check if model exists, if not download it
                const modelPath = await this.ensureModelExists(this.config.modelName);

                if (!modelPath) {
                    console.warn('⚠️ Could not find or download Whisper model');
                    this.emit('modelNotAvailable', { modelName: this.config.modelName });
                    return false;
                }

                // Store the whisper function and model path for later use
                console.log(`🔄 Model ready at: ${modelPath}`);
                this.whisperInstance = {
                    transcribe: async (audioPath: string) => {
                        return await whisper(audioPath, {
                            modelPath: modelPath,
                            language: this.config.language,
                            word_timestamps: this.config.enableTimestamps
                        });
                    },
                    modelPath: modelPath
                };

                this.isInitialized = true;
                console.log('✅ Whisper.cpp Local Transcription initialized successfully');
                console.log('🆓 Using FREE local transcription - no API keys required!');

                this.emit('initialized', {
                    modelName: this.config.modelName,
                    modelPath: modelPath
                });

                return true;
            } catch (moduleError) {
                console.error('Failed to load whisper-node module:', moduleError);
                throw moduleError;
            }
        } catch (error) {
            console.error('❌ Failed to initialize Whisper transcription:', error);
            this.emit('initializationError', error);
            return false;
        }
    }

    /**
     * Ensure the specified model exists, download if necessary
     */
    private async ensureModelExists(modelName: WhisperModelType): Promise<string | null> {
        const modelFileName = `ggml-${modelName}.bin`;
        const modelPath = path.join(this.modelsDir, modelFileName);

        if (fs.existsSync(modelPath)) {
            console.log(`✅ Model found: ${modelPath}`);
            return modelPath;
        }

        console.log(`📥 Model not found locally, attempting to download: ${modelName}`);
        this.emit('modelDownloadStarted', { modelName, estimatedSize: WHISPER_MODELS[modelName].size });

        try {
            // Download the model from Hugging Face
            const modelUrl = `https://huggingface.co/ggerganov/whisper.cpp/resolve/main/${modelFileName}`;

            console.log(`🌐 Downloading from: ${modelUrl}`);

            const response = await fetch(modelUrl);
            if (!response.ok) {
                throw new Error(`Failed to download model: ${response.statusText}`);
            }

            const contentLength = parseInt(response.headers.get('content-length') || '0');
            let downloaded = 0;

            // Stream the download
            const fileStream = fs.createWriteStream(modelPath);
            const reader = response.body?.getReader();

            if (!reader) {
                throw new Error('Failed to get response body reader');
            }

            while (true) {
                const { done, value } = await reader.read();

                if (done) break;

                fileStream.write(Buffer.from(value));
                downloaded += value.length;

                const progress = contentLength > 0 ? (downloaded / contentLength) * 100 : 0;
                this.emit('modelDownloadProgress', {
                    modelName,
                    downloaded,
                    total: contentLength,
                    progress: Math.round(progress)
                });
            }

            fileStream.end();

            console.log(`✅ Model downloaded successfully: ${modelPath}`);
            this.emit('modelDownloadCompleted', { modelName, modelPath });

            return modelPath;
        } catch (error) {
            console.error('❌ Failed to download model:', error);
            this.emit('modelDownloadError', { modelName, error });

            // Clean up partial download
            if (fs.existsSync(modelPath)) {
                fs.unlinkSync(modelPath);
            }

            return null;
        }
    }

    /**
     * Transcribe audio buffer to text
     */
    public async transcribe(audioBuffer: Buffer): Promise<WhisperTranscriptionResult | null> {
        if (!this.isInitialized || !this.whisperInstance) {
            console.warn('⚠️ Whisper not initialized, cannot transcribe');
            return null;
        }

        if (this.isProcessing) {
            // Queue the audio for later processing
            this.processingQueue.push(audioBuffer);
            return null;
        }

        const startTime = Date.now();
        this.isProcessing = true;

        try {
            // Write audio to temp file (whisper-node requires file input)
            const tempAudioPath = path.join(os.tmpdir(), `whisper_audio_${Date.now()}.wav`);
            const wavBuffer = this.createWavFile(audioBuffer);
            fs.writeFileSync(tempAudioPath, wavBuffer);

            console.log(`🎤 Transcribing audio (${audioBuffer.length} bytes)...`);

            // Run transcription using the stored transcribe function
            const result = await this.whisperInstance.transcribe(tempAudioPath);

            // Clean up temp file
            if (fs.existsSync(tempAudioPath)) {
                fs.unlinkSync(tempAudioPath);
            }

            const processingTime = Date.now() - startTime;

            if (result && result.length > 0) {
                const transcriptionText = result.map((segment: any) => segment.speech).join(' ').trim();

                if (transcriptionText) {
                    console.log(`📝 Whisper transcription (${processingTime}ms): "${transcriptionText}"`);

                    const transcriptionResult: WhisperTranscriptionResult = {
                        text: transcriptionText,
                        confidence: 0.92, // Whisper generally has high accuracy
                        isFinal: true,
                        timestamp: Date.now(),
                        language: this.config.language,
                        processingTimeMs: processingTime
                    };

                    this.emit('transcription', transcriptionResult);
                    return transcriptionResult;
                }
            }

            console.log(`⚠️ No transcription result (${processingTime}ms)`);
            return null;

        } catch (error) {
            console.error('❌ Whisper transcription error:', error);
            this.emit('transcriptionError', error);
            return null;
        } finally {
            this.isProcessing = false;
            this.lastProcessedTime = Date.now();

            // Process queued audio if any
            if (this.processingQueue.length > 0) {
                const nextBuffer = Buffer.concat(this.processingQueue);
                this.processingQueue = [];
                // Process after a short delay to prevent CPU overload
                setTimeout(() => this.transcribe(nextBuffer), 100);
            }
        }
    }

    /**
     * Process streaming audio data
     * Buffers audio and transcribes when enough data is collected
     */
    public processAudioChunk(audioData: Buffer): void {
        if (!this.isInitialized) {
            return;
        }

        this.audioBuffer.push(audioData);

        // Calculate buffered audio duration (assuming 16kHz, 16-bit mono)
        const totalBytes = this.audioBuffer.reduce((sum, buf) => sum + buf.length, 0);
        const durationMs = (totalBytes / 2) / 16; // bytes / 2 (16-bit) / 16 (16kHz) * 1000

        // Process when we have at least 2 seconds of audio
        const timeSinceLastProcess = Date.now() - this.lastProcessedTime;

        if (durationMs >= 2000 && timeSinceLastProcess >= this.minProcessingIntervalMs && !this.isProcessing) {
            const audioToProcess = Buffer.concat(this.audioBuffer);
            this.audioBuffer = [];
            this.transcribe(audioToProcess);
        }
    }

    /**
     * Create a WAV file from raw PCM audio data
     */
    private createWavFile(pcmBuffer: Buffer, sampleRate: number = 16000, channels: number = 1, bitsPerSample: number = 16): Buffer {
        const dataLength = pcmBuffer.length;
        const fileLength = 36 + dataLength;
        const bytesPerSample = bitsPerSample / 8;
        const byteRate = sampleRate * channels * bytesPerSample;
        const blockAlign = channels * bytesPerSample;

        const header = Buffer.alloc(44);
        let offset = 0;

        // RIFF chunk descriptor
        header.write('RIFF', offset); offset += 4;
        header.writeUInt32LE(fileLength, offset); offset += 4;
        header.write('WAVE', offset); offset += 4;

        // fmt sub-chunk
        header.write('fmt ', offset); offset += 4;
        header.writeUInt32LE(16, offset); offset += 4; // Sub-chunk size
        header.writeUInt16LE(1, offset); offset += 2; // Audio format (1 = PCM)
        header.writeUInt16LE(channels, offset); offset += 2;
        header.writeUInt32LE(sampleRate, offset); offset += 4;
        header.writeUInt32LE(byteRate, offset); offset += 4;
        header.writeUInt16LE(blockAlign, offset); offset += 2;
        header.writeUInt16LE(bitsPerSample, offset); offset += 2;

        // data sub-chunk
        header.write('data', offset); offset += 4;
        header.writeUInt32LE(dataLength, offset);

        return Buffer.concat([header, pcmBuffer]);
    }

    /**
     * Get available models and their info
     */
    public getAvailableModels(): typeof WHISPER_MODELS {
        return WHISPER_MODELS;
    }

    /**
     * Get currently downloaded models
     */
    public getDownloadedModels(): WhisperModelType[] {
        const downloaded: WhisperModelType[] = [];

        for (const modelName of Object.keys(WHISPER_MODELS) as WhisperModelType[]) {
            const modelPath = path.join(this.modelsDir, `ggml-${modelName}.bin`);
            if (fs.existsSync(modelPath)) {
                downloaded.push(modelName);
            }
        }

        return downloaded;
    }

    /**
     * Change the active model
     */
    public async changeModel(modelName: WhisperModelType): Promise<boolean> {
        console.log(`🔄 Changing Whisper model to: ${modelName}`);

        this.isInitialized = false;
        this.whisperInstance = null;
        this.config.modelName = modelName;

        return this.initialize();
    }

    /**
     * Get current status
     */
    public getStatus(): {
        isInitialized: boolean;
        isProcessing: boolean;
        currentModel: WhisperModelType;
        downloadedModels: WhisperModelType[];
        config: WhisperConfig;
    } {
        return {
            isInitialized: this.isInitialized,
            isProcessing: this.isProcessing,
            currentModel: this.config.modelName,
            downloadedModels: this.getDownloadedModels(),
            config: { ...this.config }
        };
    }

    /**
     * Update configuration
     */
    public updateConfig(config: Partial<WhisperConfig>): void {
        this.config = { ...this.config, ...config };
        console.log('Updated Whisper config:', this.config);
    }

    /**
     * Delete a downloaded model
     */
    public deleteModel(modelName: WhisperModelType): boolean {
        const modelPath = path.join(this.modelsDir, `ggml-${modelName}.bin`);

        if (fs.existsSync(modelPath)) {
            fs.unlinkSync(modelPath);
            console.log(`🗑️ Deleted model: ${modelName}`);
            return true;
        }

        return false;
    }

    /**
     * Cleanup resources
     */
    public async cleanup(): Promise<void> {
        console.log('🧹 Cleaning up Whisper transcription manager...');

        this.audioBuffer = [];
        this.processingQueue = [];
        this.whisperInstance = null;
        this.isInitialized = false;
        this.isProcessing = false;

        this.removeAllListeners();
        console.log('✅ Whisper cleanup complete');
    }
}
