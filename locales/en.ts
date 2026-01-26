/**
 * English locale
 */

import type { GameLocale } from './types.js';

export const en: GameLocale = {
  code: 'en',
  name: 'English',
  separator: ', ',

  setup: {
    title: '🐺 AI Werewolves - Game Setup',
    chooseLanguage: 'Choose Language',
    choosePlayerCount: 'Choose Player Count',
    recommendedPlayers: 'Recommended: 6-10 players',
    enterCount: 'Enter count',
    chooseRoles: 'Choose Role Distribution',
    enterChoice: 'Enter choice',
    chooseModelAssignment: 'Choose Model Assignment',
    availableModels: 'Available models',
    random: 'Random',
    roundRobin: 'Round-robin',
    teams: 'Teams',
    byRole: 'By Role',
    byRoleDesc: 'Werewolves use first model, others use second',
    noModelsError: 'No models configured! Edit config.ts to add models.',
    // Human player selection
    chooseHumanPlayers: 'Add Human Players?',
    humanPlayerDesc: 'Enter player numbers to play as human (comma-separated)',
    enterHumanPlayers: 'Human players',
    noHumans: 'None (all AI)',
    humanPlayersSelected: 'Human players',
    // Persona selection
    choosePersonaAssignment: 'Choose Personality Assignment',
    personaDesc: 'Give each agent a unique personality',
    personaNone: 'None (default behavior)',
  },

  game: {
    title: 'AI Werewolves',
    strategy: 'Strategy',
    locale: 'Locale',
    players: 'Players',
    roles: 'Roles',
    playerAssignments: 'Player Assignments',
    pressEnter: 'Press Enter to start the game...',
  },

  events: {
    gameStarted: (count) => `Game started with ${count} players`,
    nightFalls: 'Night falls, everyone close your eyes',
    dayBreaks: 'Day breaks, everyone open your eyes',
    seerWake: 'Seer, wake up',
    werewolvesWake: 'Werewolves, wake up',
    werewolvesSleep: 'Werewolves, close your eyes',
    witchWake: 'Witch, wake up',
    witchSleep: 'Witch, close your eyes',
    cupidWake: 'Cupid, wake up',
    cupidSleep: 'Cupid, close your eyes',
    coupleMeet: 'Couple, wake up',
    decidedToKill: 'Decided to kill',
    proposedTarget: 'Proposes to kill',
    checked: 'Checked',
    werewolf: 'WEREWOLF!',
    villager: 'Villager',
    usedAntidote: 'Used antidote to save',
    usedPoison: 'Used poison on',
    noPotion: 'Chose not to use any potion',
    listening: 'listening',
    voteTied: 'Vote tied - no elimination',
    eliminated: (name) => `${name} is eliminated`,
    peacefulNight: 'Peaceful night - no deaths',
    shotAndKilled: 'Shot and killed',
    createdCouple: 'Created couple',
    becomeCouple: 'become a couple',
    mixedFaction: '(Mixed faction - Third Party)',
    diedOfHeartbreak: 'died of heartbreak',
    // Thief events
    thiefWake: 'Thief, wake up',
    thiefSleep: 'Thief, close your eyes',
    availableCards: 'Available cards',
    chose: 'Chose',
    keptOriginal: 'kept original',
    // Little Girl events
    littleGirlWake: 'Little Girl may peek',
    caughtPeeking: 'Caught peeking!',
    sawWerewolves: 'Saw werewolves',
    choseNotToPeek: 'Chose not to peek',
  },

  endGame: {
    survivors: 'Survivors',
    casualties: 'Casualties',
    modelPerformance: 'Model Performance',
    gameComplete: (winner) => `Game complete! Winner: ${winner} faction`,
    werewolfFaction: 'Werewolf',
    villagerFaction: 'Villager',
  },
};
