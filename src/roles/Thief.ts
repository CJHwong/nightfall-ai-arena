/**
 * Thief role - can swap identity from extra cards on first night
 *
 * When the Thief is in the game:
 * - 2 extra villager cards are added to the role pool
 * - On the first night, the Thief sees two cards not dealt to players
 * - The Thief can choose to take one of these cards (swapping their identity)
 * - The Thief can also pass and keep their role
 * - EXCEPTION: If both cards are Werewolves, the Thief MUST take one
 */

import type { RoleId, ActionPhase, DecisionType } from '../types/index.js';
import { BaseRole } from './BaseRole.js';

export class Thief extends BaseRole {
  readonly id: RoleId = 'thief';
  readonly actionPhase: ActionPhase | null = 'night';
  readonly decisionTypes: readonly DecisionType[] = ['thief_swap', 'discussion', 'vote'];
}
