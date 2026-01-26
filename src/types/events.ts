/**
 * Game event types - structured JSON output
 */

import type { RoleId, Faction } from './roles.js';
import type { GamePhase, DeathCause, PlayerSummary } from './game.js';

/** Base event with timestamp */
interface BaseEvent {
  readonly timestamp: number;
  readonly round: number;
}

/** Game starts */
export interface GameStartEvent extends BaseEvent {
  readonly type: 'game_start';
  readonly playerCount: number;
  readonly roleDistribution: Record<RoleId, number>;
  readonly playerNames: readonly string[];
}

/** Phase transition */
export interface PhaseChangeEvent extends BaseEvent {
  readonly type: 'phase_change';
  readonly from: GamePhase;
  readonly to: GamePhase;
}

/** Player death - visible to all */
export interface DeathEvent extends BaseEvent {
  readonly type: 'death';
  readonly playerId: string;
  readonly playerName: string;
  readonly roleId: RoleId;
  readonly cause: DeathCause;
  readonly description: string; // Localized description
}

/** Discussion speech - visible to all */
export interface DiscussionEvent extends BaseEvent {
  readonly type: 'discussion';
  readonly speakerId: string;
  readonly speakerName: string;
  readonly speakerRole: RoleId;
  readonly message: string;
  readonly reasoning: string;  // God's view: internal reasoning
}

/** Vote cast - visible to all */
export interface VoteEvent extends BaseEvent {
  readonly type: 'vote';
  readonly voterId: string;
  readonly voterName: string;
  readonly voterRole: RoleId;
  readonly targetId: string | null;
  readonly targetName: string | null;
  readonly reasoning: string;  // God's view: internal reasoning
}

/** Player listening/thinking event - God's view only */
export interface ListenEvent extends BaseEvent {
  readonly type: 'listen';
  readonly playerId: string;
  readonly playerName: string;
  readonly playerRole: RoleId;
  readonly reasoning: string;  // What they're thinking while listening
}

/** Vote result - visible to all */
export interface VoteResultEvent extends BaseEvent {
  readonly type: 'vote_result';
  readonly votes: Record<string, string[]>; // targetId -> voterIds
  readonly eliminatedId: string | null;
  readonly eliminatedName: string | null;
  readonly isTie: boolean;
}

/** Seer check result - visible to Seer only */
export interface SeerResultEvent extends BaseEvent {
  readonly type: 'seer_result';
  readonly seerId: string;
  readonly seerName: string;
  readonly targetId: string;
  readonly targetName: string;
  readonly faction: Faction;
  readonly isWerewolf: boolean;
  readonly reasoning: string;  // God's view: why seer chose this target
}

/** Werewolf kill selection - visible to werewolves only */
export interface WerewolfKillEvent extends BaseEvent {
  readonly type: 'werewolf_kill';
  readonly werewolfId: string;  // Primary werewolf (for display)
  readonly werewolfName: string;
  readonly targetId: string;
  readonly targetName: string;
  readonly selectedBy: readonly string[]; // werewolf player IDs who agreed
  readonly reasoning: string;  // God's view: collective reasoning
}

/** Werewolf discussion message - visible to werewolves only (God view shows all) */
export interface WerewolfDiscussEvent extends BaseEvent {
  readonly type: 'werewolf_discuss';
  readonly werewolfId: string;
  readonly werewolfName: string;
  readonly proposedTarget: string;
  readonly message: string;  // What they said to fellow wolves
}

/** Witch action - visible to witch only */
export interface WitchActionEvent extends BaseEvent {
  readonly type: 'witch_action';
  readonly witchId: string;
  readonly witchName: string;
  readonly action: 'save' | 'poison' | 'pass';
  readonly targetId?: string;
  readonly targetName?: string;
  readonly saved?: boolean;
  readonly savedTarget?: string;
  readonly poisoned?: boolean;
  readonly poisonTarget?: string;
  readonly reasoning: string;  // God's view: why witch made this choice
}

/** Hunter revenge shot - visible to all */
export interface HunterRevengeEvent extends BaseEvent {
  readonly type: 'hunter_revenge';
  readonly hunterId: string;
  readonly hunterName: string;
  readonly targetId: string;
  readonly targetName: string;
  readonly reasoning: string;  // God's view: why hunter chose this target
}

/** Night summary - what happened during the night (public info) */
export interface NightSummaryEvent extends BaseEvent {
  readonly type: 'night_summary';
  readonly deaths: readonly {
    readonly playerId: string;
    readonly playerName: string;
    readonly roleId: RoleId;
  }[];
  readonly peacefulNight: boolean;
}

/** Model performance statistics for game end reporting */
export interface ModelStats {
  readonly model: string;
  readonly provider: string;
  readonly players: number;        // How many players used this model
  readonly survivors: number;      // How many survived
  readonly onWinningTeam: number;  // How many were on winning faction
}

/** Game ends */
export interface GameEndEvent extends BaseEvent {
  readonly type: 'game_end';
  readonly winner: Faction;
  readonly winnerDescription: string; // Localized
  readonly survivors: readonly PlayerSummary[];
  readonly casualties: readonly PlayerSummary[];
  readonly modelStats: readonly ModelStats[];
}

/** System message (for logging/debugging) */
export interface SystemEvent extends BaseEvent {
  readonly type: 'system';
  readonly message: string;
}

// ===== New Role Events =====

/** Cupid selects couple - visible to Cupid only */
export interface CupidSelectEvent extends BaseEvent {
  readonly type: 'cupid_select';
  readonly cupidId: string;
  readonly cupidName: string;
  readonly target1Id: string;
  readonly target1Name: string;
  readonly target2Id: string;
  readonly target2Name: string;
  readonly reasoning: string;
}

/** Couple reveal - visible to couple members only */
export interface CoupleRevealEvent extends BaseEvent {
  readonly type: 'couple_reveal';
  readonly player1Id: string;
  readonly player1Name: string;
  readonly player1Role: RoleId;
  readonly player2Id: string;
  readonly player2Name: string;
  readonly player2Role: RoleId;
  readonly isMixedFaction: boolean;
}

/** Couple death - partner dies from linked fate */
export interface CoupleDeathEvent extends BaseEvent {
  readonly type: 'couple_death';
  readonly playerId: string;
  readonly playerName: string;
  readonly roleId: RoleId;
  readonly partnerId: string;
  readonly partnerName: string;
}

/** Thief swap - visible to thief only */
export interface ThiefSwapEvent extends BaseEvent {
  readonly type: 'thief_swap';
  readonly thiefId: string;
  readonly thiefName: string;
  readonly chosenRole: RoleId | null;  // null if passed
  readonly availableCards: readonly [RoleId, RoleId];
  readonly reasoning: string;
}

/** Little Girl peek - visible to Little Girl and werewolves (if caught) */
export interface LittleGirlPeekEvent extends BaseEvent {
  readonly type: 'little_girl_peek';
  readonly playerId: string;
  readonly playerName: string;
  readonly peeked: boolean;
  readonly caught: boolean;  // Did werewolves catch her?
  readonly sawWerewolves?: readonly string[];  // Who she saw (if peeked)
  readonly reasoning: string;
}

/** Sheriff election result */
export interface SheriffElectionEvent extends BaseEvent {
  readonly type: 'sheriff_election';
  readonly winnerId: string;
  readonly winnerName: string;
  readonly candidates: readonly string[];
  readonly votes: Record<string, number>;
}

/** Sheriff speech during campaign */
export interface SheriffSpeechEvent extends BaseEvent {
  readonly type: 'sheriff_speech';
  readonly speakerId: string;
  readonly speakerName: string;
  readonly speakerRole: RoleId;
  readonly message: string;
  readonly reasoning: string;
}

/** All possible game events (discriminated union) */
export type GameEvent =
  | GameStartEvent
  | PhaseChangeEvent
  | DeathEvent
  | DiscussionEvent
  | VoteEvent
  | VoteResultEvent
  | SeerResultEvent
  | WerewolfKillEvent
  | WerewolfDiscussEvent
  | WitchActionEvent
  | HunterRevengeEvent
  | NightSummaryEvent
  | GameEndEvent
  | SystemEvent
  | ListenEvent
  // New role events
  | CupidSelectEvent
  | CoupleRevealEvent
  | CoupleDeathEvent
  | ThiefSwapEvent
  | LittleGirlPeekEvent
  | SheriffElectionEvent
  | SheriffSpeechEvent;

/** Event types that are visible to all players */
export type PublicEventType =
  | 'game_start'
  | 'phase_change'
  | 'death'
  | 'discussion'
  | 'vote'
  | 'vote_result'
  | 'hunter_revenge'
  | 'night_summary'
  | 'game_end'
  | 'system';

/** Event types with restricted visibility */
export type PrivateEventType =
  | 'seer_result'
  | 'werewolf_kill'
  | 'witch_action'
  // New private events
  | 'cupid_select'
  | 'couple_reveal'
  | 'thief_swap'
  | 'little_girl_peek';
