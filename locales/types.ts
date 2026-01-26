/**
 * Locale types for the game UI
 */

export interface GameLocale {
  /** Locale code (e.g., 'en', 'zh-TW') */
  code: string;
  /** Display name */
  name: string;
  /** List separator (e.g., ', ' or '、') */
  separator: string;

  // Setup UI
  setup: {
    title: string;
    chooseLanguage: string;
    choosePlayerCount: string;
    recommendedPlayers: string;
    enterCount: string;
    chooseRoles: string;
    enterChoice: string;
    chooseModelAssignment: string;
    availableModels: string;
    random: string;
    roundRobin: string;
    teams: string;
    byRole: string;
    byRoleDesc: string;
    noModelsError: string;
    // Human player selection
    chooseHumanPlayers: string;
    humanPlayerDesc: string;
    enterHumanPlayers: string;
    noHumans: string;
    humanPlayersSelected: string;
    // Persona selection
    choosePersonaAssignment: string;
    personaDesc: string;
    personaNone: string;
  };

  // Game UI
  game: {
    title: string;
    strategy: string;
    locale: string;
    players: string;
    roles: string;
    playerAssignments: string;
    pressEnter: string;
  };

  // Game events
  events: {
    gameStarted: (count: number) => string;
    nightFalls: string;
    dayBreaks: string;
    seerWake: string;
    werewolvesWake: string;
    werewolvesSleep: string;
    witchWake: string;
    witchSleep: string;
    cupidWake: string;
    cupidSleep: string;
    coupleMeet: string;
    decidedToKill: string;
    proposedTarget: string;
    checked: string;
    werewolf: string;
    villager: string;
    usedAntidote: string;
    usedPoison: string;
    noPotion: string;
    listening: string;
    voteTied: string;
    eliminated: (name: string) => string;
    peacefulNight: string;
    shotAndKilled: string;
    createdCouple: string;
    becomeCouple: string;
    mixedFaction: string;
    diedOfHeartbreak: string;
    // Thief events
    thiefWake: string;
    thiefSleep: string;
    availableCards: string;
    chose: string;
    keptOriginal: string;
    // Little Girl events
    littleGirlWake: string;
    caughtPeeking: string;
    sawWerewolves: string;
    choseNotToPeek: string;
  };

  // End game
  endGame: {
    survivors: string;
    casualties: string;
    modelPerformance: string;
    gameComplete: (winner: string) => string;
    werewolfFaction: string;
    villagerFaction: string;
  };
}

export type LocaleCode = 'en' | 'zh-TW';
