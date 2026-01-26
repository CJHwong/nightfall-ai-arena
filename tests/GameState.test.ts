/**
 * Unit tests for GameStateManager
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { GameStateManager, createInitialState } from '../src/core/GameState.js';
import type { Player, RoleId } from '../src/types/index.js';

describe('GameStateManager', () => {
  let players: Player[];
  let state: GameStateManager;

  beforeEach(() => {
    players = [
      { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
      { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
      { id: 'p3', name: 'Charlie', roleId: 'seer', faction: 'villager', isAlive: true },
      { id: 'p4', name: 'Diana', roleId: 'witch', faction: 'villager', isAlive: true },
      { id: 'p5', name: 'Edward', roleId: 'villager', faction: 'villager', isAlive: true },
    ];
    state = createInitialState(players);
  });

  describe('Initial state', () => {
    it('should create initial state with players', () => {
      expect(state.getPlayers()).toHaveLength(5);
      expect(state.getPhase()).toBe('setup');
      expect(state.getRound()).toBe(0);
    });

    it('should have default witch potions', () => {
      const potions = state.getWitchPotions();
      expect(potions.hasAntidote).toBe(true);
      expect(potions.hasPoison).toBe(true);
    });

    it('should have no couple, sheriff, or thief cards by default', () => {
      expect(state.getCouple()).toBeNull();
      expect(state.getSheriff()).toBeNull();
      expect(state.getThiefCards()).toBeNull();
    });
  });

  describe('Player queries', () => {
    it('should get player by ID', () => {
      const player = state.getPlayer('p1');
      expect(player?.name).toBe('Alice');
      expect(player?.roleId).toBe('werewolf');
    });

    it('should return undefined for invalid player ID', () => {
      expect(state.getPlayer('invalid')).toBeUndefined();
    });

    it('should get alive players', () => {
      expect(state.getAlivePlayers()).toHaveLength(5);

      const newState = state.killPlayer('p1');
      expect(newState.getAlivePlayers()).toHaveLength(4);
    });

    it('should get dead players', () => {
      expect(state.getDeadPlayers()).toHaveLength(0);

      const newState = state.killPlayer('p1');
      expect(newState.getDeadPlayers()).toHaveLength(1);
    });

    it('should get players by role', () => {
      expect(state.getPlayersByRole('werewolf')).toHaveLength(2);
      expect(state.getPlayersByRole('seer')).toHaveLength(1);
      expect(state.getPlayersByRole('villager')).toHaveLength(1);
    });

    it('should get players by faction', () => {
      expect(state.getPlayersByFaction('werewolf')).toHaveLength(2);
      expect(state.getPlayersByFaction('villager')).toHaveLength(3);
    });

    it('should get alive players by faction', () => {
      let newState = state.killPlayer('p1'); // Kill a werewolf
      expect(newState.getAlivePlayersByFaction('werewolf')).toHaveLength(1);
      expect(newState.getAlivePlayersByFaction('villager')).toHaveLength(3);
    });

    it('should check if player is alive', () => {
      expect(state.isPlayerAlive('p1')).toBe(true);

      const newState = state.killPlayer('p1');
      expect(newState.isPlayerAlive('p1')).toBe(false);
    });

    it('should get player name by ID', () => {
      expect(state.getPlayerName('p1')).toBe('Alice');
      expect(state.getPlayerName('invalid')).toBeUndefined();
    });

    it('should get alive player names', () => {
      const names = state.getAlivePlayerNames();
      expect(names).toContain('Alice');
      expect(names).toContain('Bob');
      expect(names).toHaveLength(5);
    });

    it('should get alive player IDs', () => {
      const ids = state.getAlivePlayerIds();
      expect(ids).toContain('p1');
      expect(ids).toContain('p2');
      expect(ids).toHaveLength(5);
    });
  });

  describe('Phase and round management', () => {
    it('should transition to new phase', () => {
      const newState = state.setPhase('night_start');
      expect(newState.getPhase()).toBe('night_start');
      // Original should be unchanged (immutability)
      expect(state.getPhase()).toBe('setup');
    });

    it('should increment round', () => {
      const newState = state.incrementRound();
      expect(newState.getRound()).toBe(1);

      const newState2 = newState.incrementRound();
      expect(newState2.getRound()).toBe(2);
    });
  });

  describe('Witch potions', () => {
    it('should use antidote', () => {
      const newState = state.useAntidote();
      expect(newState.getWitchPotions().hasAntidote).toBe(false);
      expect(newState.getWitchPotions().hasPoison).toBe(true);
    });

    it('should use poison', () => {
      const newState = state.usePoison();
      expect(newState.getWitchPotions().hasPoison).toBe(false);
      expect(newState.getWitchPotions().hasAntidote).toBe(true);
    });

    it('should track both potions independently', () => {
      const newState = state.useAntidote().usePoison();
      expect(newState.getWitchPotions().hasAntidote).toBe(false);
      expect(newState.getWitchPotions().hasPoison).toBe(false);
    });
  });

  describe('Werewolf target', () => {
    it('should set pending werewolf target', () => {
      const newState = state.setPendingWerewolfTarget('p3');
      expect(newState.getPendingWerewolfTarget()).toBe('p3');
    });

    it('should clear pending werewolf target', () => {
      const newState = state.setPendingWerewolfTarget('p3').setPendingWerewolfTarget(null);
      expect(newState.getPendingWerewolfTarget()).toBeNull();
    });
  });

  describe('Winner and game over', () => {
    it('should set winner and transition to game_over', () => {
      const newState = state.setWinner('villager');
      expect(newState.getWinner()).toBe('villager');
      expect(newState.getPhase()).toBe('game_over');
    });
  });

  describe('Couple mechanics', () => {
    it('should set couple state', () => {
      const newState = state.setCouple('p3', 'p5');
      const couple = newState.getCouple();

      expect(couple).not.toBeNull();
      expect(couple!.player1Id).toBe('p3');
      expect(couple!.player2Id).toBe('p5');
    });

    it('should detect mixed faction couple (werewolf + villager)', () => {
      const newState = state.setCouple('p1', 'p3'); // Alice (werewolf) + Charlie (villager)
      const couple = newState.getCouple();

      expect(couple!.isMixedFaction).toBe(true);
    });

    it('should detect same faction couple (villager + villager)', () => {
      const newState = state.setCouple('p3', 'p5'); // Charlie + Edward (both villagers)
      const couple = newState.getCouple();

      expect(couple!.isMixedFaction).toBe(false);
    });

    it('should detect same faction couple (werewolf + werewolf)', () => {
      const newState = state.setCouple('p1', 'p2'); // Alice + Bob (both werewolves)
      const couple = newState.getCouple();

      expect(couple!.isMixedFaction).toBe(false);
    });

    it('should check if player is in couple', () => {
      const newState = state.setCouple('p3', 'p5');

      expect(newState.isInCouple('p3')).toBe(true);
      expect(newState.isInCouple('p5')).toBe(true);
      expect(newState.isInCouple('p1')).toBe(false);
      expect(newState.isInCouple('p4')).toBe(false);
    });

    it('should return false for isInCouple when no couple exists', () => {
      expect(state.isInCouple('p3')).toBe(false);
    });

    it('should get partner ID', () => {
      const newState = state.setCouple('p3', 'p5');

      expect(newState.getPartnerId('p3')).toBe('p5');
      expect(newState.getPartnerId('p5')).toBe('p3');
      expect(newState.getPartnerId('p1')).toBeNull();
    });

    it('should return null for getPartnerId when no couple exists', () => {
      expect(state.getPartnerId('p3')).toBeNull();
    });
  });

  describe('Sheriff mechanics', () => {
    it('should set sheriff', () => {
      const newState = state.setSheriff('p3');
      const sheriff = newState.getSheriff();

      expect(sheriff).not.toBeNull();
      expect(sheriff!.playerId).toBe('p3');
      expect(sheriff!.voteWeight).toBe(2);
    });

    it('should check if player is sheriff', () => {
      const newState = state.setSheriff('p3');

      expect(newState.isSheriff('p3')).toBe(true);
      expect(newState.isSheriff('p1')).toBe(false);
    });

    it('should return false for isSheriff when no sheriff exists', () => {
      expect(state.isSheriff('p3')).toBe(false);
    });

    it('should get correct vote weight for sheriff', () => {
      const newState = state.setSheriff('p3');

      expect(newState.getVoteWeight('p3')).toBe(2);
      expect(newState.getVoteWeight('p1')).toBe(1);
    });

    it('should return 1 for vote weight when no sheriff exists', () => {
      expect(state.getVoteWeight('p1')).toBe(1);
      expect(state.getVoteWeight('p3')).toBe(1);
    });
  });

  describe('Thief mechanics', () => {
    it('should set thief cards', () => {
      const newState = state.setThiefCards('seer', 'villager');
      const cards = newState.getThiefCards();

      expect(cards).not.toBeNull();
      expect(cards!.card1).toBe('seer');
      expect(cards!.card2).toBe('villager');
      expect(cards!.hasChosen).toBe(false);
    });

    it('should create initial state with thief cards', () => {
      const stateWithCards = createInitialState(players, { card1: 'witch', card2: 'hunter' });
      const cards = stateWithCards.getThiefCards();

      expect(cards).not.toBeNull();
      expect(cards!.card1).toBe('witch');
      expect(cards!.card2).toBe('hunter');
      expect(cards!.hasChosen).toBe(false);
    });

    it('should handle thief choosing card1', () => {
      // Set up player 5 as thief
      const playersWithThief: Player[] = [
        ...players.slice(0, 4),
        { id: 'p5', name: 'Edward', roleId: 'thief', faction: 'villager', isAlive: true },
      ];
      let thiefState = createInitialState(playersWithThief);
      thiefState = thiefState.setThiefCards('seer', 'villager');

      const newState = thiefState.thiefChooseCard('card1', 'p5');
      const cards = newState.getThiefCards();

      expect(cards!.hasChosen).toBe(true);

      // Player should now be seer
      const player = newState.getPlayer('p5');
      expect(player!.roleId).toBe('seer');
      expect(player!.faction).toBe('villager');
    });

    it('should handle thief choosing card2', () => {
      const playersWithThief: Player[] = [
        ...players.slice(0, 4),
        { id: 'p5', name: 'Edward', roleId: 'thief', faction: 'villager', isAlive: true },
      ];
      let thiefState = createInitialState(playersWithThief);
      thiefState = thiefState.setThiefCards('werewolf', 'seer');

      const newState = thiefState.thiefChooseCard('card2', 'p5');

      // Player should now be seer
      const player = newState.getPlayer('p5');
      expect(player!.roleId).toBe('seer');
      expect(player!.faction).toBe('villager');
    });

    it('should handle thief choosing werewolf (faction change)', () => {
      const playersWithThief: Player[] = [
        ...players.slice(0, 4),
        { id: 'p5', name: 'Edward', roleId: 'thief', faction: 'villager', isAlive: true },
      ];
      let thiefState = createInitialState(playersWithThief);
      thiefState = thiefState.setThiefCards('werewolf', 'villager');

      const newState = thiefState.thiefChooseCard('card1', 'p5');

      // Player should now be werewolf with werewolf faction
      const player = newState.getPlayer('p5');
      expect(player!.roleId).toBe('werewolf');
      expect(player!.faction).toBe('werewolf');
    });

    it('should handle thief passing (keeping original role)', () => {
      const playersWithThief: Player[] = [
        ...players.slice(0, 4),
        { id: 'p5', name: 'Edward', roleId: 'thief', faction: 'villager', isAlive: true },
      ];
      let thiefState = createInitialState(playersWithThief);
      thiefState = thiefState.setThiefCards('seer', 'villager');

      const newState = thiefState.thiefChooseCard('pass', 'p5');
      const cards = newState.getThiefCards();

      expect(cards!.hasChosen).toBe(true);

      // Player should still be thief
      const player = newState.getPlayer('p5');
      expect(player!.roleId).toBe('thief');
      expect(player!.faction).toBe('villager');
    });

    it('should do nothing if thief cards not set', () => {
      const newState = state.thiefChooseCard('card1', 'p5');

      // Should return same state (no change)
      expect(newState.getThiefCards()).toBeNull();
    });
  });

  describe('Change player role', () => {
    it('should change player role and update faction', () => {
      const newState = state.changePlayerRole('p5', 'werewolf');
      const player = newState.getPlayer('p5');

      expect(player!.roleId).toBe('werewolf');
      expect(player!.faction).toBe('werewolf');
    });

    it('should not affect other players', () => {
      const newState = state.changePlayerRole('p5', 'werewolf');

      // Other players unchanged
      expect(newState.getPlayer('p1')!.roleId).toBe('werewolf');
      expect(newState.getPlayer('p3')!.roleId).toBe('seer');
    });
  });

  describe('Reset state', () => {
    it('should reset to initial state', () => {
      let modifiedState = state
        .setPhase('night_start')
        .incrementRound()
        .killPlayer('p1')
        .useAntidote()
        .setCouple('p3', 'p5')
        .setSheriff('p3');

      const resetState = modifiedState.reset();

      expect(resetState.getPhase()).toBe('setup');
      expect(resetState.getRound()).toBe(0);
      expect(resetState.getPlayers()).toHaveLength(0);
      expect(resetState.getWitchPotions().hasAntidote).toBe(true);
      expect(resetState.getCouple()).toBeNull();
      expect(resetState.getSheriff()).toBeNull();
    });
  });

  describe('Immutability', () => {
    it('should not mutate original state on phase change', () => {
      const newState = state.setPhase('night_start');
      expect(state.getPhase()).toBe('setup');
      expect(newState.getPhase()).toBe('night_start');
    });

    it('should not mutate original state on kill player', () => {
      const newState = state.killPlayer('p1');
      expect(state.isPlayerAlive('p1')).toBe(true);
      expect(newState.isPlayerAlive('p1')).toBe(false);
    });

    it('should not mutate original state on couple set', () => {
      const newState = state.setCouple('p3', 'p5');
      expect(state.getCouple()).toBeNull();
      expect(newState.getCouple()).not.toBeNull();
    });

    it('should allow chaining mutations', () => {
      const newState = state
        .setPhase('night_start')
        .incrementRound()
        .setCouple('p3', 'p5')
        .setSheriff('p4')
        .killPlayer('p1');

      expect(newState.getPhase()).toBe('night_start');
      expect(newState.getRound()).toBe(1);
      expect(newState.getCouple()).not.toBeNull();
      expect(newState.getSheriff()).not.toBeNull();
      expect(newState.isPlayerAlive('p1')).toBe(false);

      // Original unchanged
      expect(state.getPhase()).toBe('setup');
      expect(state.getRound()).toBe(0);
      expect(state.getCouple()).toBeNull();
      expect(state.getSheriff()).toBeNull();
      expect(state.isPlayerAlive('p1')).toBe(true);
    });
  });
});
