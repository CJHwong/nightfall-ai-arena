/**
 * Victory checker - evaluates win conditions
 */

import type { Faction, Player, CoupleState } from '../types/index.js';

/**
 * Victory condition result
 * Winner can be 'villager', 'werewolf', or 'couple' (third faction)
 */
export interface VictoryResult {
  readonly isGameOver: boolean;
  readonly winner: Faction | 'couple' | null;
  readonly reason: string | null;
}

/**
 * Check victory conditions
 * - Villagers win: All werewolves dead
 * - Werewolves win: Werewolves >= Villagers (alive count)
 * - Couple wins: Both alive and are the last 2 survivors (only if mixed faction)
 */
export function checkVictory(
  players: readonly Player[],
  couple?: CoupleState | null
): VictoryResult {
  const alivePlayers = players.filter(p => p.isAlive);
  const aliveWerewolves = alivePlayers.filter(p => p.faction === 'werewolf');
  const aliveVillagers = alivePlayers.filter(p => p.faction === 'villager');

  const werewolfCount = aliveWerewolves.length;
  const villagerCount = aliveVillagers.length;

  // Check couple victory FIRST (if applicable)
  // Mixed faction couple wins if they are the last 2 survivors
  if (couple && couple.isMixedFaction) {
    const coupleAlive = alivePlayers.filter(
      p => p.id === couple.player1Id || p.id === couple.player2Id
    );

    // Both couple members alive and they are the only survivors
    if (coupleAlive.length === 2 && alivePlayers.length === 2) {
      return {
        isGameOver: true,
        winner: 'couple',
        reason: 'The couple are the last survivors - Love wins!',
      };
    }
  }

  // Villagers win if all werewolves are dead
  if (werewolfCount === 0) {
    return {
      isGameOver: true,
      winner: 'villager',
      reason: 'All werewolves have been eliminated',
    };
  }

  // Werewolves win if they equal or outnumber villagers
  if (werewolfCount >= villagerCount) {
    return {
      isGameOver: true,
      winner: 'werewolf',
      reason: `Werewolves (${werewolfCount}) have overtaken villagers (${villagerCount})`,
    };
  }

  // Game continues
  return {
    isGameOver: false,
    winner: null,
    reason: null,
  };
}

/**
 * Create a victory checker that maintains state
 */
export class VictoryChecker {
  private lastResult: VictoryResult = {
    isGameOver: false,
    winner: null,
    reason: null,
  };

  /**
   * Check and cache victory result
   */
  check(players: readonly Player[], couple?: CoupleState | null): VictoryResult {
    this.lastResult = checkVictory(players, couple);
    return this.lastResult;
  }

  /**
   * Get the last cached result
   */
  getLastResult(): VictoryResult {
    return this.lastResult;
  }

  /**
   * Check if game is over
   */
  isGameOver(): boolean {
    return this.lastResult.isGameOver;
  }

  /**
   * Get winner faction (includes 'couple' for third faction)
   */
  getWinner(): Faction | 'couple' | null {
    return this.lastResult.winner;
  }

  /**
   * Reset checker state
   */
  reset(): void {
    this.lastResult = {
      isGameOver: false,
      winner: null,
      reason: null,
    };
  }
}

/**
 * Create a new victory checker
 */
export function createVictoryChecker(): VictoryChecker {
  return new VictoryChecker();
}
