/**
 * Witch role - has one antidote and one poison
 */

import type { RoleId, ActionPhase, DecisionType } from '../types/index.js';
import { BaseRole } from './BaseRole.js';

export class Witch extends BaseRole {
  readonly id: RoleId = 'witch';
  readonly actionPhase: ActionPhase | null = 'night';
  readonly decisionTypes: readonly DecisionType[] = ['witch_save', 'witch_poison', 'discussion', 'vote'];
}
