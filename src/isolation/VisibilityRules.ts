/**
 * Visibility rules - what each role can see
 */

import type { GameEvent, RoleId, Faction } from '../types/index.js';
import type { Player } from '../types/index.js';

/** Event types that are always public */
const PUBLIC_EVENTS = new Set<GameEvent['type']>([
  'game_start',
  'phase_change',
  'death',
  'discussion',
  'vote',
  'vote_result',
  'hunter_revenge',
  'night_summary',
  'game_end',
  'system',
]);

/** Event types that are private to specific roles */
const PRIVATE_EVENTS = new Set<GameEvent['type']>([
  'seer_result',
  'werewolf_kill',
  'witch_action',
  // New private events
  'cupid_select',
  'couple_reveal',
  'thief_swap',
  'little_girl_peek',
]);

/**
 * Check if a player can see a specific event
 */
export function canPlayerSeeEvent(event: GameEvent, player: Player): boolean {
  // Dead players can see everything (spectator mode)
  if (!player.isAlive) {
    return true;
  }

  // Public events are visible to all
  if (PUBLIC_EVENTS.has(event.type)) {
    return true;
  }

  // Private events have role-specific visibility
  switch (event.type) {
    case 'seer_result':
      return player.roleId === 'seer';

    case 'werewolf_kill':
      return player.faction === 'werewolf';

    case 'witch_action':
      return player.roleId === 'witch';

    // New role events
    case 'cupid_select':
      return player.roleId === 'cupid';

    case 'couple_reveal':
      // Only the couple members can see this
      return event.player1Id === player.id || event.player2Id === player.id;

    case 'thief_swap':
      return player.roleId === 'thief';

    case 'little_girl_peek':
      // Little girl sees her own peek, werewolves see if she was caught
      if (player.id === event.playerId) return true;
      if (player.faction === 'werewolf' && event.caught) return true;
      return false;

    default:
      // Unknown events are hidden by default
      return false;
  }
}

/**
 * Check if a role can see another player's faction
 */
export function canSeeFaction(
  _observerRole: RoleId,
  observerFaction: Faction,
  targetFaction: Faction
): boolean {
  // Werewolves know each other
  if (observerFaction === 'werewolf' && targetFaction === 'werewolf') {
    return true;
  }

  // Seer can learn factions through seer_result events
  // (handled separately via events, not direct knowledge)

  return false;
}

/**
 * Get list of known werewolves for a player
 * (Werewolves know each other from the start)
 */
export function getKnownWerewolves(player: Player, allPlayers: readonly Player[]): readonly Player[] {
  if (player.faction !== 'werewolf') {
    return [];
  }

  return allPlayers.filter(p =>
    p.faction === 'werewolf' && p.id !== player.id
  );
}

/**
 * Check if an event type is public
 */
export function isPublicEvent(eventType: GameEvent['type']): boolean {
  return PUBLIC_EVENTS.has(eventType);
}

/**
 * Check if an event type is private
 */
export function isPrivateEvent(eventType: GameEvent['type']): boolean {
  return PRIVATE_EVENTS.has(eventType);
}
