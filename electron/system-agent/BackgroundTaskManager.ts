// electron/system-agent/BackgroundTaskManager.ts
// Manages background tasks, scheduled operations, and persistent processes
// Handles system events, power management, and task lifecycle

import { EventEmitter } from 'events';
import { powerMonitor } from 'electron';
import { getSecureStorage } from './SecureStorageManager';

// ============================================================================
// Types
// ============================================================================

export type TaskType = 'interval' | 'schedule' | 'watch' | 'event' | 'once';
export type TaskStatus = 'pending' | 'running' | 'paused' | 'completed' | 'failed' | 'disabled';

export interface TaskConfig {
  // Interval task: run every X milliseconds
  intervalMs?: number;
  
  // Schedule task: cron-like expression or specific times
  schedule?: {
    type: 'cron' | 'daily' | 'hourly' | 'weekly';
    value: string;  // cron expression or time like "14:30"
    timezone?: string;
  };
  
  // Watch task: trigger on file/directory changes
  watch?: {
    paths: string[];
    events: Array<'add' | 'change' | 'unlink'>;
    debounceMs?: number;
  };
  
  // Event task: trigger on system events
  event?: {
    name: string;
    source: 'system' | 'app' | 'custom';
  };
}

export interface BackgroundTask {
  id: string;
  name: string;
  description?: string;
  type: TaskType;
  config: TaskConfig;
  handler: () => Promise<void>;
  enabled: boolean;
  status: TaskStatus;
  priority: 'low' | 'normal' | 'high';
  
  // Execution tracking
  lastRun?: Date;
  nextRun?: Date;
  runCount: number;
  successCount: number;
  failureCount: number;
  lastError?: string;
  lastDuration?: number;
  
  // Error handling
  maxRetries: number;
  retryDelayMs: number;
  currentRetries: number;
  maxConsecutiveFailures: number;
  
  // Resource management
  timeout?: number;
  runOnBattery: boolean;
  runWhenIdle: boolean;
  
  // Metadata
  createdAt: Date;
  updatedAt: Date;
  tags?: string[];
}

export interface TaskExecutionResult {
  taskId: string;
  success: boolean;
  duration: number;
  error?: string;
  timestamp: Date;
}

export interface SystemState {
  isOnBattery: boolean;
  isIdle: boolean;
  isSuspended: boolean;
  isLocked: boolean;
  idleTime: number;
}

// ============================================================================
// BackgroundTaskManager Class
// ============================================================================

export class BackgroundTaskManager extends EventEmitter {
  private tasks: Map<string, BackgroundTask> = new Map();
  private timers: Map<string, NodeJS.Timeout> = new Map();
  private watchers: Map<string, any> = new Map();
  private storage = getSecureStorage();
  
  private systemState: SystemState = {
    isOnBattery: false,
    isIdle: false,
    isSuspended: false,
    isLocked: false,
    idleTime: 0
  };
  
  private isPaused: boolean = false;
  private isInitialized: boolean = false;
  
  // Idle detection
  private idleCheckInterval: NodeJS.Timeout | null = null;
  private readonly IDLE_THRESHOLD = 5 * 60;  // 5 minutes in seconds

  constructor() {
    super();
  }

  // ============================================================================
  // Initialization
  // ============================================================================

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    await this.storage.initialize();
    this.setupSystemEventListeners();
    this.startIdleDetection();
    await this.loadPersistedTasks();
    
    this.isInitialized = true;
    this.emit('initialized');
  }

  private setupSystemEventListeners(): void {
    // Power management events
    powerMonitor.on('suspend', () => {
      this.systemState.isSuspended = true;
      this.pauseAllTasks('system-suspend');
      this.emit('system-suspend');
    });

    powerMonitor.on('resume', () => {
      this.systemState.isSuspended = false;
      this.resumeAllTasks('system-resume');
      this.emit('system-resume');
    });

    powerMonitor.on('on-battery', () => {
      this.systemState.isOnBattery = true;
      this.handleBatteryChange(true);
      this.emit('on-battery');
    });

    powerMonitor.on('on-ac', () => {
      this.systemState.isOnBattery = false;
      this.handleBatteryChange(false);
      this.emit('on-ac');
    });

    powerMonitor.on('lock-screen', () => {
      this.systemState.isLocked = true;
      this.emit('screen-locked');
    });

    powerMonitor.on('unlock-screen', () => {
      this.systemState.isLocked = false;
      this.emit('screen-unlocked');
    });

    powerMonitor.on('shutdown', () => {
      this.shutdown();
      this.emit('system-shutdown');
    });
  }

  private startIdleDetection(): void {
    this.idleCheckInterval = setInterval(() => {
      const idleTime = powerMonitor.getSystemIdleTime();
      const wasIdle = this.systemState.isIdle;
      
      this.systemState.idleTime = idleTime;
      this.systemState.isIdle = idleTime >= this.IDLE_THRESHOLD;

      if (!wasIdle && this.systemState.isIdle) {
        this.handleIdleStart();
      } else if (wasIdle && !this.systemState.isIdle) {
        this.handleIdleEnd();
      }
    }, 30000);  // Check every 30 seconds
  }

  private handleIdleStart(): void {
    this.emit('idle-start', { idleTime: this.systemState.idleTime });
    
    // Start idle-only tasks
    for (const [id, task] of this.tasks) {
      if (task.runWhenIdle && task.enabled && task.status === 'paused') {
        this.startTask(id);
      }
    }
  }

  private handleIdleEnd(): void {
    this.emit('idle-end');
    
    // Pause idle-only tasks
    for (const [id, task] of this.tasks) {
      if (task.runWhenIdle && task.status === 'running') {
        this.pauseTask(id);
      }
    }
  }

  private handleBatteryChange(onBattery: boolean): void {
    for (const [id, task] of this.tasks) {
      if (!task.runOnBattery && onBattery && task.status === 'running') {
        this.pauseTask(id);
      } else if (!task.runOnBattery && !onBattery && task.status === 'paused') {
        this.startTask(id);
      }
    }
  }

  // ============================================================================
  // Task Registration
  // ============================================================================

  /**
   * Register a new background task
   */
  registerTask(options: {
    id?: string;
    name: string;
    description?: string;
    type: TaskType;
    config: TaskConfig;
    handler: () => Promise<void>;
    enabled?: boolean;
    priority?: 'low' | 'normal' | 'high';
    maxRetries?: number;
    retryDelayMs?: number;
    maxConsecutiveFailures?: number;
    timeout?: number;
    runOnBattery?: boolean;
    runWhenIdle?: boolean;
    tags?: string[];
  }): string {
    const id = options.id || this.generateTaskId();
    
    const task: BackgroundTask = {
      id,
      name: options.name,
      description: options.description,
      type: options.type,
      config: options.config,
      handler: options.handler,
      enabled: options.enabled ?? true,
      status: 'pending',
      priority: options.priority ?? 'normal',
      runCount: 0,
      successCount: 0,
      failureCount: 0,
      maxRetries: options.maxRetries ?? 3,
      retryDelayMs: options.retryDelayMs ?? 5000,
      currentRetries: 0,
      maxConsecutiveFailures: options.maxConsecutiveFailures ?? 5,
      timeout: options.timeout,
      runOnBattery: options.runOnBattery ?? true,
      runWhenIdle: options.runWhenIdle ?? false,
      createdAt: new Date(),
      updatedAt: new Date(),
      tags: options.tags
    };

    this.tasks.set(id, task);

    if (task.enabled) {
      this.startTask(id);
    }

    this.emit('task-registered', { taskId: id, name: task.name });
    return id;
  }

  /**
   * Unregister a task
   */
  unregisterTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task) return false;

    this.stopTask(taskId);
    this.tasks.delete(taskId);
    
    this.emit('task-unregistered', { taskId });
    return true;
  }

  // ============================================================================
  // Task Control
  // ============================================================================

  /**
   * Start a task
   */
  startTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task) return false;

    // Check system state
    if (!task.runOnBattery && this.systemState.isOnBattery) {
      task.status = 'paused';
      return false;
    }

    if (task.runWhenIdle && !this.systemState.isIdle) {
      task.status = 'paused';
      return false;
    }

    task.enabled = true;
    task.status = 'running';
    task.updatedAt = new Date();

    switch (task.type) {
      case 'interval':
        this.startIntervalTask(task);
        break;
      case 'schedule':
        this.startScheduledTask(task);
        break;
      case 'watch':
        this.startWatchTask(task);
        break;
      case 'event':
        this.startEventTask(task);
        break;
      case 'once':
        this.executeTask(task);
        break;
    }

    this.emit('task-started', { taskId });
    return true;
  }

  /**
   * Stop a task
   */
  stopTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task) return false;

    // Clear timer
    const timer = this.timers.get(taskId);
    if (timer) {
      clearInterval(timer);
      clearTimeout(timer);
      this.timers.delete(taskId);
    }

    // Close watcher
    const watcher = this.watchers.get(taskId);
    if (watcher) {
      if (typeof watcher.close === 'function') {
        watcher.close();
      }
      this.watchers.delete(taskId);
    }

    task.status = 'disabled';
    task.enabled = false;
    task.updatedAt = new Date();

    this.emit('task-stopped', { taskId });
    return true;
  }

  /**
   * Pause a task
   */
  pauseTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task || task.status !== 'running') return false;

    const timer = this.timers.get(taskId);
    if (timer) {
      clearInterval(timer);
      clearTimeout(timer);
      this.timers.delete(taskId);
    }

    task.status = 'paused';
    task.updatedAt = new Date();

    this.emit('task-paused', { taskId });
    return true;
  }

  /**
   * Resume a paused task
   */
  resumeTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task || task.status !== 'paused') return false;

    return this.startTask(taskId);
  }

  /**
   * Enable a task
   */
  enableTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task) return false;

    task.enabled = true;
    task.currentRetries = 0;
    task.updatedAt = new Date();

    return this.startTask(taskId);
  }

  /**
   * Disable a task
   */
  disableTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task) return false;

    task.enabled = false;
    return this.stopTask(taskId);
  }

  // ============================================================================
  // Task Execution
  // ============================================================================

  private startIntervalTask(task: BackgroundTask): void {
    if (!task.config.intervalMs) return;

    const timer = setInterval(async () => {
      if (this.isPaused || task.status !== 'running') return;
      await this.executeTask(task);
    }, task.config.intervalMs);

    this.timers.set(task.id, timer);
    task.nextRun = new Date(Date.now() + task.config.intervalMs);
  }

  private startScheduledTask(task: BackgroundTask): void {
    if (!task.config.schedule) return;

    const { type, value } = task.config.schedule;
    let nextRunMs: number;

    switch (type) {
      case 'hourly':
        nextRunMs = this.getNextHourlyRun(parseInt(value, 10));
        break;
      case 'daily':
        nextRunMs = this.getNextDailyRun(value);
        break;
      case 'weekly':
        nextRunMs = this.getNextWeeklyRun(value);
        break;
      case 'cron':
        nextRunMs = this.getNextCronRun(value);
        break;
      default:
        return;
    }

    const delay = nextRunMs - Date.now();
    task.nextRun = new Date(nextRunMs);

    const timer = setTimeout(async () => {
      if (this.isPaused || task.status !== 'running') return;
      await this.executeTask(task);
      // Reschedule
      this.startScheduledTask(task);
    }, delay);

    this.timers.set(task.id, timer);
  }

  private startWatchTask(task: BackgroundTask): void {
    if (!task.config.watch) return;

    // Would use chokidar for robust file watching
    // For now, use fs.watch as a basic implementation
    const { watch } = require('fs');
    const { paths, debounceMs = 500 } = task.config.watch;

    let debounceTimer: NodeJS.Timeout | null = null;

    for (const watchPath of paths) {
      try {
        const watcher = watch(watchPath, { recursive: true }, async (eventType: string, filename: string) => {
          if (this.isPaused || task.status !== 'running') return;

          // Debounce
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(async () => {
            await this.executeTask(task);
          }, debounceMs);
        });

        this.watchers.set(`${task.id}_${watchPath}`, watcher);
      } catch (error) {
        console.error(`Failed to watch path ${watchPath}:`, error);
      }
    }
  }

  private startEventTask(task: BackgroundTask): void {
    if (!task.config.event) return;

    const { name, source } = task.config.event;

    if (source === 'system') {
      // Listen to power monitor events
      const handler = async () => {
        if (this.isPaused || task.status !== 'running') return;
        await this.executeTask(task);
      };

      powerMonitor.on(name as any, handler);
      this.watchers.set(task.id, { type: 'event', name, handler });
    }
  }

  private async executeTask(task: BackgroundTask): Promise<TaskExecutionResult> {
    const startTime = Date.now();
    task.runCount++;
    task.lastRun = new Date();

    try {
      // Execute with timeout if specified
      if (task.timeout) {
        await Promise.race([
          task.handler(),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Task timeout')), task.timeout)
          )
        ]);
      } else {
        await task.handler();
      }

      const duration = Date.now() - startTime;
      task.successCount++;
      task.lastDuration = duration;
      task.currentRetries = 0;
      task.lastError = undefined;

      const result: TaskExecutionResult = {
        taskId: task.id,
        success: true,
        duration,
        timestamp: new Date()
      };

      this.emit('task-completed', result);
      
      await this.storage.logOperation({
        id: this.generateTaskId(),
        taskId: task.id,
        type: 'background-task',
        action: 'execute',
        timestamp: new Date().toISOString(),
        success: true,
        duration,
        details: { name: task.name }
      });

      return result;

    } catch (error) {
      const duration = Date.now() - startTime;
      task.failureCount++;
      task.lastDuration = duration;
      task.lastError = error instanceof Error ? error.message : String(error);
      task.currentRetries++;

      const result: TaskExecutionResult = {
        taskId: task.id,
        success: false,
        duration,
        error: task.lastError,
        timestamp: new Date()
      };

      this.emit('task-error', result);

      // Check if should disable due to consecutive failures
      if (task.currentRetries >= task.maxConsecutiveFailures) {
        this.disableTask(task.id);
        this.emit('task-disabled', { 
          taskId: task.id, 
          reason: 'Max consecutive failures exceeded' 
        });
      } else if (task.currentRetries < task.maxRetries) {
        // Schedule retry
        setTimeout(() => {
          if (task.enabled && task.status === 'running') {
            this.executeTask(task);
          }
        }, task.retryDelayMs * task.currentRetries);
      }

      await this.storage.logOperation({
        id: this.generateTaskId(),
        taskId: task.id,
        type: 'background-task',
        action: 'execute',
        timestamp: new Date().toISOString(),
        success: false,
        duration,
        error: task.lastError,
        details: { name: task.name, retries: task.currentRetries }
      });

      return result;
    }
  }

  // ============================================================================
  // Bulk Operations
  // ============================================================================

  /**
   * Pause all tasks
   */
  pauseAllTasks(reason?: string): void {
    this.isPaused = true;
    
    for (const [id, task] of this.tasks) {
      if (task.status === 'running') {
        this.pauseTask(id);
      }
    }

    this.emit('all-paused', { reason });
  }

  /**
   * Resume all tasks
   */
  resumeAllTasks(reason?: string): void {
    this.isPaused = false;

    for (const [id, task] of this.tasks) {
      if (task.enabled && task.status === 'paused') {
        this.resumeTask(id);
      }
    }

    this.emit('all-resumed', { reason });
  }

  // ============================================================================
  // Task Queries
  // ============================================================================

  /**
   * Get a task by ID
   */
  getTask(taskId: string): BackgroundTask | undefined {
    return this.tasks.get(taskId);
  }

  /**
   * Get all tasks
   */
  getAllTasks(): BackgroundTask[] {
    return Array.from(this.tasks.values());
  }

  /**
   * Get tasks by status
   */
  getTasksByStatus(status: TaskStatus): BackgroundTask[] {
    return this.getAllTasks().filter(t => t.status === status);
  }

  /**
   * Get tasks by type
   */
  getTasksByType(type: TaskType): BackgroundTask[] {
    return this.getAllTasks().filter(t => t.type === type);
  }

  /**
   * Get tasks by tag
   */
  getTasksByTag(tag: string): BackgroundTask[] {
    return this.getAllTasks().filter(t => t.tags?.includes(tag));
  }

  /**
   * Get running task count
   */
  getRunningTaskCount(): number {
    return this.getTasksByStatus('running').length;
  }

  /**
   * Get system state
   */
  getSystemState(): SystemState {
    return { ...this.systemState };
  }

  /**
   * Check if manager is paused
   */
  isPausedState(): boolean {
    return this.isPaused;
  }

  // ============================================================================
  // Persistence
  // ============================================================================

  private async loadPersistedTasks(): Promise<void> {
    try {
      const saved = await this.storage.get<Array<{
        id: string;
        name: string;
        type: TaskType;
        config: TaskConfig;
        enabled: boolean;
        tags?: string[];
      }>>('background-tasks');

      if (saved) {
        // Note: Handlers cannot be persisted, so persisted tasks need
        // to be re-registered with their handlers on app startup
        this.emit('persisted-tasks-loaded', { count: saved.length, tasks: saved });
      }
    } catch (error) {
      console.error('[BackgroundTaskManager] Failed to load persisted tasks:', error);
    }
  }

  async persistTasks(): Promise<void> {
    try {
      const tasksToSave = this.getAllTasks().map(t => ({
        id: t.id,
        name: t.name,
        description: t.description,
        type: t.type,
        config: t.config,
        enabled: t.enabled,
        priority: t.priority,
        runOnBattery: t.runOnBattery,
        runWhenIdle: t.runWhenIdle,
        tags: t.tags
      }));

      await this.storage.set('background-tasks', tasksToSave);
    } catch (error) {
      console.error('[BackgroundTaskManager] Failed to persist tasks:', error);
    }
  }

  // ============================================================================
  // Scheduling Helpers
  // ============================================================================

  private getNextHourlyRun(minute: number): number {
    const now = new Date();
    const next = new Date(now);
    next.setMinutes(minute, 0, 0);
    
    if (next <= now) {
      next.setHours(next.getHours() + 1);
    }
    
    return next.getTime();
  }

  private getNextDailyRun(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    const now = new Date();
    const next = new Date(now);
    next.setHours(hours, minutes, 0, 0);
    
    if (next <= now) {
      next.setDate(next.getDate() + 1);
    }
    
    return next.getTime();
  }

  private getNextWeeklyRun(config: string): number {
    // Format: "day:HH:MM" e.g., "monday:09:00"
    const [day, time] = config.split(':');
    const [hours, minutes] = time ? time.split(':').map(Number) : [9, 0];
    
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const targetDay = days.indexOf(day.toLowerCase());
    
    const now = new Date();
    const next = new Date(now);
    next.setHours(hours, minutes, 0, 0);
    
    const currentDay = now.getDay();
    let daysUntil = targetDay - currentDay;
    
    if (daysUntil < 0 || (daysUntil === 0 && next <= now)) {
      daysUntil += 7;
    }
    
    next.setDate(next.getDate() + daysUntil);
    return next.getTime();
  }

  private getNextCronRun(expression: string): number {
    // Simplified cron parsing - would use a library like 'cron-parser' in production
    // For now, default to 1 hour from now
    return Date.now() + 60 * 60 * 1000;
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  /**
   * Shutdown the task manager
   */
  shutdown(): void {
    // Stop idle detection
    if (this.idleCheckInterval) {
      clearInterval(this.idleCheckInterval);
      this.idleCheckInterval = null;
    }

    // Stop all tasks
    for (const taskId of this.tasks.keys()) {
      this.stopTask(taskId);
    }

    // Clear all timers
    for (const timer of this.timers.values()) {
      clearInterval(timer);
      clearTimeout(timer);
    }
    this.timers.clear();

    // Close all watchers
    for (const watcher of this.watchers.values()) {
      if (typeof watcher.close === 'function') {
        watcher.close();
      }
    }
    this.watchers.clear();

    this.tasks.clear();
    this.emit('shutdown');
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  private generateTaskId(): string {
    return `task_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

let backgroundTaskManagerInstance: BackgroundTaskManager | null = null;

export function getBackgroundTaskManager(): BackgroundTaskManager {
  if (!backgroundTaskManagerInstance) {
    backgroundTaskManagerInstance = new BackgroundTaskManager();
  }
  return backgroundTaskManagerInstance;
}

export async function initializeBackgroundTaskManager(): Promise<BackgroundTaskManager> {
  const manager = getBackgroundTaskManager();
  await manager.initialize();
  return manager;
}
