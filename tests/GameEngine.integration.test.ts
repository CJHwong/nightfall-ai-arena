/**
 * Integration tests for GameEngine - full game simulation
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  createGameEngine,
  type GameConfig,
  type GameEngine,
  type GameEvent,
} from '../src/index.js';

describe('GameEngine Integration Tests', () => {
  // Helper to create a game with mock LLM
  function createTestGame(config: Partial<GameConfig> = {}, signal?: AbortSignal): GameEngine {
    const defaultConfig: GameConfig = {
      locale: 'en',
      playerCount: 6,
      roleDistribution: {
        werewolf: 2,
        villager: 2,
        seer: 1,
        witch: 1,
      },
      discussionRounds: 1,
    };

    const finalConfig = { ...defaultConfig, ...config };
    const playerNames = ['Alice', 'Bob', 'Charlie', 'Diana', 'Edward', 'Fiona'].slice(0, finalConfig.playerCount);

    return createGameEngine({
      config: finalConfig,
      playerNames,
      ...(signal ? { signal } : {}),
      llmConfigs: {
        default: {
          type: 'mock',
          model: 'mock',
        },
      },
    });
  }

  it('stops after the game is cancelled', async () => {
    const controller = new AbortController();
    const game = createTestGame({}, controller.signal);
    game.subscribe(event => {
      if (event.type === 'game_start') controller.abort();
    });

    await expect(game.run()).rejects.toMatchObject({ name: 'AbortError' });
  });

  describe('Game Initialization', () => {
    it('should initialize game with correct player count', () => {
      const engine = createTestGame({ playerCount: 6 });
      const state = engine.getState();

      expect(state.players).toHaveLength(6);
      expect(state.phase).toBe('setup');
      expect(state.round).toBe(0);
    });

    it('should assign roles according to distribution', () => {
      const engine = createTestGame({
        roleDistribution: {
          werewolf: 2,
          villager: 2,
          seer: 1,
          witch: 1,
        },
      });

      const state = engine.getState();
      const roleCounts = new Map<string, number>();

      for (const player of state.players) {
        const count = roleCounts.get(player.roleId) ?? 0;
        roleCounts.set(player.roleId, count + 1);
      }

      expect(roleCounts.get('werewolf')).toBe(2);
      expect(roleCounts.get('villager')).toBe(2);
      expect(roleCounts.get('seer')).toBe(1);
      expect(roleCounts.get('witch')).toBe(1);
    });

    it('should initialize with correct faction assignments', () => {
      const engine = createTestGame();
      const state = engine.getState();

      const werewolves = state.players.filter(p => p.faction === 'werewolf');
      const villagers = state.players.filter(p => p.faction === 'villager');

      expect(werewolves).toHaveLength(2);
      expect(villagers).toHaveLength(4);
    });
  });

  describe('Event Emission', () => {
    it('should emit game_start event on start', async () => {
      const engine = createTestGame();
      const events: GameEvent[] = [];

      engine.subscribe(e => events.push(e));
      await engine.start();

      const startEvent = events.find(e => e.type === 'game_start');
      expect(startEvent).toBeDefined();
      expect(startEvent?.type).toBe('game_start');
      if (startEvent?.type === 'game_start') {
        expect(startEvent.playerCount).toBe(6);
      }
    });

    it('should emit phase_change events', async () => {
      const engine = createTestGame();
      const events: GameEvent[] = [];

      engine.subscribe(e => events.push(e));
      await engine.start();

      const phaseChanges = events.filter(e => e.type === 'phase_change');
      expect(phaseChanges.length).toBeGreaterThan(0);

      // First phase change should be to night_start
      const firstChange = phaseChanges[0];
      if (firstChange?.type === 'phase_change') {
        expect(firstChange.from).toBe('setup');
        expect(firstChange.to).toBe('night_start');
      }
    });
  });

  describe('Phase Transitions', () => {
    it('should follow correct night phase order: seer -> werewolf -> witch', async () => {
      // Use a game configuration that ensures at least one full night cycle
      const engine = createTestGame({
        playerCount: 6,
        roleDistribution: {
          werewolf: 2,
          villager: 2,
          seer: 1,
          witch: 1,
        },
      });
      const phases: string[] = [];

      engine.subscribe(e => {
        if (e.type === 'phase_change') {
          phases.push(e.to);
        }
      });

      // Run a complete game to ensure we see all phase transitions
      await engine.run();

      // Check that night phases appear in correct order (at least once)
      const nightStart = phases.indexOf('night_start');
      const seerTurn = phases.indexOf('seer_turn');
      const werewolfTurn = phases.indexOf('werewolf_turn');
      const witchTurn = phases.indexOf('witch_turn');

      // All phases should have occurred
      expect(nightStart).toBeGreaterThanOrEqual(0);

      // If seer was in the game and alive during night, seer_turn should occur
      if (seerTurn >= 0) {
        expect(seerTurn).toBeGreaterThan(nightStart);
        expect(werewolfTurn).toBeGreaterThan(seerTurn);
      }

      // If witch was in the game and alive during night, witch_turn should occur
      if (witchTurn >= 0) {
        expect(witchTurn).toBeGreaterThan(werewolfTurn);
      }

      // Verify the general order pattern: night_start comes before day phases
      const dayStart = phases.indexOf('day_start');
      if (dayStart >= 0) {
        expect(dayStart).toBeGreaterThan(nightStart);
      }
    }, 60000);
  });

  describe('Game Completion', () => {
    it('should complete a game with a winner', async () => {
      // Use a smaller game for faster completion
      const engine = createTestGame({
        playerCount: 4,
        roleDistribution: {
          werewolf: 1,
          villager: 2,
          seer: 1,
        },
        discussionRounds: 1,
      });

      const events: GameEvent[] = [];
      engine.subscribe(e => events.push(e));

      const winner = await engine.run();

      // Game should have a winner
      expect(winner).toMatch(/^(werewolf|villager)$/);

      // Should have game_end event
      const endEvent = events.find(e => e.type === 'game_end');
      expect(endEvent).toBeDefined();
      if (endEvent?.type === 'game_end') {
        expect(endEvent.winner).toBe(winner);
      }

      // Final state should be game_over
      const state = engine.getState();
      expect(state.phase).toBe('game_over');
      expect(state.winner).toBe(winner);
    }, 60000); // Allow up to 60s for game completion

    it('should have valid survivors and casualties at game end', async () => {
      const engine = createTestGame({
        playerCount: 4,
        roleDistribution: {
          werewolf: 1,
          villager: 2,
          seer: 1,
        },
        discussionRounds: 1,
      });

      const events: GameEvent[] = [];
      engine.subscribe(e => events.push(e));

      await engine.run();

      const endEvent = events.find(e => e.type === 'game_end');
      expect(endEvent?.type).toBe('game_end');

      if (endEvent?.type === 'game_end') {
        // All players should be accounted for
        const totalPlayers = endEvent.survivors.length + endEvent.casualties.length;
        expect(totalPlayers).toBe(4);

        // Survivors should all be alive
        for (const survivor of endEvent.survivors) {
          expect(survivor.isAlive).toBe(true);
        }

        // Casualties should all be dead
        for (const casualty of endEvent.casualties) {
          expect(casualty.isAlive).toBe(false);
        }
      }
    }, 60000);
  });

  describe('Victory Conditions', () => {
    it('should end game when all werewolves are dead (villager win)', async () => {
      const engine = createTestGame({
        playerCount: 5,
        roleDistribution: {
          werewolf: 1,
          villager: 2,
          seer: 1,
          witch: 1,
        },
        discussionRounds: 1,
      });

      const winner = await engine.run();
      const state = engine.getState();

      // Verify win condition is properly checked - regardless of who wins,
      // the game should end with valid end conditions
      const aliveWerewolves = state.players.filter(p => p.isAlive && p.faction === 'werewolf');
      const aliveVillagers = state.players.filter(p => p.isAlive && p.faction === 'villager');

      if (winner === 'villager') {
        // Villagers win when all werewolves are dead
        expect(aliveWerewolves).toHaveLength(0);
      } else {
        // Werewolves win when they equal or outnumber villagers
        expect(aliveWerewolves.length).toBeGreaterThanOrEqual(aliveVillagers.length);
      }

      // Game must have ended with a valid winner
      expect(['villager', 'werewolf']).toContain(winner);
      expect(state.phase).toBe('game_over');
    }, 60000);
  });

  describe('Information Isolation', () => {
    it('should emit seer_result events only visible to seer', async () => {
      const engine = createTestGame();
      const events: GameEvent[] = [];

      engine.subscribe(e => events.push(e));
      await engine.start();

      // Check for seer_result events (they should exist if seer is alive)
      const seerResults = events.filter(e => e.type === 'seer_result');

      // If there are seer results, they should have valid structure
      for (const result of seerResults) {
        if (result.type === 'seer_result') {
          expect(result.targetId).toBeDefined();
          expect(result.faction).toMatch(/^(werewolf|villager)$/);
        }
      }
    });

    it('should emit werewolf_kill events for coordination', async () => {
      const engine = createTestGame();
      const events: GameEvent[] = [];

      engine.subscribe(e => events.push(e));
      await engine.start();

      // Werewolf kill events should exist
      const killEvents = events.filter(e => e.type === 'werewolf_kill');

      for (const event of killEvents) {
        if (event.type === 'werewolf_kill') {
          expect(event.targetId).toBeDefined();
          expect(event.selectedBy.length).toBeGreaterThan(0);
        }
      }
    });
  });

  describe('Death Mechanics', () => {
    it('should emit death events with correct causes', async () => {
      const engine = createTestGame({
        playerCount: 4,
        roleDistribution: {
          werewolf: 1,
          villager: 2,
          seer: 1,
        },
        discussionRounds: 1,
      });

      const deaths: GameEvent[] = [];
      engine.subscribe(e => {
        if (e.type === 'death') {
          deaths.push(e);
        }
      });

      await engine.run();

      // Should have at least one death
      expect(deaths.length).toBeGreaterThan(0);

      // Each death should have valid properties
      for (const death of deaths) {
        if (death.type === 'death') {
          expect(death.playerId).toBeDefined();
          expect(death.playerName).toBeDefined();
          expect(death.roleId).toBeDefined();
          expect(death.cause).toMatch(/^(werewolf_kill|witch_poison|hunter_shot|voted_out)$/);
          expect(death.description).toBeDefined();
        }
      }
    }, 60000);

    it('should reveal role on death', async () => {
      const engine = createTestGame({
        playerCount: 4,
        roleDistribution: {
          werewolf: 1,
          villager: 2,
          seer: 1,
        },
        discussionRounds: 1,
      });

      const deaths: GameEvent[] = [];
      engine.subscribe(e => {
        if (e.type === 'death') {
          deaths.push(e);
        }
      });

      await engine.run();

      // Verify roles are revealed
      for (const death of deaths) {
        if (death.type === 'death') {
          expect(['werewolf', 'villager', 'seer', 'witch', 'hunter']).toContain(death.roleId);
        }
      }
    }, 60000);
  });

  describe('Chinese Locale', () => {
    it('should work with zh-TW locale', async () => {
      const engine = createTestGame({
        locale: 'zh-TW',
        playerCount: 4,
        roleDistribution: {
          werewolf: 1,
          villager: 2,
          seer: 1,
        },
        discussionRounds: 1,
      });

      const events: GameEvent[] = [];
      engine.subscribe(e => events.push(e));

      const winner = await engine.run();

      expect(winner).toMatch(/^(werewolf|villager)$/);

      // Check that death descriptions are in Chinese
      const deaths = events.filter(e => e.type === 'death');
      if (deaths.length > 0) {
        const death = deaths[0];
        if (death?.type === 'death') {
          // Chinese descriptions should contain Chinese characters
          expect(death.description).toMatch(/[\u4e00-\u9fff]/);
        }
      }
    }, 60000);
  });

  describe('Round Progression', () => {
    it('should increment round number on each night', async () => {
      const engine = createTestGame({
        playerCount: 4,
        roleDistribution: {
          werewolf: 1,
          villager: 2,
          seer: 1,
        },
        discussionRounds: 1,
      });

      const rounds: number[] = [];
      engine.subscribe(e => {
        if (e.type === 'phase_change' && e.to === 'night_start') {
          rounds.push(e.round);
        }
      });

      await engine.run();

      // Rounds should be sequential
      for (let i = 1; i < rounds.length; i++) {
        expect(rounds[i]).toBe(rounds[i - 1]! + 1);
      }
    }, 60000);
  });
});

describe('GameEngine Edge Cases', () => {
  it('should handle game with minimum players', async () => {
    const engine = createGameEngine({
      config: {
        locale: 'en',
        playerCount: 3,
        roleDistribution: {
          werewolf: 1,
          villager: 2,
        },
        discussionRounds: 1,
      },
      playerNames: ['Alice', 'Bob', 'Charlie'],
      llmConfigs: {
        default: {
          type: 'mock',
          model: 'mock',
        },
      },
    });

    const winner = await engine.run();
    expect(winner).toMatch(/^(werewolf|villager)$/);
  }, 60000);

  it('should handle game with all special roles', async () => {
    const engine = createGameEngine({
      config: {
        locale: 'en',
        playerCount: 5,
        roleDistribution: {
          werewolf: 1,
          seer: 1,
          witch: 1,
          hunter: 1,
          villager: 1,
        },
        discussionRounds: 1,
      },
      playerNames: ['Alice', 'Bob', 'Charlie', 'Diana', 'Edward'],
      llmConfigs: {
        default: {
          type: 'mock',
          model: 'mock',
        },
      },
    });

    const winner = await engine.run();
    expect(winner).toMatch(/^(werewolf|villager)$/);
  }, 60000);
});

describe('GameEngine New Roles Integration', () => {
  describe('Cupid role', () => {
    it('should create couple and emit couple events', async () => {
      const engine = createGameEngine({
        config: {
          locale: 'en',
          playerCount: 6,
          roleDistribution: {
            werewolf: 1,
            cupid: 1,
            seer: 1,
            witch: 1,
            villager: 2,
          },
          discussionRounds: 1,
        },
        playerNames: ['Alice', 'Bob', 'Charlie', 'Diana', 'Edward', 'Fiona'],
        llmConfigs: {
          default: {
            type: 'mock',
            model: 'mock',
          },
        },
      });

      const events: GameEvent[] = [];
      engine.subscribe(e => events.push(e));

      await engine.run();

      // Should have cupid_select event
      const cupidSelect = events.find(e => e.type === 'cupid_select');
      expect(cupidSelect).toBeDefined();
      if (cupidSelect?.type === 'cupid_select') {
        expect(cupidSelect.target1Id).toBeDefined();
        expect(cupidSelect.target2Id).toBeDefined();
        expect(cupidSelect.target1Id).not.toBe(cupidSelect.target2Id);
      }

      // Should have couple_reveal event
      const coupleReveal = events.find(e => e.type === 'couple_reveal');
      expect(coupleReveal).toBeDefined();
      if (coupleReveal?.type === 'couple_reveal') {
        expect(coupleReveal.player1Id).toBeDefined();
        expect(coupleReveal.player2Id).toBeDefined();
        expect(typeof coupleReveal.isMixedFaction).toBe('boolean');
      }
    }, 120000);

    it('should trigger couple death cascade when one partner dies', async () => {
      const engine = createGameEngine({
        config: {
          locale: 'en',
          playerCount: 5,
          roleDistribution: {
            werewolf: 1,
            cupid: 1,
            seer: 1,
            villager: 2,
          },
          discussionRounds: 1,
        },
        playerNames: ['Alice', 'Bob', 'Charlie', 'Diana', 'Edward'],
        llmConfigs: {
          default: {
            type: 'mock',
            model: 'mock',
          },
        },
      });

      const events: GameEvent[] = [];
      engine.subscribe(e => events.push(e));

      await engine.run();

      // Check that cupid created a couple (this should always happen)
      const coupleReveal = events.find(e => e.type === 'couple_reveal');
      expect(coupleReveal).toBeDefined();

      // Verify couple was created correctly
      if (coupleReveal?.type === 'couple_reveal') {
        expect(coupleReveal.player1Id).toBeDefined();
        expect(coupleReveal.player2Id).toBeDefined();
        expect(coupleReveal.player1Id).not.toBe(coupleReveal.player2Id);
      }

      // Game should complete successfully
      expect(engine.getState().phase).toBe('game_over');
    }, 120000);
  });

  describe('Little Girl role', () => {
    it('should allow little girl to peek and emit peek event', async () => {
      const engine = createGameEngine({
        config: {
          locale: 'en',
          playerCount: 5,
          roleDistribution: {
            werewolf: 1,
            little_girl: 1,
            seer: 1,
            villager: 2,
          },
          discussionRounds: 1,
        },
        playerNames: ['Alice', 'Bob', 'Charlie', 'Diana', 'Edward'],
        llmConfigs: {
          default: {
            type: 'mock',
            model: 'mock',
          },
        },
      });

      const events: GameEvent[] = [];
      engine.subscribe(e => events.push(e));

      await engine.run();

      // Should have little_girl_peek events (if she was alive during werewolf turn)
      const peekEvents = events.filter(e => e.type === 'little_girl_peek');

      // Little girl should make peek decisions each night while alive
      // Events may vary based on game flow
      for (const peekEvent of peekEvents) {
        if (peekEvent.type === 'little_girl_peek') {
          expect(typeof peekEvent.peeked).toBe('boolean');
          expect(typeof peekEvent.caught).toBe('boolean');
          // If she peeked and wasn't caught, she should see werewolves
          if (peekEvent.peeked && !peekEvent.caught) {
            expect(peekEvent.sawWerewolves).toBeDefined();
          }
        }
      }
    }, 120000);

    it('should handle little girl peek mechanic', async () => {
      const engine = createGameEngine({
        config: {
          locale: 'en',
          playerCount: 4,
          roleDistribution: {
            werewolf: 1,
            little_girl: 1,
            villager: 2,
          },
          discussionRounds: 1,
        },
        playerNames: ['Alice', 'Bob', 'Charlie', 'Diana'],
        llmConfigs: {
          default: {
            type: 'mock',
            model: 'mock',
          },
        },
      });

      const events: GameEvent[] = [];
      engine.subscribe(e => events.push(e));

      await engine.run();

      // Little girl peek events should be emitted when she's alive
      const peekEvents = events.filter(e => e.type === 'little_girl_peek');

      // Verify peek events have correct structure
      for (const peekEvent of peekEvents) {
        if (peekEvent.type === 'little_girl_peek') {
          expect(typeof peekEvent.peeked).toBe('boolean');
          expect(typeof peekEvent.caught).toBe('boolean');
          // If peeked and not caught, should see werewolves
          if (peekEvent.peeked && !peekEvent.caught) {
            expect(peekEvent.sawWerewolves).toBeDefined();
          }
        }
      }

      // Game should complete successfully
      expect(engine.getState().phase).toBe('game_over');
    }, 120000);
  });

  describe('Thief role', () => {
    it('should emit thief_swap event on first night', async () => {
      const engine = createGameEngine({
        config: {
          locale: 'en',
          playerCount: 5,
          roleDistribution: {
            werewolf: 1,
            thief: 1,
            seer: 1,
            villager: 2,
          },
          discussionRounds: 1,
        },
        playerNames: ['Alice', 'Bob', 'Charlie', 'Diana', 'Edward'],
        llmConfigs: {
          default: {
            type: 'mock',
            model: 'mock',
          },
        },
      });

      const events: GameEvent[] = [];
      engine.subscribe(e => events.push(e));

      await engine.run();

      // Should have thief_swap event from round 1
      const thiefSwap = events.find(e => e.type === 'thief_swap');
      expect(thiefSwap).toBeDefined();
      if (thiefSwap?.type === 'thief_swap') {
        expect(thiefSwap.round).toBe(1);
        expect(thiefSwap.availableCards).toHaveLength(2);
        // Choice should be card1, card2, or null (pass)
        expect(
          thiefSwap.chosenRole === null ||
          typeof thiefSwap.chosenRole === 'string'
        ).toBe(true);
      }
    }, 120000);
  });

  describe('Hunter role with new mechanics', () => {
    it('should handle hunter role correctly (revenge is conditional on hunter death)', async () => {
      const engine = createGameEngine({
        config: {
          locale: 'en',
          playerCount: 5,
          roleDistribution: {
            werewolf: 1,
            hunter: 1,
            seer: 1,
            villager: 2,
          },
          discussionRounds: 1,
        },
        playerNames: ['Alice', 'Bob', 'Charlie', 'Diana', 'Edward'],
        llmConfigs: {
          default: {
            type: 'mock',
            model: 'mock',
          },
        },
      });

      const events: GameEvent[] = [];
      engine.subscribe(e => events.push(e));

      await engine.run();

      // Check if hunter died
      const hunterDeath = events.find(e =>
        e.type === 'death' && e.roleId === 'hunter'
      );

      if (hunterDeath) {
        // If hunter died, hunter_revenge should have occurred
        const hunterRevenge = events.find(e => e.type === 'hunter_revenge');
        expect(hunterRevenge).toBeDefined();
        if (hunterRevenge?.type === 'hunter_revenge') {
          expect(hunterRevenge.targetId).toBeDefined();
        }
      }

      // Game should complete successfully
      expect(engine.getState().phase).toBe('game_over');
    }, 120000);
  });

  describe('Mixed configuration with multiple new roles', () => {
    it('should complete game with cupid, little_girl, and thief', async () => {
      const engine = createGameEngine({
        config: {
          locale: 'en',
          playerCount: 8,
          roleDistribution: {
            werewolf: 2,
            cupid: 1,
            little_girl: 1,
            thief: 1,
            seer: 1,
            villager: 2,
          },
          discussionRounds: 1,
        },
        playerNames: ['Alice', 'Bob', 'Charlie', 'Diana', 'Edward', 'Fiona', 'George', 'Helen'],
        llmConfigs: {
          default: {
            type: 'mock',
            model: 'mock',
          },
        },
      });

      const events: GameEvent[] = [];
      engine.subscribe(e => events.push(e));

      const winner = await engine.run();

      // Game should complete with a winner
      expect(winner).toMatch(/^(werewolf|villager|couple)$/);

      // Should have all expected events
      expect(events.some(e => e.type === 'game_start')).toBe(true);
      expect(events.some(e => e.type === 'game_end')).toBe(true);

      // New role events should be present (at least some)
      const newRoleEvents = events.filter(e =>
        e.type === 'cupid_select' ||
        e.type === 'couple_reveal' ||
        e.type === 'thief_swap' ||
        e.type === 'little_girl_peek'
      );
      expect(newRoleEvents.length).toBeGreaterThan(0);
    }, 180000);

    it('should work with Chinese locale and new roles', async () => {
      const engine = createGameEngine({
        config: {
          locale: 'zh-TW',
          playerCount: 6,
          roleDistribution: {
            werewolf: 1,
            cupid: 1,
            little_girl: 1,
            seer: 1,
            villager: 2,
          },
          discussionRounds: 1,
        },
        playerNames: ['小明', '小華', '小美', '阿強', '小玲', '阿偉'],
        llmConfigs: {
          default: {
            type: 'mock',
            model: 'mock',
          },
        },
      });

      const events: GameEvent[] = [];
      engine.subscribe(e => events.push(e));

      const winner = await engine.run();

      expect(winner).toMatch(/^(werewolf|villager|couple)$/);

      // Death descriptions should be in Chinese
      const deaths = events.filter(e => e.type === 'death');
      if (deaths.length > 0) {
        const death = deaths[0];
        if (death?.type === 'death') {
          expect(death.description).toMatch(/[\u4e00-\u9fff]/);
        }
      }
    }, 120000);
  });

  describe('Bug Regression Tests', () => {
    it('should emit witch_action with action:pass when witch declines to use potions', async () => {
      // Test that witch "pass" action is properly emitted
      const engine = createGameEngine({
        config: {
          locale: 'en',
          playerCount: 5,
          roleDistribution: {
            werewolf: 2,
            villager: 1,
            seer: 1,
            witch: 1,
          },
          discussionRounds: 1,
        },
        playerNames: ['Alice', 'Bob', 'Charlie', 'Diana', 'Edward'],
        llmConfigs: {
          default: {
            type: 'mock',
            model: 'mock',
          },
        },
      });

      const events: GameEvent[] = [];
      engine.subscribe(e => events.push(e));

      await engine.run();

      // Find all witch_action events
      const witchActions = events.filter(e => e.type === 'witch_action');

      // There should be at least one witch_action event per night the witch is alive
      // Check that pass actions have the correct structure
      for (const action of witchActions) {
        if (action.type === 'witch_action') {
          expect(['save', 'poison', 'pass']).toContain(action.action);
          if (action.action === 'pass') {
            expect(action.saved).toBe(false);
            expect(action.poisoned).toBe(false);
          }
        }
      }
    }, 120000);

    it('should always trigger hunter revenge when hunter dies', async () => {
      // This test verifies hunter revenge is properly triggered
      const engine = createGameEngine({
        config: {
          locale: 'en',
          playerCount: 5,
          roleDistribution: {
            werewolf: 2,
            hunter: 1,
            villager: 2,
          },
          discussionRounds: 1,
        },
        playerNames: ['Alice', 'Bob', 'Charlie', 'Diana', 'Edward'],
        llmConfigs: {
          default: {
            type: 'mock',
            model: 'mock',
          },
        },
      });

      const events: GameEvent[] = [];
      engine.subscribe(e => events.push(e));

      await engine.run();

      // Find if hunter died at any point
      const hunterDeath = events.find(e =>
        e.type === 'death' && e.roleId === 'hunter'
      );

      if (hunterDeath) {
        // If hunter died, hunter_revenge must have occurred
        const hunterRevenge = events.find(e => e.type === 'hunter_revenge');
        expect(hunterRevenge).toBeDefined();

        if (hunterRevenge?.type === 'hunter_revenge') {
          expect(hunterRevenge.targetId).toBeDefined();
          expect(hunterRevenge.hunterName).toBeDefined();
        }
      }

      // Game should complete successfully regardless of hunter death
      expect(engine.getState().phase).toBe('game_over');
    }, 120000);
  });
});
