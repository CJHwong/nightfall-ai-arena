/**
 * Hunter role - shoots one player when dying
 */

import type { RoleId, ActionPhase, DecisionType } from '../types/index.js';
import { BaseRole } from './BaseRole.js';

export class Hunter extends BaseRole {
  readonly id: RoleId = 'hunter';
  readonly actionPhase: ActionPhase | null = 'on_death';
  readonly decisionTypes: readonly DecisionType[] = ['hunter_revenge', 'discussion', 'vote'];
}
