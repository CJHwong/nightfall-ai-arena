/**
 * Cupid role - creates a couple on the first night
 *
 * Cupid selects two players to become a couple:
 * - Couple members cannot vote for each other
 * - When one dies, the other dies of heartbreak
 * - If the couple is mixed faction (werewolf + villager), they become a third faction
 *   and win only if they are the last two survivors
 */

import type { RoleId, ActionPhase, DecisionType } from '../types/index.js';
import { BaseRole } from './BaseRole.js';

export class Cupid extends BaseRole {
  readonly id: RoleId = 'cupid';
  readonly actionPhase: ActionPhase | null = 'night';
  readonly decisionTypes: readonly DecisionType[] = ['cupid_select', 'discussion', 'vote'];
}
