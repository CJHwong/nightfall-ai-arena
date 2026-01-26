/**
 * Immutable game state container
 */

import type {
  GamePhase,
  Player,
  GameState,
  WitchPotions,
  Faction,
  RoleId,
  CoupleState,
  SheriffState,
  ThiefCardsState,
} from '../types/index.js';
import { ROLE_FACTIONS } from '../types/index.js';

/** Default witch potions state */
const DEFAULT_WITCH_POTIONS: WitchPotions = {
  hasAntidote: true,
  hasPoison: true,
};

/** Initial game state */
const INITIAL_STATE: GameState = {
  phase: 'setup',
  round: 0,
  players: [],
  witchPotions: DEFAULT_WITCH_POTIONS,
  pendingWerewolfTarget: null,
  winner: null,
  couple: null,
  sheriff: null,
  thiefCards: null,
};

/**
 * Immutable game state manager
 * All mutations return a new state object
 */
export class GameStateManager {
  private readonly state: GameState;

  constructor(state: GameState = INITIAL_STATE) {
    this.state = state;
  }

  /** Get current state snapshot */
  getState(): GameState {
    return this.state;
  }

  /** Get current phase */
  getPhase(): GamePhase {
    return this.state.phase;
  }

  /** Get current round */
  getRound(): number {
    return this.state.round;
  }

  /** Get all players */
  getPlayers(): readonly Player[] {
    return this.state.players;
  }

  /** Get alive players */
  getAlivePlayers(): readonly Player[] {
    return this.state.players.filter(p => p.isAlive);
  }

  /** Get dead players */
  getDeadPlayers(): readonly Player[] {
    return this.state.players.filter(p => !p.isAlive);
  }

  /** Get player by ID */
  getPlayer(playerId: string): Player | undefined {
    return this.state.players.find(p => p.id === playerId);
  }

  /** Get players by role */
  getPlayersByRole(roleId: RoleId): readonly Player[] {
    return this.state.players.filter(p => p.roleId === roleId);
  }

  /** Get players by faction */
  getPlayersByFaction(faction: Faction): readonly Player[] {
    return this.state.players.filter(p => p.faction === faction);
  }

  /** Get alive players by faction */
  getAlivePlayersByFaction(faction: Faction): readonly Player[] {
    return this.state.players.filter(p => p.isAlive && p.faction === faction);
  }

  /** Get witch potions state */
  getWitchPotions(): WitchPotions {
    return this.state.witchPotions;
  }

  /** Get pending werewolf target */
  getPendingWerewolfTarget(): string | null {
    return this.state.pendingWerewolfTarget;
  }

  /** Get winner */
  getWinner(): Faction | null {
    return this.state.winner;
  }

  // ===== Couple-related methods =====

  /** Get couple state */
  getCouple(): CoupleState | null {
    return this.state.couple;
  }

  /** Check if a player is in a couple */
  isInCouple(playerId: string): boolean {
    const couple = this.state.couple;
    if (!couple) return false;
    return couple.player1Id === playerId || couple.player2Id === playerId;
  }

  /** Get the partner ID of a player in a couple */
  getPartnerId(playerId: string): string | null {
    const couple = this.state.couple;
    if (!couple) return null;
    if (couple.player1Id === playerId) return couple.player2Id;
    if (couple.player2Id === playerId) return couple.player1Id;
    return null;
  }

  // ===== Sheriff-related methods =====

  /** Get sheriff state */
  getSheriff(): SheriffState | null {
    return this.state.sheriff;
  }

  /** Check if a player is the sheriff */
  isSheriff(playerId: string): boolean {
    return this.state.sheriff?.playerId === playerId;
  }

  /** Get vote weight for a player (2 for sheriff, 1 for others) */
  getVoteWeight(playerId: string): number {
    if (this.state.sheriff?.playerId === playerId) {
      return this.state.sheriff.voteWeight;
    }
    return 1;
  }

  // ===== Thief-related methods =====

  /** Get thief cards state */
  getThiefCards(): ThiefCardsState | null {
    return this.state.thiefCards;
  }

  // ===== Mutation methods (return new GameStateManager) =====

  /** Set players (typically at game start) */
  setPlayers(players: readonly Player[]): GameStateManager {
    return new GameStateManager({
      ...this.state,
      players: [...players],
    });
  }

  /** Transition to a new phase */
  setPhase(phase: GamePhase): GameStateManager {
    return new GameStateManager({
      ...this.state,
      phase,
    });
  }

  /** Increment round */
  incrementRound(): GameStateManager {
    return new GameStateManager({
      ...this.state,
      round: this.state.round + 1,
    });
  }

  /** Mark a player as dead */
  killPlayer(playerId: string): GameStateManager {
    const players = this.state.players.map(p =>
      p.id === playerId ? { ...p, isAlive: false } : p
    );
    return new GameStateManager({
      ...this.state,
      players,
    });
  }

  /** Set the pending werewolf target for the night */
  setPendingWerewolfTarget(targetId: string | null): GameStateManager {
    return new GameStateManager({
      ...this.state,
      pendingWerewolfTarget: targetId,
    });
  }

  /** Use witch antidote */
  useAntidote(): GameStateManager {
    return new GameStateManager({
      ...this.state,
      witchPotions: {
        ...this.state.witchPotions,
        hasAntidote: false,
      },
    });
  }

  /** Use witch poison */
  usePoison(): GameStateManager {
    return new GameStateManager({
      ...this.state,
      witchPotions: {
        ...this.state.witchPotions,
        hasPoison: false,
      },
    });
  }

  /** Set the game winner */
  setWinner(winner: Faction): GameStateManager {
    return new GameStateManager({
      ...this.state,
      winner,
      phase: 'game_over',
    });
  }

  /** Reset state for a new game */
  reset(): GameStateManager {
    return new GameStateManager(INITIAL_STATE);
  }

  // ===== Couple mutation methods =====

  /** Set couple state */
  setCouple(player1Id: string, player2Id: string): GameStateManager {
    const player1 = this.getPlayer(player1Id);
    const player2 = this.getPlayer(player2Id);

    const isMixedFaction = player1 && player2
      ? player1.faction !== player2.faction
      : false;

    return new GameStateManager({
      ...this.state,
      couple: {
        player1Id,
        player2Id,
        isMixedFaction,
      },
    });
  }

  // ===== Sheriff mutation methods =====

  /** Set sheriff */
  setSheriff(playerId: string): GameStateManager {
    return new GameStateManager({
      ...this.state,
      sheriff: {
        playerId,
        voteWeight: 2,
      },
    });
  }

  // ===== Thief mutation methods =====

  /** Set thief cards (for round 1) */
  setThiefCards(card1: RoleId, card2: RoleId): GameStateManager {
    return new GameStateManager({
      ...this.state,
      thiefCards: {
        card1,
        card2,
        hasChosen: false,
      },
    });
  }

  /** Thief chooses a card (or passes) */
  thiefChooseCard(choice: 'card1' | 'card2' | 'pass', thiefPlayerId: string): GameStateManager {
    if (!this.state.thiefCards) {
      return this;
    }

    // Mark as chosen
    let newState = new GameStateManager({
      ...this.state,
      thiefCards: {
        ...this.state.thiefCards,
        hasChosen: true,
      },
    });

    // If thief chose a card, update the player's role
    if (choice !== 'pass') {
      const newRole = choice === 'card1'
        ? this.state.thiefCards.card1
        : this.state.thiefCards.card2;

      newState = newState.changePlayerRole(thiefPlayerId, newRole);
    }

    return newState;
  }

  /** Change a player's role (used by thief swap) */
  changePlayerRole(playerId: string, newRole: RoleId): GameStateManager {
    const players = this.state.players.map(p =>
      p.id === playerId
        ? { ...p, roleId: newRole, faction: ROLE_FACTIONS[newRole] }
        : p
    );
    return new GameStateManager({
      ...this.state,
      players,
    });
  }

  // ===== Utility methods =====

  /** Check if a player is alive */
  isPlayerAlive(playerId: string): boolean {
    const player = this.getPlayer(playerId);
    return player?.isAlive ?? false;
  }

  /** Get count of alive players by faction */
  getAliveCountByFaction(faction: Faction): number {
    return this.getAlivePlayersByFaction(faction).length;
  }

  /** Get player name by ID */
  getPlayerName(playerId: string): string | undefined {
    return this.getPlayer(playerId)?.name;
  }

  /** Get alive player names */
  getAlivePlayerNames(): string[] {
    return this.getAlivePlayers().map(p => p.name);
  }

  /** Get alive player IDs */
  getAlivePlayerIds(): string[] {
    return this.getAlivePlayers().map(p => p.id);
  }
}

/**
 * Create initial game state with players
 */
export function createInitialState(
  players: readonly Player[],
  thiefCards?: { card1: RoleId; card2: RoleId }
): GameStateManager {
  const state: GameState = {
    ...INITIAL_STATE,
    players: [...players],
    thiefCards: thiefCards ? { card1: thiefCards.card1, card2: thiefCards.card2, hasChosen: false } : null,
  };
  return new GameStateManager(state);
}
