import type { ToolResult } from './types.js'

export interface AgentToolCall {
  id?: string
  name: string
  arguments: Record<string, unknown>
}

export interface AgentModelRequest {
  system: string
  goal: string
  round: number
  maxRounds: number
  history: Array<{ role: 'user' | 'assistant' | 'tool'; content: string }>
  observations: unknown[]
}

export interface AgentModelResponse {
  message?: string
  done?: boolean
  toolCalls?: AgentToolCall[]
}

export type AgentModel = (request: AgentModelRequest) => Promise<AgentModelResponse>
export type AgentToolInvoker = (name: string, arguments_: Record<string, unknown>) => Promise<unknown>

export interface AgentRoundSnapshot {
  round: number
  assistantMessage?: string
  toolCalls: AgentToolCall[]
  toolResults: Array<{ call: AgentToolCall; result: unknown }>
  room?: unknown
  collisions?: unknown
}

export interface AgentRunOptions {
  maxRounds?: number
  maxToolCallsPerRound?: number
  onRound?: (snapshot: AgentRoundSnapshot) => Promise<void> | void
}

export interface AgentRunResult {
  completed: boolean
  rounds: number
  message: string
  snapshots: AgentRoundSnapshot[]
}

const mutationTools = new Set([
  'place_element', 'place_element_set', 'create_custom_element', 'move_element', 'nudge_element',
  'remove_element', 'move_brick', 'paint_bricks', 'apply_room_template', 'repair_element',
  'duplicate_element', 'populate_surface', 'snap_element_to_surface', 'transform_set', 'paint_element',
  'snap_element_to_wall', 'configure_room', 'set_camera_pose', 'frame_elements', 'undo',
])

export function buildAgentSystemPrompt() {
  return `You are the bricklivingroom design agent. Build a believable, detailed living room from the user's reference and constraints using MCP tools only.

The document is a hierarchy of bricks, elements, element sets and room templates. Furniture, architecture, decoration and seasonal objects are all elements. Never write scene JSON directly.

Workflow:
1. Call get_room and list_elements before changing anything.
2. Establish room scale and a clear composition. Place large architecture and furniture first, then rugs, lighting, plants, table-top objects and seasonal details.
3. Prefer place_element and element sets. Use move_element for composition and brick-level edits only for deliberate detail.
4. Inspect usable host planes with inspect_surfaces when needed. Put table-top and shelf details through populate_surface or snap_element_to_surface so their support and parent links remain explicit. Use snap_element_to_wall for windows, fireplaces, shelves and wall art.
5. After changes call inspect_collisions, inspect_support and inspect_spatial_quality. Hard overlap, boundary and broken references must be fixed. Unsupported is a warning that needs attention when it represents a visible floating object.
6. Use render_room in isometric and top views to compare the result with the reference. Use frame_elements or set_camera_pose when a closer photo angle is needed. Check sight lines, circulation, wall contact, scale and missing objects.
7. Do not declare completion until the room is coherent, collision-free and richly detailed. Keep the requested number of rounds in mind.`
}

function stringify(value: unknown) {
  try { return JSON.stringify(value) } catch { return String(value) }
}

/**
 * A transport-neutral Agent loop. The host can connect Gemini, another model,
 * or a test double without putting API keys or provider SDKs in the core repo.
 * Every round is observable so a product can show intermediate renders to the user.
 */
export class AgentSession {
  private readonly maxRounds: number
  private readonly maxToolCallsPerRound: number
  private readonly onRound?: AgentRunOptions['onRound']
  private readonly snapshots: AgentRoundSnapshot[] = []

  constructor(private readonly invokeTool: AgentToolInvoker, private readonly model: AgentModel, options: AgentRunOptions = {}) {
    this.maxRounds = Math.max(1, Math.min(12, options.maxRounds ?? 4))
    this.maxToolCallsPerRound = Math.max(1, Math.min(40, options.maxToolCallsPerRound ?? 12))
    this.onRound = options.onRound
  }

  async run(goal: string): Promise<AgentRunResult> {
    const history: AgentModelRequest['history'] = [{ role: 'user', content: goal }]
    const observations: unknown[] = []
    try { observations.push(await this.invokeTool('get_room', {})) } catch (error) { observations.push({ error: String(error) }) }
    for (let round = 1; round <= this.maxRounds; round++) {
      const response = await this.model({ system: buildAgentSystemPrompt(), goal, round, maxRounds: this.maxRounds, history, observations })
      const calls = (response.toolCalls || []).slice(0, this.maxToolCallsPerRound)
      const toolResults: AgentRoundSnapshot['toolResults'] = []
      for (const call of calls) {
        if (!call?.name) continue
        try {
          const result = await this.invokeTool(call.name, call.arguments || {})
          toolResults.push({ call, result })
          history.push({ role: 'assistant', content: stringify(call) }, { role: 'tool', content: stringify(result) })
        } catch (error) {
          const result = { ok: false, error: error instanceof Error ? error.message : String(error) }
          toolResults.push({ call, result })
          history.push({ role: 'assistant', content: stringify(call) }, { role: 'tool', content: stringify(result) })
        }
      }
      let room: unknown
      let collisions: unknown
      try { room = await this.invokeTool('get_room', {}) } catch (error) { room = { error: String(error) } }
      try { collisions = await this.invokeTool('inspect_collisions', {}) } catch (error) { collisions = { error: String(error) } }
      observations.push({ room, collisions })
      const snapshot: AgentRoundSnapshot = { round, assistantMessage: response.message, toolCalls: calls, toolResults, room, collisions }
      this.snapshots.push(snapshot)
      await this.onRound?.(snapshot)
      if (response.done || calls.length === 0) return { completed: Boolean(response.done), rounds: round, message: response.message || 'The agent stopped without further tool calls.', snapshots: this.snapshots }
    }
    return { completed: false, rounds: this.maxRounds, message: 'Reached the maximum number of Agent rounds. Review the latest render and continue with a new request if needed.', snapshots: this.snapshots }
  }
}

export function isMutationTool(name: string) { return mutationTools.has(name) }
