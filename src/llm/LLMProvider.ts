/**
 * Abstract LLM provider interface
 */

import type { LLMRequest, LLMResponse, LLMProviderType } from '../types/index.js';

/**
 * Abstract base class for LLM providers
 * All providers use browser-native fetch() for API calls
 */
export abstract class LLMProvider {
  abstract readonly type: LLMProviderType;

  /**
   * Send a completion request to the LLM
   */
  abstract complete(request: LLMRequest): Promise<LLMResponse>;

  /**
   * Whether this provider supports tool/function calling
   */
  abstract supportsToolCalling(): boolean;

  /**
   * Get the model name being used
   */
  abstract getModel(): string;
}
