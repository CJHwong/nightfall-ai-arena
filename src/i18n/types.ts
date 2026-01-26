/**
 * i18n type definitions
 */

import type { RoleId, Faction, GamePhase, DeathCause, Locale } from '../types/index.js';

/** Role localization */
export interface RoleStrings {
  readonly name: string;
  readonly description: string;
}

/** All localized strings for the game */
export interface I18nStrings {
  readonly locale: Locale;

  readonly roles: Record<RoleId, RoleStrings>;
  readonly factions: Record<Faction, string>;
  readonly phases: Record<GamePhase, string>;
  readonly deathCauses: Record<DeathCause, string>;

  /** Keywords that indicate abstaining from a vote (used for LLM response parsing) */
  readonly abstainKeywords: readonly string[];

  /** UI strings for game status messages */
  readonly ui: {
    readonly thinking: string;
    readonly consideringPeek: string;
    readonly consideringAntidote: string;
    readonly consideringPoison: string;
    readonly preparingToSpeak: string;
    readonly listening: string;
    readonly decidingVote: string;
    readonly choosingRevengeTarget: string;
    readonly lookingAtCards: string;
    readonly selectingCouple: string;
    readonly becomeCouple: string;
    readonly mixedFactionCouple: string;
    readonly werewolfAllies: (allies: string[]) => string;
    readonly cupidSecrecyWarning: string;
    readonly littleGirlStrategyWarning: string;
    readonly checkedPlayer: (targetName: string, faction: string) => string;
    readonly saidPrefix: (speakerName: string) => string;
    readonly shotPlayer: (hunterName: string, targetName: string) => string;
    readonly couplePartnerInfo: (partnerName: string, partnerRole: string, isMixed: boolean) => string;
    readonly diedOfHeartbreak: (playerName: string, partnerName: string) => string;
    readonly thiefChoseRole: (roleName: string) => string;
    readonly thiefKeptRole: string;
    readonly littleGirlCaught: string;
    readonly littleGirlSawWerewolves: (names: readonly string[]) => string;
    readonly roleListHeader: string;
    readonly recentEvents: string;
    readonly knownFactions: string;
    readonly coupleWinDesc: string;
    readonly separator: string;
    readonly roundInfo: (round: number) => string;
    readonly firstRoundWarning: string;
    readonly werewolfDiscussing: string;
    readonly werewolfSaid: (wolfName: string, target: string, message: string) => string;
  };

  readonly messages: {
    readonly playerDied: (name: string, cause: string) => string;
    readonly werewolvesWin: string;
    readonly villagersWin: string;
    readonly coupleWin: string;
    readonly nightFalls: string;
    readonly dayBreaks: string;
    readonly votingBegins: string;
    readonly noElimination: string;
    readonly playerEliminated: (name: string) => string;
    readonly peacefulNight: string;
    readonly gameStart: (playerCount: number) => string;
    readonly roundStart: (round: number) => string;
  };

  readonly prompts: {
    readonly gameRules: string;
    readonly identityReminder: (playerName: string, roleName: string, faction: string) => string;
    readonly systemRole: (roleName: string, faction: string) => string;
    readonly languageInstruction: string;
    readonly voteRequest: (candidates: string[], selfName?: string) => string;
    readonly discussionRequest: string;
    readonly werewolfTargetRequest: (allies: string[], validTargets: string[]) => string;
    readonly werewolfDiscussRequest: (allies: string[], validTargets: string[], previousMessages: string[]) => string;
    readonly seerCheckRequest: (candidates: string[], alreadyChecked?: readonly string[]) => string;
    readonly witchSavePrompt: (targetName: string) => string;
    readonly witchPoisonPrompt: (candidates: string[]) => string;
    readonly hunterRevengePrompt: (candidates: string[]) => string;
    readonly gameContext: (alivePlayers: string[], deadPlayers: string[]) => string;
    readonly listenRequest: (playerName: string, roleName: string) => string;
    // New role prompts
    readonly cupidSelectRequest: (candidates: string[]) => string;
    readonly thiefSwapPrompt: (card1: string, card2: string, mustChoose: boolean) => string;
    readonly littleGirlPeekPrompt: string;
    readonly coupleRevealMessage: (partnerName: string, partnerRole: string, isMixed: boolean) => string;
    readonly responseFormat: {
      readonly targetSelection: string;
      readonly discussion: string;
      readonly yesNo: string;
      readonly listen: string;
      readonly coupleSelection: string;
      readonly cardSelection: string;
      readonly werewolfDiscuss: string;
    };
  };

  /** Formatter labels for terminal output */
  readonly formatter: {
    readonly night: string;
    readonly day: string;
    readonly internalReasoning: string;
    readonly publicSpeech: string;
    readonly action: string;
    readonly target: string;
    readonly result: string;
    readonly vote: string;
    readonly abstain: string;
    readonly seerTurn: string;
    readonly werewolfTurn: string;
    readonly witchTurn: string;
    readonly hunterTurn: string;
    readonly discussionPhase: string;
    readonly votingPhase: string;
    readonly isWerewolf: string;
    readonly isVillager: string;
    readonly saved: string;
    readonly poisoned: string;
    readonly killed: string;
    readonly noAction: string;
  };
}
