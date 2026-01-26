/**
 * Action resolver - handles night action resolution order
 */

import type {
  Player,
  DeathCause,
  TargetDecision,
} from '../types/index.js';
import { GameStateManager } from './GameState.js';

/**
 * Night action context
 */
export interface NightActionContext {
  /** Werewolf kill target (ID) */
  werewolfTarget: string | null;
  /** Seer check target (ID) */
  seerTarget: string | null;
  /** Whether witch saved the werewolf target */
  witchSaved: boolean;
  /** Witch poison target (ID) */
  witchPoisonTarget: string | null;
  /** Little girl peek result (if she peeked) */
  littleGirlPeeked?: boolean;
  /** Whether little girl was caught */
  littleGirlCaught?: boolean;
}

/**
 * Night resolution result
 */
export interface NightResolutionResult {
  /** Players killed this night */
  deaths: Array<{
    playerId: string;
    playerName: string;
    cause: DeathCause;
  }>;
  /** Seer check result (if seer checked) */
  seerResult: {
    targetId: string;
    targetName: string;
    isWerewolf: boolean;
  } | null;
  /** Was this a peaceful night (no deaths) */
  peacefulNight: boolean;
}

/**
 * Configuration for ActionResolver
 */
export interface ActionResolverConfig {
  /** Probability of little girl being caught when peeking (0.0 to 1.0, default 0.3) */
  littleGirlCaughtProbability?: number;
  /** Random number generator function for testability (default: Math.random) */
  randomFn?: () => number;
}

/**
 * Resolve night actions in correct order
 *
 * Night Resolution Order:
 * 1. Seer checks (before death)
 * 2. Witch decides (sees wolf target, can save/poison)
 * 3. Werewolf kill resolves (blocked if witch saved)
 * 4. Witch poison resolves
 */
export class ActionResolver {
  private readonly littleGirlCaughtProbability: number;
  private readonly randomFn: () => number;

  constructor(config: ActionResolverConfig = {}) {
    this.littleGirlCaughtProbability = config.littleGirlCaughtProbability ?? 0.3;
    this.randomFn = config.randomFn ?? Math.random;
  }
  /**
   * Resolve all night actions
   */
  resolveNight(
    context: NightActionContext,
    state: GameStateManager
  ): NightResolutionResult {
    const deaths: NightResolutionResult['deaths'] = [];
    let seerResult: NightResolutionResult['seerResult'] = null;

    // 1. Seer check (happens first, before any deaths)
    if (context.seerTarget) {
      const target = state.getPlayer(context.seerTarget);
      if (target) {
        seerResult = {
          targetId: target.id,
          targetName: target.name,
          isWerewolf: target.faction === 'werewolf',
        };
      }
    }

    // 2. Werewolf kill (may be blocked by witch)
    if (context.werewolfTarget && !context.witchSaved) {
      const target = state.getPlayer(context.werewolfTarget);
      if (target && target.isAlive) {
        deaths.push({
          playerId: target.id,
          playerName: target.name,
          cause: 'werewolf_kill',
        });
      }
    }

    // 3. Witch poison
    if (context.witchPoisonTarget) {
      const target = state.getPlayer(context.witchPoisonTarget);
      if (target && target.isAlive) {
        // Check if not already killed by werewolf
        const alreadyDead = deaths.some(d => d.playerId === target.id);
        if (!alreadyDead) {
          deaths.push({
            playerId: target.id,
            playerName: target.name,
            cause: 'witch_poison',
          });
        }
      }
    }

    // 4. Little Girl caught (if she peeked and was caught)
    if (context.littleGirlPeeked && context.littleGirlCaught) {
      const littleGirl = state.getAlivePlayers().find(p => p.roleId === 'little_girl');
      if (littleGirl) {
        const alreadyDead = deaths.some(d => d.playerId === littleGirl.id);
        if (!alreadyDead) {
          deaths.push({
            playerId: littleGirl.id,
            playerName: littleGirl.name,
            cause: 'little_girl_caught',
          });
        }
      }
    }

    // 5. Check couple death cascade
    const couple = state.getCouple();
    if (couple) {
      const coupleDeaths = this.checkCoupleDeath(deaths, couple, state);
      deaths.push(...coupleDeaths);
    }

    return {
      deaths,
      seerResult,
      peacefulNight: deaths.length === 0,
    };
  }

  /**
   * Check if a couple death cascade should occur
   * If one member of a couple dies, the other dies of heartbreak
   */
  private checkCoupleDeath(
    currentDeaths: Array<{ playerId: string; playerName: string; cause: DeathCause }>,
    couple: { player1Id: string; player2Id: string },
    state: GameStateManager
  ): Array<{ playerId: string; playerName: string; cause: DeathCause }> {
    const additionalDeaths: Array<{ playerId: string; playerName: string; cause: DeathCause }> = [];

    // Check if either couple member is in the death list
    const player1Died = currentDeaths.some(d => d.playerId === couple.player1Id);
    const player2Died = currentDeaths.some(d => d.playerId === couple.player2Id);

    // If one died but not the other, add the partner's death
    if (player1Died && !player2Died) {
      const player2 = state.getPlayer(couple.player2Id);
      if (player2 && player2.isAlive) {
        additionalDeaths.push({
          playerId: player2.id,
          playerName: player2.name,
          cause: 'couple_death',
        });
      }
    } else if (player2Died && !player1Died) {
      const player1 = state.getPlayer(couple.player1Id);
      if (player1 && player1.isAlive) {
        additionalDeaths.push({
          playerId: player1.id,
          playerName: player1.name,
          cause: 'couple_death',
        });
      }
    }

    return additionalDeaths;
  }

  /**
   * Check if Little Girl is caught peeking
   * Returns true if caught (random chance based on configured probability)
   */
  checkLittleGirlCaught(): boolean {
    return this.randomFn() < this.littleGirlCaughtProbability;
  }

  /**
   * Apply night resolution to game state
   */
  applyNightResolution(
    result: NightResolutionResult,
    state: GameStateManager,
    usedAntidote: boolean,
    usedPoison: boolean
  ): GameStateManager {
    let newState = state;

    // Apply deaths
    for (const death of result.deaths) {
      newState = newState.killPlayer(death.playerId);
    }

    // Update witch potions
    if (usedAntidote) {
      newState = newState.useAntidote();
    }
    if (usedPoison) {
      newState = newState.usePoison();
    }

    // Clear pending werewolf target
    newState = newState.setPendingWerewolfTarget(null);

    return newState;
  }

  /**
   * Resolve a voting round
   * Takes into account sheriff's 2 votes and couple voting restriction
   */
  resolveVoting(
    votes: Map<string, string | null>,
    state: GameStateManager
  ): {
    eliminated: Player | null;
    isTie: boolean;
    voteCounts: Map<string, string[]>;
    weightedVotes: Map<string, number>;
  } {
    // Count votes with weights
    const voteCounts = new Map<string, string[]>();
    const weightedVotes = new Map<string, number>();

    for (const [voterId, targetId] of votes) {
      if (targetId) {
        // Get vote weight (2 for sheriff, 1 for others)
        const voteWeight = state.getVoteWeight(voterId);

        // Track voters for display
        const voters = voteCounts.get(targetId) ?? [];
        voters.push(voterId);
        voteCounts.set(targetId, voters);

        // Track weighted votes for resolution
        const currentWeight = weightedVotes.get(targetId) ?? 0;
        weightedVotes.set(targetId, currentWeight + voteWeight);
      }
    }

    // Find max weighted vote count
    let maxVotes = 0;
    for (const weight of weightedVotes.values()) {
      maxVotes = Math.max(maxVotes, weight);
    }

    // Check for tie at max votes
    if (maxVotes === 0) {
      return { eliminated: null, isTie: false, voteCounts, weightedVotes };
    }

    const maxVotedIds = Array.from(weightedVotes.entries())
      .filter(([_, weight]) => weight === maxVotes)
      .map(([id]) => id);

    if (maxVotedIds.length > 1) {
      // Tie - no elimination (平票不出)
      return { eliminated: null, isTie: true, voteCounts, weightedVotes };
    }

    // Single player with max votes
    const eliminatedId = maxVotedIds[0];
    const eliminated = eliminatedId ? state.getPlayer(eliminatedId) ?? null : null;

    return { eliminated, isTie: false, voteCounts, weightedVotes };
  }

  /**
   * Validate if a vote is allowed (couple restriction)
   * Couple members cannot vote for each other
   */
  isVoteAllowed(voterId: string, targetId: string, state: GameStateManager): boolean {
    const couple = state.getCouple();
    if (!couple) return true;

    // Check if voter and target are both in the couple
    const voterInCouple = couple.player1Id === voterId || couple.player2Id === voterId;
    const targetInCouple = couple.player1Id === targetId || couple.player2Id === targetId;

    // If both are in the couple (meaning they're voting for each other), disallow
    if (voterInCouple && targetInCouple) {
      return false;
    }

    return true;
  }

  /**
   * Check for couple death cascade after day voting
   */
  checkCoupleDeathAfterVote(
    eliminatedId: string | null,
    state: GameStateManager
  ): { playerId: string; playerName: string; cause: DeathCause } | null {
    if (!eliminatedId) return null;

    const couple = state.getCouple();
    if (!couple) return null;

    const partnerId = state.getPartnerId(eliminatedId);
    if (!partnerId) return null;

    const partner = state.getPlayer(partnerId);
    if (!partner || !partner.isAlive) return null;

    return {
      playerId: partner.id,
      playerName: partner.name,
      cause: 'couple_death',
    };
  }

  /**
   * Resolve hunter revenge
   */
  resolveHunterRevenge(
    decision: TargetDecision,
    state: GameStateManager
  ): {
    target: Player | null;
  } {
    if (!decision.targetId) {
      return { target: null };
    }

    const target = state.getPlayer(decision.targetId);
    if (!target || !target.isAlive) {
      return { target: null };
    }

    return { target };
  }
}

/**
 * Create a new action resolver
 */
export function createActionResolver(config?: ActionResolverConfig): ActionResolver {
  return new ActionResolver(config);
}
