/**
 * Werewolf consensus - multi-wolf target agreement
 */

import type { Player, TargetDecision } from '../types/index.js';

/**
 * Result of werewolf consensus
 */
export interface ConsensusResult {
  /** Agreed target (null if no consensus) */
  targetId: string | null;
  /** All votes from werewolves */
  votes: Map<string, string>;
  /** Whether consensus was reached */
  hasConsensus: boolean;
  /** Combined reasoning from werewolves */
  reasoning: string;
}

/**
 * Determine werewolf kill target through consensus
 *
 * Rules:
 * - If only one werewolf, their choice is final
 * - If multiple werewolves, majority wins
 * - In case of tie, first werewolf's choice wins (alpha wolf)
 */
export function resolveWerewolfConsensus(
  decisions: Map<string, TargetDecision>,
  werewolves: readonly Player[]
): ConsensusResult {
  const votes = new Map<string, string>();
  const reasonings: string[] = [];

  // Collect votes and reasoning
  for (const wolf of werewolves) {
    const decision = decisions.get(wolf.id);
    if (decision?.targetId) {
      votes.set(wolf.id, decision.targetId);
    }
    if (decision?.reasoning) {
      reasonings.push(`${wolf.name}: ${decision.reasoning}`);
    }
  }

  const combinedReasoning = reasonings.join(' | ');

  // Count votes per target
  const targetCounts = new Map<string, number>();
  for (const targetId of votes.values()) {
    targetCounts.set(targetId, (targetCounts.get(targetId) ?? 0) + 1);
  }

  // No votes at all
  if (targetCounts.size === 0) {
    return {
      targetId: null,
      votes,
      hasConsensus: false,
      reasoning: combinedReasoning || 'No target selected',
    };
  }

  // Single wolf or unanimous decision
  if (targetCounts.size === 1) {
    const targetId = Array.from(targetCounts.keys())[0] ?? null;
    return {
      targetId,
      votes,
      hasConsensus: true,
      reasoning: combinedReasoning,
    };
  }

  // Find majority or fallback to alpha wolf
  let maxCount = 0;
  let maxTargets: string[] = [];

  for (const [targetId, count] of targetCounts) {
    if (count > maxCount) {
      maxCount = count;
      maxTargets = [targetId];
    } else if (count === maxCount) {
      maxTargets.push(targetId);
    }
  }

  // Clear majority
  if (maxTargets.length === 1) {
    return {
      targetId: maxTargets[0] ?? null,
      votes,
      hasConsensus: true,
      reasoning: combinedReasoning,
    };
  }

  // Tie - alpha wolf (first werewolf in list) decides
  const alphaWolf = werewolves[0];
  if (alphaWolf) {
    const alphaChoice = votes.get(alphaWolf.id);
    if (alphaChoice) {
      return {
        targetId: alphaChoice,
        votes,
        hasConsensus: false, // Partial consensus
        reasoning: combinedReasoning,
      };
    }
  }

  // Fallback to first max target
  return {
    targetId: maxTargets[0] ?? null,
    votes,
    hasConsensus: false,
    reasoning: combinedReasoning,
  };
}

/**
 * Werewolf consensus manager
 */
export class WerewolfConsensus {
  private decisions = new Map<string, TargetDecision>();

  /**
   * Add a werewolf's target decision
   */
  addDecision(wolfId: string, decision: TargetDecision): void {
    this.decisions.set(wolfId, decision);
  }

  /**
   * Get all decisions
   */
  getDecisions(): ReadonlyMap<string, TargetDecision> {
    return this.decisions;
  }

  /**
   * Resolve consensus
   */
  resolve(werewolves: readonly Player[]): ConsensusResult {
    return resolveWerewolfConsensus(this.decisions, werewolves);
  }

  /**
   * Clear decisions for next night
   */
  clear(): void {
    this.decisions.clear();
  }
}

/**
 * Create a new werewolf consensus manager
 */
export function createWerewolfConsensus(): WerewolfConsensus {
  return new WerewolfConsensus();
}
