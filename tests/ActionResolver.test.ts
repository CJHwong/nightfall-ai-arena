/**
 * Unit tests for ActionResolver
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ActionResolver, createActionResolver, type NightActionContext } from '../src/core/ActionResolver.js';
import { GameStateManager, createInitialState } from '../src/core/GameState.js';
import type { Player } from '../src/types/index.js';

describe('ActionResolver', () => {
  let resolver: ActionResolver;
  let players: Player[];
  let state: GameStateManager;

  beforeEach(() => {
    resolver = createActionResolver();
    players = [
      { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
      { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
      { id: 'p3', name: 'Charlie', roleId: 'seer', faction: 'villager', isAlive: true },
      { id: 'p4', name: 'Diana', roleId: 'witch', faction: 'villager', isAlive: true },
      { id: 'p5', name: 'Edward', roleId: 'villager', faction: 'villager', isAlive: true },
    ];
    state = createInitialState(players);
  });

  describe('resolveNight', () => {
    it('should kill werewolf target when not saved', () => {
      const context: NightActionContext = {
        werewolfTarget: 'p5', // Edward
        seerTarget: null,
        witchSaved: false,
        witchPoisonTarget: null,
      };

      const result = resolver.resolveNight(context, state);

      expect(result.deaths).toHaveLength(1);
      expect(result.deaths[0]!.playerId).toBe('p5');
      expect(result.deaths[0]!.cause).toBe('werewolf_kill');
      expect(result.peacefulNight).toBe(false);
    });

    it('should not kill werewolf target when witch saves', () => {
      const context: NightActionContext = {
        werewolfTarget: 'p5',
        seerTarget: null,
        witchSaved: true,
        witchPoisonTarget: null,
      };

      const result = resolver.resolveNight(context, state);

      expect(result.deaths).toHaveLength(0);
      expect(result.peacefulNight).toBe(true);
    });

    it('should kill witch poison target', () => {
      const context: NightActionContext = {
        werewolfTarget: null,
        seerTarget: null,
        witchSaved: false,
        witchPoisonTarget: 'p1', // Alice (werewolf)
      };

      const result = resolver.resolveNight(context, state);

      expect(result.deaths).toHaveLength(1);
      expect(result.deaths[0]!.playerId).toBe('p1');
      expect(result.deaths[0]!.cause).toBe('witch_poison');
    });

    it('should handle both werewolf kill and witch poison in same night', () => {
      const context: NightActionContext = {
        werewolfTarget: 'p5', // Edward
        seerTarget: null,
        witchSaved: false,
        witchPoisonTarget: 'p1', // Alice
      };

      const result = resolver.resolveNight(context, state);

      expect(result.deaths).toHaveLength(2);
      expect(result.deaths.map(d => d.playerId)).toContain('p5');
      expect(result.deaths.map(d => d.playerId)).toContain('p1');
    });

    it('should not double-kill if witch poisons werewolf target', () => {
      const context: NightActionContext = {
        werewolfTarget: 'p5',
        seerTarget: null,
        witchSaved: false,
        witchPoisonTarget: 'p5', // Same target
      };

      const result = resolver.resolveNight(context, state);

      // Should only have one death
      expect(result.deaths).toHaveLength(1);
      expect(result.deaths[0]!.playerId).toBe('p5');
      expect(result.deaths[0]!.cause).toBe('werewolf_kill'); // Werewolf kill first
    });

    it('should return seer result when seer checks', () => {
      const context: NightActionContext = {
        werewolfTarget: 'p5',
        seerTarget: 'p1', // Check Alice (werewolf)
        witchSaved: false,
        witchPoisonTarget: null,
      };

      const result = resolver.resolveNight(context, state);

      expect(result.seerResult).not.toBeNull();
      expect(result.seerResult!.targetId).toBe('p1');
      expect(result.seerResult!.isWerewolf).toBe(true);
    });

    it('should return correct seer result for villager', () => {
      const context: NightActionContext = {
        werewolfTarget: null,
        seerTarget: 'p5', // Check Edward (villager)
        witchSaved: false,
        witchPoisonTarget: null,
      };

      const result = resolver.resolveNight(context, state);

      expect(result.seerResult).not.toBeNull();
      expect(result.seerResult!.targetId).toBe('p5');
      expect(result.seerResult!.isWerewolf).toBe(false);
    });

    it('should handle peaceful night with no actions', () => {
      const context: NightActionContext = {
        werewolfTarget: null,
        seerTarget: null,
        witchSaved: false,
        witchPoisonTarget: null,
      };

      const result = resolver.resolveNight(context, state);

      expect(result.deaths).toHaveLength(0);
      expect(result.peacefulNight).toBe(true);
    });
  });

  describe('applyNightResolution', () => {
    it('should update state with deaths', () => {
      const result = {
        deaths: [{ playerId: 'p5', playerName: 'Edward', cause: 'werewolf_kill' as const }],
        seerResult: null,
        peacefulNight: false,
      };

      const newState = resolver.applyNightResolution(result, state, false, false);

      expect(newState.isPlayerAlive('p5')).toBe(false);
      expect(newState.isPlayerAlive('p1')).toBe(true);
    });

    it('should update witch potions when used', () => {
      const result = {
        deaths: [],
        seerResult: null,
        peacefulNight: true,
      };

      const newState = resolver.applyNightResolution(result, state, true, true);
      const potions = newState.getWitchPotions();

      expect(potions.hasAntidote).toBe(false);
      expect(potions.hasPoison).toBe(false);
    });

    it('should clear pending werewolf target', () => {
      const stateWithTarget = state.setPendingWerewolfTarget('p5');
      const result = {
        deaths: [],
        seerResult: null,
        peacefulNight: true,
      };

      const newState = resolver.applyNightResolution(result, stateWithTarget, false, false);

      expect(newState.getPendingWerewolfTarget()).toBeNull();
    });
  });

  describe('resolveVoting', () => {
    it('should eliminate player with most votes', () => {
      const votes = new Map<string, string | null>([
        ['p1', 'p3'], // Alice votes for Charlie
        ['p2', 'p3'], // Bob votes for Charlie
        ['p3', 'p1'], // Charlie votes for Alice
        ['p4', 'p3'], // Diana votes for Charlie
        ['p5', 'p1'], // Edward votes for Alice
      ]);

      const result = resolver.resolveVoting(votes, state);

      expect(result.eliminated).not.toBeNull();
      expect(result.eliminated!.id).toBe('p3'); // Charlie has 3 votes
      expect(result.isTie).toBe(false);
    });

    it('should result in tie when votes are equal', () => {
      const votes = new Map<string, string | null>([
        ['p1', 'p3'], // Alice votes for Charlie
        ['p2', 'p3'], // Bob votes for Charlie
        ['p3', 'p1'], // Charlie votes for Alice
        ['p4', 'p1'], // Diana votes for Alice
        ['p5', null], // Edward abstains
      ]);

      const result = resolver.resolveVoting(votes, state);

      expect(result.eliminated).toBeNull();
      expect(result.isTie).toBe(true);
    });

    it('should handle all abstains', () => {
      const votes = new Map<string, string | null>([
        ['p1', null],
        ['p2', null],
        ['p3', null],
      ]);

      const result = resolver.resolveVoting(votes, state);

      expect(result.eliminated).toBeNull();
      expect(result.isTie).toBe(false);
    });

    it('should correctly count votes per target', () => {
      const votes = new Map<string, string | null>([
        ['p1', 'p3'],
        ['p2', 'p3'],
        ['p3', 'p1'],
        ['p4', 'p1'],
        ['p5', 'p3'],
      ]);

      const result = resolver.resolveVoting(votes, state);

      expect(result.voteCounts.get('p3')).toEqual(['p1', 'p2', 'p5']);
      expect(result.voteCounts.get('p1')).toEqual(['p3', 'p4']);
    });

    it('should handle single voter', () => {
      const votes = new Map<string, string | null>([
        ['p1', 'p5'],
      ]);

      const result = resolver.resolveVoting(votes, state);

      expect(result.eliminated).not.toBeNull();
      expect(result.eliminated!.id).toBe('p5');
    });
  });

  describe('resolveHunterRevenge', () => {
    it('should return target when hunter shoots', () => {
      const decision = {
        agentId: 'p_hunter',
        type: 'hunter_revenge' as const,
        targetId: 'p1',
        reasoning: 'Revenge!',
      };

      const result = resolver.resolveHunterRevenge(decision, state);

      expect(result.target).not.toBeNull();
      expect(result.target!.id).toBe('p1');
    });

    // Note: Per game rules (獵人必須開槍殺死一名存活的玩家), Hunter MUST shoot
    // The ActionResolver still handles null gracefully, but the ResponseParser
    // and Agent.createFallbackDecision enforce that hunter always picks a target

    it('should return null when target is already dead', () => {
      const stateWithDeath = state.killPlayer('p1');
      const decision = {
        agentId: 'p_hunter',
        type: 'hunter_revenge' as const,
        targetId: 'p1',
        reasoning: 'Shoot dead player',
      };

      const result = resolver.resolveHunterRevenge(decision, stateWithDeath);

      expect(result.target).toBeNull();
    });
  });

  describe('Couple mechanics', () => {
    let coupleState: GameStateManager;

    beforeEach(() => {
      // Create state with a couple (p3 Charlie + p5 Edward)
      coupleState = state.setCouple('p3', 'p5');
    });

    describe('checkCoupleDeath in resolveNight', () => {
      it('should trigger partner death when one couple member is killed by werewolf', () => {
        const context: NightActionContext = {
          werewolfTarget: 'p3', // Kill Charlie (in couple)
          seerTarget: null,
          witchSaved: false,
          witchPoisonTarget: null,
        };

        const result = resolver.resolveNight(context, coupleState);

        // Both couple members should die
        expect(result.deaths).toHaveLength(2);
        expect(result.deaths.map(d => d.playerId)).toContain('p3');
        expect(result.deaths.map(d => d.playerId)).toContain('p5');

        // Check death causes
        const charlieDeath = result.deaths.find(d => d.playerId === 'p3');
        const edwardDeath = result.deaths.find(d => d.playerId === 'p5');
        expect(charlieDeath!.cause).toBe('werewolf_kill');
        expect(edwardDeath!.cause).toBe('couple_death');
      });

      it('should trigger partner death when one couple member is poisoned', () => {
        const context: NightActionContext = {
          werewolfTarget: null,
          seerTarget: null,
          witchSaved: false,
          witchPoisonTarget: 'p5', // Poison Edward (in couple)
        };

        const result = resolver.resolveNight(context, coupleState);

        expect(result.deaths).toHaveLength(2);
        expect(result.deaths.map(d => d.playerId)).toContain('p5');
        expect(result.deaths.map(d => d.playerId)).toContain('p3');

        const edwardDeath = result.deaths.find(d => d.playerId === 'p5');
        const charlieDeath = result.deaths.find(d => d.playerId === 'p3');
        expect(edwardDeath!.cause).toBe('witch_poison');
        expect(charlieDeath!.cause).toBe('couple_death');
      });

      it('should not cascade if non-couple member is killed', () => {
        const context: NightActionContext = {
          werewolfTarget: 'p4', // Kill Diana (not in couple)
          seerTarget: null,
          witchSaved: false,
          witchPoisonTarget: null,
        };

        const result = resolver.resolveNight(context, coupleState);

        expect(result.deaths).toHaveLength(1);
        expect(result.deaths[0]!.playerId).toBe('p4');
      });

      it('should handle both couple members killed in same night (no double cascade)', () => {
        const context: NightActionContext = {
          werewolfTarget: 'p3', // Kill Charlie
          seerTarget: null,
          witchSaved: false,
          witchPoisonTarget: 'p5', // Also poison Edward
        };

        const result = resolver.resolveNight(context, coupleState);

        // Both die from direct causes, no additional cascade death
        expect(result.deaths).toHaveLength(2);
        expect(result.deaths.find(d => d.playerId === 'p3')!.cause).toBe('werewolf_kill');
        expect(result.deaths.find(d => d.playerId === 'p5')!.cause).toBe('witch_poison');
      });
    });

    describe('checkCoupleDeathAfterVote', () => {
      it('should return partner death when couple member is voted out', () => {
        const result = resolver.checkCoupleDeathAfterVote('p3', coupleState);

        expect(result).not.toBeNull();
        expect(result!.playerId).toBe('p5');
        expect(result!.cause).toBe('couple_death');
      });

      it('should return null when non-couple member is voted out', () => {
        const result = resolver.checkCoupleDeathAfterVote('p4', coupleState);

        expect(result).toBeNull();
      });

      it('should return null when no one is eliminated', () => {
        const result = resolver.checkCoupleDeathAfterVote(null, coupleState);

        expect(result).toBeNull();
      });

      it('should return null when partner is already dead', () => {
        const stateWithDeadPartner = coupleState.killPlayer('p5');
        const result = resolver.checkCoupleDeathAfterVote('p3', stateWithDeadPartner);

        expect(result).toBeNull();
      });
    });

    describe('isVoteAllowed', () => {
      it('should disallow couple members from voting for each other', () => {
        expect(resolver.isVoteAllowed('p3', 'p5', coupleState)).toBe(false);
        expect(resolver.isVoteAllowed('p5', 'p3', coupleState)).toBe(false);
      });

      it('should allow couple members to vote for others', () => {
        expect(resolver.isVoteAllowed('p3', 'p1', coupleState)).toBe(true);
        expect(resolver.isVoteAllowed('p5', 'p4', coupleState)).toBe(true);
      });

      it('should allow non-couple members to vote for anyone', () => {
        expect(resolver.isVoteAllowed('p1', 'p3', coupleState)).toBe(true);
        expect(resolver.isVoteAllowed('p4', 'p5', coupleState)).toBe(true);
      });

      it('should allow all votes when no couple exists', () => {
        expect(resolver.isVoteAllowed('p1', 'p2', state)).toBe(true);
        expect(resolver.isVoteAllowed('p3', 'p5', state)).toBe(true);
      });
    });

    describe('resolveVoting with sheriff', () => {
      it('should count sheriff vote as 2', () => {
        const sheriffState = state.setSheriff('p1'); // Alice is sheriff

        const votes = new Map<string, string | null>([
          ['p1', 'p3'], // Sheriff Alice votes for Charlie (2 votes)
          ['p2', 'p4'], // Bob votes for Diana (1 vote)
          ['p3', 'p4'], // Charlie votes for Diana (1 vote)
          ['p4', 'p3'], // Diana votes for Charlie (1 vote)
          ['p5', 'p4'], // Edward votes for Diana (1 vote)
        ]);

        const result = resolver.resolveVoting(votes, sheriffState);

        // Diana: 3 votes, Charlie: 3 votes (2 from sheriff + 1)
        // This should be a tie
        expect(result.isTie).toBe(true);
        expect(result.weightedVotes.get('p3')).toBe(3); // 2 + 1
        expect(result.weightedVotes.get('p4')).toBe(3); // 1 + 1 + 1
      });

      it('should eliminate player when sheriff tips the balance', () => {
        const sheriffState = state.setSheriff('p1');

        const votes = new Map<string, string | null>([
          ['p1', 'p3'], // Sheriff votes for Charlie (2 votes)
          ['p2', 'p3'], // Bob votes for Charlie (1 vote)
          ['p3', 'p4'], // Charlie votes for Diana (1 vote)
          ['p4', 'p3'], // Diana votes for Charlie (1 vote)
          ['p5', 'p4'], // Edward votes for Diana (1 vote)
        ]);

        const result = resolver.resolveVoting(votes, sheriffState);

        // Charlie: 4 votes (2 + 1 + 1), Diana: 2 votes
        expect(result.eliminated).not.toBeNull();
        expect(result.eliminated!.id).toBe('p3');
        expect(result.weightedVotes.get('p3')).toBe(4);
        expect(result.weightedVotes.get('p4')).toBe(2);
      });
    });
  });

  describe('Little Girl mechanics', () => {
    it('should kill little girl when caught peeking', () => {
      const playersWithLittleGirl: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'little_girl', faction: 'villager', isAlive: true },
        { id: 'p3', name: 'Charlie', roleId: 'villager', faction: 'villager', isAlive: true },
      ];
      const littleGirlState = createInitialState(playersWithLittleGirl);

      const context: NightActionContext = {
        werewolfTarget: 'p3',
        seerTarget: null,
        witchSaved: false,
        witchPoisonTarget: null,
        littleGirlPeeked: true,
        littleGirlCaught: true,
      };

      const result = resolver.resolveNight(context, littleGirlState);

      expect(result.deaths).toHaveLength(2);
      expect(result.deaths.map(d => d.playerId)).toContain('p3'); // Werewolf kill
      expect(result.deaths.map(d => d.playerId)).toContain('p2'); // Little girl caught

      const littleGirlDeath = result.deaths.find(d => d.playerId === 'p2');
      expect(littleGirlDeath!.cause).toBe('little_girl_caught');
    });

    it('should not kill little girl when peeked but not caught', () => {
      const playersWithLittleGirl: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'little_girl', faction: 'villager', isAlive: true },
        { id: 'p3', name: 'Charlie', roleId: 'villager', faction: 'villager', isAlive: true },
      ];
      const littleGirlState = createInitialState(playersWithLittleGirl);

      const context: NightActionContext = {
        werewolfTarget: 'p3',
        seerTarget: null,
        witchSaved: false,
        witchPoisonTarget: null,
        littleGirlPeeked: true,
        littleGirlCaught: false,
      };

      const result = resolver.resolveNight(context, littleGirlState);

      expect(result.deaths).toHaveLength(1);
      expect(result.deaths[0]!.playerId).toBe('p3');
    });

    it('should not kill little girl when she did not peek', () => {
      const playersWithLittleGirl: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
        { id: 'p2', name: 'Bob', roleId: 'little_girl', faction: 'villager', isAlive: true },
        { id: 'p3', name: 'Charlie', roleId: 'villager', faction: 'villager', isAlive: true },
      ];
      const littleGirlState = createInitialState(playersWithLittleGirl);

      const context: NightActionContext = {
        werewolfTarget: 'p3',
        seerTarget: null,
        witchSaved: false,
        witchPoisonTarget: null,
        littleGirlPeeked: false,
        littleGirlCaught: false,
      };

      const result = resolver.resolveNight(context, littleGirlState);

      expect(result.deaths).toHaveLength(1);
      expect(result.deaths[0]!.playerId).toBe('p3');
    });

    it('checkLittleGirlCaught should return boolean', () => {
      // Run multiple times to check randomness
      const results: boolean[] = [];
      for (let i = 0; i < 100; i++) {
        results.push(resolver.checkLittleGirlCaught());
      }

      // Should have mix of true and false (30% chance)
      expect(results.some(r => r === true)).toBe(true);
      expect(results.some(r => r === false)).toBe(true);
    });
  });
});
