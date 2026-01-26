/**
 * Werewolf role - kills one player each night
 */

import type { RoleId, ActionPhase, DecisionType } from '../types/index.js';
import { BaseRole } from './BaseRole.js';

export class Werewolf extends BaseRole {
  readonly id: RoleId = 'werewolf';
  readonly actionPhase: ActionPhase | null = 'night';
  readonly decisionTypes: readonly DecisionType[] = ['werewolf_target', 'discussion', 'vote'];
}
