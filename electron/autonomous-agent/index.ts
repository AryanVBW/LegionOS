// electron/autonomous-agent/index.ts
// Main exports for the Autonomous Agent System

// Types
export * from './types';

// Core Components
export { 
  AutonomousAgentCore, 
  getAutonomousAgent, 
  createAutonomousAgent 
} from './AutonomousAgentCore';

export { 
  SystemContextProvider, 
  getSystemContextProvider 
} from './SystemContextProvider';

export { 
  ToolOrchestrator, 
  getToolOrchestrator,
  type ToolDefinition,
  type ToolParameter,
  type ToolExecutionContext,
} from './ToolOrchestrator';

export { 
  ReasoningEngine, 
  getReasoningEngine,
  type AIProviderConfig,
  type ReasoningContext,
  type ReasoningResult,
} from './ReasoningEngine';
