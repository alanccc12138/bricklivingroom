export interface AgentToolCall {
    id?: string;
    name: string;
    arguments: Record<string, unknown>;
}
export interface AgentModelRequest {
    system: string;
    goal: string;
    round: number;
    maxRounds: number;
    history: Array<{
        role: 'user' | 'assistant' | 'tool';
        content: string;
    }>;
    observations: unknown[];
}
export interface AgentModelResponse {
    message?: string;
    done?: boolean;
    toolCalls?: AgentToolCall[];
}
export type AgentModel = (request: AgentModelRequest) => Promise<AgentModelResponse>;
export type AgentToolInvoker = (name: string, arguments_: Record<string, unknown>) => Promise<unknown>;
export interface AgentRoundSnapshot {
    round: number;
    assistantMessage?: string;
    toolCalls: AgentToolCall[];
    toolResults: Array<{
        call: AgentToolCall;
        result: unknown;
    }>;
    room?: unknown;
    collisions?: unknown;
}
export interface AgentRunOptions {
    maxRounds?: number;
    maxToolCallsPerRound?: number;
    onRound?: (snapshot: AgentRoundSnapshot) => Promise<void> | void;
}
export interface AgentRunResult {
    completed: boolean;
    rounds: number;
    message: string;
    snapshots: AgentRoundSnapshot[];
}
export declare function buildAgentSystemPrompt(): string;
/**
 * A transport-neutral Agent loop. The host can connect Gemini, another model,
 * or a test double without putting API keys or provider SDKs in the core repo.
 * Every round is observable so a product can show intermediate renders to the user.
 */
export declare class AgentSession {
    private readonly invokeTool;
    private readonly model;
    private readonly maxRounds;
    private readonly maxToolCallsPerRound;
    private readonly onRound?;
    private readonly snapshots;
    constructor(invokeTool: AgentToolInvoker, model: AgentModel, options?: AgentRunOptions);
    run(goal: string): Promise<AgentRunResult>;
}
export declare function isMutationTool(name: string): boolean;
