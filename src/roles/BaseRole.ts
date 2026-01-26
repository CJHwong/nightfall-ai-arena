/**
 * Base role class - defines common interface for all roles
 */

import type {
  RoleId,
  Faction,
  ActionPhase,
  RoleDefinition,
  DecisionType,
} from '../types/index.js';
import { ROLE_FACTIONS, ROLE_PRIORITIES } from '../types/index.js';

/**
 * Abstract base class for all game roles
 */
export abstract class BaseRole implements RoleDefinition {
  abstract readonly id: RoleId;

  /** Faction this role belongs to */
  get faction(): Faction {
    return ROLE_FACTIONS[this.id];
  }

  /** Night action priority (lower = earlier) */
  get priority(): number {
    return ROLE_PRIORITIES[this.id];
  }

  /** When this role can act */
  abstract readonly actionPhase: ActionPhase | null;

  /** Decision types this role can make */
  abstract readonly decisionTypes: readonly DecisionType[];

  /** Whether this role acts during night */
  hasNightAction(): boolean {
    return this.actionPhase === 'night';
  }

  /** Whether this role acts on death */
  hasDeathAction(): boolean {
    return this.actionPhase === 'on_death';
  }

  /** Whether this role can make a specific decision type */
  canMakeDecision(type: DecisionType): boolean {
    return this.decisionTypes.includes(type);
  }
}
