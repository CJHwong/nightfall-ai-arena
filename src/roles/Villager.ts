/**
 * Villager role - no special abilities
 */

import type { RoleId, ActionPhase, DecisionType } from '../types/index.js';
import { BaseRole } from './BaseRole.js';

export class Villager extends BaseRole {
  readonly id: RoleId = 'villager';
  readonly actionPhase: ActionPhase | null = null;
  readonly decisionTypes: readonly DecisionType[] = ['discussion', 'vote'];
}
