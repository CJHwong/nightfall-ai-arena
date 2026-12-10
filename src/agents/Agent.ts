/**
 * Agent - LLM player wrapper that makes decisions
 */

import type {
  Player,
  GameEvent,
  Locale,
  AgentConfig,
  AgentDecision,
  DecisionRequest,
  DecisionType,
  LLMMessage,
  StreamCallback,
  JsonSchema,
  AgentDebugCallback,
  AgentErrorCallback,
} from '../types/index.js';
import { LLMProvider } from '../llm/LLMProvider.js';
import { createProvider } from '../llm/ProviderFactory.js';
import { AgentMemoryManager, createAgentMemory } from './AgentMemory.js';
import { PromptBuilder, createPromptBuilder, type PromptContext } from './PromptBuilder.js';
import { ResponseParser, createResponseParser } from './ResponseParser.js';
import { createInformationFilter } from '../isolation/index.js';

/** Maximum retries for LLM calls */
const MAX_RETRIES = 3;

/** Delay between retries in ms */
const RETRY_DELAY = 1000;

/** Maximum tokens to keep in conversation history (leaves room for response) */
const MAX_HISTORY_TOKENS = 6000;

/** Rough estimate: ~4 characters per token */
const CHARS_PER_TOKEN = 4;

/** JSON schemas for structured output */
const SCHEMAS: Record<DecisionType, JsonSchema> = {
  werewolf_target: {
    type: 'object',
    properties: {
      target: { type: 'string', description: 'Name of the player to kill' },
      reasoning: { type: 'string', description: 'Your reasoning for this choice' },
    },
    required: ['target', 'reasoning'],
  },
  werewolf_discuss: {
    type: 'object',
    properties: {
      proposedTarget: { type: 'string', description: 'Name of the player you propose to kill' },
      message: { type: 'string', description: 'What you say to your wolf allies' },
    },
    required: ['proposedTarget', 'message'],
  },
  seer_check: {
    type: 'object',
    properties: {
      target: { type: 'string', description: 'Name of the player to investigate' },
      reasoning: { type: 'string', description: 'Your reasoning for this choice' },
    },
    required: ['target', 'reasoning'],
  },
  witch_save: {
    type: 'object',
    properties: {
      decision: { type: 'boolean', description: 'true to save, false to not save' },
      reasoning: { type: 'string', description: 'Your reasoning for this choice' },
    },
    required: ['decision', 'reasoning'],
  },
  witch_poison: {
    type: 'object',
    properties: {
      decision: { type: 'boolean', description: 'true to poison, false to not poison' },
      target: { type: 'string', description: 'Name of the player to poison (if decision is true)' },
      reasoning: { type: 'string', description: 'Your reasoning for this choice' },
    },
    required: ['decision', 'reasoning'],
  },
  hunter_revenge: {
    type: 'object',
    properties: {
      target: { type: 'string', description: 'Name of the player to shoot' },
      reasoning: { type: 'string', description: 'Your reasoning for this choice' },
    },
    required: ['target', 'reasoning'],
  },
  discussion: {
    type: 'object',
    properties: {
      message: { type: 'string', description: 'Your public statement to the group' },
      reasoning: { type: 'string', description: 'Your private reasoning (not shared with others)' },
    },
    required: ['message', 'reasoning'],
  },
  vote: {
    type: 'object',
    properties: {
      target: { type: 'string', description: 'Name of the player to vote for, or null to abstain' },
      reasoning: { type: 'string', description: 'Your reasoning for this vote' },
    },
    required: ['target', 'reasoning'],
  },
  listen: {
    type: 'object',
    properties: {
      reasoning: { type: 'string', description: 'Your thoughts while listening to the discussion' },
    },
    required: ['reasoning'],
  },
  // New role schemas
  cupid_select: {
    type: 'object',
    properties: {
      target1: { type: 'string', description: 'Name of the first player for the couple' },
      target2: { type: 'string', description: 'Name of the second player for the couple' },
      reasoning: { type: 'string', description: 'Your reasoning for this choice' },
    },
    required: ['target1', 'target2', 'reasoning'],
  },
  thief_swap: {
    type: 'object',
    properties: {
      choice: { type: 'string', description: '"card1", "card2", or "pass"' },
      reasoning: { type: 'string', description: 'Your reasoning for this choice' },
    },
    required: ['choice', 'reasoning'],
  },
  little_girl_peek: {
    type: 'object',
    properties: {
      decision: { type: 'boolean', description: 'true to peek, false to not peek' },
      reasoning: { type: 'string', description: 'Your reasoning for this choice' },
    },
    required: ['decision', 'reasoning'],
  },
  sheriff_campaign: {
    type: 'object',
    properties: {
      decision: { type: 'boolean', description: 'true to run for sheriff, false to not run' },
      reasoning: { type: 'string', description: 'Your reasoning for this choice' },
    },
    required: ['decision', 'reasoning'],
  },
  sheriff_speech: {
    type: 'object',
    properties: {
      message: { type: 'string', description: 'Your campaign speech' },
      reasoning: { type: 'string', description: 'Your private reasoning' },
    },
    required: ['message', 'reasoning'],
  },
  sheriff_vote: {
    type: 'object',
    properties: {
      target: { type: 'string', description: 'Name of the candidate to vote for, or null to abstain' },
      reasoning: { type: 'string', description: 'Your reasoning for this vote' },
    },
    required: ['target', 'reasoning'],
  },
};

/**
 * LLM-powered game agent
 */
export class Agent {
  readonly playerId: string;
  readonly playerName: string;

  private readonly provider: LLMProvider;
  private readonly signal: AbortSignal | undefined;
  private readonly memory: AgentMemoryManager;
  private readonly promptBuilder: PromptBuilder;
  private readonly responseParser: ResponseParser;
  private readonly filter = createInformationFilter();
  private readonly onStream: StreamCallback | undefined;
  private readonly onDebug: AgentDebugCallback | undefined;
  private readonly onError: AgentErrorCallback | undefined;
  private readonly decisionTimeoutMs: number | undefined;
  private player: Player;

  /** Conversation history for this agent (enables prompt caching) */
  private conversationHistory: LLMMessage[] = [];
  /** Cached system prompt to detect changes */
  private currentSystemPrompt: string = '';

  constructor(config: AgentConfig, locale: Locale) {
    this.playerId = config.playerId;
    this.playerName = config.playerName;
    this.signal = config.signal;
    this.provider = createProvider(config.llmConfig, this.signal);
    this.memory = createAgentMemory(config.playerId);
    this.promptBuilder = createPromptBuilder(locale);
    this.responseParser = createResponseParser();
    this.onStream = config.onStream;
    this.onDebug = config.onDebug;
    this.onError = config.onError;
    this.decisionTimeoutMs = config.decisionTimeoutMs;
    this.player = {
      id: config.playerId,
      name: config.playerName,
      roleId: config.roleId,
      faction: config.faction,
      isAlive: true,
      model: config.llmConfig.model,
      provider: config.llmConfig.type,
      ...(config.persona ? { persona: config.persona } : {}),
    };
  }

  /**
   * Update agent's player state
   */
  updatePlayer(player: Player): void {
    this.player = player;
  }

  /**
   * Get the agent's player
   */
  getPlayer(): Player {
    return this.player;
  }

  /**
   * Request a decision from the agent
   */
  async decide(
    request: DecisionRequest,
    events: readonly GameEvent[],
    allPlayers: readonly Player[],
    round: number
  ): Promise<AgentDecision> {
    this.signal?.throwIfAborted();
    // Update suspicions based on new events
    this.updateSuspicionsFromEvents(events, allPlayers);

    // Build context
    const view = this.filter.filterForPlayer(events, this.player, allPlayers);
    const ctx: PromptContext = {
      player: this.player,
      allPlayers,
      view,
      round,
      decisionType: request.type,
      validTargets: request.validTargets,
      additionalContext: request.context,
      suspicions: this.memory.getAllSuspicions(),
    };

    // Build prompts
    const prompts = this.promptBuilder.buildFullPrompt(ctx);

    // Manage conversation history for prompt caching benefits
    // Update system prompt if changed (first message is always system)
    if (this.conversationHistory.length === 0 || this.currentSystemPrompt !== prompts.system) {
      // Either first call or system prompt changed - reset history with new system prompt
      if (this.conversationHistory.length > 0 && this.currentSystemPrompt !== prompts.system) {
        // System prompt changed - keep history but update system message
        this.conversationHistory[0] = { role: 'system', content: prompts.system };
      } else {
        // First call - initialize with system prompt
        this.conversationHistory = [{ role: 'system', content: prompts.system }];
      }
      this.currentSystemPrompt = prompts.system;
    }

    // Append user prompt to history
    this.conversationHistory.push({ role: 'user', content: prompts.user });

    // Prune history if too long (keep system prompt, remove oldest exchanges)
    this.pruneHistoryIfNeeded();

    // Use history as messages for LLM call
    const messages = [...this.conversationHistory];

    // Emit debug info if callback is provided
    if (this.onDebug) {
      this.onDebug({
        agentId: this.playerId,
        agentName: this.playerName,
        roleId: this.player.roleId,
        decisionType: request.type,
        systemPrompt: prompts.system,
        userPrompt: prompts.user,
        visibleEventCount: view.events.length,
        visibleEvents: view.events.map(e => ({ type: e.type, round: e.round })),
        knownFactions: view.knownFactions,
        historyLength: this.conversationHistory.length,
        historyTokenEstimate: this.estimateTokens(this.conversationHistory),
      });
    }

    // Get JSON schema for structured output
    const jsonSchema = SCHEMAS[request.type];

    // Call LLM with retries
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      this.signal?.throwIfAborted();
      try {
        // Use temperature 0 for structured output (more deterministic)
        // Note: maxTokens is not specified - let the provider use its default
        // (reasoning models like gpt-5/o1 need higher limits for reasoning tokens)
        const llmPromise = this.provider.complete({
          messages,
          temperature: jsonSchema ? 0 : 0.7,
          jsonSchema,
          ...(this.onStream ? { onStream: this.onStream } : {}),
        });

        // Apply timeout if configured
        const response = this.decisionTimeoutMs
          ? await this.withTimeout(llmPromise, this.decisionTimeoutMs)
          : await llmPromise;

        this.signal?.throwIfAborted();
        // Parse response
        const parsed = this.responseParser.parse(
          response.content,
          request.type,
          this.playerId,
          request.validTargets
        );

        if (parsed.success && parsed.decision) {
          // Add assistant response to history for future context
          this.conversationHistory.push({ role: 'assistant', content: response.content });
          return parsed.decision;
        }

        // If parse failed, emit error and retry
        const parseError = `Parse failed: ${parsed.error}`;
        this.emitError(attempt, MAX_RETRIES, parseError, response.content);

        messages.push({ role: 'assistant', content: response.content });
        messages.push({
          role: 'user',
          content: `Your response was invalid: ${parsed.error}. Please try again with valid JSON format.`,
        });
        lastError = new Error(`Parse error: ${parsed.error}`);
      } catch (error) {
        this.signal?.throwIfAborted();
        lastError = error instanceof Error ? error : new Error(String(error));
        this.emitError(attempt, MAX_RETRIES, lastError.message);

        // Wait before retry
        if (attempt < MAX_RETRIES - 1) {
          await this.sleep(RETRY_DELAY * (attempt + 1));
        }
      }
    }

    // All retries failed - remove the user prompt we added since there's no valid response
    // This keeps history clean for the next decide() call
    const lastMessage = this.conversationHistory[this.conversationHistory.length - 1];
    if (this.conversationHistory.length > 1 && lastMessage?.role === 'user') {
      this.conversationHistory.pop();
    }

    // Throw error instead of using fallback
    const errorMessage = `Agent ${this.playerName} failed after ${MAX_RETRIES} attempts: ${lastError?.message ?? 'Unknown error'}`;
    this.emitError(MAX_RETRIES - 1, MAX_RETRIES, errorMessage);
    throw new Error(errorMessage);
  }

  /**
   * Get the agent's memory manager
   */
  getMemory(): AgentMemoryManager {
    return this.memory;
  }

  /**
   * Reset agent state for a new game
   */
  reset(): void {
    this.memory.reset();
    this.conversationHistory = [];
    this.currentSystemPrompt = '';
  }

  /**
   * Update suspicions based on game events
   * This analyzes voting patterns, deaths, and other signals to build a suspicion model
   */
  private updateSuspicionsFromEvents(events: readonly GameEvent[], allPlayers: readonly Player[]): void {
    for (const event of events) {
      switch (event.type) {
        case 'death': {
          // When a player dies, their role is revealed
          // If a werewolf was killed, reduce suspicion on players who voted for them
          if (event.roleId === 'werewolf') {
            // Find the vote that killed them (if voted out)
            if (event.cause === 'voted_out') {
              const voteEvents = events.filter(
                e => e.type === 'vote' && e.round === event.round && e.targetId === event.playerId
              );
              for (const voteEvent of voteEvents) {
                if (voteEvent.type === 'vote' && voteEvent.voterId !== this.playerId) {
                  // Players who voted for a werewolf are likely villagers
                  this.memory.updateSuspicion(voteEvent.voterId, -0.3);
                }
              }
            }
          } else if (event.cause === 'voted_out') {
            // A villager was killed by vote - players who pushed for this might be wolves
            const voteEvents = events.filter(
              e => e.type === 'vote' && e.round === event.round && e.targetId === event.playerId
            );
            for (const voteEvent of voteEvents) {
              if (voteEvent.type === 'vote' && voteEvent.voterId !== this.playerId) {
                // Increase suspicion slightly on players who voted out a villager
                this.memory.updateSuspicion(voteEvent.voterId, 0.15);
              }
            }
          }
          break;
        }

        case 'vote': {
          // Track voting patterns - if someone abstains when there's a clear target, they might be protecting wolves
          if (event.voterId !== this.playerId && event.targetId === null) {
            // Abstaining can be slightly suspicious
            this.memory.updateSuspicion(event.voterId, 0.05);
          }
          break;
        }

        case 'seer_result': {
          // If we're the seer and see a result, we know their faction for certain
          // Set suspicion to max/min based on faction
          if (event.seerId === this.playerId) {
            if (event.faction === 'werewolf') {
              this.memory.setSuspicion(event.targetId, 1.0);
            } else {
              this.memory.setSuspicion(event.targetId, -1.0);
            }
          }
          break;
        }

        case 'little_girl_peek': {
          // If we're the little girl and peeked successfully, we saw the werewolves
          if (event.playerId === this.playerId && event.peeked && !event.caught && event.sawWerewolves) {
            for (const wolfName of event.sawWerewolves) {
              const wolf = allPlayers.find(p => p.name === wolfName);
              if (wolf) {
                this.memory.setSuspicion(wolf.id, 1.0);
              }
            }
          }
          break;
        }

        case 'couple_reveal': {
          // If we're part of the couple, we know our partner's identity
          if (event.player1Id === this.playerId || event.player2Id === this.playerId) {
            const partnerId = event.player1Id === this.playerId ? event.player2Id : event.player1Id;
            const partnerRole = event.player1Id === this.playerId ? event.player2Role : event.player1Role;
            // Partner is known - set suspicion based on faction
            const partnerFaction = ['werewolf'].includes(partnerRole) ? 'werewolf' : 'villager';
            this.memory.setSuspicion(partnerId, partnerFaction === 'werewolf' ? 1.0 : -1.0);
          }
          break;
        }
      }
    }
  }

  /**
   * Sleep helper
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Emit error information via callback
   */
  private emitError(attempt: number, maxAttempts: number, error: string, rawResponse?: string): void {
    if (this.onError) {
      this.onError({
        agentId: this.playerId,
        agentName: this.playerName,
        attempt: attempt + 1,
        maxAttempts,
        error,
        ...(rawResponse ? { rawResponse: rawResponse.substring(0, 500) } : {}),
      });
    }
  }

  /**
   * Wrap a promise with a timeout
   */
  private withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Decision timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      promise
        .then(result => {
          clearTimeout(timer);
          resolve(result);
        })
        .catch(error => {
          clearTimeout(timer);
          reject(error);
        });
    });
  }

  /**
   * Estimate token count for messages (rough heuristic: ~4 chars per token)
   */
  private estimateTokens(messages: LLMMessage[]): number {
    let totalChars = 0;
    for (const msg of messages) {
      totalChars += msg.content.length;
    }
    return Math.ceil(totalChars / CHARS_PER_TOKEN);
  }

  /**
   * Prune conversation history if it exceeds token limit
   * Keeps system prompt (first message) and removes oldest user/assistant pairs
   */
  private pruneHistoryIfNeeded(): void {
    while (this.estimateTokens(this.conversationHistory) > MAX_HISTORY_TOKENS && this.conversationHistory.length > 2) {
      // Remove the oldest user/assistant pair (indices 1 and 2, after system prompt)
      // First remove assistant response (if exists)
      if (this.conversationHistory.length > 2 && this.conversationHistory[2]?.role === 'assistant') {
        this.conversationHistory.splice(2, 1);
      }
      // Then remove user prompt
      if (this.conversationHistory.length > 1 && this.conversationHistory[1]?.role === 'user') {
        this.conversationHistory.splice(1, 1);
      }
    }
  }

  /**
   * Get current conversation history length (for debugging)
   */
  getHistoryLength(): number {
    return this.conversationHistory.length;
  }

  /**
   * Get estimated token count for current history (for debugging)
   */
  getHistoryTokenEstimate(): number {
    return this.estimateTokens(this.conversationHistory);
  }
}

/**
 * Create a new agent
 */
export function createAgent(config: AgentConfig, locale: Locale): Agent {
  return new Agent(config, locale);
}
