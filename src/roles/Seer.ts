/**
 * Seer role - checks one player's faction each night
 */

import type { RoleId, ActionPhase, DecisionType } from '../types/index.js';
import { BaseRole } from './BaseRole.js';

export class Seer extends BaseRole {
  readonly id: RoleId = 'seer';
  readonly actionPhase: ActionPhase | null = 'night';
  readonly decisionTypes: readonly DecisionType[] = ['seer_check', 'discussion', 'vote'];
}
