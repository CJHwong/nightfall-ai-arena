/**
 * Factory for creating LLM providers
 */

import type { LLMProviderConfig, LLMProviderType } from '../types/index.js';
import { LLMProvider } from './LLMProvider.js';
import { OpenAIProvider } from './OpenAIProvider.js';
import { OllamaProvider } from './OllamaProvider.js';
import { MockProvider } from './MockProvider.js';
import { HumanProvider } from './HumanProvider.js';

/**
 * Create an LLM provider from configuration
 */
export function createProvider(config: LLMProviderConfig, signal?: AbortSignal): LLMProvider {
  switch (config.type) {
    case 'openai':
      if (!config.apiKey) {
        throw new Error('OpenAI provider requires an API key');
      }
      return new OpenAIProvider({
        apiKey: config.apiKey,
        ...(signal && { signal }),
        ...(config.model && { model: config.model }),
        ...(config.baseUrl && { baseUrl: config.baseUrl }),
      });

    case 'ollama':
      return new OllamaProvider({
        ...(signal && { signal }),
        ...(config.model && { model: config.model }),
        ...(config.baseUrl && { baseUrl: config.baseUrl }),
      });

    case 'mock':
      return new MockProvider({
        strategy: 'smart',
        ...(config.responseGenerator && { responseGenerator: config.responseGenerator }),
      });

    case 'human':
      return new HumanProvider(config.model);

    default: {
      const exhaustive: never = config.type;
      throw new Error(`Unknown LLM provider type: ${exhaustive}`);
    }
  }
}

/**
 * Check if a provider type is valid
 */
export function isValidProviderType(type: string): type is LLMProviderType {
  return type === 'openai' || type === 'ollama' || type === 'mock' || type === 'human';
}
