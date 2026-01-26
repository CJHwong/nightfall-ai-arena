/**
 * Phase manager - handles phase transitions in the game state machine
 */

import type { GamePhase } from '../types/index.js';
import { GameStateManager } from './GameState.js';

/**
 * Valid phase transitions
 *
 * Pre-game: Sheriff election (optional)
 * Round 1 Night: 小偷 → 丘比特 → 情侶相認 → 預言家 → 狼人 → 女巫
 * Round 2+ Night: 預言家 → 狼人 → 女巫
 *
 * Night order (per game rules):
 * 1. Thief swaps (小偷回合) - Round 1 only
 * 2. Cupid creates couple (丘比特回合) - Round 1 only
 * 3. Couple reveal (情侶相認) - Round 1 only
 * 4. Seer checks (預言家醒過來)
 * 5. Werewolf kills (狼人醒過來) - Little Girl can peek simultaneously
 * 6. Witch decides (女巫醒過來) - sees wolf target, can save/poison
 */
const PHASE_TRANSITIONS: Record<GamePhase, readonly GamePhase[]> = {
  // Pre-game phases (sheriff election)
  setup: ['sheriff_election', 'night_start'],  // Can skip sheriff election
  sheriff_election: ['sheriff_speeches'],
  sheriff_speeches: ['sheriff_voting'],
  sheriff_voting: ['night_start'],

  // Night phases
  night_start: ['thief_turn', 'cupid_turn', 'seer_turn'],  // Conditional: thief/cupid only on round 1
  thief_turn: ['cupid_turn', 'seer_turn'],    // After thief, cupid or seer
  cupid_turn: ['couple_reveal'],              // After cupid, couple reveals
  couple_reveal: ['seer_turn'],               // After couple reveal, seer
  seer_turn: ['werewolf_turn'],               // Then werewolves
  werewolf_turn: ['witch_turn'],              // Then witch (sees kill target)
  witch_turn: ['night_resolve'],

  // Night resolution
  night_resolve: ['day_start', 'hunter_revenge', 'game_over'],

  // Day phases
  day_start: ['discussion'],
  discussion: ['voting'],
  voting: ['day_resolve'],
  day_resolve: ['night_start', 'hunter_revenge', 'game_over'],

  // Hunter revenge (can happen at night or day)
  hunter_revenge: ['night_start', 'day_start', 'game_over'],

  // Game over
  game_over: [],
};

/**
 * Check if a phase transition is valid
 */
export function isValidTransition(from: GamePhase, to: GamePhase): boolean {
  return PHASE_TRANSITIONS[from].includes(to);
}

/**
 * Get valid next phases from current phase
 */
export function getValidTransitions(from: GamePhase): readonly GamePhase[] {
  return PHASE_TRANSITIONS[from];
}

/**
 * Phase manager for game state machine
 */
export class PhaseManager {
  /**
   * Transition to a new phase
   * @throws Error if transition is invalid
   */
  transition(state: GameStateManager, to: GamePhase): GameStateManager {
    const from = state.getPhase();

    if (!isValidTransition(from, to)) {
      throw new Error(`Invalid phase transition: ${from} -> ${to}`);
    }

    let newState = state.setPhase(to);

    // Increment round when transitioning to night_start (new round begins)
    if (to === 'night_start') {
      newState = newState.incrementRound();
    }

    return newState;
  }

  /**
   * Check if current phase allows a specific action
   */
  canPerformAction(state: GameStateManager, action: PhaseAction): boolean {
    const phase = state.getPhase();
    return PHASE_ACTIONS[action].includes(phase);
  }

  /**
   * Get the default next phase (first valid transition)
   */
  getDefaultNextPhase(from: GamePhase): GamePhase | null {
    const transitions = PHASE_TRANSITIONS[from];
    return transitions[0] ?? null;
  }

  /**
   * Check if game is in a night phase
   */
  isNightPhase(state: GameStateManager): boolean {
    const phase = state.getPhase();
    return NIGHT_PHASES.has(phase);
  }

  /**
   * Check if game is in a day phase
   */
  isDayPhase(state: GameStateManager): boolean {
    const phase = state.getPhase();
    return DAY_PHASES.has(phase);
  }

  /**
   * Check if the game is over
   */
  isGameOver(state: GameStateManager): boolean {
    return state.getPhase() === 'game_over';
  }
}

/** Actions that can be performed */
type PhaseAction =
  | 'werewolf_kill'
  | 'seer_check'
  | 'witch_action'
  | 'discuss'
  | 'vote'
  | 'hunter_shoot'
  // New actions for additional roles
  | 'thief_swap'
  | 'cupid_select'
  | 'little_girl_peek'
  | 'sheriff_campaign'
  | 'sheriff_speech'
  | 'sheriff_vote';

/** Which phases allow which actions */
const PHASE_ACTIONS: Record<PhaseAction, readonly GamePhase[]> = {
  werewolf_kill: ['werewolf_turn'],
  seer_check: ['seer_turn'],
  witch_action: ['witch_turn'],
  discuss: ['discussion', 'sheriff_speeches'],
  vote: ['voting'],
  hunter_shoot: ['hunter_revenge'],
  // New actions for additional roles
  thief_swap: ['thief_turn'],
  cupid_select: ['cupid_turn'],
  little_girl_peek: ['werewolf_turn'],  // Simultaneous with werewolf turn
  sheriff_campaign: ['sheriff_election'],
  sheriff_speech: ['sheriff_speeches'],
  sheriff_vote: ['sheriff_voting'],
};

/** Phases that occur during night */
const NIGHT_PHASES = new Set<GamePhase>([
  'night_start',
  'thief_turn',
  'cupid_turn',
  'couple_reveal',
  'werewolf_turn',
  'seer_turn',
  'witch_turn',
  'night_resolve',
]);

/** Phases that occur during day */
const DAY_PHASES = new Set<GamePhase>([
  'day_start',
  'discussion',
  'voting',
  'day_resolve',
]);

/** Phases that occur during pre-game */
export const PREGAME_PHASES = new Set<GamePhase>([
  'setup',
  'sheriff_election',
  'sheriff_speeches',
  'sheriff_voting',
]);

/**
 * Create a new phase manager
 */
export function createPhaseManager(): PhaseManager {
  return new PhaseManager();
}
