/**
 * Role registry - lookup and instantiation of roles
 */

import type { RoleId } from '../types/index.js';
import { BaseRole } from './BaseRole.js';
import { Villager } from './Villager.js';
import { Werewolf } from './Werewolf.js';
import { Seer } from './Seer.js';
import { Witch } from './Witch.js';
import { Hunter } from './Hunter.js';
import { Cupid } from './Cupid.js';
import { Thief } from './Thief.js';
import { LittleGirl } from './LittleGirl.js';

/** All role classes */
const ROLE_CLASSES: Record<RoleId, new () => BaseRole> = {
  villager: Villager,
  werewolf: Werewolf,
  seer: Seer,
  witch: Witch,
  hunter: Hunter,
  cupid: Cupid,
  thief: Thief,
  little_girl: LittleGirl,
};

/** Singleton instances of roles */
const roleInstances = new Map<RoleId, BaseRole>();

/**
 * Get role instance by ID (singleton)
 */
export function getRole(roleId: RoleId): BaseRole {
  let role = roleInstances.get(roleId);
  if (!role) {
    const RoleClass = ROLE_CLASSES[roleId];
    if (!RoleClass) {
      throw new Error(`Unknown role: ${roleId}`);
    }
    role = new RoleClass();
    roleInstances.set(roleId, role);
  }
  return role;
}

/**
 * Get all available role IDs
 */
export function getAllRoleIds(): readonly RoleId[] {
  return Object.keys(ROLE_CLASSES) as RoleId[];
}

/**
 * Check if a role ID is valid
 */
export function isValidRoleId(roleId: string): roleId is RoleId {
  return roleId in ROLE_CLASSES;
}

/**
 * Get roles that have night actions, sorted by priority
 */
export function getNightActionRoles(): readonly BaseRole[] {
  return getAllRoleIds()
    .map(id => getRole(id))
    .filter(role => role.hasNightAction())
    .sort((a, b) => a.priority - b.priority);
}

/**
 * Get roles that have death actions
 */
export function getDeathActionRoles(): readonly BaseRole[] {
  return getAllRoleIds()
    .map(id => getRole(id))
    .filter(role => role.hasDeathAction());
}

// Re-export individual role classes
export { Villager, Werewolf, Seer, Witch, Hunter, Cupid, Thief, LittleGirl };
