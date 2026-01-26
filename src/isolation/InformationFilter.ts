/**
 * Information filter - filters events per role for information isolation
 */

import type { GameEvent, Player, Faction } from '../types/index.js';
import { canPlayerSeeEvent, getKnownWerewolves } from './VisibilityRules.js';

/**
 * Filtered view of game events for a specific player
 */
export interface FilteredGameView {
  /** Events visible to this player */
  readonly events: readonly GameEvent[];
  /** Player IDs whose faction is known to this player */
  readonly knownFactions: ReadonlyMap<string, Faction>;
  /** List of known allies (werewolves see other werewolves) */
  readonly knownAllies: readonly string[];
}

/**
 * Filter game events for a specific player's view
 */
export class InformationFilter {
  /**
   * Filter events for a player
   */
  filterForPlayer(
    events: readonly GameEvent[],
    player: Player,
    allPlayers: readonly Player[]
  ): FilteredGameView {
    // Filter events based on visibility rules
    const visibleEvents = events.filter(e => canPlayerSeeEvent(e, player));

    // Build known factions map
    const knownFactions = this.buildKnownFactions(visibleEvents, player, allPlayers);

    // Get known allies (werewolves know each other)
    const knownAllies = getKnownWerewolves(player, allPlayers).map(p => p.id);

    return {
      events: visibleEvents,
      knownFactions,
      knownAllies,
    };
  }

  /**
   * Filter events for a spectator (sees everything)
   */
  filterForSpectator(
    events: readonly GameEvent[],
    allPlayers: readonly Player[]
  ): FilteredGameView {
    const knownFactions = new Map<string, Faction>();
    for (const player of allPlayers) {
      knownFactions.set(player.id, player.faction);
    }

    return {
      events,
      knownFactions,
      knownAllies: [],
    };
  }

  /**
   * Build map of known factions from visible events
   */
  private buildKnownFactions(
    events: readonly GameEvent[],
    player: Player,
    allPlayers: readonly Player[]
  ): Map<string, Faction> {
    const known = new Map<string, Faction>();

    // Player always knows their own faction
    known.set(player.id, player.faction);

    // Werewolves know each other
    if (player.faction === 'werewolf') {
      for (const p of allPlayers) {
        if (p.faction === 'werewolf') {
          known.set(p.id, 'werewolf');
        }
      }
    }

    // Seer learns from seer_result events
    for (const event of events) {
      if (event.type === 'seer_result') {
        known.set(event.targetId, event.faction);
      }

      // Death events reveal roles (and thus factions)
      if (event.type === 'death') {
        const deadPlayer = allPlayers.find(p => p.id === event.playerId);
        if (deadPlayer) {
          known.set(deadPlayer.id, deadPlayer.faction);
        }
      }
    }

    return known;
  }

  /**
   * Get events since a specific timestamp
   */
  getEventsSince(
    events: readonly GameEvent[],
    since: number,
    player: Player
  ): readonly GameEvent[] {
    return events
      .filter(e => e.timestamp > since)
      .filter(e => canPlayerSeeEvent(e, player));
  }

  /**
   * Get events for a specific round
   */
  getEventsForRound(
    events: readonly GameEvent[],
    round: number,
    player: Player
  ): readonly GameEvent[] {
    return events
      .filter(e => e.round === round)
      .filter(e => canPlayerSeeEvent(e, player));
  }
}

/**
 * Create a new information filter instance
 */
export function createInformationFilter(): InformationFilter {
  return new InformationFilter();
}
