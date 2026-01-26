/**
 * Role system exports
 */

export { BaseRole } from './BaseRole.js';
export { Villager } from './Villager.js';
export { Werewolf } from './Werewolf.js';
export { Seer } from './Seer.js';
export { Witch } from './Witch.js';
export { Hunter } from './Hunter.js';
export {
  getRole,
  getAllRoleIds,
  isValidRoleId,
  getNightActionRoles,
  getDeathActionRoles,
} from './RoleRegistry.js';
