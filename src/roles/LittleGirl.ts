/**
 * Little Girl role - can peek during werewolf turn at the risk of being caught
 *
 * During the werewolf turn:
 * - The Little Girl can choose to peek (partially open eyes)
 * - If she peeks, she may see who the werewolves are
 * - However, if the werewolves notice her, she is killed immediately
 * - The risk of being caught is determined by game mechanics (chance-based or werewolf decision)
 */

import type { RoleId, ActionPhase, DecisionType } from '../types/index.js';
import { BaseRole } from './BaseRole.js';

export class LittleGirl extends BaseRole {
  readonly id: RoleId = 'little_girl';
  readonly actionPhase: ActionPhase | null = 'night';
  readonly decisionTypes: readonly DecisionType[] = ['little_girl_peek', 'discussion', 'vote'];
}
