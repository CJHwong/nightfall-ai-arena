/**
 * Agent types - LLM player wrapper
 */

import type { RoleId, Faction } from './roles.js';
import type { GameEvent } from './events.js';
import type { LLMProviderConfig, Persona } from './game.js';
import type { StreamCallback } from './llm.js';

/** Debug information emitted during agent decision-making */
export interface AgentDebugInfo {
  readonly agentId: string;
  readonly agentName: string;
  readonly roleId: RoleId;
  readonly decisionType: DecisionType;
  readonly systemPrompt: string;
  readonly userPrompt: string;
  readonly visibleEventCount: number;
  readonly visibleEvents: ReadonlyArray<{ type: string; round: number }>;
  readonly knownFactions: ReadonlyMap<string, Faction>;
  readonly historyLength: number;
  readonly historyTokenEstimate: number;
}

/** Error information emitted during agent decision-making */
export interface AgentErrorInfo {
  readonly agentId: string;
  readonly agentName: string;
  readonly attempt: number;
  readonly maxAttempts: number;
  readonly error: string;
  readonly rawResponse?: string;
}

/** Callback for agent debug information */
export type AgentDebugCallback = (info: AgentDebugInfo) => void;

/** Callback for agent errors */
export type AgentErrorCallback = (info: AgentErrorInfo) => void;

/** Configuration for creating an agent */
export interface AgentConfig {
  readonly signal?: AbortSignal;
  readonly playerId: string;
  readonly playerName: string;
  readonly roleId: RoleId;
  readonly faction: Faction;
  readonly llmConfig: LLMProviderConfig;
  /** Optional callback for streaming LLM output */
  readonly onStream?: StreamCallback;
  /** Personality traits for varied agent behavior */
  readonly persona?: Persona;
  /** Optional callback for debug information */
  readonly onDebug?: AgentDebugCallback;
  /** Optional callback for error information */
  readonly onError?: AgentErrorCallback;
  /** Optional timeout for LLM decisions in milliseconds */
  readonly decisionTimeoutMs?: number;
}

/** Agent's memory - filtered view of game events */
export interface AgentMemory {
  readonly playerId: string;
  readonly events: readonly GameEvent[];
  readonly knownFactions: ReadonlyMap<string, Faction>; // Players whose faction is known
  readonly suspicions: ReadonlyMap<string, number>; // Suspicion levels (-1 to 1)
}

/** Types of decisions an agent can make */
export type DecisionType =
  | 'werewolf_target'    // Select target to kill (final vote)
  | 'werewolf_discuss'   // Discuss with wolf allies before voting
  | 'seer_check'         // Select target to investigate
  | 'witch_save'         // Whether to use antidote
  | 'witch_poison'       // Whether to use poison and on whom
  | 'hunter_revenge'     // Select target to shoot
  | 'discussion'         // What to say during discussion
  | 'vote'               // Who to vote for
  | 'listen'             // Listen and form opinion (no action)
  // New decision types for additional roles
  | 'cupid_select'       // Select 2 players for couple
  | 'thief_swap'         // Choose which card to take
  | 'little_girl_peek'   // Whether to peek (risk)
  | 'sheriff_campaign'   // Whether to run for sheriff
  | 'sheriff_speech'     // Campaign speech
  | 'sheriff_vote';      // Vote for sheriff candidate

/** Base decision structure */
interface BaseDecision {
  readonly agentId: string;
  readonly type: DecisionType;
  readonly reasoning: string; // Agent's internal reasoning (for debugging)
}

/** Target selection decision (werewolf, seer, hunter, vote) */
export interface TargetDecision extends BaseDecision {
  readonly type: 'werewolf_target' | 'seer_check' | 'hunter_revenge' | 'vote';
  readonly targetId: string | null; // null for abstain (vote only)
}

/** Witch save decision */
export interface WitchSaveDecision extends BaseDecision {
  readonly type: 'witch_save';
  readonly save: boolean;
}

/** Witch poison decision */
export interface WitchPoisonDecision extends BaseDecision {
  readonly type: 'witch_poison';
  readonly poison: boolean;
  readonly targetId: string | null;
}

/** Discussion speech decision */
export interface DiscussionDecision extends BaseDecision {
  readonly type: 'discussion';
  readonly message: string;
}

/** Listen decision - player forms opinion without speaking */
export interface ListenDecision extends BaseDecision {
  readonly type: 'listen';
  // reasoning field from BaseDecision contains their internal thoughts
}

/** Werewolf discuss decision - propose/respond to target selection among wolf pack */
export interface WerewolfDiscussDecision extends BaseDecision {
  readonly type: 'werewolf_discuss';
  readonly proposedTarget: string;  // Who they want to kill
  readonly message: string;         // What they say to fellow wolves (visible to wolf pack)
}

// ===== New Role Decisions =====

/** Cupid select decision - select 2 players to become couple */
export interface CupidSelectDecision extends BaseDecision {
  readonly type: 'cupid_select';
  readonly target1Id: string;
  readonly target2Id: string;
}

/** Thief swap decision - choose which card to take */
export interface ThiefSwapDecision extends BaseDecision {
  readonly type: 'thief_swap';
  readonly chosenCard: 'card1' | 'card2' | 'pass';  // Can pass (keep villager) unless both are wolves
}

/** Little Girl peek decision - risk peeking during werewolf turn */
export interface LittleGirlPeekDecision extends BaseDecision {
  readonly type: 'little_girl_peek';
  readonly peek: boolean;  // Risk peeking?
}

/** Sheriff campaign decision - whether to run for sheriff */
export interface SheriffCampaignDecision extends BaseDecision {
  readonly type: 'sheriff_campaign';
  readonly runForSheriff: boolean;
}

/** Sheriff speech decision - campaign speech */
export interface SheriffSpeechDecision extends BaseDecision {
  readonly type: 'sheriff_speech';
  readonly message: string;
}

/** Sheriff vote decision - vote for sheriff candidate */
export interface SheriffVoteDecision extends BaseDecision {
  readonly type: 'sheriff_vote';
  readonly targetId: string | null;  // null for abstain
}

/** All possible agent decisions */
export type AgentDecision =
  | TargetDecision
  | WitchSaveDecision
  | WitchPoisonDecision
  | DiscussionDecision
  | ListenDecision
  | WerewolfDiscussDecision
  // New role decisions
  | CupidSelectDecision
  | ThiefSwapDecision
  | LittleGirlPeekDecision
  | SheriffCampaignDecision
  | SheriffSpeechDecision
  | SheriffVoteDecision;

/** Request to agent for a decision */
export interface DecisionRequest {
  readonly type: DecisionType;
  readonly validTargets?: readonly string[]; // For target selections
  readonly context?: Record<string, unknown>; // Additional context (e.g., witch sees kill target)
}

/** Result of parsing an LLM response */
export interface ParsedResponse<T extends AgentDecision = AgentDecision> {
  readonly success: boolean;
  readonly decision?: T;
  readonly error?: string;
  readonly rawResponse: string;
}
