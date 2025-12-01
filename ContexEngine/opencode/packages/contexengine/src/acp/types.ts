import type { McpServer } from "@agentclientprotocol/sdk"
import type { ContexEngineClient } from "@ContexEnginegine/sdk"

export interface ACPSessionState {
  id: string
  cwd: string
  mcpServers: McpServer[]
  createdAt: Date
  model?: {
    providerID: string
    modelID: string
  }
  modeId?: string
}

export interface ACPConfig {
  sdk: ContexEngineClient
  defaultModel?: {
    providerID: string
    modelID: string
  }
}
