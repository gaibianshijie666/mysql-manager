import type { AgentToolResult } from '../../../../shared/types'

export interface AgentToolContext {
  connectionId: string
  database: string
}

export interface AgentTool {
  name: string
  execute(params: Record<string, unknown>, context: AgentToolContext): Promise<AgentToolResult>
}

const toolRegistry = new Map<string, AgentTool>()

export function registerTool(tool: AgentTool): void {
  toolRegistry.set(tool.name, tool)
}

export function getTool(name: string): AgentTool | undefined {
  return toolRegistry.get(name)
}

export function getAllTools(): AgentTool[] {
  return Array.from(toolRegistry.values())
}
