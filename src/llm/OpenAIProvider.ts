/**
 * OpenAI provider implementation using official SDK
 */

import OpenAI from 'openai';
import type { LLMRequest, LLMResponse, LLMProviderType } from '../types/index.js';
import { LLMError } from '../types/index.js';
import { LLMProvider } from './LLMProvider.js';

export class OpenAIProvider extends LLMProvider {
  readonly type: LLMProviderType = 'openai';
  private readonly model: string;
  private readonly client: OpenAI;
  private readonly signal: AbortSignal | undefined;

  constructor(config: {
    apiKey: string;
    model?: string;
    baseUrl?: string;
    signal?: AbortSignal;
  }) {
    super();
    this.model = config.model ?? 'gpt-4o';
    this.signal = config.signal;
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseUrl ?? 'https://api.openai.com/v1',
    });
  }

  /**
   * Check if model is a "reasoning" model with restricted parameters
   * These models (o1, gpt-5, etc.) require different API parameters:
   * - max_completion_tokens instead of max_tokens
   * - temperature must be 1 (or omitted)
   */
  private isReasoningModel(): boolean {
    const model = this.model.toLowerCase();
    return model.startsWith('o1') ||
           model.startsWith('gpt-5') ||
           model.includes('o1-') ||
           model.includes('gpt-5-');
  }

  async complete(request: LLMRequest): Promise<LLMResponse> {
    const messages = request.messages.map(m => ({
      role: m.role as 'system' | 'user' | 'assistant',
      content: m.content,
    }));

    const useStreaming = !!request.onStream;

    try {
      if (useStreaming) {
        return await this.handleStreamingResponse(messages, request);
      }

      // Build request options
      const isReasoning = this.isReasoningModel();
      // Reasoning models use hidden "reasoning tokens" which count against the limit
      // They need ~1000+ tokens for reasoning before producing visible output
      // So we need a much higher limit (at least 4000) for them to work properly
      const defaultMaxTokens = isReasoning ? 4096 : 1024;
      const maxTokensValue = request.maxTokens ?? defaultMaxTokens;
      const params: OpenAI.ChatCompletionCreateParamsNonStreaming = {
        model: this.model,
        messages,
        stream: false,
        // Reasoning models (o1, gpt-5) only support temperature=1, so omit it
        ...(isReasoning ? {} : { temperature: request.temperature ?? 0.7 }),
        // Reasoning models require max_completion_tokens instead of max_tokens
        ...(isReasoning
          ? { max_completion_tokens: maxTokensValue }
          : { max_tokens: maxTokensValue }),
        // Use low reasoning effort for reasoning models to reduce token usage
        ...(isReasoning ? { reasoning_effort: 'low' as const } : {}),
      };

      // Reasoning models don't support stop sequences
      if (!isReasoning && request.stopSequences && request.stopSequences.length > 0) {
        params.stop = [...request.stopSequences];
      }

      // Use structured output (JSON schema) if provided
      if (request.jsonSchema) {
        if (isReasoning) {
          // Reasoning models (o1, gpt-5) don't support json_schema
          // Try json_object mode which is simpler and may be supported
          params.response_format = { type: 'json_object' };
        } else {
          params.response_format = {
            type: 'json_schema',
            json_schema: {
              name: 'response',
              schema: {
                type: 'object',
                properties: request.jsonSchema.properties,
                required: request.jsonSchema.required ? [...request.jsonSchema.required] : undefined,
              },
            },
          };
        }
      }

      const response = await this.client.chat.completions.create(
        params, this.signal ? { signal: this.signal } : undefined
      );
      const choice = response.choices[0];

      if (!choice) {
        throw new LLMError('No response from OpenAI', 'openai');
      }

      return {
        content: choice.message.content ?? '',
        finishReason: this.mapFinishReason(choice.finish_reason),
        usage: response.usage ? {
          promptTokens: response.usage.prompt_tokens,
          completionTokens: response.usage.completion_tokens,
          totalTokens: response.usage.total_tokens,
        } : undefined,
      };
    } catch (error) {
      if (error instanceof OpenAI.APIError) {
        const isRetryable = error.status === 429 || (error.status !== undefined && error.status >= 500);
        throw new LLMError(
          error.message,
          'openai',
          error.status,
          isRetryable
        );
      }
      if (error instanceof LLMError) {
        throw error;
      }
      throw new LLMError(
        `OpenAI error: ${error instanceof Error ? error.message : String(error)}`,
        'openai',
        undefined,
        false
      );
    }
  }

  private async handleStreamingResponse(
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    request: LLMRequest
  ): Promise<LLMResponse> {
    const isReasoning = this.isReasoningModel();
    // Reasoning models need higher token limits for hidden reasoning tokens
    const defaultMaxTokens = isReasoning ? 4096 : 1024;
    const maxTokensValue = request.maxTokens ?? defaultMaxTokens;
    const params: OpenAI.ChatCompletionCreateParamsStreaming = {
      model: this.model,
      messages,
      stream: true,
      // Reasoning models (o1, gpt-5) only support temperature=1, so omit it
      ...(isReasoning ? {} : { temperature: request.temperature ?? 0.7 }),
      // Reasoning models require max_completion_tokens instead of max_tokens
      ...(isReasoning
        ? { max_completion_tokens: maxTokensValue }
        : { max_tokens: maxTokensValue }),
      // Use low reasoning effort for reasoning models to reduce token usage
      ...(isReasoning ? { reasoning_effort: 'low' as const } : {}),
    };

    // Reasoning models don't support stop sequences
    if (!isReasoning && request.stopSequences && request.stopSequences.length > 0) {
      params.stop = [...request.stopSequences];
    }

    let fullContent = '';
    let finishReason: string | null = null;

    const stream = await this.client.chat.completions.create(
      params, this.signal ? { signal: this.signal } : undefined
    );

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta;
      if (delta?.content) {
        fullContent += delta.content;
        request.onStream?.(delta.content);
      }
      if (chunk.choices[0]?.finish_reason) {
        finishReason = chunk.choices[0].finish_reason;
      }
    }

    return {
      content: fullContent,
      finishReason: this.mapFinishReason(finishReason),
      usage: undefined, // Streaming doesn't provide usage info
    };
  }

  supportsToolCalling(): boolean {
    return true;
  }

  getModel(): string {
    return this.model;
  }

  private mapFinishReason(reason: string | null): LLMResponse['finishReason'] {
    switch (reason) {
      case 'stop':
        return 'stop';
      case 'length':
        return 'length';
      default:
        return 'stop';
    }
  }
}
