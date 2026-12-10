/**
 * GameEngine - Main game loop orchestrator
 */

import type {
  GameConfig,
  GameState,
  GameEvent,
  Player,
  RoleId,
  Locale,
  Faction,
  LLMProviderConfig,
  DecisionRequest,
  TargetDecision,
  WitchSaveDecision,
  WitchPoisonDecision,
  DiscussionDecision,
  ListenDecision,
  WerewolfDiscussDecision,
  PlayerSummary,
  ModelAssignmentConfig,
  PersonaAssignmentConfig,
  Persona,
  ModelStats,
  StreamCallback,
  AgentDebugCallback,
  AgentErrorCallback,
  // New decision types
  CupidSelectDecision,
  ThiefSwapDecision,
  LittleGirlPeekDecision,
} from '../types/index.js';
import { ROLE_FACTIONS } from '../types/index.js';
import { resolveModelAssignment, type PlayerAssignmentInfo } from '../ModelAssignment.js';
import { getI18n, type I18nStrings } from '../i18n/index.js';
import { GameStateManager, createInitialState } from './GameState.js';
import { PhaseManager, createPhaseManager } from './PhaseManager.js';
import { VictoryChecker, createVictoryChecker } from './VictoryChecker.js';
import { ActionResolver, createActionResolver, type NightActionContext } from './ActionResolver.js';
import { WerewolfConsensus, createWerewolfConsensus } from './WerewolfConsensus.js';
import { EventLog, createEventLog } from '../events/EventLog.js';
import { Agent, createAgent } from '../agents/Agent.js';

/**
 * Process items in batches to avoid overwhelming the LLM API
 * @param items Items to process
 * @param batchSize Maximum concurrent requests
 * @param processor Function to process each item
 * @returns Array of results
 */
async function processBatched<T, R>(
  items: T[],
  batchSize: number,
  processor: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    const batchResults = await Promise.all(batch.map(processor));
    results.push(...batchResults);
  }
  return results;
}

/**
 * Game engine options
 */
export interface GameEngineOptions {
  readonly config: GameConfig;
  readonly playerNames: readonly string[];
  readonly signal?: AbortSignal;
  /** Direct per-player LLM configs (use either this or modelAssignment) */
  readonly llmConfigs?: Record<string, LLMProviderConfig>;
  /** Model assignment strategy (use either this or llmConfigs) */
  readonly modelAssignment?: ModelAssignmentConfig;
  /** Persona assignment strategy for agent personalities */
  readonly personaAssignment?: PersonaAssignmentConfig;
  /** Optional callback for streaming LLM output */
  readonly onStream?: StreamCallback;
  /**
   * Maximum concurrent LLM requests for listener processing during discussion.
   * Default: 2 (conservative for local LLMs like Ollama which can be overwhelmed).
   * Increase for cloud APIs with higher rate limits.
   */
  readonly listenerBatchSize?: number;
  /** Optional callback for agent debug information (replaces DEBUG_PROMPTS env var) */
  readonly onDebug?: AgentDebugCallback;
  /** Optional callback for agent errors (replaces console.error) */
  readonly onError?: AgentErrorCallback;
  /**
   * Timeout for LLM decisions in milliseconds.
   * If an agent takes longer than this, the decision will fail.
   * Default: no timeout (waits indefinitely).
   */
  readonly decisionTimeoutMs?: number;
}

/**
 * Main game engine that orchestrates the game loop
 */
export class GameEngine {
  private readonly locale: Locale;
  private readonly signal: AbortSignal | undefined;
  private readonly i18n: I18nStrings;
  private readonly discussionRounds: number;
  /**
   * Max concurrent LLM requests for listener processing.
   * Low default (2) avoids overwhelming local LLMs like Ollama.
   */
  private readonly listenerBatchSize: number;

  private state: GameStateManager;
  private readonly phaseManager: PhaseManager;
  private readonly victoryChecker: VictoryChecker;
  private readonly actionResolver: ActionResolver;
  private readonly werewolfConsensus: WerewolfConsensus;
  private readonly eventLog: EventLog;
  private readonly agents: Map<string, Agent>;

  // Night action tracking
  private nightContext: NightActionContext | null = null;

  // Voting result - stored between voting and day_resolve phases
  private voteResult: { eliminated: Player | null; isTie: boolean } | null = null;

  constructor(options: GameEngineOptions) {
    const { config, playerNames, llmConfigs, modelAssignment, personaAssignment, onStream, listenerBatchSize, onDebug, onError, decisionTimeoutMs } = options;

    this.locale = config.locale;
    this.signal = options.signal;
    this.i18n = getI18n(config.locale);
    this.discussionRounds = config.discussionRounds;
    this.listenerBatchSize = listenerBatchSize ?? 2;

    // Initialize managers
    this.phaseManager = createPhaseManager();
    this.victoryChecker = createVictoryChecker();
    this.actionResolver = createActionResolver();
    this.werewolfConsensus = createWerewolfConsensus();
    this.eventLog = createEventLog();
    this.agents = new Map();

    // Create players with assigned roles (without model info initially)
    // Also get thief cards if thief is in the game
    const { players: basePlayers, thiefCards } = this.assignRoles(playerNames, config.roleDistribution);

    // Resolve LLM configs for each player
    let resolvedLlmConfigs: Record<string, LLMProviderConfig>;
    if (modelAssignment) {
      // Use model assignment strategy
      const assignmentInfo: PlayerAssignmentInfo[] = basePlayers.map(p => ({
        id: p.id,
        name: p.name,
        roleId: p.roleId,
      }));
      resolvedLlmConfigs = resolveModelAssignment(modelAssignment, assignmentInfo);
    } else if (llmConfigs) {
      // Use direct llmConfigs (with fallback to 'default' key)
      resolvedLlmConfigs = {};
      for (const player of basePlayers) {
        const cfg = llmConfigs[player.id] ?? llmConfigs[player.name] ?? llmConfigs['default'];
        if (!cfg) {
          throw new Error(`No LLM config for player ${player.id} (${player.name})`);
        }
        resolvedLlmConfigs[player.id] = cfg;
      }
    } else {
      throw new Error('Either llmConfigs or modelAssignment must be provided');
    }

    // Resolve personas for each player
    const resolvedPersonas = this.resolvePersonaAssignment(personaAssignment, basePlayers);

    // Update players with model info and personas
    const players = basePlayers.map(p => {
      const cfg = resolvedLlmConfigs[p.id]!;
      const persona = resolvedPersonas.get(p.id);
      return {
        ...p,
        model: cfg.model,
        provider: cfg.type,
        ...(persona ? { persona } : {}),
      };
    });

    // Initialize state with thief cards if applicable
    this.state = createInitialState(players, thiefCards ?? undefined);

    // Create agents for each player
    for (const player of players) {
      const llmConfig = resolvedLlmConfigs[player.id]!;

      const agent = createAgent({
        playerId: player.id,
        playerName: player.name,
        roleId: player.roleId,
        faction: player.faction,
        llmConfig,
        ...(this.signal ? { signal: this.signal } : {}),
        ...(onStream ? { onStream } : {}),
        ...(player.persona ? { persona: player.persona } : {}),
        ...(onDebug ? { onDebug } : {}),
        ...(onError ? { onError } : {}),
        ...(decisionTimeoutMs ? { decisionTimeoutMs } : {}),
      }, this.locale);

      this.agents.set(player.id, agent);
    }
  }

  /**
   * Resolve persona assignment for all players
   */
  private resolvePersonaAssignment(
    assignment: PersonaAssignmentConfig | undefined,
    players: readonly Player[]
  ): Map<string, Persona> {
    const result = new Map<string, Persona>();

    if (!assignment || assignment.type === 'none') {
      return result;
    }

    switch (assignment.type) {
      case 'random': {
        const pool = [...assignment.pool];
        for (const player of players) {
          if (pool.length === 0) break;
          const idx = Math.floor(Math.random() * pool.length);
          result.set(player.id, pool[idx]!);
          pool.splice(idx, 1);  // Remove to avoid duplicates if pool smaller than players
        }
        break;
      }

      case 'round-robin': {
        const pool = assignment.pool;
        for (let i = 0; i < players.length; i++) {
          const persona = pool[i % pool.length];
          if (persona) {
            result.set(players[i]!.id, persona);
          }
        }
        break;
      }

      case 'by-name': {
        for (const player of players) {
          const persona = assignment.assignments[player.name];
          if (persona) {
            result.set(player.id, persona);
          } else if (assignment.pool && assignment.pool.length > 0) {
            // Fallback to random from pool
            const idx = Math.floor(Math.random() * assignment.pool.length);
            result.set(player.id, assignment.pool[idx]!);
          }
        }
        break;
      }
    }

    return result;
  }

  /**
   * Get current game state
   */
  getState(): GameState {
    return this.state.getState();
  }

  /**
   * Get all events
   */
  getEvents(): readonly GameEvent[] {
    return this.eventLog.getAll();
  }

  /**
   * Subscribe to game events
   */
  subscribe(listener: (event: GameEvent) => void): () => void {
    return this.eventLog.subscribe(listener);
  }

  /**
   * Start the game
   */
  async start(): Promise<void> {
    const players = this.state.getPlayers();
    const roleDistribution: Record<RoleId, number> = {
      werewolf: 0, villager: 0, seer: 0, witch: 0, hunter: 0,
      cupid: 0, thief: 0, little_girl: 0,
    };
    for (const p of players) {
      roleDistribution[p.roleId]++;
    }

    // Emit game start event
    this.emitEvent({
      type: 'game_start',
      timestamp: Date.now(),
      round: 0,
      playerCount: players.length,
      roleDistribution,
      playerNames: players.map(p => p.name),
    });

    // Transition to first night
    await this.transitionTo('night_start');
  }

  /**
   * Run the main game loop
   */
  async run(): Promise<Faction> {
    this.signal?.throwIfAborted();
    await this.start();

    while (!this.phaseManager.isGameOver(this.state)) {
      this.signal?.throwIfAborted();
      await this.processCurrentPhase();
    }

    this.signal?.throwIfAborted();
    return this.state.getWinner()!;
  }

  /**
   * Process the current game phase
   */
  private async processCurrentPhase(): Promise<void> {
    const phase = this.state.getPhase();

    switch (phase) {
      // Pre-game phases
      case 'sheriff_election':
        await this.processSheriffElection();
        break;
      case 'sheriff_speeches':
        await this.processSheriffSpeeches();
        break;
      case 'sheriff_voting':
        await this.processSheriffVoting();
        break;

      // Night phases
      case 'night_start':
        await this.processNightStart();
        break;
      case 'thief_turn':
        await this.processThiefTurn();
        break;
      case 'cupid_turn':
        await this.processCupidTurn();
        break;
      case 'couple_reveal':
        await this.processCoupleReveal();
        break;
      case 'seer_turn':
        await this.processSeerTurn();
        break;
      case 'werewolf_turn':
        await this.processWerewolfTurn();
        break;
      case 'witch_turn':
        await this.processWitchTurn();
        break;
      case 'night_resolve':
        await this.processNightResolve();
        break;

      // Day phases
      case 'day_start':
        await this.processDayStart();
        break;
      case 'discussion':
        await this.processDiscussion();
        break;
      case 'voting':
        await this.processVoting();
        break;
      case 'day_resolve':
        await this.processDayResolve();
        break;
      case 'hunter_revenge':
        await this.processHunterRevenge();
        break;
      case 'game_over':
        // Game is over, do nothing
        break;
      default:
        throw new Error(`Unhandled phase: ${phase}`);
    }
  }

  // ===== Phase Processors =====

  private async processNightStart(): Promise<void> {
    // Reset night context
    this.nightContext = {
      werewolfTarget: null,
      seerTarget: null,
      witchSaved: false,
      witchPoisonTarget: null,
      littleGirlPeeked: false,
      littleGirlCaught: false,
    };
    this.werewolfConsensus.clear();

    const round = this.state.getRound();

    // Round 1: Special roles act first (Thief → Cupid → Seer → Werewolf → Witch)
    if (round === 1) {
      // Check if Thief is in the game
      const thief = this.state.getAlivePlayers().find(p => p.roleId === 'thief');
      if (thief && this.state.getThiefCards()) {
        await this.transitionTo('thief_turn');
        return;
      }

      // Check if Cupid is in the game and hasn't created couple yet
      const cupid = this.state.getAlivePlayers().find(p => p.roleId === 'cupid');
      if (cupid && !this.state.getCouple()) {
        await this.transitionTo('cupid_turn');
        return;
      }
    }

    // Regular night order: Seer → Werewolf → Witch
    await this.transitionTo('seer_turn');
  }

  private async processWerewolfTurn(): Promise<void> {
    const werewolves = this.state.getAlivePlayers()
      .filter(p => p.roleId === 'werewolf');

    if (werewolves.length === 0) {
      await this.transitionTo('witch_turn');
      return;
    }

    // Process Little Girl peek (happens simultaneously with werewolf turn)
    await this.processLittleGirlPeek(werewolves);

    // Get valid targets (alive non-werewolves)
    const validTargets = this.state.getAlivePlayers()
      .filter(p => p.faction !== 'werewolf')
      .map(p => p.name);

    // Single werewolf: no discussion needed
    if (werewolves.length === 1) {
      await this.processSingleWerewolfTarget(werewolves[0]!, validTargets);
    } else {
      // Multiple werewolves: discussion phase
      await this.processWerewolfDiscussion(werewolves, validTargets);
    }

    await this.transitionTo('witch_turn');
  }

  /**
   * Single werewolf directly chooses target (no discussion)
   */
  private async processSingleWerewolfTarget(wolf: Player, validTargets: readonly string[]): Promise<void> {
    const agent = this.agents.get(wolf.id);
    if (!agent) return;

    const request: DecisionRequest = {
      type: 'werewolf_target',
      validTargets,
    };

    this.emitEvent({
      type: 'system',
      timestamp: Date.now(),
      round: this.state.getRound(),
      message: `${wolf.name} (${this.i18n.roles.werewolf.name}) ${this.i18n.ui.thinking}`,
    });

    const decision = await agent.decide(
      request,
      this.eventLog.getAll(),
      this.state.getPlayers(),
      this.state.getRound()
    ) as TargetDecision;

    if (decision.targetId) {
      const targetId = this.resolvePlayerIdByName(decision.targetId);
      if (targetId) {
        this.nightContext!.werewolfTarget = targetId;
        this.state = this.state.setPendingWerewolfTarget(targetId);

        const target = this.state.getPlayer(targetId);
        if (target) {
          this.emitEvent({
            type: 'werewolf_kill',
            timestamp: Date.now(),
            round: this.state.getRound(),
            werewolfId: wolf.id,
            werewolfName: wolf.name,
            targetId: target.id,
            targetName: target.name,
            selectedBy: [wolf.id],
            reasoning: decision.reasoning,
          });
        }
      }
    }
  }

  /**
   * Multiple werewolves discuss and reach consensus
   */
  private async processWerewolfDiscussion(werewolves: readonly Player[], validTargets: readonly string[]): Promise<void> {
    const MAX_DISCUSSION_ROUNDS = 2;
    const discussionMessages: string[] = [];

    // Discussion rounds
    for (let round = 0; round < MAX_DISCUSSION_ROUNDS; round++) {
      for (const wolf of werewolves) {
        const agent = this.agents.get(wolf.id);
        if (!agent) continue;

        const request: DecisionRequest = {
          type: 'werewolf_discuss',
          validTargets,
          context: {
            previousMessages: [...discussionMessages],
          },
        };

        this.emitEvent({
          type: 'system',
          timestamp: Date.now(),
          round: this.state.getRound(),
          message: `${wolf.name} (${this.i18n.roles.werewolf.name}) ${this.i18n.ui.werewolfDiscussing}`,
        });

        const decision = await agent.decide(
          request,
          this.eventLog.getAll(),
          this.state.getPlayers(),
          this.state.getRound()
        ) as WerewolfDiscussDecision;

        // Emit werewolf discuss event (visible to wolves and God view)
        this.emitEvent({
          type: 'werewolf_discuss',
          timestamp: Date.now(),
          round: this.state.getRound(),
          werewolfId: wolf.id,
          werewolfName: wolf.name,
          proposedTarget: decision.proposedTarget,
          message: decision.message,
        });

        // Format message for other wolves to see in subsequent prompts
        const formattedMessage = this.i18n.ui.werewolfSaid(
          wolf.name,
          decision.proposedTarget,
          decision.message
        );
        discussionMessages.push(formattedMessage);

        // Add to consensus tracking
        this.werewolfConsensus.addDecision(wolf.id, {
          agentId: wolf.id,
          type: 'werewolf_target',
          targetId: decision.proposedTarget,
          reasoning: decision.message,
        });
      }

      // Check if all wolves agree after this round
      const consensus = this.werewolfConsensus.resolve(werewolves);
      if (consensus.hasConsensus) {
        break; // Early exit if unanimous
      }
    }

    // Final consensus resolution
    const finalConsensus = this.werewolfConsensus.resolve(werewolves);
    const targetId = finalConsensus.targetId
      ? this.resolvePlayerIdByName(finalConsensus.targetId)
      : null;

    if (targetId) {
      this.nightContext!.werewolfTarget = targetId;
      this.state = this.state.setPendingWerewolfTarget(targetId);

      const target = this.state.getPlayer(targetId);
      if (target) {
        const primaryWolf = werewolves[0]!;

        this.emitEvent({
          type: 'werewolf_kill',
          timestamp: Date.now(),
          round: this.state.getRound(),
          werewolfId: primaryWolf.id,
          werewolfName: primaryWolf.name,
          targetId: target.id,
          targetName: target.name,
          selectedBy: Array.from(finalConsensus.votes.keys()),
          reasoning: finalConsensus.reasoning,
        });
      }
    }
  }

  /**
   * Process Little Girl's peek decision (happens during werewolf turn)
   */
  private async processLittleGirlPeek(werewolves: readonly Player[]): Promise<void> {
    const littleGirl = this.state.getAlivePlayers().find(p => p.roleId === 'little_girl');
    if (!littleGirl) return;

    const agent = this.agents.get(littleGirl.id);
    if (!agent) return;

    const request: DecisionRequest = {
      type: 'little_girl_peek',
    };

    // Emit thinking event
    this.emitEvent({
      type: 'system',
      timestamp: Date.now(),
      round: this.state.getRound(),
      message: `${littleGirl.name} (${this.i18n.roles.little_girl.name}) ${this.i18n.ui.consideringPeek}`,
    });

    const decision = await agent.decide(
      request,
      this.eventLog.getAll(),
      this.state.getPlayers(),
      this.state.getRound()
    ) as LittleGirlPeekDecision;

    this.nightContext!.littleGirlPeeked = decision.peek;

    if (decision.peek) {
      // Check if caught (30% chance)
      const caught = this.actionResolver.checkLittleGirlCaught();
      this.nightContext!.littleGirlCaught = caught;

      // She sees the werewolves if she peeked
      const sawWerewolves = werewolves.map(w => w.name);

      // Emit little girl peek event
      this.emitEvent({
        type: 'little_girl_peek',
        timestamp: Date.now(),
        round: this.state.getRound(),
        playerId: littleGirl.id,
        playerName: littleGirl.name,
        peeked: true,
        caught,
        sawWerewolves,
        reasoning: decision.reasoning,
      });
    } else {
      // Emit event for not peeking
      this.emitEvent({
        type: 'little_girl_peek',
        timestamp: Date.now(),
        round: this.state.getRound(),
        playerId: littleGirl.id,
        playerName: littleGirl.name,
        peeked: false,
        caught: false,
        reasoning: decision.reasoning,
      });
    }
  }

  private async processSeerTurn(): Promise<void> {
    const seer = this.state.getAlivePlayers()
      .find(p => p.roleId === 'seer');

    if (!seer) {
      await this.transitionTo('werewolf_turn');
      return;
    }

    const agent = this.agents.get(seer.id);
    if (!agent) {
      await this.transitionTo('werewolf_turn');
      return;
    }

    // Valid targets: alive players except self
    const validTargets = this.state.getAlivePlayers()
      .filter(p => p.id !== seer.id)
      .map(p => p.name);

    const request: DecisionRequest = {
      type: 'seer_check',
      validTargets,
    };

    // Emit thinking event
    this.emitEvent({
      type: 'system',
      timestamp: Date.now(),
      round: this.state.getRound(),
      message: `${seer.name} (${this.i18n.roles.seer.name}) ${this.i18n.ui.thinking}`,
    });

    const decision = await agent.decide(
      request,
      this.eventLog.getAll(),
      this.state.getPlayers(),
      this.state.getRound()
    ) as TargetDecision;

    const targetId = decision.targetId
      ? this.resolvePlayerIdByName(decision.targetId)
      : null;

    if (targetId) {
      this.nightContext!.seerTarget = targetId;
      const target = this.state.getPlayer(targetId);

      if (target) {
        // Emit seer result event (visible to seer only)
        this.emitEvent({
          type: 'seer_result',
          timestamp: Date.now(),
          round: this.state.getRound(),
          seerId: seer.id,
          seerName: seer.name,
          targetId: target.id,
          targetName: target.name,
          faction: target.faction,
          isWerewolf: target.faction === 'werewolf',
          reasoning: decision.reasoning,
        });
      }
    }

    // After seer, werewolves act
    await this.transitionTo('werewolf_turn');
  }

  private async processWitchTurn(): Promise<void> {
    const witch = this.state.getAlivePlayers()
      .find(p => p.roleId === 'witch');

    if (!witch) {
      await this.transitionTo('night_resolve');
      return;
    }

    const agent = this.agents.get(witch.id);
    if (!agent) {
      await this.transitionTo('night_resolve');
      return;
    }

    const potions = this.state.getWitchPotions();
    const werewolfTarget = this.nightContext!.werewolfTarget;

    // Track if witch took any action this turn
    let witchTookAction = false;
    let lastReasoning: string | undefined;

    // Ask about antidote if available and someone was targeted
    if (potions.hasAntidote && werewolfTarget) {
      const target = this.state.getPlayer(werewolfTarget);
      if (target) {
        const request: DecisionRequest = {
          type: 'witch_save',
          context: {
            targetId: target.id,
            targetName: target.name,
          },
        };

        // Emit thinking event
        this.emitEvent({
          type: 'system',
          timestamp: Date.now(),
          round: this.state.getRound(),
          message: `${witch.name} (${this.i18n.roles.witch.name}) ${this.i18n.ui.consideringAntidote}`,
        });

        const decision = await agent.decide(
          request,
          this.eventLog.getAll(),
          this.state.getPlayers(),
          this.state.getRound()
        ) as WitchSaveDecision;

        lastReasoning = decision.reasoning;

        if (decision.save) {
          this.nightContext!.witchSaved = true;
          witchTookAction = true;
          this.emitEvent({
            type: 'witch_action',
            timestamp: Date.now(),
            round: this.state.getRound(),
            witchId: witch.id,
            witchName: witch.name,
            action: 'save',
            targetId: target.id,
            targetName: target.name,
            saved: true,
            savedTarget: target.name,
            reasoning: decision.reasoning,
          });
        }
      }
    }

    // Ask about poison if available
    if (potions.hasPoison) {
      const validTargets = this.state.getAlivePlayers()
        .filter(p => p.id !== witch.id)
        .map(p => p.name);

      const request: DecisionRequest = {
        type: 'witch_poison',
        validTargets,
      };

      // Emit thinking event
      this.emitEvent({
        type: 'system',
        timestamp: Date.now(),
        round: this.state.getRound(),
        message: `${witch.name} (${this.i18n.roles.witch.name}) ${this.i18n.ui.consideringPoison}`,
      });

      const decision = await agent.decide(
        request,
        this.eventLog.getAll(),
        this.state.getPlayers(),
        this.state.getRound()
      ) as WitchPoisonDecision;

      lastReasoning = decision.reasoning;

      if (decision.poison && decision.targetId) {
        const targetId = this.resolvePlayerIdByName(decision.targetId);
        if (targetId) {
          this.nightContext!.witchPoisonTarget = targetId;
          const target = this.state.getPlayer(targetId);
          if (target) {
            witchTookAction = true;
            this.emitEvent({
              type: 'witch_action',
              timestamp: Date.now(),
              round: this.state.getRound(),
              witchId: witch.id,
              witchName: witch.name,
              action: 'poison',
              targetId: target.id,
              targetName: target.name,
              poisoned: true,
              poisonTarget: target.name,
              reasoning: decision.reasoning,
            });
          }
        }
      }
    }

    // If witch had potions but didn't use any, emit a "pass" event
    if (!witchTookAction && (potions.hasAntidote || potions.hasPoison)) {
      this.emitEvent({
        type: 'witch_action',
        timestamp: Date.now(),
        round: this.state.getRound(),
        witchId: witch.id,
        witchName: witch.name,
        action: 'pass',
        saved: false,
        poisoned: false,
        reasoning: lastReasoning ?? '',
      });
    }

    await this.transitionTo('night_resolve');
  }

  private async processNightResolve(): Promise<void> {
    const result = this.actionResolver.resolveNight(
      this.nightContext!,
      this.state
    );

    // Apply resolution to state
    this.state = this.actionResolver.applyNightResolution(
      result,
      this.state,
      this.nightContext!.witchSaved,
      this.nightContext!.witchPoisonTarget !== null
    );

    // Update agent player states
    for (const player of this.state.getPlayers()) {
      const agent = this.agents.get(player.id);
      if (agent) {
        agent.updatePlayer(player);
      }
    }

    // Emit death events
    for (const death of result.deaths) {
      const player = this.state.getPlayer(death.playerId);
      if (player) {
        this.emitEvent({
          type: 'death',
          timestamp: Date.now(),
          round: this.state.getRound(),
          playerId: player.id,
          playerName: player.name,
          roleId: player.roleId,
          cause: death.cause,
          description: this.i18n.messages.playerDied(
            player.name,
            this.i18n.deathCauses[death.cause]
          ),
        });
      }
    }

    // Emit night summary
    this.emitEvent({
      type: 'night_summary',
      timestamp: Date.now(),
      round: this.state.getRound(),
      deaths: result.deaths.map(d => {
        const p = this.state.getPlayer(d.playerId)!;
        return { playerId: d.playerId, playerName: d.playerName, roleId: p.roleId };
      }),
      peacefulNight: result.peacefulNight,
    });

    // Check for hunter revenge
    const hunterDeath = result.deaths.find(d => {
      const p = this.state.getPlayer(d.playerId);
      return p?.roleId === 'hunter';
    });

    if (hunterDeath) {
      await this.transitionTo('hunter_revenge');
      return;
    }

    // Check victory conditions
    const victoryResult = this.victoryChecker.check(this.state.getPlayers(), this.state.getCouple());
    if (victoryResult.isGameOver) {
      await this.endGame(victoryResult.winner!);
      return;
    }

    await this.transitionTo('day_start');
  }

  private async processDayStart(): Promise<void> {
    await this.transitionTo('discussion');
  }

  private async processDiscussion(): Promise<void> {
    const alivePlayers = this.state.getAlivePlayers();

    // Run discussion rounds
    for (let round = 0; round < this.discussionRounds; round++) {
      // First speaker speaks sequentially (no one to listen to yet for first speech)
      const firstSpeaker = alivePlayers[0];
      if (!firstSpeaker) continue;

      const firstAgent = this.agents.get(firstSpeaker.id);
      if (firstAgent) {
        // Emit thinking event
        const playerRole = this.i18n.roles[firstSpeaker.roleId].name;
        this.emitEvent({
          type: 'system',
          timestamp: Date.now(),
          round: this.state.getRound(),
          message: `${firstSpeaker.name} (${playerRole}) ${this.i18n.ui.preparingToSpeak}`,
        });

        const decision = await firstAgent.decide(
          { type: 'discussion' },
          this.eventLog.getAll(),
          this.state.getPlayers(),
          this.state.getRound()
        ) as DiscussionDecision;

        this.emitEvent({
          type: 'discussion',
          timestamp: Date.now(),
          round: this.state.getRound(),
          speakerId: firstSpeaker.id,
          speakerName: firstSpeaker.name,
          speakerRole: firstSpeaker.roleId,
          message: decision.message,
          reasoning: decision.reasoning,
        });
      }

      // For remaining speakers, run parallel requests
      // When speaker N finishes, ALL others (N-1 + remaining) start thinking in parallel
      for (let speakerIdx = 1; speakerIdx < alivePlayers.length; speakerIdx++) {
        const currentSpeaker = alivePlayers[speakerIdx];
        if (!currentSpeaker) continue;

        // All players except the current speaker listen in parallel
        // The current speaker makes a discussion decision
        const parallelPlayers = alivePlayers.filter((_, idx) => idx !== speakerIdx);

        // Emit thinking indicators for all players
        for (const player of alivePlayers) {
          const playerRole = this.i18n.roles[player.roleId].name;
          const isCurrentSpeaker = player.id === currentSpeaker.id;
          const thinkingMsg = isCurrentSpeaker
            ? this.i18n.ui.preparingToSpeak
            : this.i18n.ui.listening;

          this.emitEvent({
            type: 'system',
            timestamp: Date.now(),
            round: this.state.getRound(),
            message: `${player.name} (${playerRole}) ${thinkingMsg}`,
          });
        }

        // Process speaker first, emit their event, THEN listeners react to it
        const speakerAgent = this.agents.get(currentSpeaker.id);
        const currentPlayers = this.state.getPlayers();
        const currentRound = this.state.getRound();

        // Speaker decides first (using events up to this point)
        const speakerDecision = speakerAgent ? await speakerAgent.decide(
          { type: 'discussion' },
          this.eventLog.getAll(),
          currentPlayers,
          currentRound
        ) as DiscussionDecision : undefined;

        // Emit speaker's discussion event BEFORE listeners process
        // This ensures listeners can react to what was just said
        if (speakerDecision) {
          this.emitEvent({
            type: 'discussion',
            timestamp: Date.now(),
            round: this.state.getRound(),
            speakerId: currentSpeaker.id,
            speakerName: currentSpeaker.name,
            speakerRole: currentSpeaker.roleId,
            message: speakerDecision.message,
            reasoning: speakerDecision.reasoning,
          });
        }

        // Now listeners can react to the speech (with fresh events including the speech)
        // Process listeners in batches to avoid overwhelming the LLM provider
        // Default batch size of 2 is conservative for local LLMs (Ollama)
        // Increase via listenerBatchSize option for cloud APIs with higher rate limits
        const listenerResults = await processBatched(
          parallelPlayers,
          this.listenerBatchSize,
          async (listener) => {
            const agent = this.agents.get(listener.id);
            if (!agent) return null;

            // Get fresh events so listener sees the speaker's speech
            const decision = await agent.decide(
              { type: 'listen' },
              this.eventLog.getAll(),
              currentPlayers,
              currentRound
            ) as ListenDecision;

            return { player: listener, decision };
          }
        );

        // Emit listen events for all listeners (God's view)
        for (const result of listenerResults) {
          if (!result) continue;

          this.emitEvent({
            type: 'listen',
            timestamp: Date.now(),
            round: this.state.getRound(),
            playerId: result.player.id,
            playerName: result.player.name,
            playerRole: result.player.roleId,
            reasoning: result.decision.reasoning,
          });
        }
      }
    }

    await this.transitionTo('voting');
  }

  private async processVoting(): Promise<void> {
    const alivePlayers = this.state.getAlivePlayers();
    const votes = new Map<string, string | null>();

    // Valid targets: all alive players
    const validTargets = alivePlayers.map(p => p.name);

    // Collect votes
    for (const player of alivePlayers) {
      const agent = this.agents.get(player.id);
      if (!agent) continue;

      const request: DecisionRequest = {
        type: 'vote',
        validTargets,
      };

      // Emit thinking event
      const voterRole = this.i18n.roles[player.roleId].name;
      this.emitEvent({
        type: 'system',
        timestamp: Date.now(),
        round: this.state.getRound(),
        message: `${player.name} (${voterRole}) ${this.i18n.ui.decidingVote}`,
      });

      const decision = await agent.decide(
        request,
        this.eventLog.getAll(),
        this.state.getPlayers(),
        this.state.getRound()
      ) as TargetDecision;

      const targetId = decision.targetId
        ? this.resolvePlayerIdByName(decision.targetId)
        : null;

      votes.set(player.id, targetId);

      // Emit vote event
      const target = targetId ? this.state.getPlayer(targetId) : null;
      this.emitEvent({
        type: 'vote',
        timestamp: Date.now(),
        round: this.state.getRound(),
        voterId: player.id,
        voterName: player.name,
        voterRole: player.roleId,
        targetId: targetId,
        targetName: target?.name ?? null,
        reasoning: decision.reasoning,
      });
    }

    // Resolve voting
    const result = this.actionResolver.resolveVoting(votes, this.state);

    // Build vote counts for event
    const voteCounts: Record<string, string[]> = {};
    for (const [targetId, voterIds] of result.voteCounts) {
      voteCounts[targetId] = voterIds;
    }

    this.emitEvent({
      type: 'vote_result',
      timestamp: Date.now(),
      round: this.state.getRound(),
      votes: voteCounts,
      eliminatedId: result.eliminated?.id ?? null,
      eliminatedName: result.eliminated?.name ?? null,
      isTie: result.isTie,
    });

    // Store result for day_resolve phase
    this.voteResult = result;

    await this.transitionTo('day_resolve');
  }

  private async processDayResolve(): Promise<void> {
    const result = this.voteResult;
    if (!result) {
      throw new Error('processDayResolve called without vote result');
    }

    if (result.eliminated) {
      // Kill eliminated player
      this.state = this.state.killPlayer(result.eliminated.id);

      // Update agent
      const player = this.state.getPlayer(result.eliminated.id);
      if (player) {
        const agent = this.agents.get(player.id);
        if (agent) {
          agent.updatePlayer(player);
        }

        // Emit death event
        this.emitEvent({
          type: 'death',
          timestamp: Date.now(),
          round: this.state.getRound(),
          playerId: player.id,
          playerName: player.name,
          roleId: player.roleId,
          cause: 'voted_out',
          description: this.i18n.messages.playerDied(
            player.name,
            this.i18n.deathCauses.voted_out
          ),
        });

        // Check for couple death cascade
        const coupleDeath = this.actionResolver.checkCoupleDeathAfterVote(
          result.eliminated.id,
          this.state
        );
        if (coupleDeath) {
          this.state = this.state.killPlayer(coupleDeath.playerId);
          const partner = this.state.getPlayer(coupleDeath.playerId);
          if (partner) {
            const partnerAgent = this.agents.get(partner.id);
            if (partnerAgent) {
              partnerAgent.updatePlayer(partner);
            }

            // Emit couple death event
            this.emitEvent({
              type: 'couple_death',
              timestamp: Date.now(),
              round: this.state.getRound(),
              playerId: partner.id,
              playerName: partner.name,
              roleId: partner.roleId,
              partnerId: result.eliminated.id,
              partnerName: result.eliminated.name,
            });

            this.emitEvent({
              type: 'death',
              timestamp: Date.now(),
              round: this.state.getRound(),
              playerId: partner.id,
              playerName: partner.name,
              roleId: partner.roleId,
              cause: 'couple_death',
              description: this.i18n.messages.playerDied(
                partner.name,
                this.i18n.deathCauses.couple_death
              ),
            });

            // Check for hunter revenge on couple partner
            if (partner.roleId === 'hunter') {
              await this.transitionTo('hunter_revenge');
              return;
            }
          }
        }

        // Check for hunter revenge
        if (player.roleId === 'hunter') {
          await this.transitionTo('hunter_revenge');
          return;
        }
      }
    }

    // Check victory
    const victoryResult = this.victoryChecker.check(this.state.getPlayers(), this.state.getCouple());
    if (victoryResult.isGameOver) {
      await this.endGame(victoryResult.winner!);
      return;
    }

    await this.transitionTo('night_start');
  }

  private async processHunterRevenge(): Promise<void> {
    // Find dead hunter (most recently killed)
    const hunter = this.state.getDeadPlayers()
      .find(p => p.roleId === 'hunter');

    if (!hunter) {
      // No hunter or already processed
      const victoryResult = this.victoryChecker.check(this.state.getPlayers(), this.state.getCouple());
      if (victoryResult.isGameOver) {
        await this.endGame(victoryResult.winner!);
        return;
      }

      // Return to appropriate phase
      if (this.phaseManager.isNightPhase(this.state)) {
        await this.transitionTo('day_start');
      } else {
        await this.transitionTo('night_start');
      }
      return;
    }

    const agent = this.agents.get(hunter.id);
    if (!agent) {
      return;
    }

    // Valid targets: all alive players
    const validTargets = this.state.getAlivePlayers().map(p => p.name);

    const request: DecisionRequest = {
      type: 'hunter_revenge',
      validTargets,
    };

    // Emit thinking event
    this.emitEvent({
      type: 'system',
      timestamp: Date.now(),
      round: this.state.getRound(),
      message: `${hunter.name} (${this.i18n.roles.hunter.name}) ${this.i18n.ui.choosingRevengeTarget}`,
    });

    const decision = await agent.decide(
      request,
      this.eventLog.getAll(),
      this.state.getPlayers(),
      this.state.getRound()
    ) as TargetDecision;

    const targetId = decision.targetId
      ? this.resolvePlayerIdByName(decision.targetId)
      : null;

    if (targetId) {
      const target = this.state.getPlayer(targetId);
      if (target && target.isAlive) {
        // Kill the target
        this.state = this.state.killPlayer(targetId);

        // Update agent
        const updatedTarget = this.state.getPlayer(targetId);
        if (updatedTarget) {
          const targetAgent = this.agents.get(targetId);
          if (targetAgent) {
            targetAgent.updatePlayer(updatedTarget);
          }
        }

        // Emit events
        this.emitEvent({
          type: 'hunter_revenge',
          timestamp: Date.now(),
          round: this.state.getRound(),
          hunterId: hunter.id,
          hunterName: hunter.name,
          targetId: target.id,
          targetName: target.name,
          reasoning: decision.reasoning,
        });

        this.emitEvent({
          type: 'death',
          timestamp: Date.now(),
          round: this.state.getRound(),
          playerId: target.id,
          playerName: target.name,
          roleId: target.roleId,
          cause: 'hunter_shot',
          description: this.i18n.messages.playerDied(
            target.name,
            this.i18n.deathCauses.hunter_shot
          ),
        });
      }
    }

    // Check victory
    const victoryResult = this.victoryChecker.check(this.state.getPlayers(), this.state.getCouple());
    if (victoryResult.isGameOver) {
      await this.endGame(victoryResult.winner!);
      return;
    }

    // Continue to appropriate phase based on where hunter died
    // If hunter died at night (werewolf_kill, witch_poison, etc.), go to day_start
    // If hunter died during day (voted_out), go to night_start
    // Check the hunter's death cause from the most recent death event
    const NIGHT_DEATH_CAUSES: Set<string> = new Set([
      'werewolf_kill', 'witch_poison', 'couple_death', 'little_girl_caught'
    ]);

    // Find the most recent death event for the hunter
    const allEvents = this.eventLog.getAll();
    const hunterDeathEvent = [...allEvents]
      .reverse()
      .find(e => e.type === 'death' && e.playerId === hunter.id) as { cause: string } | undefined;

    const hunterDiedAtNight = hunterDeathEvent
      ? NIGHT_DEATH_CAUSES.has(hunterDeathEvent.cause)
      : false;

    if (hunterDiedAtNight) {
      await this.transitionTo('day_start');
    } else {
      await this.transitionTo('night_start');
    }
  }

  // ===== New Role Phase Processors =====

  private async processSheriffElection(): Promise<void> {
    // For now, skip sheriff election (optional feature)
    // TODO: Implement full sheriff election with campaign, speeches, and voting
    await this.transitionTo('night_start');
  }

  private async processSheriffSpeeches(): Promise<void> {
    // TODO: Implement sheriff candidate speeches
    // - Each candidate gives a campaign speech
    // - Other players listen and can ask questions
    await this.transitionTo('sheriff_voting');
  }

  private async processSheriffVoting(): Promise<void> {
    // TODO: Implement sheriff voting
    // - All players vote for sheriff candidate
    // - Winner gets sheriff badge (2x vote weight)
    // - Handle sheriff badge transfer on death
    await this.transitionTo('night_start');
  }

  private async processThiefTurn(): Promise<void> {
    const thief = this.state.getAlivePlayers().find(p => p.roleId === 'thief');
    const thiefCards = this.state.getThiefCards();

    if (!thief || !thiefCards || thiefCards.hasChosen) {
      // Skip to cupid or seer
      const cupid = this.state.getAlivePlayers().find(p => p.roleId === 'cupid');
      if (cupid && !this.state.getCouple()) {
        await this.transitionTo('cupid_turn');
      } else {
        await this.transitionTo('seer_turn');
      }
      return;
    }

    const agent = this.agents.get(thief.id);
    if (!agent) {
      await this.transitionTo('cupid_turn');
      return;
    }

    // Check if both cards are werewolves (forced choice)
    const bothWerewolves = thiefCards.card1 === 'werewolf' && thiefCards.card2 === 'werewolf';

    const request: DecisionRequest = {
      type: 'thief_swap',
      context: {
        card1: thiefCards.card1,
        card2: thiefCards.card2,
        card1Name: this.i18n.roles[thiefCards.card1].name,
        card2Name: this.i18n.roles[thiefCards.card2].name,
        mustChoose: bothWerewolves,
      },
    };

    // Emit thinking event
    this.emitEvent({
      type: 'system',
      timestamp: Date.now(),
      round: this.state.getRound(),
      message: `${thief.name} (${this.i18n.roles.thief.name}) ${this.i18n.ui.lookingAtCards}`,
    });

    const decision = await agent.decide(
      request,
      this.eventLog.getAll(),
      this.state.getPlayers(),
      this.state.getRound()
    ) as ThiefSwapDecision;

    // Apply the choice
    this.state = this.state.thiefChooseCard(decision.chosenCard, thief.id);

    // Get the chosen role for event
    const chosenRole = decision.chosenCard === 'card1' ? thiefCards.card1
      : decision.chosenCard === 'card2' ? thiefCards.card2
      : null;

    // Emit thief swap event
    this.emitEvent({
      type: 'thief_swap',
      timestamp: Date.now(),
      round: this.state.getRound(),
      thiefId: thief.id,
      thiefName: thief.name,
      chosenRole,
      availableCards: [thiefCards.card1, thiefCards.card2],
      reasoning: decision.reasoning,
    });

    // Update agent if role changed
    if (chosenRole) {
      const updatedPlayer = this.state.getPlayer(thief.id);
      if (updatedPlayer) {
        agent.updatePlayer(updatedPlayer);
      }
    }

    // Move to cupid turn
    const cupid = this.state.getAlivePlayers().find(p => p.roleId === 'cupid');
    if (cupid && !this.state.getCouple()) {
      await this.transitionTo('cupid_turn');
    } else {
      await this.transitionTo('seer_turn');
    }
  }

  private async processCupidTurn(): Promise<void> {
    const cupid = this.state.getAlivePlayers().find(p => p.roleId === 'cupid');

    if (!cupid || this.state.getCouple()) {
      await this.transitionTo('seer_turn');
      return;
    }

    const agent = this.agents.get(cupid.id);
    if (!agent) {
      await this.transitionTo('seer_turn');
      return;
    }

    // Valid targets: all alive players (including self)
    const validTargets = this.state.getAlivePlayers().map(p => p.name);

    const request: DecisionRequest = {
      type: 'cupid_select',
      validTargets,
    };

    // Emit thinking event
    this.emitEvent({
      type: 'system',
      timestamp: Date.now(),
      round: this.state.getRound(),
      message: `${cupid.name} (${this.i18n.roles.cupid.name}) ${this.i18n.ui.selectingCouple}`,
    });

    const decision = await agent.decide(
      request,
      this.eventLog.getAll(),
      this.state.getPlayers(),
      this.state.getRound()
    ) as CupidSelectDecision;

    // Resolve player IDs
    const target1Id = this.resolvePlayerIdByName(decision.target1Id);
    const target2Id = this.resolvePlayerIdByName(decision.target2Id);

    if (target1Id && target2Id && target1Id !== target2Id) {
      // Create the couple
      this.state = this.state.setCouple(target1Id, target2Id);

      const target1 = this.state.getPlayer(target1Id);
      const target2 = this.state.getPlayer(target2Id);

      if (target1 && target2) {
        // Emit cupid select event
        this.emitEvent({
          type: 'cupid_select',
          timestamp: Date.now(),
          round: this.state.getRound(),
          cupidId: cupid.id,
          cupidName: cupid.name,
          target1Id: target1.id,
          target1Name: target1.name,
          target2Id: target2.id,
          target2Name: target2.name,
          reasoning: decision.reasoning,
        });
      }
    }

    await this.transitionTo('couple_reveal');
  }

  private async processCoupleReveal(): Promise<void> {
    const couple = this.state.getCouple();

    if (!couple) {
      await this.transitionTo('seer_turn');
      return;
    }

    const player1 = this.state.getPlayer(couple.player1Id);
    const player2 = this.state.getPlayer(couple.player2Id);

    if (player1 && player2) {
      // Emit couple reveal event (visible to couple members only)
      this.emitEvent({
        type: 'couple_reveal',
        timestamp: Date.now(),
        round: this.state.getRound(),
        player1Id: player1.id,
        player1Name: player1.name,
        player1Role: player1.roleId,
        player2Id: player2.id,
        player2Name: player2.name,
        player2Role: player2.roleId,
        isMixedFaction: couple.isMixedFaction,
      });

      // Emit system message for god view
      const mixedMsg = couple.isMixedFaction ? this.i18n.ui.mixedFactionCouple : '';
      this.emitEvent({
        type: 'system',
        timestamp: Date.now(),
        round: this.state.getRound(),
        message: `${player1.name} & ${player2.name} ${this.i18n.ui.becomeCouple}${mixedMsg}`,
      });
    }

    await this.transitionTo('seer_turn');
  }

  // ===== Helper Methods =====

  private async transitionTo(phase: GameState['phase']): Promise<void> {
    const from = this.state.getPhase();
    this.state = this.phaseManager.transition(this.state, phase);

    this.emitEvent({
      type: 'phase_change',
      timestamp: Date.now(),
      round: this.state.getRound(),
      from,
      to: phase,
    });
  }

  private async endGame(winner: Faction | 'couple'): Promise<void> {
    // For couple winner, we set the actual faction to 'villager' for state tracking
    // (since 'couple' is not a valid Faction type in state)
    const stateWinner = winner === 'couple' ? 'villager' : winner;
    this.state = this.state.setWinner(stateWinner);

    const survivors: PlayerSummary[] = [];
    const casualties: PlayerSummary[] = [];

    for (const player of this.state.getPlayers()) {
      const summary: PlayerSummary = {
        id: player.id,
        name: player.name,
        roleId: player.roleId,
        faction: player.faction,
        isAlive: player.isAlive,
        model: player.model,
        provider: player.provider,
      };

      if (player.isAlive) {
        survivors.push(summary);
      } else {
        casualties.push(summary);
      }
    }

    // Compute model statistics
    const modelStats = this.computeModelStats(stateWinner);

    // Get winner description
    let winnerDescription: string;
    if (winner === 'couple') {
      winnerDescription = this.i18n.messages.coupleWin;
    } else if (winner === 'werewolf') {
      winnerDescription = this.i18n.messages.werewolvesWin;
    } else {
      winnerDescription = this.i18n.messages.villagersWin;
    }

    this.emitEvent({
      type: 'game_end',
      timestamp: Date.now(),
      round: this.state.getRound(),
      winner: stateWinner,  // Use Faction type for the event
      winnerDescription,
      survivors,
      casualties,
      modelStats,
    });
  }

  /**
   * Compute model performance statistics
   */
  private computeModelStats(winner: Faction): ModelStats[] {
    const statsMap = new Map<string, {
      model: string;
      provider: string;
      players: number;
      survivors: number;
      onWinningTeam: number;
    }>();

    for (const player of this.state.getPlayers()) {
      const key = `${player.provider}:${player.model}`;

      let stats = statsMap.get(key);
      if (!stats) {
        stats = {
          model: player.model,
          provider: player.provider,
          players: 0,
          survivors: 0,
          onWinningTeam: 0,
        };
        statsMap.set(key, stats);
      }

      stats.players++;
      if (player.isAlive) {
        stats.survivors++;
      }
      if (player.faction === winner) {
        stats.onWinningTeam++;
      }
    }

    return Array.from(statsMap.values());
  }

  private emitEvent(event: GameEvent): void {
    this.eventLog.append(event);
  }

  private resolvePlayerIdByName(name: string): string | null {
    const normalized = name.toLowerCase().trim();
    for (const player of this.state.getPlayers()) {
      if (player.name.toLowerCase() === normalized) {
        return player.id;
      }
      if (player.id.toLowerCase() === normalized) {
        return player.id;
      }
    }
    // Partial match
    for (const player of this.state.getPlayers()) {
      if (player.name.toLowerCase().includes(normalized) ||
          normalized.includes(player.name.toLowerCase())) {
        return player.id;
      }
    }
    return null;
  }

  private assignRoles(
    playerNames: readonly string[],
    distribution: Partial<Record<RoleId, number>>
  ): { players: Player[]; thiefCards: { card1: RoleId; card2: RoleId } | null } {
    const players: Player[] = [];

    // Check if thief is in the game
    const hasThief = (distribution.thief ?? 0) > 0;

    // Build role lists - separate player roles from thief card roles
    const playerRoles: RoleId[] = [];
    const thiefCardRoles: RoleId[] = [];

    for (const [roleId, count] of Object.entries(distribution) as [RoleId, number][]) {
      for (let i = 0; i < count; i++) {
        playerRoles.push(roleId);
      }
    }

    // If thief is in game, add 2 extra villager cards for the thief to choose from
    if (hasThief) {
      thiefCardRoles.push('villager', 'villager');
    }

    // Verify we have correct role counts
    if (playerRoles.length !== playerNames.length) {
      throw new Error(
        `Role count (${playerRoles.length}) doesn't match player count (${playerNames.length})`
      );
    }

    // Helper function to shuffle an array in place
    const shuffle = <T>(arr: T[]): void => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j]!, arr[i]!];
      }
    };

    // Shuffle player roles separately from thief cards
    // This ensures the thief role is always assigned to a player, never to a card
    shuffle(playerRoles);
    shuffle(thiefCardRoles);

    // Deal roles to players
    for (let i = 0; i < playerNames.length; i++) {
      const name = playerNames[i]!;
      const roleId = playerRoles[i]!;
      players.push({
        id: `player_${i + 1}`,
        name,
        roleId,
        faction: ROLE_FACTIONS[roleId],
        isAlive: true,
        model: '',     // Set by constructor after model assignment resolution
        provider: '',  // Set by constructor after model assignment resolution
      });
    }

    // If thief is in game, use the shuffled thief cards
    let thiefCards: { card1: RoleId; card2: RoleId } | null = null;
    if (hasThief && thiefCardRoles.length === 2) {
      thiefCards = {
        card1: thiefCardRoles[0]!,
        card2: thiefCardRoles[1]!,
      };
    }

    return { players, thiefCards };
  }
}

/**
 * Create a new game engine
 */
export function createGameEngine(options: GameEngineOptions): GameEngine {
  return new GameEngine(options);
}
