/**
 * Core game logic exports
 */

export { GameStateManager, createInitialState } from './GameState.js';
export { PhaseManager, createPhaseManager, isValidTransition, getValidTransitions } from './PhaseManager.js';
export { VictoryChecker, createVictoryChecker, checkVictory, type VictoryResult } from './VictoryChecker.js';
export {
  ActionResolver,
  createActionResolver,
  type ActionResolverConfig,
  type NightActionContext,
  type NightResolutionResult,
} from './ActionResolver.js';
export {
  WerewolfConsensus,
  createWerewolfConsensus,
  resolveWerewolfConsensus,
  type ConsensusResult,
} from './WerewolfConsensus.js';
export { GameEngine, createGameEngine, type GameEngineOptions } from './GameEngine.js';
