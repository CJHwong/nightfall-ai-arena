/**
 * Unit tests for VictoryChecker
 */

import { describe, it, expect } from 'vitest';
import { checkVictory, VictoryChecker, createVictoryChecker } from '../src/core/VictoryChecker.js';
import type { Player } from '../src/types/index.js';

describe('VictoryChecker', () => {
  describe('checkVictory', () => {
    it('should declare villager victory when all werewolves are dead', () => {
      const players: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: false },
        { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: false },
        { id: 'p3', name: 'Charlie', roleId: 'seer', faction: 'villager', isAlive: true },
        { id: 'p4', name: 'Diana', roleId: 'villager', faction: 'villager', isAlive: true },
      ];

      const result = checkVictory(players);

      expect(result.isGameOver).toBe(true);
      expect(result.winner).toBe('villager');
    });

    it('should declare werewolf victory when werewolves equal villagers', () => {
      const players: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'villager', faction: 'villager', isAlive: true },
      ];

      const result = checkVictory(players);

      expect(result.isGameOver).toBe(true);
      expect(result.winner).toBe('werewolf');
    });

    it('should declare werewolf victory when werewolves outnumber villagers', () => {
      const players: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p3', name: 'Charlie', roleId: 'villager', faction: 'villager', isAlive: true },
      ];

      const result = checkVictory(players);

      expect(result.isGameOver).toBe(true);
      expect(result.winner).toBe('werewolf');
    });

    it('should continue game when villagers outnumber werewolves', () => {
      const players: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'seer', faction: 'villager', isAlive: true },
        { id: 'p3', name: 'Charlie', roleId: 'villager', faction: 'villager', isAlive: true },
        { id: 'p4', name: 'Diana', roleId: 'villager', faction: 'villager', isAlive: true },
      ];

      const result = checkVictory(players);

      expect(result.isGameOver).toBe(false);
      expect(result.winner).toBeNull();
    });

    it('should only count alive players', () => {
      const players: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: false }, // Dead werewolf
        { id: 'p3', name: 'Charlie', roleId: 'seer', faction: 'villager', isAlive: true },
        { id: 'p4', name: 'Diana', roleId: 'villager', faction: 'villager', isAlive: true },
      ];

      const result = checkVictory(players);

      // 1 werewolf alive vs 2 villagers alive - game continues
      expect(result.isGameOver).toBe(false);
    });

    it('should handle edge case with all special roles', () => {
      const players: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: false },
        { id: 'p2', name: 'Bob', roleId: 'seer', faction: 'villager', isAlive: true },
        { id: 'p3', name: 'Charlie', roleId: 'witch', faction: 'villager', isAlive: true },
        { id: 'p4', name: 'Diana', roleId: 'hunter', faction: 'villager', isAlive: true },
      ];

      const result = checkVictory(players);

      expect(result.isGameOver).toBe(true);
      expect(result.winner).toBe('villager');
    });
  });

  describe('VictoryChecker class', () => {
    it('should cache results', () => {
      const checker = createVictoryChecker();
      const players: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: false },
        { id: 'p2', name: 'Bob', roleId: 'villager', faction: 'villager', isAlive: true },
      ];

      checker.check(players);

      expect(checker.isGameOver()).toBe(true);
      expect(checker.getWinner()).toBe('villager');
      expect(checker.getLastResult().reason).toContain('werewolves');
    });

    it('should reset properly', () => {
      const checker = createVictoryChecker();
      const players: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: false },
        { id: 'p2', name: 'Bob', roleId: 'villager', faction: 'villager', isAlive: true },
      ];

      checker.check(players);
      expect(checker.isGameOver()).toBe(true);

      checker.reset();
      expect(checker.isGameOver()).toBe(false);
      expect(checker.getWinner()).toBeNull();
    });

    it('should update result when checking new state', () => {
      const checker = createVictoryChecker();

      // Game continuing
      const playersRound1: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'villager', faction: 'villager', isAlive: true },
        { id: 'p3', name: 'Charlie', roleId: 'villager', faction: 'villager', isAlive: true },
      ];

      checker.check(playersRound1);
      expect(checker.isGameOver()).toBe(false);

      // Villager dies, werewolf wins
      const playersRound2: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'villager', faction: 'villager', isAlive: false },
        { id: 'p3', name: 'Charlie', roleId: 'villager', faction: 'villager', isAlive: true },
      ];

      checker.check(playersRound2);
      expect(checker.isGameOver()).toBe(true);
      expect(checker.getWinner()).toBe('werewolf');
    });
  });

  describe('Couple (Third Faction) Victory', () => {
    it('should declare couple victory when mixed faction couple are last 2 survivors', () => {
      const players: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'villager', faction: 'villager', isAlive: true },
        { id: 'p3', name: 'Charlie', roleId: 'seer', faction: 'villager', isAlive: false },
        { id: 'p4', name: 'Diana', roleId: 'villager', faction: 'villager', isAlive: false },
      ];

      // Alice (werewolf) and Bob (villager) are a mixed couple
      const couple = {
        player1Id: 'p1',
        player2Id: 'p2',
        isMixedFaction: true,
      };

      const result = checkVictory(players, couple);

      expect(result.isGameOver).toBe(true);
      expect(result.winner).toBe('couple');
      expect(result.reason).toContain('Love wins');
    });

    it('should NOT declare couple victory if non-mixed faction couple are last 2', () => {
      const players: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'villager', faction: 'villager', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'seer', faction: 'villager', isAlive: true },
        { id: 'p3', name: 'Charlie', roleId: 'werewolf', faction: 'werewolf', isAlive: false },
      ];

      // Both villagers - not a mixed couple (they'd just win as villagers)
      const couple = {
        player1Id: 'p1',
        player2Id: 'p2',
        isMixedFaction: false,
      };

      const result = checkVictory(players, couple);

      // Should be villager victory (all werewolves dead), not couple
      expect(result.isGameOver).toBe(true);
      expect(result.winner).toBe('villager');
    });

    it('should NOT declare couple victory if one couple member is dead', () => {
      const players: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'villager', faction: 'villager', isAlive: false }, // Dead
        { id: 'p3', name: 'Charlie', roleId: 'villager', faction: 'villager', isAlive: true },
      ];

      const couple = {
        player1Id: 'p1',
        player2Id: 'p2',
        isMixedFaction: true,
      };

      const result = checkVictory(players, couple);

      // Werewolf equals villager, so werewolf wins
      expect(result.isGameOver).toBe(true);
      expect(result.winner).toBe('werewolf');
    });

    it('should NOT declare couple victory if more than 2 players alive', () => {
      const players: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'villager', faction: 'villager', isAlive: true },
        { id: 'p3', name: 'Charlie', roleId: 'villager', faction: 'villager', isAlive: true },
      ];

      const couple = {
        player1Id: 'p1',
        player2Id: 'p2',
        isMixedFaction: true,
      };

      const result = checkVictory(players, couple);

      // Game should continue - 1 werewolf vs 2 villagers
      expect(result.isGameOver).toBe(false);
      expect(result.winner).toBeNull();
    });

    it('should prioritize couple victory over werewolf victory in edge case', () => {
      // Edge case: Mixed couple (werewolf + villager) are last 2 survivors
      // This would normally be werewolf win (1 >= 1), but couple wins first
      const players: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'villager', faction: 'villager', isAlive: true },
      ];

      const couple = {
        player1Id: 'p1',
        player2Id: 'p2',
        isMixedFaction: true,
      };

      const result = checkVictory(players, couple);

      // Couple victory takes priority
      expect(result.isGameOver).toBe(true);
      expect(result.winner).toBe('couple');
    });

    it('should handle game without couple (null)', () => {
      const players: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'villager', faction: 'villager', isAlive: true },
      ];

      const result = checkVictory(players, null);

      // Normal werewolf victory
      expect(result.isGameOver).toBe(true);
      expect(result.winner).toBe('werewolf');
    });

    it('should handle game without couple (undefined)', () => {
      const players: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'villager', faction: 'villager', isAlive: true },
      ];

      const result = checkVictory(players);

      // Normal werewolf victory
      expect(result.isGameOver).toBe(true);
      expect(result.winner).toBe('werewolf');
    });
  });
});
