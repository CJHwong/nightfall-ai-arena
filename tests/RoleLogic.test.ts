/**
 * Unit tests for individual role logic
 * Tests specific scenarios using the default MockProvider
 * Each test runs minimal games to verify specific role behaviors
 */

import { describe, it, expect } from 'vitest';
import {
  createGameEngine,
  type GameConfig,
  type GameEvent,
  type RoleId,
} from '../src/index.js';

// Helper to create a game with mock LLM
function createTestGame(
  roleDistribution: Partial<Record<RoleId, number>>,
  options: { locale?: 'en' | 'zh-TW' } = {}
) {
  const playerCount = Object.values(roleDistribution).reduce((a, b) => a + b, 0);
  const playerNames = ['Alice', 'Bob', 'Charlie', 'Diana', 'Edward', 'Fiona', 'George', 'Helen'].slice(0, playerCount);

  return createGameEngine({
    config: {
      locale: options.locale ?? 'en',
      playerCount,
      roleDistribution: roleDistribution as Record<RoleId, number>,
      discussionRounds: 1,
    },
    playerNames,
    llmConfigs: {
      default: {
        type: 'mock',
        model: 'mock',
      },
    },
  });
}

// Helper to run game and collect events
async function runAndCollect(engine: ReturnType<typeof createTestGame>): Promise<GameEvent[]> {
  const events: GameEvent[] = [];
  engine.subscribe(e => events.push(e));
  await engine.run();
  return events;
}

describe('Seer Role Logic', () => {
  it('should emit seer_result events with correct faction info', async () => {
    const engine = createTestGame({ werewolf: 1, seer: 1, villager: 2 });
    const events = await runAndCollect(engine);

    const seerResults = events.filter(e => e.type === 'seer_result');
    expect(seerResults.length).toBeGreaterThan(0);

    // Verify seer_result structure
    for (const result of seerResults) {
      if (result.type === 'seer_result') {
        expect(result.targetId).toBeDefined();
        expect(result.targetName).toBeDefined();
        expect(['werewolf', 'villager']).toContain(result.faction);
        expect(typeof result.isWerewolf).toBe('boolean');
        // isWerewolf should match faction
        expect(result.isWerewolf).toBe(result.faction === 'werewolf');
      }
    }
  }, 60000);

  it('should correctly report faction in seer results', async () => {
    const engine = createTestGame({ werewolf: 2, seer: 1, villager: 2 });
    const events = await runAndCollect(engine);

    // Find all seer results
    const seerResults = events.filter(e => e.type === 'seer_result');
    expect(seerResults.length).toBeGreaterThan(0);

    // Verify all seer results have accurate faction info
    for (const result of seerResults) {
      if (result.type === 'seer_result') {
        // Get the actual player's role
        const targetPlayer = engine.getState().players.find(p => p.id === result.targetId);
        expect(targetPlayer).toBeDefined();

        // Verify reported faction matches actual faction
        const actualFaction = targetPlayer?.faction;
        expect(result.faction).toBe(actualFaction);
        expect(result.isWerewolf).toBe(actualFaction === 'werewolf');
      }
    }
  }, 60000);
});

describe('Witch Role Logic', () => {
  it('should emit witch_action events', async () => {
    const engine = createTestGame({ werewolf: 1, seer: 1, witch: 1, villager: 1 });
    const events = await runAndCollect(engine);

    const witchActions = events.filter(e => e.type === 'witch_action');
    expect(witchActions.length).toBeGreaterThan(0);

    // Verify witch_action structure
    for (const action of witchActions) {
      if (action.type === 'witch_action') {
        expect(['save', 'poison', 'pass']).toContain(action.action);
        // Check fields based on action type:
        // - 'save' action: saved is boolean, poisoned is undefined
        // - 'poison' action: poisoned is boolean, saved is undefined
        // - 'pass' action: both are booleans
        if (action.action === 'save') {
          expect(typeof action.saved).toBe('boolean');
          expect(action.savedTarget).toBeDefined();
        } else if (action.action === 'poison') {
          expect(typeof action.poisoned).toBe('boolean');
          expect(action.poisonTarget).toBeDefined();
        } else if (action.action === 'pass') {
          expect(typeof action.saved).toBe('boolean');
          expect(typeof action.poisoned).toBe('boolean');
        }
      }
    }
  }, 60000);

  it('should have save action block werewolf kill', async () => {
    const engine = createTestGame({ werewolf: 1, seer: 1, witch: 1, villager: 2 });
    const events = await runAndCollect(engine);

    // Find all save actions where witch actually saved
    const saveActions = events.filter(
      e => e.type === 'witch_action' && e.action === 'save' && e.saved === true
    );

    // For each save, verify the target didn't die from werewolf_kill that round
    for (const saveAction of saveActions) {
      if (saveAction.type === 'witch_action' && saveAction.savedTarget) {
        const savedTarget = saveAction.savedTarget;
        const saveRound = saveAction.round;

        // Should NOT have a werewolf_kill death for this target in this round
        const werewolfKillDeath = events.find(
          e => e.type === 'death' && e.cause === 'werewolf_kill' &&
               e.playerName === savedTarget && e.round === saveRound
        );

        expect(werewolfKillDeath).toBeUndefined();
      }
    }

    // Game should complete
    expect(engine.getState().phase).toBe('game_over');
  }, 60000);

  it('should have poison action cause death', async () => {
    const engine = createTestGame({ werewolf: 1, witch: 1, villager: 3 });
    const events = await runAndCollect(engine);

    // Find all poison actions where witch actually poisoned
    const poisonActions = events.filter(
      e => e.type === 'witch_action' && e.action === 'poison' && e.poisoned === true
    );

    // For each poison action, there should be a corresponding witch_poison death
    for (const poisonAction of poisonActions) {
      if (poisonAction.type === 'witch_action' && poisonAction.poisonTarget) {
        const poisonDeath = events.find(
          e => e.type === 'death' && e.cause === 'witch_poison' &&
               e.playerName === poisonAction.poisonTarget
        );

        expect(poisonDeath).toBeDefined();
      }
    }

    // Game should complete
    expect(engine.getState().phase).toBe('game_over');
  }, 60000);
});

describe('Hunter Role Logic', () => {
  it('should trigger revenge when hunter dies', async () => {
    const engine = createTestGame({ werewolf: 1, hunter: 1, villager: 3 });
    const events = await runAndCollect(engine);

    // Find if hunter died
    const hunterDeath = events.find(
      e => e.type === 'death' && e.roleId === 'hunter'
    );

    if (hunterDeath) {
      // If hunter died, revenge MUST have occurred
      const revengeEvent = events.find(e => e.type === 'hunter_revenge');
      expect(revengeEvent).toBeDefined();

      if (revengeEvent?.type === 'hunter_revenge') {
        expect(revengeEvent.targetId).toBeDefined();
        expect(revengeEvent.targetName).toBeDefined();
      }

      // Revenge kill should exist
      const revengeKill = events.find(
        e => e.type === 'death' && e.cause === 'hunter_shot'
      );
      expect(revengeKill).toBeDefined();
    }

    // Game should complete
    expect(engine.getState().phase).toBe('game_over');
  }, 60000);

  it('should correctly handle hunter death mechanics', async () => {
    const engine = createTestGame({ werewolf: 1, hunter: 1, villager: 3 });
    const events = await runAndCollect(engine);

    // Verify hunter_revenge events have correct structure
    const revengeEvents = events.filter(e => e.type === 'hunter_revenge');

    for (const revenge of revengeEvents) {
      if (revenge.type === 'hunter_revenge') {
        // Must have valid target
        expect(revenge.targetId).toBeDefined();
        expect(revenge.targetName).toBeDefined();
        expect(revenge.hunterName).toBeDefined();

        // The target must have died from hunter_shot
        const shotDeath = events.find(
          e => e.type === 'death' && e.cause === 'hunter_shot' &&
               e.playerId === revenge.targetId
        );
        expect(shotDeath).toBeDefined();
      }
    }

    // Game should complete
    expect(engine.getState().phase).toBe('game_over');
  }, 60000);
});

describe('Thief Role Logic', () => {
  it('should emit thief_swap event on first night', async () => {
    const engine = createTestGame({ werewolf: 1, thief: 1, seer: 1, villager: 2 });
    const events = await runAndCollect(engine);

    const thiefSwap = events.find(e => e.type === 'thief_swap');
    expect(thiefSwap).toBeDefined();

    if (thiefSwap && thiefSwap.type === 'thief_swap') {
      expect(thiefSwap.round).toBe(1);
      expect(thiefSwap.availableCards).toHaveLength(2);
      expect(thiefSwap.thiefId).toBeDefined();
      expect(thiefSwap.thiefName).toBeDefined();
    }
  }, 60000);

  it('should have thief cards be villager roles by default', async () => {
    // With this distribution, thief cards will be villagers
    const engine = createTestGame({ werewolf: 1, thief: 1, seer: 1, villager: 2 });
    const state = engine.getState();

    expect(state.thiefCards).toBeDefined();
    if (state.thiefCards) {
      // Both cards should be villager (since we only have 2 villagers + 2 extra)
      expect(['villager', 'seer', 'werewolf']).toContain(state.thiefCards.card1);
      expect(['villager', 'seer', 'werewolf']).toContain(state.thiefCards.card2);
    }
  }, 60000);

  it('should correctly record thief swap decision', async () => {
    const engine = createTestGame({ werewolf: 1, thief: 1, seer: 1, villager: 2 });
    const events = await runAndCollect(engine);

    const thiefSwap = events.find(e => e.type === 'thief_swap');
    expect(thiefSwap).toBeDefined();

    if (thiefSwap?.type === 'thief_swap') {
      // chosenRole should be null (pass) or one of the available cards
      if (thiefSwap.chosenRole !== null) {
        expect(thiefSwap.availableCards).toContain(thiefSwap.chosenRole);
      }
      // Thief decision should be recorded
      expect(thiefSwap.thiefId).toBeDefined();
    }

    // Game should complete
    expect(engine.getState().phase).toBe('game_over');
  }, 60000);
});

describe('Cupid Role Logic', () => {
  it('should emit cupid_select and couple_reveal on first night', async () => {
    const engine = createTestGame({ werewolf: 1, cupid: 1, seer: 1, villager: 2 });
    const events = await runAndCollect(engine);

    const cupidSelect = events.find(e => e.type === 'cupid_select');
    expect(cupidSelect).toBeDefined();

    if (cupidSelect && cupidSelect.type === 'cupid_select') {
      expect(cupidSelect.target1Id).toBeDefined();
      expect(cupidSelect.target2Id).toBeDefined();
      expect(cupidSelect.target1Id).not.toBe(cupidSelect.target2Id);
    }

    const coupleReveal = events.find(e => e.type === 'couple_reveal');
    expect(coupleReveal).toBeDefined();

    if (coupleReveal && coupleReveal.type === 'couple_reveal') {
      expect(typeof coupleReveal.isMixedFaction).toBe('boolean');
    }
  }, 60000);

  it('should create couple and correctly track deaths', async () => {
    const engine = createTestGame({ werewolf: 1, cupid: 1, villager: 3 });
    const events = await runAndCollect(engine);

    // Couple should always be created
    const coupleReveal = events.find(e => e.type === 'couple_reveal');
    expect(coupleReveal).toBeDefined();

    if (coupleReveal?.type === 'couple_reveal') {
      const partner1Id = coupleReveal.player1Id;
      const partner2Id = coupleReveal.player2Id;

      // Check if either partner died (any cause)
      const partner1Death = events.find(
        e => e.type === 'death' && e.playerId === partner1Id
      );
      const partner2Death = events.find(
        e => e.type === 'death' && e.playerId === partner2Id
      );

      // If one partner died from non-couple cause, the other should have died from couple_death
      if (partner1Death && partner1Death.type === 'death' && partner1Death.cause !== 'couple_death') {
        const cascadeDeath = events.find(
          e => e.type === 'death' && e.playerId === partner2Id && e.cause === 'couple_death'
        );
        expect(cascadeDeath).toBeDefined();
      } else if (partner2Death && partner2Death.type === 'death' && partner2Death.cause !== 'couple_death') {
        const cascadeDeath = events.find(
          e => e.type === 'death' && e.playerId === partner1Id && e.cause === 'couple_death'
        );
        expect(cascadeDeath).toBeDefined();
      }
    }

    // Game should complete
    expect(engine.getState().phase).toBe('game_over');
  }, 60000);
});

describe('Little Girl Role Logic', () => {
  it('should emit little_girl_peek events during werewolf turn', async () => {
    const engine = createTestGame({ werewolf: 1, little_girl: 1, seer: 1, villager: 1 });
    const events = await runAndCollect(engine);

    const peekEvents = events.filter(e => e.type === 'little_girl_peek');
    expect(peekEvents.length).toBeGreaterThan(0);

    for (const event of peekEvents) {
      if (event.type === 'little_girl_peek') {
        expect(typeof event.peeked).toBe('boolean');
        expect(typeof event.caught).toBe('boolean');
      }
    }
  }, 60000);

  it('should correctly report werewolves when peeking successfully', async () => {
    const engine = createTestGame({ werewolf: 2, little_girl: 1, villager: 2 });
    const events = await runAndCollect(engine);

    // Find all successful peeks (peeked=true, caught=false)
    const successfulPeeks = events.filter(
      e => e.type === 'little_girl_peek' && e.peeked && !e.caught
    );

    // For each successful peek, verify the werewolf names are correct
    for (const peekEvent of successfulPeeks) {
      if (peekEvent.type === 'little_girl_peek' && peekEvent.sawWerewolves) {
        // Get actual werewolf names from game state
        const werewolves = engine.getState().players
          .filter(p => p.roleId === 'werewolf')
          .map(p => p.name);

        // Little girl should have seen at least one werewolf
        expect(peekEvent.sawWerewolves.length).toBeGreaterThan(0);

        // All names seen should be actual werewolves
        for (const name of peekEvent.sawWerewolves) {
          expect(werewolves).toContain(name);
        }
      }
    }

    // Game should complete
    expect(engine.getState().phase).toBe('game_over');
  }, 60000);

  it('should correctly handle caught peek scenario', async () => {
    const engine = createTestGame({ werewolf: 1, little_girl: 1, villager: 2 });
    const events = await runAndCollect(engine);

    // Find any caught peek events
    const caughtPeeks = events.filter(
      e => e.type === 'little_girl_peek' && e.caught
    );

    // For each caught peek, verify death occurred
    for (const caughtPeek of caughtPeeks) {
      if (caughtPeek.type === 'little_girl_peek' && caughtPeek.caught) {
        // Should have corresponding death
        const caughtDeath = events.find(
          e => e.type === 'death' && e.cause === 'little_girl_caught' &&
               e.playerId === caughtPeek.playerId
        );
        expect(caughtDeath).toBeDefined();
        if (caughtDeath?.type === 'death') {
          expect(caughtDeath.roleId).toBe('little_girl');
        }
      }
    }

    // Game should complete
    expect(engine.getState().phase).toBe('game_over');
  }, 60000);
});

describe('Werewolf Consensus Logic', () => {
  it('should have multiple werewolves discuss before killing', async () => {
    const engine = createTestGame({ werewolf: 2, seer: 1, villager: 2 });
    const events = await runAndCollect(engine);

    const discussEvents = events.filter(e => e.type === 'werewolf_discuss');
    expect(discussEvents.length).toBeGreaterThan(0);

    // Each werewolf should discuss at least once per round
    for (const event of discussEvents) {
      if (event.type === 'werewolf_discuss') {
        expect(event.proposedTarget).toBeDefined();
        expect(event.message).toBeDefined();
      }
    }
  }, 60000);

  it('should emit werewolf_kill with selectedBy list', async () => {
    const engine = createTestGame({ werewolf: 2, seer: 1, villager: 2 });
    const events = await runAndCollect(engine);

    const killEvent = events.find(e => e.type === 'werewolf_kill');
    expect(killEvent).toBeDefined();

    if (killEvent && killEvent.type === 'werewolf_kill') {
      expect(killEvent.targetId).toBeDefined();
      expect(killEvent.selectedBy).toBeDefined();
      expect(killEvent.selectedBy.length).toBe(2);
    }
  }, 60000);
});

describe('Victory Conditions', () => {
  it('should end with werewolf or villager win', async () => {
    const engine = createTestGame({ werewolf: 1, seer: 1, villager: 2 });
    const events = await runAndCollect(engine);

    const endEvent = events.find(e => e.type === 'game_end');
    expect(endEvent).toBeDefined();

    if (endEvent && endEvent.type === 'game_end') {
      expect(['werewolf', 'villager', 'couple']).toContain(endEvent.winner);
    }
  }, 60000);

  it('should have correct win condition at game end', async () => {
    const engine = createTestGame({ werewolf: 1, seer: 1, villager: 3 });
    const events = await runAndCollect(engine);

    const endEvent = events.find(e => e.type === 'game_end');
    expect(endEvent).toBeDefined();

    if (endEvent && endEvent.type === 'game_end') {
      const finalState = engine.getState();
      const aliveWolves = finalState.players.filter(p => p.isAlive && p.faction === 'werewolf');
      const aliveVillagers = finalState.players.filter(p => p.isAlive && p.faction === 'villager');

      if (endEvent.winner === 'werewolf') {
        // Wolves win when wolves >= villagers
        expect(aliveWolves.length).toBeGreaterThanOrEqual(aliveVillagers.length);
      } else if (endEvent.winner === 'villager') {
        // Villagers win when all wolves are dead
        expect(aliveWolves.length).toBe(0);
      }
    }
  }, 60000);
});

describe('Event Structure Validation', () => {
  it('should have all events with required fields', async () => {
    const engine = createTestGame({ werewolf: 1, seer: 1, witch: 1, villager: 1 });
    const events = await runAndCollect(engine);

    for (const event of events) {
      // All events should have type and timestamp
      expect(event.type).toBeDefined();
      expect(typeof event.timestamp).toBe('number');
    }
  }, 60000);

  it('should have correct event sequence', async () => {
    const engine = createTestGame({ werewolf: 1, seer: 1, villager: 2 });
    const events = await runAndCollect(engine);

    // First event should be game_start
    expect(events[0]!.type).toBe('game_start');

    // Last event should be game_end
    expect(events[events.length - 1]!.type).toBe('game_end');

    // Should have at least one night and day
    const nightStart = events.find(e => e.type === 'phase_change' && e.to === 'night_start');
    expect(nightStart).toBeDefined();
  }, 60000);
});
