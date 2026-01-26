/**
 * AI Werewolves - LLM Werewolf game
 *
 * A browser-compatible TypeScript Werewolf game where LLM agents play against each other.
 * Supports multiple LLM providers (OpenAI, Anthropic, Ollama) and switchable locale.
 */

// Re-export all types
export type {
  // Roles
  RoleId,
  Faction,
  ActionPhase,
  RoleDefinition,
  // Game
  GamePhase,
  DeathCause,
  Locale,
  Player,
  PlayerSummary,
  WitchPotions,
  GameState,
  GameConfig,
  LLMProviderConfig,
  // Model Assignment
  ModelAssignmentConfig,
  ByNameModelAssignment,
  ByRoleModelAssignment,
  RoundRobinModelAssignment,
  RandomModelAssignment,
  TeamsModelAssignment,
  // Events
  GameEvent,
  GameStartEvent,
  PhaseChangeEvent,
  DeathEvent,
  DiscussionEvent,
  VoteEvent,
  VoteResultEvent,
  SeerResultEvent,
  WerewolfKillEvent,
  WitchActionEvent,
  HunterRevengeEvent,
  NightSummaryEvent,
  GameEndEvent,
  SystemEvent,
  ListenEvent,
  ModelStats,
  // Agents
  AgentConfig,
  AgentMemory,
  DecisionType,
  AgentDecision,
  TargetDecision,
  WitchSaveDecision,
  WitchPoisonDecision,
  DiscussionDecision,
  ListenDecision,
  DecisionRequest,
  ParsedResponse,
  // LLM
  MessageRole,
  LLMMessage,
  LLMRequest,
  LLMResponse,
  LLMProviderType,
  StreamCallback,
} from './types/index.js';

export { ROLE_FACTIONS, ROLE_PRIORITIES, LLMError } from './types/index.js';

// Re-export i18n
export { getI18n, isValidLocale, getSupportedLocales } from './i18n/index.js';
export type { I18nStrings, RoleStrings } from './i18n/index.js';

// Re-export roles
export {
  BaseRole,
  Villager,
  Werewolf,
  Seer,
  Witch,
  Hunter,
  getRole,
  getAllRoleIds,
  isValidRoleId,
  getNightActionRoles,
  getDeathActionRoles,
} from './roles/index.js';

// Re-export core
export {
  GameStateManager,
  createInitialState,
  PhaseManager,
  createPhaseManager,
  isValidTransition,
  getValidTransitions,
  VictoryChecker,
  createVictoryChecker,
  checkVictory,
  ActionResolver,
  createActionResolver,
  WerewolfConsensus,
  createWerewolfConsensus,
  resolveWerewolfConsensus,
  GameEngine,
  createGameEngine,
} from './core/index.js';
export type {
  VictoryResult,
  NightActionContext,
  NightResolutionResult,
  ConsensusResult,
  GameEngineOptions,
} from './core/index.js';

// Re-export LLM
export {
  LLMProvider,
  OpenAIProvider,
  OllamaProvider,
  MockProvider,
  createMockProvider,
  createProvider,
  isValidProviderType,
} from './llm/index.js';
export type { MockProviderConfig, MockStrategy } from './llm/index.js';

// Re-export agents
export {
  AgentMemoryManager,
  createAgentMemory,
  PromptBuilder,
  createPromptBuilder,
  ResponseParser,
  createResponseParser,
  Agent,
  createAgent,
} from './agents/index.js';
export type { PromptContext } from './agents/index.js';

// Re-export isolation
export {
  canPlayerSeeEvent,
  canSeeFaction,
  getKnownWerewolves,
  isPublicEvent,
  isPrivateEvent,
  InformationFilter,
  createInformationFilter,
} from './isolation/index.js';
export type { FilteredGameView } from './isolation/index.js';

// Re-export events
export { EventLog, createEventLog } from './events/index.js';

// Re-export utils
export { Formatter, createFormatter } from './utils/index.js';
export type { FormatterOptions } from './utils/index.js';

// Re-export model assignment
export {
  resolveModelAssignment,
  getModelDisplayName,
  getProviderDisplayName,
} from './ModelAssignment.js';
export type { PlayerAssignmentInfo } from './ModelAssignment.js';
