/**
 * Agent memory - per-agent filtered history of game events
 */

import type {
  GameEvent,
  Player,
  Faction,
  AgentMemory,
} from '../types/index.js';
import { InformationFilter, type FilteredGameView } from '../isolation/index.js';

/**
 * Manages memory for an individual agent
 */
export class AgentMemoryManager {
  private readonly playerId: string;
  private readonly filter: InformationFilter;
  private suspicions: Map<string, number>;
  private lastProcessedTimestamp: number;

  constructor(playerId: string) {
    this.playerId = playerId;
    this.filter = new InformationFilter();
    this.suspicions = new Map();
    this.lastProcessedTimestamp = 0;
  }

  /**
   * Build memory snapshot from current game state
   */
  buildMemory(
    events: readonly GameEvent[],
    player: Player,
    allPlayers: readonly Player[]
  ): AgentMemory {
    const view = this.filter.filterForPlayer(events, player, allPlayers);

    return {
      playerId: this.playerId,
      events: view.events,
      knownFactions: view.knownFactions,
      suspicions: new Map(this.suspicions),
    };
  }

  /**
   * Get filtered view for the agent
   */
  getFilteredView(
    events: readonly GameEvent[],
    player: Player,
    allPlayers: readonly Player[]
  ): FilteredGameView {
    return this.filter.filterForPlayer(events, player, allPlayers);
  }

  /**
   * Get new events since last check
   */
  getNewEvents(
    events: readonly GameEvent[],
    player: Player
  ): readonly GameEvent[] {
    const newEvents = this.filter.getEventsSince(events, this.lastProcessedTimestamp, player);
    if (newEvents.length > 0) {
      const lastEvent = newEvents[newEvents.length - 1];
      if (lastEvent) {
        this.lastProcessedTimestamp = lastEvent.timestamp;
      }
    }
    return newEvents;
  }

  /**
   * Update suspicion level for a player
   * @param targetId Player to update suspicion for
   * @param delta Change in suspicion (-1 to 1)
   */
  updateSuspicion(targetId: string, delta: number): void {
    const current = this.suspicions.get(targetId) ?? 0;
    const newValue = Math.max(-1, Math.min(1, current + delta));
    this.suspicions.set(targetId, newValue);
  }

  /**
   * Set suspicion level directly
   */
  setSuspicion(targetId: string, value: number): void {
    const clamped = Math.max(-1, Math.min(1, value));
    this.suspicions.set(targetId, clamped);
  }

  /**
   * Get suspicion level for a player
   */
  getSuspicion(targetId: string): number {
    return this.suspicions.get(targetId) ?? 0;
  }

  /**
   * Get all suspicions
   */
  getAllSuspicions(): ReadonlyMap<string, number> {
    return new Map(this.suspicions);
  }

  /**
   * Clear all suspicions (for new game)
   */
  clearSuspicions(): void {
    this.suspicions.clear();
  }

  /**
   * Reset memory state
   */
  reset(): void {
    this.suspicions.clear();
    this.lastProcessedTimestamp = 0;
  }

  /**
   * Get summary of what this agent knows about factions
   */
  getFactionKnowledge(
    events: readonly GameEvent[],
    player: Player,
    allPlayers: readonly Player[]
  ): {
    confirmed: Map<string, Faction>;
    suspected: Map<string, Faction>;
  } {
    const view = this.filter.filterForPlayer(events, player, allPlayers);
    const suspected = new Map<string, Faction>();

    // Convert suspicions to faction guesses
    for (const [targetId, level] of this.suspicions) {
      if (level > 0.5) {
        suspected.set(targetId, 'werewolf');
      } else if (level < -0.5) {
        suspected.set(targetId, 'villager');
      }
    }

    return {
      confirmed: new Map(view.knownFactions),
      suspected,
    };
  }
}

/**
 * Create a new agent memory manager
 */
export function createAgentMemory(playerId: string): AgentMemoryManager {
  return new AgentMemoryManager(playerId);
}
