/**
 * Model Assignment - Flexible configuration for assigning LLM models to players
 */

import type {
  LLMProviderConfig,
  ModelAssignmentConfig,
  RoleId,
} from './types/index.js';

/** Player info needed for model assignment */
export interface PlayerAssignmentInfo {
  readonly id: string;
  readonly name: string;
  readonly roleId: RoleId;
}

/**
 * Resolve model assignment configuration to per-player LLM configs
 *
 * @param config - The model assignment strategy configuration
 * @param players - Array of player info (id, name, roleId)
 * @returns Record mapping player IDs to their LLM configs
 */
export function resolveModelAssignment(
  config: ModelAssignmentConfig,
  players: readonly PlayerAssignmentInfo[]
): Record<string, LLMProviderConfig> {
  const result: Record<string, LLMProviderConfig> = {};

  switch (config.type) {
    case 'by-name':
      for (const player of players) {
        const assignment = config.assignments[player.name];
        if (assignment) {
          result[player.id] = assignment;
        } else if (config.default) {
          result[player.id] = config.default;
        } else {
          throw new Error(
            `No model assignment for player "${player.name}" and no default provided`
          );
        }
      }
      break;

    case 'by-role':
      for (const player of players) {
        const assignment = config.assignments[player.roleId];
        if (assignment) {
          result[player.id] = assignment;
        } else {
          result[player.id] = config.default;
        }
      }
      break;

    case 'round-robin':
      if (config.models.length === 0) {
        throw new Error('Round-robin assignment requires at least one model');
      }
      for (let i = 0; i < players.length; i++) {
        const player = players[i]!;
        const modelIndex = i % config.models.length;
        result[player.id] = config.models[modelIndex]!;
      }
      break;

    case 'random':
      if (config.models.length === 0) {
        throw new Error('Random assignment requires at least one model');
      }
      for (const player of players) {
        const randomIndex = Math.floor(Math.random() * config.models.length);
        result[player.id] = config.models[randomIndex]!;
      }
      break;

    case 'teams':
      if (config.models.length === 0) {
        throw new Error('Teams assignment requires at least one model');
      }
      {
        // Distribute players evenly across models (like dealing cards)
        const shuffled = shuffleArray([...players]);
        const teamSize = Math.ceil(shuffled.length / config.models.length);

        for (let i = 0; i < shuffled.length; i++) {
          const player = shuffled[i]!;
          const teamIndex = Math.floor(i / teamSize);
          // Handle case where we have more teams than needed for remaining players
          const modelIndex = Math.min(teamIndex, config.models.length - 1);
          result[player.id] = config.models[modelIndex]!;
        }
      }
      break;

    default: {
      const _exhaustive: never = config;
      throw new Error(`Unknown model assignment type: ${(_exhaustive as ModelAssignmentConfig).type}`);
    }
  }

  return result;
}

/**
 * Get a display-friendly model identifier
 */
export function getModelDisplayName(config: LLMProviderConfig): string {
  return config.model;
}

/**
 * Get the provider type as a display-friendly string
 */
export function getProviderDisplayName(config: LLMProviderConfig): string {
  switch (config.type) {
    case 'openai':
      return 'OpenAI';
    case 'ollama':
      return 'Ollama';
    case 'mock':
      return 'Mock';
    default:
      return config.type;
  }
}

/** Fisher-Yates shuffle */
function shuffleArray<T>(array: T[]): T[] {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j]!, array[i]!];
  }
  return array;
}
