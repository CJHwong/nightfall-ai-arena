/**
 * Role definitions for the Werewolf game
 */

/** Available role identifiers */
export type RoleId = 'werewolf' | 'villager' | 'seer' | 'witch' | 'hunter'
  | 'cupid' | 'thief' | 'little_girl';

/** Faction a player belongs to */
export type Faction = 'werewolf' | 'villager';

/** When a role can take action */
export type ActionPhase = 'night' | 'day' | 'on_death';

/** Definition of a role's capabilities */
export interface RoleDefinition {
  readonly id: RoleId;
  readonly faction: Faction;
  readonly actionPhase: ActionPhase | null;
  readonly priority: number; // Lower = acts earlier in night
}

/** Map of role ID to faction for quick lookup */
export const ROLE_FACTIONS: Record<RoleId, Faction> = {
  werewolf: 'werewolf',
  villager: 'villager',
  seer: 'villager',
  witch: 'villager',
  hunter: 'villager',
  cupid: 'villager',
  thief: 'villager',      // starts as villager, may change after swap
  little_girl: 'villager',
} as const;

/**
 * Night action priority (lower = earlier)
 * Order per game rules:
 * Round 1: 小偷 → 丘比特 → 情侶相認 → 預言家 → 狼人(+小女孩) → 女巫
 * Round 2+: 預言家 → 狼人(+小女孩) → 女巫
 * (Thief → Cupid → Couple Reveal → Seer → Werewolf(+Little Girl) → Witch)
 */
export const ROLE_PRIORITIES: Record<RoleId, number> = {
  thief: 0,       // Thief picks identity (小偷回合) - Round 1 only
  cupid: 1,       // Cupid creates couple (丘比特回合) - Round 1 only
  seer: 2,        // Seer checks (預言家醒過來)
  werewolf: 3,    // Werewolves select target (狼人醒過來)
  little_girl: 3, // Simultaneous with werewolves (can peek)
  witch: 4,       // Witch decides - sees wolf target, can save/poison (女巫醒過來)
  villager: 99,   // No night action
  hunter: 99,     // Acts on death, not during night
} as const;
