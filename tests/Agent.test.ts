/**
 * Tests for Agent - Player-LLM interaction
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Agent, createAgent } from '../src/agents/Agent.js';
import type {
  AgentConfig,
  Player,
  DecisionRequest,
  GameEvent,
  DiscussionEvent,
  VoteEvent,
} from '../src/types/index.js';

// Mock console.error to suppress retry messages in tests
const mockConsoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

describe('Agent', () => {
  let config: AgentConfig;
  let player: Player;

  beforeEach(() => {
    mockConsoleError.mockClear();

    config = {
      playerId: 'p1',
      playerName: 'Alice',
      roleId: 'seer',
      faction: 'villager',
      llmConfig: {
        type: 'mock',
        model: 'mock-model',
      },
    };

    player = {
      id: 'p1',
      name: 'Alice',
      roleId: 'seer',
      faction: 'villager',
      isAlive: true,
      model: 'mock-model',
      provider: 'mock',
    };
  });

  describe('createAgent', () => {
    it('should create an agent with the provided config', () => {
      const agent = createAgent(config, 'en');
      expect(agent.playerId).toBe('p1');
      expect(agent.playerName).toBe('Alice');
      expect(agent.getPlayer().roleId).toBe('seer');
    });
  });

  describe('decide', () => {
    const allPlayers: Player[] = [
      { id: 'p1', name: 'Alice', roleId: 'seer', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
      { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: true, model: 'mock', provider: 'mock' },
      { id: 'p3', name: 'Charlie', roleId: 'villager', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
    ];

    it('should make a seer_check decision with valid target', async () => {
      const agent = createAgent(config, 'en');
      const request: DecisionRequest = {
        type: 'seer_check',
        validTargets: ['Bob', 'Charlie'],
      };

      const decision = await agent.decide(request, [], allPlayers, 1);

      expect(decision.type).toBe('seer_check');
      expect(decision.agentId).toBe('p1');
      expect(['Bob', 'Charlie']).toContain((decision as any).targetId);
      expect(decision.reasoning).toBeDefined();
    });

    it('should make a vote decision', async () => {
      const agent = createAgent(config, 'en');
      const request: DecisionRequest = {
        type: 'vote',
        validTargets: ['Bob', 'Charlie'],
      };

      const decision = await agent.decide(request, [], allPlayers, 1);

      expect(decision.type).toBe('vote');
      expect(decision.agentId).toBe('p1');
    });

    it('should make a discussion decision', async () => {
      const agent = createAgent(config, 'en');
      const request: DecisionRequest = {
        type: 'discussion',
        validTargets: [],
      };

      const decision = await agent.decide(request, [], allPlayers, 1);

      expect(decision.type).toBe('discussion');
      expect(decision.agentId).toBe('p1');
      expect((decision as any).message).toBeDefined();
    });

    it('should filter events based on visibility', async () => {
      // Werewolf agent should see werewolf events
      const werewolfConfig: AgentConfig = {
        playerId: 'p2',
        playerName: 'Bob',
        roleId: 'werewolf',
        faction: 'werewolf',
        llmConfig: { type: 'mock', model: 'mock-model' },
      };

      const agent = createAgent(werewolfConfig, 'en');

      // Create a werewolf kill event (visible to werewolves)
      const events: GameEvent[] = [
        {
          id: 'e1',
          type: 'werewolf_kill',
          round: 1,
          timestamp: Date.now(),
          targetId: 'p3',
          targetName: 'Charlie',
          consensusHistory: [],
        } as any,
      ];

      const request: DecisionRequest = {
        type: 'discussion',
        validTargets: [],
      };

      const decision = await agent.decide(request, events, allPlayers, 2);
      expect(decision.type).toBe('discussion');
    });

    it('should include context in prompts when provided', async () => {
      const agent = createAgent(config, 'en');
      const request: DecisionRequest = {
        type: 'seer_check',
        validTargets: ['Bob', 'Charlie'],
        context: { previousCheck: 'Bob was a werewolf' },
      };

      const decision = await agent.decide(request, [], allPlayers, 2);

      expect(decision.type).toBe('seer_check');
    });
  });

  describe('werewolf decisions', () => {
    let werewolfConfig: AgentConfig;

    beforeEach(() => {
      werewolfConfig = {
        playerId: 'p2',
        playerName: 'Bob',
        roleId: 'werewolf',
        faction: 'werewolf',
        llmConfig: { type: 'mock', model: 'mock-model' },
      };
    });

    const allPlayers: Player[] = [
      { id: 'p1', name: 'Alice', roleId: 'seer', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
      { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: true, model: 'mock', provider: 'mock' },
      { id: 'p3', name: 'Charlie', roleId: 'villager', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
    ];

    it('should make werewolf_target decision', async () => {
      const agent = createAgent(werewolfConfig, 'en');
      const request: DecisionRequest = {
        type: 'werewolf_target',
        validTargets: ['Alice', 'Charlie'],
      };

      const decision = await agent.decide(request, [], allPlayers, 1);

      expect(decision.type).toBe('werewolf_target');
      expect(['Alice', 'Charlie']).toContain((decision as any).targetId);
    });
  });

  describe('witch decisions', () => {
    let witchConfig: AgentConfig;

    beforeEach(() => {
      witchConfig = {
        playerId: 'p4',
        playerName: 'Diana',
        roleId: 'witch',
        faction: 'villager',
        llmConfig: { type: 'mock', model: 'mock-model' },
      };
    });

    const allPlayers: Player[] = [
      { id: 'p1', name: 'Alice', roleId: 'seer', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
      { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: true, model: 'mock', provider: 'mock' },
      { id: 'p3', name: 'Charlie', roleId: 'villager', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
      { id: 'p4', name: 'Diana', roleId: 'witch', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
    ];

    it('should make witch_save decision', async () => {
      const agent = createAgent(witchConfig, 'en');
      const request: DecisionRequest = {
        type: 'witch_save',
        validTargets: ['Alice'],
        context: { victim: 'Alice' },
      };

      const decision = await agent.decide(request, [], allPlayers, 1);

      expect(decision.type).toBe('witch_save');
      expect(typeof (decision as any).save).toBe('boolean');
    });

    it('should make witch_poison decision', async () => {
      const agent = createAgent(witchConfig, 'en');
      const request: DecisionRequest = {
        type: 'witch_poison',
        validTargets: ['Alice', 'Bob', 'Charlie'],
      };

      const decision = await agent.decide(request, [], allPlayers, 1);

      expect(decision.type).toBe('witch_poison');
    });
  });

  describe('hunter decisions', () => {
    let hunterConfig: AgentConfig;

    beforeEach(() => {
      hunterConfig = {
        playerId: 'p5',
        playerName: 'Eve',
        roleId: 'hunter',
        faction: 'villager',
        llmConfig: { type: 'mock', model: 'mock-model' },
      };
    });

    const allPlayers: Player[] = [
      { id: 'p1', name: 'Alice', roleId: 'seer', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
      { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: true, model: 'mock', provider: 'mock' },
      { id: 'p5', name: 'Eve', roleId: 'hunter', faction: 'villager', isAlive: false, model: 'mock', provider: 'mock' },
    ];

    it('should make hunter_revenge decision', async () => {
      const agent = createAgent(hunterConfig, 'en');
      const request: DecisionRequest = {
        type: 'hunter_revenge',
        validTargets: ['Alice', 'Bob'],
      };

      const decision = await agent.decide(request, [], allPlayers, 1);

      expect(decision.type).toBe('hunter_revenge');
      expect(['Alice', 'Bob']).toContain((decision as any).targetId);
    });
  });

  describe('new role decisions', () => {
    const allPlayers: Player[] = [
      { id: 'p1', name: 'Alice', roleId: 'cupid', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
      { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: true, model: 'mock', provider: 'mock' },
      { id: 'p3', name: 'Charlie', roleId: 'villager', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
      { id: 'p4', name: 'Diana', roleId: 'thief', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
      { id: 'p5', name: 'Eve', roleId: 'little_girl', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
    ];

    it('should make cupid_select decision', async () => {
      const cupidConfig: AgentConfig = {
        playerId: 'p1',
        playerName: 'Alice',
        roleId: 'cupid',
        faction: 'villager',
        llmConfig: { type: 'mock', model: 'mock-model' },
      };

      const agent = createAgent(cupidConfig, 'en');
      const request: DecisionRequest = {
        type: 'cupid_select',
        validTargets: ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve'],
      };

      const decision = await agent.decide(request, [], allPlayers, 1);

      expect(decision.type).toBe('cupid_select');
      expect((decision as any).target1Id).toBeDefined();
      expect((decision as any).target2Id).toBeDefined();
    });

    it('should make thief_swap decision', async () => {
      const thiefConfig: AgentConfig = {
        playerId: 'p4',
        playerName: 'Diana',
        roleId: 'thief',
        faction: 'villager',
        llmConfig: { type: 'mock', model: 'mock-model' },
      };

      const agent = createAgent(thiefConfig, 'en');
      const request: DecisionRequest = {
        type: 'thief_swap',
        validTargets: [],
        context: { card1: 'villager', card2: 'seer' },
      };

      const decision = await agent.decide(request, [], allPlayers, 1);

      expect(decision.type).toBe('thief_swap');
      expect(['card1', 'card2', 'pass']).toContain((decision as any).chosenCard);
    });

    it('should make little_girl_peek decision', async () => {
      const littleGirlConfig: AgentConfig = {
        playerId: 'p5',
        playerName: 'Eve',
        roleId: 'little_girl',
        faction: 'villager',
        llmConfig: { type: 'mock', model: 'mock-model' },
      };

      const agent = createAgent(littleGirlConfig, 'en');
      const request: DecisionRequest = {
        type: 'little_girl_peek',
        validTargets: [],
      };

      const decision = await agent.decide(request, [], allPlayers, 1);

      expect(decision.type).toBe('little_girl_peek');
      expect(typeof (decision as any).peek).toBe('boolean');
    });
  });

  describe('updatePlayer', () => {
    it('should update the agent player state', () => {
      const agent = createAgent(config, 'en');

      const updatedPlayer: Player = {
        ...player,
        isAlive: false,
      };

      agent.updatePlayer(updatedPlayer);

      expect(agent.getPlayer().isAlive).toBe(false);
    });
  });

  describe('getMemory', () => {
    it('should return the memory manager', () => {
      const agent = createAgent(config, 'en');
      const memory = agent.getMemory();

      expect(memory).toBeDefined();
      expect(typeof memory.buildMemory).toBe('function');
      expect(typeof memory.getSuspicion).toBe('function');
      expect(typeof memory.updateSuspicion).toBe('function');
    });
  });

  describe('reset', () => {
    it('should reset agent memory and suspicions', () => {
      const agent = createAgent(config, 'en');
      const memory = agent.getMemory();

      // Add suspicion data
      memory.updateSuspicion('p2', 0.7);

      expect(memory.getSuspicion('p2')).toBe(0.7);

      agent.reset();

      expect(memory.getSuspicion('p2')).toBe(0);
    });
  });

  describe('locale support', () => {
    it('should work with zh-TW locale', async () => {
      const agent = createAgent(config, 'zh-TW');
      const request: DecisionRequest = {
        type: 'vote',
        validTargets: ['Bob', 'Charlie'],
      };

      const allPlayers: Player[] = [
        { id: 'p1', name: 'Alice', roleId: 'seer', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
        { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: true, model: 'mock', provider: 'mock' },
        { id: 'p3', name: 'Charlie', roleId: 'villager', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
      ];

      const decision = await agent.decide(request, [], allPlayers, 1);

      expect(decision.type).toBe('vote');
    });
  });

  describe('with game events', () => {
    const allPlayers: Player[] = [
      { id: 'p1', name: 'Alice', roleId: 'seer', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
      { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: true, model: 'mock', provider: 'mock' },
      { id: 'p3', name: 'Charlie', roleId: 'villager', faction: 'villager', isAlive: true, model: 'mock', provider: 'mock' },
    ];

    it('should incorporate discussion events into context', async () => {
      const agent = createAgent(config, 'en');

      const events: GameEvent[] = [
        {
          id: 'e1',
          type: 'discussion',
          round: 1,
          timestamp: Date.now(),
          playerId: 'p2',
          playerName: 'Bob',
          message: 'I think Charlie is suspicious',
          reasoning: 'deflecting',
        } as DiscussionEvent,
      ];

      const request: DecisionRequest = {
        type: 'vote',
        validTargets: ['Bob', 'Charlie'],
      };

      const decision = await agent.decide(request, events, allPlayers, 1);

      expect(decision.type).toBe('vote');
    });

    it('should incorporate vote events into context', async () => {
      const agent = createAgent(config, 'en');

      const events: GameEvent[] = [
        {
          id: 'e1',
          type: 'vote',
          round: 1,
          timestamp: Date.now(),
          playerId: 'p2',
          playerName: 'Bob',
          targetId: 'p3',
          targetName: 'Charlie',
          reasoning: 'suspicion',
        } as VoteEvent,
      ];

      const request: DecisionRequest = {
        type: 'discussion',
        validTargets: [],
      };

      const decision = await agent.decide(request, events, allPlayers, 1);

      expect(decision.type).toBe('discussion');
    });
  });
});
