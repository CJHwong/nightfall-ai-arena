/**
 * LLM provider types
 */

/** Role in a conversation */
export type MessageRole = 'system' | 'user' | 'assistant';

/** A message in the conversation */
export interface LLMMessage {
  readonly role: MessageRole;
  readonly content: string;
}

/** Callback for streaming tokens */
export type StreamCallback = (chunk: string) => void;

/** JSON Schema for structured output */
export interface JsonSchema {
  readonly type: 'object';
  readonly properties: Record<string, {
    readonly type: 'string' | 'boolean' | 'number' | 'array' | 'object';
    readonly description?: string;
    readonly enum?: readonly string[];
  }>;
  readonly required?: readonly string[];
}

/** Request to an LLM provider */
export interface LLMRequest {
  readonly messages: readonly LLMMessage[];
  readonly maxTokens?: number;
  readonly temperature?: number;
  readonly stopSequences?: readonly string[];
  /** Optional callback for streaming tokens as they arrive */
  readonly onStream?: StreamCallback;
  /** Optional JSON schema for structured output (supported by Ollama) */
  readonly jsonSchema?: JsonSchema;
}

/** Response from an LLM provider */
export interface LLMResponse {
  readonly content: string;
  readonly finishReason: 'stop' | 'length' | 'error';
  readonly usage?: {
    readonly promptTokens: number;
    readonly completionTokens: number;
    readonly totalTokens: number;
  } | undefined;
}

/** LLM provider type identifier */
export type LLMProviderType = 'openai' | 'ollama' | 'mock' | 'human';

/** Error from LLM provider */
export class LLMError extends Error {
  constructor(
    message: string,
    public readonly provider: LLMProviderType,
    public readonly statusCode?: number,
    public readonly retryable: boolean = false
  ) {
    super(message);
    this.name = 'LLMError';
  }
}
