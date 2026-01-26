/**
 * Prompt builder - constructs localized prompts for LLM agents
 */

import type {
  Locale,
  Player,
  GameEvent,
  DecisionType,
  Faction,
  RoleId,
  Persona,
} from '../types/index.js';
import { getI18n, type I18nStrings } from '../i18n/index.js';
import type { FilteredGameView } from '../isolation/index.js';

/**
 * Context for building prompts
 */
export interface PromptContext {
  readonly player: Player;
  readonly allPlayers: readonly Player[];
  readonly view: FilteredGameView;
  readonly round: number;
  readonly decisionType: DecisionType;
  readonly validTargets?: readonly string[] | undefined;
  readonly additionalContext?: Record<string, unknown> | undefined;
  /** Suspicion levels for each player (-1 to 1, where 1 = suspected werewolf) */
  readonly suspicions?: ReadonlyMap<string, number> | undefined;
}

/**
 * Builds prompts for LLM agents with proper localization
 */
export class PromptBuilder {
  private readonly i18n: I18nStrings;

  constructor(locale: Locale) {
    this.i18n = getI18n(locale);
  }

  /**
   * Build the system prompt for an agent
   */
  buildSystemPrompt(player: Player, allPlayers: readonly Player[]): string {
    const role = this.i18n.roles[player.roleId];
    const faction = this.i18n.factions[player.faction];

    const parts: string[] = [
      // Game rules first - comprehensive understanding of the game
      this.i18n.prompts.gameRules,
      '',
      '═'.repeat(40),
      '',
      // Player identity
      this.i18n.prompts.systemRole(role.name, faction),
      '',
      `${role.description}`,
      '',
      this.i18n.prompts.languageInstruction,
    ];

    // Add persona section if player has one
    if (player.persona) {
      parts.push('');
      parts.push(this.buildPersonaSection(player.persona));
    }

    // Add known allies for werewolves
    if (player.faction === 'werewolf') {
      const allies = allPlayers
        .filter(p => p.faction === 'werewolf' && p.id !== player.id)
        .map(p => p.name);

      if (allies.length > 0) {
        parts.push('');
        parts.push(this.i18n.ui.werewolfAllies(allies));
      }
    }

    // Add secrecy warning for Cupid - they must NEVER reveal couple info
    if (player.roleId === 'cupid') {
      parts.push('');
      parts.push(this.i18n.ui.cupidSecrecyWarning);
    }

    // Add strategy warning for Little Girl - use intel wisely, faction win > survival
    if (player.roleId === 'little_girl') {
      parts.push('');
      parts.push(this.i18n.ui.littleGirlStrategyWarning);
    }

    return parts.join('\n');
  }

  /**
   * Build persona section for system prompt
   * Creates a forceful personality instruction that differentiates agent speech
   */
  private buildPersonaSection(persona: Persona): string {
    const isZh = this.i18n.locale === 'zh-TW';

    const header = isZh ? '═'.repeat(20) + ' 你的說話風格 ' + '═'.repeat(20) : '═'.repeat(20) + ' YOUR SPEAKING STYLE ' + '═'.repeat(20);

    const priorityNote = isZh
      ? `🏆【最高優先：贏得遊戲】
你的首要目標是幫助你的陣營獲勝！性格只是你說話的方式，不是你的目標。
做出能贏的決策，然後用你的性格風格來表達。`
      : `🏆【TOP PRIORITY: WIN THE GAME】
Your #1 goal is helping your faction WIN! Personality is just HOW you speak, not your goal.
Make winning decisions, then express them in your character's style.`;

    const styleIntro = isZh
      ? `你的說話風格是【${persona.styleLabel}】。用這種風格來表達你的策略想法。`
      : `Your speaking style is【${persona.styleLabel}】. Express your strategic thoughts in this style.`;

    const rulesLabel = isZh ? '說話規則：' : 'Speech Rules:';
    const examplesLabel = isZh ? '範例台詞：' : 'Example Lines:';
    const forbiddenLabel = isZh ? '禁止使用的句式：' : 'Forbidden Phrases:';
    const finalInstruction = isZh
      ? '用這種風格說話，但永遠記住：贏得遊戲比演戲更重要。'
      : 'Speak in this style, but always remember: WINNING matters more than acting.';

    const parts: string[] = [
      header,
      '',
      priorityNote,
      '',
      styleIntro,
      '',
      rulesLabel,
      ...persona.voiceRules.map((rule, i) => `${i + 1}. ${rule}`),
    ];

    if (persona.exampleLines && persona.exampleLines.length > 0) {
      parts.push('');
      parts.push(examplesLabel);
      parts.push(...persona.exampleLines);
    }

    if (persona.forbiddenPhrases && persona.forbiddenPhrases.length > 0) {
      parts.push('');
      parts.push(forbiddenLabel);
      parts.push(...persona.forbiddenPhrases.map(p => `❌ "${p}"`));
    }

    parts.push('');
    parts.push(finalInstruction);

    return parts.join('\n');
  }

  /**
   * Build context prompt with current game state
   */
  buildContextPrompt(ctx: PromptContext): string {
    const alivePlayers = ctx.allPlayers.filter(p => p.isAlive).map(p => p.name);
    const deadPlayers = ctx.allPlayers.filter(p => !p.isAlive).map(p => p.name);

    // Get role and faction names for identity reminder
    const role = this.i18n.roles[ctx.player.roleId];
    const faction = this.i18n.factions[ctx.player.faction];

    // Build role distribution list (what roles are in this game)
    const roleList = this.buildRoleList(ctx.allPlayers);

    const parts: string[] = [
      // Identity reminder at the start of every turn
      this.i18n.prompts.identityReminder(ctx.player.name, role.name, faction),
      '',
      // Role list - so players know what roles exist in this game
      roleList,
      '',
      this.i18n.prompts.gameContext(alivePlayers, deadPlayers),
    ];

    // Add round information
    parts.push(this.i18n.ui.roundInfo(ctx.round));

    // Round 1 warning - ALWAYS show if round 1 to prevent hallucinations
    // This must come before events so the LLM sees it first
    if (ctx.round === 1) {
      parts.push('');
      parts.push(this.i18n.ui.firstRoundWarning);
    }

    // Add recent events summary (if any)
    const recentEvents = this.summarizeRecentEvents(ctx.view.events, ctx.round);
    if (recentEvents) {
      parts.push('');
      parts.push(recentEvents);
    }

    // Add known faction information
    const factionInfo = this.buildFactionInfo(ctx.view, ctx.player, ctx.allPlayers);
    if (factionInfo) {
      parts.push('');
      parts.push(factionInfo);
    }

    // Add suspicion levels if available
    const suspicionInfo = this.buildSuspicionInfo(ctx.suspicions, ctx.player, ctx.allPlayers);
    if (suspicionInfo) {
      parts.push('');
      parts.push(suspicionInfo);
    }

    return parts.join('\n');
  }

  /**
   * Build the action prompt for a specific decision type
   */
  buildActionPrompt(ctx: PromptContext): string {
    const { decisionType, validTargets, additionalContext } = ctx;
    const targetNames = validTargets?.map(id => {
      const player = ctx.allPlayers.find(p => p.id === id);
      return player?.name ?? id;
    }) ?? [];

    switch (decisionType) {
      case 'werewolf_target': {
        const allies = ctx.allPlayers
          .filter(p => p.faction === 'werewolf' && p.id !== ctx.player.id && p.isAlive)
          .map(p => p.name);
        return [
          this.i18n.prompts.werewolfTargetRequest(allies, targetNames),
          '',
          this.i18n.prompts.responseFormat.targetSelection,
        ].join('\n');
      }

      case 'werewolf_discuss': {
        const allies = ctx.allPlayers
          .filter(p => p.faction === 'werewolf' && p.id !== ctx.player.id && p.isAlive)
          .map(p => p.name);
        const previousMessages = additionalContext?.['previousMessages'] as string[] | undefined ?? [];
        return [
          this.i18n.prompts.werewolfDiscussRequest(allies, targetNames, previousMessages),
          '',
          this.i18n.prompts.responseFormat.werewolfDiscuss,
        ].join('\n');
      }

      case 'seer_check': {
        // Build list of already checked players for the Seer
        const alreadyChecked: string[] = [];
        for (const [playerId, faction] of ctx.view.knownFactions) {
          if (playerId !== ctx.player.id) {
            const targetPlayer = ctx.allPlayers.find(p => p.id === playerId);
            const displayName = targetPlayer?.name ?? playerId;
            const factionName = this.i18n.factions[faction];
            alreadyChecked.push(`${displayName}：${factionName}`);
          }
        }
        return [
          this.i18n.prompts.seerCheckRequest(targetNames, alreadyChecked),
          '',
          this.i18n.prompts.responseFormat.targetSelection,
        ].join('\n');
      }

      case 'witch_save': {
        const targetName = additionalContext?.['targetName'] as string | undefined ?? 'unknown';
        return [
          this.i18n.prompts.witchSavePrompt(targetName),
          '',
          this.i18n.prompts.responseFormat.yesNo,
        ].join('\n');
      }

      case 'witch_poison':
        return [
          this.i18n.prompts.witchPoisonPrompt(targetNames),
          '',
          this.i18n.prompts.responseFormat.targetSelection,
        ].join('\n');

      case 'hunter_revenge':
        return [
          this.i18n.prompts.hunterRevengePrompt(targetNames),
          '',
          this.i18n.prompts.responseFormat.targetSelection,
        ].join('\n');

      case 'discussion':
        return [
          this.i18n.prompts.discussionRequest,
          '',
          this.i18n.prompts.responseFormat.discussion,
        ].join('\n');

      case 'vote':
        return [
          this.i18n.prompts.voteRequest(targetNames, ctx.player.name),
          '',
          this.i18n.prompts.responseFormat.targetSelection,
        ].join('\n');

      case 'listen': {
        // Listen request - player should form opinion without speaking
        const roleName = this.i18n.roles[ctx.player.roleId].name;
        return [
          this.i18n.prompts.listenRequest(ctx.player.name, roleName),
          '',
          this.i18n.prompts.responseFormat.listen,
        ].join('\n');
      }

      // New role decision types
      case 'cupid_select':
        return [
          this.i18n.prompts.cupidSelectRequest(targetNames),
          '',
          this.i18n.prompts.responseFormat.coupleSelection,
        ].join('\n');

      case 'thief_swap': {
        const card1 = additionalContext?.['card1Name'] as string | undefined ?? 'Unknown';
        const card2 = additionalContext?.['card2Name'] as string | undefined ?? 'Unknown';
        const mustChoose = additionalContext?.['mustChoose'] as boolean | undefined ?? false;
        return [
          this.i18n.prompts.thiefSwapPrompt(card1, card2, mustChoose),
          '',
          this.i18n.prompts.responseFormat.cardSelection,
        ].join('\n');
      }

      case 'little_girl_peek':
        return [
          this.i18n.prompts.littleGirlPeekPrompt,
          '',
          this.i18n.prompts.responseFormat.yesNo,
        ].join('\n');

      case 'sheriff_campaign':
      case 'sheriff_speech':
      case 'sheriff_vote':
        // Sheriff-related prompts (to be implemented fully later)
        return [
          this.i18n.prompts.discussionRequest,
          '',
          this.i18n.prompts.responseFormat.discussion,
        ].join('\n');

      default: {
        // Handle unknown decision types gracefully
        return 'Please make a decision.';
      }
    }
  }

  /**
   * Build a complete prompt for an agent
   */
  buildFullPrompt(ctx: PromptContext): {
    system: string;
    user: string;
  } {
    const system = this.buildSystemPrompt(ctx.player, ctx.allPlayers);
    const context = this.buildContextPrompt(ctx);
    const action = this.buildActionPrompt(ctx);

    return {
      system,
      user: [context, '', action].join('\n'),
    };
  }

  /**
   * Build the list of roles in this game
   */
  private buildRoleList(allPlayers: readonly Player[]): string {
    // Count roles
    const roleCounts = new Map<RoleId, number>();
    for (const player of allPlayers) {
      const count = roleCounts.get(player.roleId) ?? 0;
      roleCounts.set(player.roleId, count + 1);
    }

    // Build role list string
    const roleStrings: string[] = [];
    for (const [roleId, count] of roleCounts) {
      const roleName = this.i18n.roles[roleId].name;
      roleStrings.push(`${roleName}×${count}`);
    }

    const separator = this.i18n.locale === 'zh-TW' ? '、' : ', ';
    return `${this.i18n.ui.roleListHeader}${roleStrings.join(separator)}`;
  }

  /**
   * Summarize recent events for context
   * Includes all relevant events from the current and previous round
   */
  private summarizeRecentEvents(events: readonly GameEvent[], currentRound: number): string | null {
    // Include events from the current round and previous round for full context
    const relevantEvents = events.filter(e =>
      e.round >= Math.max(0, currentRound - 1) &&
      (e.type === 'death' || e.type === 'vote_result' || e.type === 'discussion' ||
       e.type === 'night_summary' || e.type === 'seer_result' || e.type === 'hunter_revenge' ||
       e.type === 'couple_reveal' || e.type === 'couple_death' || e.type === 'thief_swap' ||
       e.type === 'little_girl_peek')
    );

    if (relevantEvents.length === 0) {
      return null;
    }

    const summaries: string[] = [];

    for (const event of relevantEvents) {
      if (event.type === 'death') {
        summaries.push(this.i18n.messages.playerDied(
          event.playerName,
          this.i18n.deathCauses[event.cause]
        ));
      } else if (event.type === 'vote_result') {
        if (event.eliminatedName) {
          summaries.push(this.i18n.messages.playerEliminated(event.eliminatedName));
        } else if (event.isTie) {
          summaries.push(this.i18n.messages.noElimination);
        }
      } else if (event.type === 'discussion') {
        summaries.push(`${this.i18n.ui.saidPrefix(event.speakerName)} "${event.message}"`);
      } else if (event.type === 'seer_result') {
        // Seer sees their own check results
        const factionName = this.i18n.factions[event.faction];
        summaries.push(this.i18n.ui.checkedPlayer(event.targetName, factionName));
      } else if (event.type === 'night_summary') {
        if (event.peacefulNight) {
          summaries.push(this.i18n.messages.peacefulNight);
        }
      } else if (event.type === 'hunter_revenge') {
        summaries.push(this.i18n.ui.shotPlayer(event.hunterName, event.targetName));
      } else if (event.type === 'couple_reveal') {
        // Couple members see who their partner is
        const partnerRole = this.i18n.roles[event.player2Role].name;
        summaries.push(this.i18n.ui.couplePartnerInfo(
          event.player2Name,
          partnerRole,
          event.isMixedFaction
        ));
      } else if (event.type === 'couple_death') {
        summaries.push(this.i18n.ui.diedOfHeartbreak(event.playerName, event.partnerName));
      } else if (event.type === 'thief_swap') {
        // Thief sees their swap result
        if (event.chosenRole) {
          const roleName = this.i18n.roles[event.chosenRole].name;
          summaries.push(this.i18n.ui.thiefChoseRole(roleName));
        } else {
          summaries.push(this.i18n.ui.thiefKeptRole);
        }
      } else if (event.type === 'little_girl_peek') {
        // Little girl sees her peek result
        if (event.peeked) {
          if (event.caught) {
            summaries.push(this.i18n.ui.littleGirlCaught);
          } else if (event.sawWerewolves && event.sawWerewolves.length > 0) {
            summaries.push(this.i18n.ui.littleGirlSawWerewolves(event.sawWerewolves));
          }
        }
      }
    }

    if (summaries.length === 0) {
      return null;
    }

    return [this.i18n.ui.recentEvents, ...summaries.map(s => `- ${s}`)].join('\n');
  }

  /**
   * Build information about known factions
   */
  private buildFactionInfo(view: FilteredGameView, player: Player, allPlayers?: readonly Player[]): string | null {
    const known: string[] = [];

    for (const [playerId, faction] of view.knownFactions) {
      if (playerId !== player.id) {
        const factionName = this.i18n.factions[faction];
        // Try to get player name from allPlayers if available
        const targetPlayer = allPlayers?.find(p => p.id === playerId);
        const displayName = targetPlayer?.name ?? playerId;
        known.push(`${displayName}: ${factionName}`);
      }
    }

    if (known.length === 0) {
      return null;
    }

    return [this.i18n.ui.knownFactions, ...known.map(s => `- ${s}`)].join('\n');
  }

  /**
   * Build information about suspicion levels
   */
  private buildSuspicionInfo(
    suspicions: ReadonlyMap<string, number> | undefined,
    player: Player,
    allPlayers?: readonly Player[]
  ): string | null {
    if (!suspicions || suspicions.size === 0) {
      return null;
    }

    const suspicionEntries: string[] = [];

    for (const [playerId, level] of suspicions) {
      // Skip self and neutral suspicions
      if (playerId === player.id || Math.abs(level) < 0.2) {
        continue;
      }

      const targetPlayer = allPlayers?.find(p => p.id === playerId);
      const displayName = targetPlayer?.name ?? playerId;

      // Convert level to descriptive text
      let description: string;
      if (level >= 0.7) {
        description = this.i18n.locale === 'zh-TW' ? '高度懷疑是狼人' : 'highly suspicious (likely werewolf)';
      } else if (level >= 0.4) {
        description = this.i18n.locale === 'zh-TW' ? '有些可疑' : 'somewhat suspicious';
      } else if (level <= -0.7) {
        description = this.i18n.locale === 'zh-TW' ? '可能是好人' : 'likely villager';
      } else if (level <= -0.4) {
        description = this.i18n.locale === 'zh-TW' ? '不太可疑' : 'not very suspicious';
      } else if (level > 0) {
        description = this.i18n.locale === 'zh-TW' ? '稍微可疑' : 'slightly suspicious';
      } else {
        description = this.i18n.locale === 'zh-TW' ? '偏向信任' : 'leaning trustworthy';
      }

      suspicionEntries.push(`${displayName}: ${description}`);
    }

    if (suspicionEntries.length === 0) {
      return null;
    }

    const header = this.i18n.locale === 'zh-TW' ? '📊 你的懷疑程度：' : '📊 Your suspicions:';
    return [header, ...suspicionEntries.map(s => `- ${s}`)].join('\n');
  }

  /**
   * Get role name in current locale
   */
  getRoleName(roleId: RoleId): string {
    return this.i18n.roles[roleId].name;
  }

  /**
   * Get faction name in current locale
   */
  getFactionName(faction: Faction): string {
    return this.i18n.factions[faction];
  }

  /**
   * Get death cause description in current locale
   */
  getDeathCauseDescription(cause: keyof typeof this.i18n.deathCauses): string {
    return this.i18n.deathCauses[cause];
  }
}

/**
 * Create a new prompt builder
 */
export function createPromptBuilder(locale: Locale): PromptBuilder {
  return new PromptBuilder(locale);
}
