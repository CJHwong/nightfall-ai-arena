/**
 * Re-export all types
 */

export type {
  RoleId,
  Faction,
  ActionPhase,
  RoleDefinition,
} from './roles.js';
export { ROLE_FACTIONS, ROLE_PRIORITIES } from './roles.js';

export type {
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
  // Persona
  Persona,
  PersonaAssignmentConfig,
  ByNamePersonaAssignment,
  RoundRobinPersonaAssignment,
  RandomPersonaAssignment,
  NoPersonaAssignment,
  // New state types
  CoupleState,
  SheriffState,
  ThiefCardsState,
} from './game.js';

export type {
  GameEvent,
  GameStartEvent,
  PhaseChangeEvent,
  DeathEvent,
  DiscussionEvent,
  VoteEvent,
  VoteResultEvent,
  SeerResultEvent,
  WerewolfKillEvent,
  WerewolfDiscussEvent,
  WitchActionEvent,
  HunterRevengeEvent,
  NightSummaryEvent,
  GameEndEvent,
  SystemEvent,
  ListenEvent,
  PublicEventType,
  PrivateEventType,
  ModelStats,
  // New role events
  CupidSelectEvent,
  CoupleRevealEvent,
  CoupleDeathEvent,
  ThiefSwapEvent,
  LittleGirlPeekEvent,
  SheriffElectionEvent,
  SheriffSpeechEvent,
} from './events.js';

export type {
  AgentConfig,
  AgentMemory,
  DecisionType,
  AgentDecision,
  TargetDecision,
  WitchSaveDecision,
  WitchPoisonDecision,
  DiscussionDecision,
  ListenDecision,
  WerewolfDiscussDecision,
  DecisionRequest,
  ParsedResponse,
  // New role decisions
  CupidSelectDecision,
  ThiefSwapDecision,
  LittleGirlPeekDecision,
  SheriffCampaignDecision,
  SheriffSpeechDecision,
  SheriffVoteDecision,
  // Callback types for library integration
  AgentDebugInfo,
  AgentErrorInfo,
  AgentDebugCallback,
  AgentErrorCallback,
} from './agents.js';

export type {
  MessageRole,
  LLMMessage,
  LLMRequest,
  LLMResponse,
  LLMProviderType,
  StreamCallback,
  JsonSchema,
} from './llm.js';
export { LLMError } from './llm.js';
