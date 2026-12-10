/**
 * Ollama provider implementation using official SDK
 */

import { Ollama } from 'ollama';
import type { LLMRequest, LLMResponse, LLMProviderType } from '../types/index.js';
import { LLMError } from '../types/index.js';
import { LLMProvider } from './LLMProvider.js';

export class OllamaProvider extends LLMProvider {
  readonly type: LLMProviderType = 'ollama';
  private readonly model: string;
  private readonly client: Ollama;

  constructor(config: {
    model?: string;
    baseUrl?: string;
    signal?: AbortSignal;
  }) {
    super();
    this.model = config.model ?? 'llama3.2';
    const signal = config.signal;
    this.client = new Ollama({
      host: config.baseUrl ?? 'http://localhost:11434',
      ...(signal ? {
        fetch: (input, init) => fetch(input, {
          ...init,
          signal: init?.signal ? AbortSignal.any([init.signal, signal]) : signal,
        }),
      } : {}),
    });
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
      const options: Record<string, unknown> = {
        temperature: request.temperature ?? 0.7,
        num_predict: request.maxTokens ?? 1024,
      };

      if (request.stopSequences && request.stopSequences.length > 0) {
        options.stop = [...request.stopSequences];
      }

      // Build chat request
      const chatRequest: Parameters<typeof this.client.chat>[0] = {
        model: this.model,
        messages,
        stream: false as const,
        options,
      };

      // Use structured output (JSON schema) if provided
      if (request.jsonSchema) {
        chatRequest.format = {
          type: 'object',
          properties: request.jsonSchema.properties,
          required: request.jsonSchema.required ? [...request.jsonSchema.required] : undefined,
        };
      }

      const response = await this.client.chat(chatRequest);

      return {
        content: response.message.content,
        finishReason: this.mapFinishReason(response.done_reason),
        usage: response.prompt_eval_count !== undefined && response.eval_count !== undefined ? {
          promptTokens: response.prompt_eval_count,
          completionTokens: response.eval_count,
          totalTokens: response.prompt_eval_count + response.eval_count,
        } : undefined,
      };
    } catch (error) {
      if (error instanceof Error) {
        // Check for rate limiting or connection errors
        const isRetryable = error.message.includes('429') ||
          error.message.includes('ECONNREFUSED') ||
          error.message.includes('timeout');

        throw new LLMError(
          `Ollama error: ${error.message}`,
          'ollama',
          error.message.includes('429') ? 429 : undefined,
          isRetryable
        );
      }
      throw new LLMError(
        `Ollama error: ${String(error)}`,
        'ollama',
        undefined,
        false
      );
    }
  }

  private async handleStreamingResponse(
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    request: LLMRequest
  ): Promise<LLMResponse> {
    const options: Record<string, unknown> = {
      temperature: request.temperature ?? 0.7,
      num_predict: request.maxTokens ?? 1024,
    };

    if (request.stopSequences && request.stopSequences.length > 0) {
      options.stop = [...request.stopSequences];
    }

    let fullContent = '';
    let promptTokens = 0;
    let completionTokens = 0;
    let doneReason: string | undefined;

    const stream = await this.client.chat({
      model: this.model,
      messages,
      stream: true,
      options,
    });

    for await (const chunk of stream) {
      if (chunk.message?.content) {
        fullContent += chunk.message.content;
        request.onStream?.(chunk.message.content);
      }
      if (chunk.done) {
        doneReason = chunk.done_reason;
        promptTokens = chunk.prompt_eval_count ?? 0;
        completionTokens = chunk.eval_count ?? 0;
      }
    }

    return {
      content: fullContent,
      finishReason: this.mapFinishReason(doneReason),
      usage: promptTokens > 0 || completionTokens > 0 ? {
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
      } : undefined,
    };
  }

  supportsToolCalling(): boolean {
    // Most Ollama models don't support tool calling natively
    return false;
  }

  getModel(): string {
    return this.model;
  }

  private mapFinishReason(reason?: string): LLMResponse['finishReason'] {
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
