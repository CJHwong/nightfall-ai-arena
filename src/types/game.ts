/**
 * Core game state types
 */

import type { RoleId, Faction } from './roles.js';
import type { LLMRequest } from './llm.js';

/** All possible game phases (state machine) */
export type GamePhase =
  | 'setup'
  | 'sheriff_election'    // Pre-game: sheriff candidates declare
  | 'sheriff_speeches'    // Pre-game: candidates give speeches
  | 'sheriff_voting'      // Pre-game: vote for sheriff
  | 'night_start'
  | 'thief_turn'          // Round 1: Thief swaps card
  | 'cupid_turn'          // Round 1: Cupid creates couple
  | 'couple_reveal'       // Round 1: Couple sees each other
  | 'seer_turn'
  | 'werewolf_turn'
  | 'witch_turn'
  | 'night_resolve'
  | 'day_start'
  | 'discussion'
  | 'voting'
  | 'day_resolve'
  | 'hunter_revenge'
  | 'game_over';

/** Cause of a player's death */
export type DeathCause =
  | 'werewolf_kill'
  | 'witch_poison'
  | 'hunter_shot'
  | 'voted_out'
  | 'couple_death'        // Died from linked fate (partner died)
  | 'little_girl_caught'; // Caught peeking during werewolf turn

/** Supported locales */
export type Locale = 'en' | 'zh-TW';

/** Personality traits that influence agent speech and behavior */
export interface Persona {
  /** Short label describing the personality style (e.g., "analytical", "dramatic") */
  readonly styleLabel: string;
  /** Speech patterns and behavioral rules the agent should follow */
  readonly voiceRules: readonly string[];
  /** Overall behavioral tendency in conflicts */
  readonly temperament?: 'aggressive' | 'passive' | 'balanced';
  /** Example dialogue lines demonstrating the persona's speech style */
  readonly exampleLines?: readonly string[];
  /** Phrases this persona should never use (to avoid generic speech) */
  readonly forbiddenPhrases?: readonly string[];
}

/** A player in the game */
export interface Player {
  readonly id: string;
  readonly name: string;
  readonly roleId: RoleId;
  readonly faction: Faction;
  readonly isAlive: boolean;
  readonly model: string;     // e.g., "gpt-4o", "claude-3-opus"
  readonly provider: string;  // e.g., "openai", "anthropic"
  readonly persona?: Persona; // Personality traits for varied agent behavior
}

/** Summary of a player for end-game reporting */
export interface PlayerSummary {
  readonly id: string;
  readonly name: string;
  readonly roleId: RoleId;
  readonly faction: Faction;
  readonly isAlive: boolean;
  readonly model: string;
  readonly provider: string;
  readonly deathCause?: DeathCause;
  readonly deathRound?: number;
}

/** Witch's potion inventory */
export interface WitchPotions {
  readonly hasAntidote: boolean;
  readonly hasPoison: boolean;
}

/** Couple state - created by Cupid on round 1 */
export interface CoupleState {
  readonly player1Id: string;
  readonly player2Id: string;
  readonly isMixedFaction: boolean;  // Different factions = third faction win condition
}

/** Sheriff state - elected position with 2 votes */
export interface SheriffState {
  readonly playerId: string;
  readonly voteWeight: number;  // Always 2
}

/** Thief extra cards state (for card swap on round 1) */
export interface ThiefCardsState {
  readonly card1: RoleId;
  readonly card2: RoleId;
  readonly hasChosen: boolean;
}

/** Current game state snapshot */
export interface GameState {
  readonly phase: GamePhase;
  readonly round: number;
  readonly players: readonly Player[];
  readonly witchPotions: WitchPotions;
  readonly pendingWerewolfTarget: string | null;
  readonly winner: Faction | null;
  // New fields for additional roles
  readonly couple: CoupleState | null;
  readonly sheriff: SheriffState | null;
  readonly thiefCards: ThiefCardsState | null;
}

/** Configuration for a new game */
export interface GameConfig {
  readonly locale: Locale;
  readonly playerCount: number;
  readonly roleDistribution: Partial<Record<RoleId, number>>;
  readonly discussionRounds: number;
}

/** Configuration for an LLM provider */
export interface LLMProviderConfig {
  readonly type: 'openai' | 'ollama' | 'mock' | 'human';
  readonly apiKey?: string;
  readonly baseUrl?: string;
  readonly model: string;
  /** Custom response generator for mock provider (testing only) */
  readonly responseGenerator?: (request: LLMRequest) => string;
}

// ===== Model Assignment Configuration Types =====

/** Assign models by player name */
export interface ByNameModelAssignment {
  readonly type: 'by-name';
  readonly assignments: Record<string, LLMProviderConfig>;
  readonly default?: LLMProviderConfig;
}

/** Assign models by role */
export interface ByRoleModelAssignment {
  readonly type: 'by-role';
  readonly assignments: Partial<Record<RoleId, LLMProviderConfig>>;
  readonly default: LLMProviderConfig;
}

/** Round-robin distribution across models */
export interface RoundRobinModelAssignment {
  readonly type: 'round-robin';
  readonly models: readonly LLMProviderConfig[];
}

/** Random distribution across models */
export interface RandomModelAssignment {
  readonly type: 'random';
  readonly models: readonly LLMProviderConfig[];
}

/** Team-based distribution (equal players per model) */
export interface TeamsModelAssignment {
  readonly type: 'teams';
  readonly models: readonly LLMProviderConfig[];
}

/** Union type for all model assignment strategies */
export type ModelAssignmentConfig =
  | ByNameModelAssignment
  | ByRoleModelAssignment
  | RoundRobinModelAssignment
  | RandomModelAssignment
  | TeamsModelAssignment;

// ===== Persona Assignment Configuration Types =====

/** Assign personas by player name */
export interface ByNamePersonaAssignment {
  readonly type: 'by-name';
  readonly assignments: Record<string, Persona>;
  readonly pool?: readonly Persona[];  // Fallback pool for unassigned players
}

/** Round-robin distribution across personas */
export interface RoundRobinPersonaAssignment {
  readonly type: 'round-robin';
  readonly pool: readonly Persona[];
}

/** Random distribution across personas */
export interface RandomPersonaAssignment {
  readonly type: 'random';
  readonly pool: readonly Persona[];
}

/** No personas - agents use default behavior */
export interface NoPersonaAssignment {
  readonly type: 'none';
}

/** Union type for all persona assignment strategies */
export type PersonaAssignmentConfig =
  | ByNamePersonaAssignment
  | RoundRobinPersonaAssignment
  | RandomPersonaAssignment
  | NoPersonaAssignment;
