#!/usr/bin/env npx tsx
/**
 * Nightfall AI Arena 天黑請閉眼
 * LLM agents play Werewolf (狼人殺)
 *
 * Run: pnpm play
 *  or: npx tsx examples/play.ts
 *
 * Configure models and settings in: examples/config.ts
 * Add languages in: locales/
 */

import * as readline from 'readline';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import {
  createGameEngine,
  createFormatter,
  getI18n,
  type GameConfig,
  type ModelAssignmentConfig,
  type PersonaAssignmentConfig,
  type RoleId,
} from '../src/index.js';
import { getUILocale, getLocaleOptions, type GameLocale } from '../locales/index.js';

// ============================================================================
// Config Loading with Error Handling
// ============================================================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const configPath = path.join(__dirname, 'config.ts');
const examplePath = path.join(__dirname, 'config.example.ts');

if (!fs.existsSync(configPath)) {
  console.error('\x1b[31m' + '=' .repeat(60) + '\x1b[0m');
  console.error('\x1b[31m  ERROR: config.ts not found!\x1b[0m');
  console.error('\x1b[31m' + '=' .repeat(60) + '\x1b[0m');
  console.error();
  console.error('  To get started:');
  console.error('    1. Copy config.example.ts to config.ts');
  console.error('       \x1b[36mcp examples/config.example.ts examples/config.ts\x1b[0m');
  console.error();
  console.error('    2. Edit config.ts to add your models');
  console.error('       (Ollama models work out of the box if running locally)');
  console.error();
  process.exit(1);
}

const { MODELS, DEFAULTS, ROLE_PRESETS, getPlayerNames, getPresetName, getPersonaPool } = await import('./config.js');

// ============================================================================
// ANSI Colors & Icons
// ============================================================================

const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
};

const ICONS: Record<string, string> = {
  werewolf: '🐺',
  villager: '👤',
  seer: '🔮',
  witch: '🧙',
  hunter: '🎯',
  cupid: '💘',
  thief: '🎭',
  little_girl: '👧',
  death: '💀',
  save: '💊',
  poison: '☠️',
  kill: '🗡️',
  check: '🔍',
  vote: '🗳️',
  speak: '💬',
  think: '💭',
  couple: '💕',
  target: '🎯',
  pass: '🙈',
};

// ============================================================================
// Readline Helpers
// ============================================================================

function createRL() {
  return readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
}

async function ask(rl: readline.Interface, question: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(question, (answer) => resolve(answer.trim()));
  });
}

/**
 * Ask for a number within a range with validation
 */
async function askNumber(
  rl: readline.Interface,
  question: string,
  min: number,
  max: number,
  defaultValue: number
): Promise<number> {
  while (true) {
    const input = await ask(rl, question);
    if (input === '') return defaultValue;

    const num = parseInt(input);
    if (!isNaN(num) && num >= min && num <= max) {
      return num;
    }

    console.log(`   ${C.red}⚠ 無效輸入 / Invalid. 請輸入 ${min}-${max} / Please enter ${min}-${max}${C.reset}`);
  }
}

/**
 * Ask for a selection from options with validation
 */
async function askOption(
  rl: readline.Interface,
  question: string,
  optionCount: number,
  defaultValue: number = 1
): Promise<number> {
  while (true) {
    const input = await ask(rl, question);
    if (input === '') return defaultValue;

    const num = parseInt(input);
    if (!isNaN(num) && num >= 1 && num <= optionCount) {
      return num;
    }

    console.log(`   ${C.red}⚠ 無效輸入 / Invalid. 請輸入 1-${optionCount} / Please enter 1-${optionCount}${C.reset}`);
  }
}

/**
 * Ask for multiple player selections (comma-separated) with validation
 */
async function askPlayerSelections(
  rl: readline.Interface,
  question: string,
  playerCount: number
): Promise<number[]> {
  while (true) {
    const input = await ask(rl, question);

    // Empty input = no selection (valid)
    if (input.trim() === '') {
      return [];
    }

    // Parse comma/space-separated numbers
    const parts = input.split(/[,，\s]+/).filter(s => s.trim() !== '');
    const indices: number[] = [];
    const invalidParts: string[] = [];

    for (const part of parts) {
      const num = parseInt(part.trim());
      if (isNaN(num) || num < 1 || num > playerCount) {
        invalidParts.push(part.trim());
      } else {
        // Convert to 0-based index, avoid duplicates
        const idx = num - 1;
        if (!indices.includes(idx)) {
          indices.push(idx);
        }
      }
    }

    // If any invalid parts, show error and retry
    if (invalidParts.length > 0) {
      console.log(`   ${C.red}⚠ 無效輸入 / Invalid: ${invalidParts.join(', ')}. 請輸入 1-${playerCount} / Please enter 1-${playerCount}${C.reset}`);
      continue;
    }

    return indices;
  }
}

async function waitForEnter(prompt: string): Promise<void> {
  const rl = createRL();
  return new Promise((resolve) => {
    rl.question(prompt, () => {
      rl.close();
      resolve();
    });
  });
}

// ============================================================================
// Interactive Setup
// ============================================================================

async function interactiveSetup(): Promise<{
  locale: string;
  ui: GameLocale;
  playerCount: number;
  playerNames: string[];
  roleDistribution: Record<string, number>;
  modelAssignment: ModelAssignmentConfig;
  personaAssignment: PersonaAssignmentConfig;
  humanPlayerIndices: number[];
}> {
  const rl = createRL();
  const modelKeys = Object.keys(MODELS);
  const localeOptions = getLocaleOptions();

  if (modelKeys.length === 0) {
    console.error(getUILocale('en').setup.noModelsError);
    process.exit(1);
  }

  console.log('='.repeat(60));
  console.log(`  ${getUILocale('en').setup.title}`);
  console.log('='.repeat(60));
  console.log();

  // 1. Language selection
  console.log(`${C.bold}1. ${getUILocale('en').setup.chooseLanguage}${C.reset}`);
  localeOptions.forEach((opt, idx) => {
    console.log(`   [${idx + 1}] ${opt.name}`);
  });
  const localeIdx = await askOption(rl, `\n   ${getUILocale('en').setup.enterChoice} (1-${localeOptions.length}) [1]: `, localeOptions.length, 1) - 1;
  const locale = localeOptions[localeIdx]!.code;
  const ui = getUILocale(locale);
  console.log();

  // 2. Player count
  console.log(`${C.bold}2. ${ui.setup.choosePlayerCount}${C.reset}`);
  console.log(`   ${ui.setup.recommendedPlayers}`);
  const playerCount = await askNumber(rl, `\n   ${ui.setup.enterCount} (6-10) [${DEFAULTS.playerCount}]: `, 6, 10, DEFAULTS.playerCount);
  console.log();

  // 3. Role distribution
  console.log(`${C.bold}3. ${ui.setup.chooseRoles}${C.reset}`);
  const i18n = getI18n(locale as 'en' | 'zh-TW');
  const validPresets = ROLE_PRESETS.filter(p => playerCount >= p.minPlayers);

  validPresets.forEach((preset, idx) => {
    const name = getPresetName(preset, locale);
    const dist = preset.getDistribution(playerCount);
    const roles = Object.entries(dist)
      .filter(([_, count]) => count > 0)
      .map(([role, count]) => `${i18n.roles[role as RoleId]?.name ?? role}×${count}`)
      .join(', ');
    console.log(`   [${idx + 1}] ${name}`);
    console.log(`       ${C.dim}${roles}${C.reset}`);
  });

  console.log(`   [${validPresets.length + 1}] ${ui.setup.random}`);

  const presetIdx = await askOption(rl, `\n   ${ui.setup.enterChoice} (1-${validPresets.length + 1}) [1]: `, validPresets.length + 1, 1) - 1;

  let roleDistribution: Record<string, number>;
  if (presetIdx >= validPresets.length) {
    // Random: use first preset from selected mode
    roleDistribution = validPresets[0]!.getDistribution(playerCount);
  } else {
    roleDistribution = validPresets[presetIdx]!.getDistribution(playerCount);
  }
  console.log();

  // 4. Model assignment
  console.log(`${C.bold}4. ${ui.setup.chooseModelAssignment}${C.reset}`);
  console.log(`   ${ui.setup.availableModels}: ${C.cyan}${modelKeys.join(', ')}${C.reset}`);
  console.log();
  console.log(`   [1] ${ui.setup.random}`);
  console.log(`   [2] ${ui.setup.roundRobin}`);
  console.log(`   [3] ${ui.setup.teams}`);
  const maxModelOption = modelKeys.length >= 2 ? 4 : 3;
  if (modelKeys.length >= 2) {
    console.log(`   [4] ${ui.setup.byRole} - ${ui.setup.byRoleDesc}`);
  }

  const modelIdx = await askOption(rl, `\n   ${ui.setup.enterChoice} (1-${maxModelOption}) [1]: `, maxModelOption, 1);

  const modelList = modelKeys.map(k => MODELS[k]!);
  let modelAssignment: ModelAssignmentConfig;

  switch (modelIdx) {
    case 2:
      modelAssignment = { type: 'round-robin', models: modelList };
      break;
    case 3:
      modelAssignment = { type: 'teams', models: modelList };
      break;
    case 4:
      if (modelKeys.length >= 2) {
        modelAssignment = {
          type: 'by-role',
          assignments: { werewolf: MODELS[modelKeys[0]!]! },
          default: MODELS[modelKeys[1]!]!,
        };
      } else {
        modelAssignment = { type: 'random', models: modelList };
      }
      break;
    default:
      modelAssignment = { type: 'random', models: modelList };
  }

  console.log();

  // 5. Human players
  console.log(`${C.bold}5. ${ui.setup.chooseHumanPlayers}${C.reset}`);
  const tempPlayerNames = getPlayerNames(locale).slice(0, playerCount);
  console.log(`   ${ui.setup.humanPlayerDesc}`);
  tempPlayerNames.forEach((name, idx) => {
    console.log(`   [${idx + 1}] ${name}`);
  });
  console.log(`   ${C.dim}${ui.setup.noHumans}: just press Enter${C.reset}`);

  const humanPlayerIndices = await askPlayerSelections(
    rl,
    `\n   ${ui.setup.enterHumanPlayers} (e.g. 1,3): `,
    playerCount
  );

  if (humanPlayerIndices.length > 0) {
    const humanNames = humanPlayerIndices.map(i => tempPlayerNames[i]).join(', ');
    console.log(`   ${C.green}${ui.setup.humanPlayersSelected}: ${humanNames}${C.reset}`);
  }
  console.log();

  // 6. Persona assignment
  console.log(`${C.bold}6. ${ui.setup.choosePersonaAssignment}${C.reset}`);
  console.log(`   ${C.dim}${ui.setup.personaDesc}${C.reset}`);
  console.log();
  console.log(`   [1] ${ui.setup.random} (Recommended)`);
  console.log(`   [2] ${ui.setup.roundRobin}`);
  console.log(`   [3] ${ui.setup.personaNone}`);

  const personaIdx = await askOption(rl, `\n   ${ui.setup.enterChoice} (1-3) [1]: `, 3, 1);
  const personaPool = getPersonaPool(locale);

  let personaAssignment: PersonaAssignmentConfig;
  switch (personaIdx) {
    case 2:
      personaAssignment = { type: 'round-robin', pool: personaPool };
      break;
    case 3:
      personaAssignment = { type: 'none' };
      break;
    default:
      personaAssignment = { type: 'random', pool: personaPool };
  }

  rl.close();

  // Player names
  const playerNames = tempPlayerNames;

  return { locale, ui, playerCount, playerNames, roleDistribution, modelAssignment, personaAssignment, humanPlayerIndices };
}

// ============================================================================
// Main Game Loop
// ============================================================================

async function main() {
  const setup = await interactiveSetup();
  const { locale, ui, playerNames, roleDistribution, modelAssignment, personaAssignment, humanPlayerIndices } = setup;

  // Override model assignment for human players
  let finalModelAssignment: ModelAssignmentConfig = modelAssignment;
  if (humanPlayerIndices.length > 0) {
    // Create a by-name assignment that overrides specific players as human
    const humanAssignments: Record<string, { type: 'human'; model: string }> = {};
    for (const idx of humanPlayerIndices) {
      const name = playerNames[idx];
      if (name) {
        humanAssignments[name] = { type: 'human', model: name };
      }
    }

    // Merge with existing assignment strategy
    if (modelAssignment.type === 'by-name') {
      finalModelAssignment = {
        type: 'by-name',
        assignments: { ...modelAssignment.assignments, ...humanAssignments },
        default: modelAssignment.default,
      };
    } else {
      // Convert other strategies to by-name with human overrides
      const modelList = 'models' in modelAssignment ? modelAssignment.models : [];
      const defaultModel = modelList[0];

      if (defaultModel) {
        finalModelAssignment = {
          type: 'by-name',
          assignments: humanAssignments,
          default: defaultModel,
        };
      }
    }
  }

  const i18n = getI18n(locale as 'en' | 'zh-TW');

  console.log('\n' + '='.repeat(60));
  console.log(`  ${ui.game.title}`);
  console.log('='.repeat(60));
  console.log();

  // Show config
  console.log(`${ui.game.strategy}: ${finalModelAssignment.type}`);
  if (humanPlayerIndices.length > 0) {
    const humanNames = humanPlayerIndices.map(i => playerNames[i]).join(', ');
    console.log(`${ui.setup.humanPlayersSelected}: ${C.green}${humanNames}${C.reset}`);
  }
  console.log(`${ui.game.locale}: ${locale}`);
  console.log(`${ui.game.players}: ${playerNames.join(', ')}`);

  const rolesDisplay = Object.entries(roleDistribution)
    .filter(([_, count]) => count > 0)
    .map(([role, count]) => `${i18n.roles[role as RoleId]?.name ?? role}×${count}`)
    .join(', ');
  console.log(`${ui.game.roles}: ${rolesDisplay}`);
  console.log();

  // Create game
  const config: GameConfig = {
    locale: locale as 'en' | 'zh-TW',
    playerCount: playerNames.length,
    roleDistribution: roleDistribution as Record<RoleId, number>,
    discussionRounds: DEFAULTS.discussionRounds,
  };

  const engine = createGameEngine({ config, playerNames, modelAssignment: finalModelAssignment, personaAssignment });
  const fmt = createFormatter({ locale: locale as 'en' | 'zh-TW' });

  // Helper to get player info
  const getPlayer = (id: string) => {
    const p = engine.getState().players.find(x => x.id === id);
    if (!p) return null;
    const roleName = i18n.roles[p.roleId].name;
    const persona = p.persona?.styleLabel;
    const roleDisplay = persona ? `${roleName}/${persona}` : roleName;
    return { name: p.name, role: roleName, roleDisplay, model: p.model, roleId: p.roleId, persona };
  };

  let currentRound = 1;

  // Subscribe to events
  engine.subscribe((event) => {
    switch (event.type) {
      case 'game_start':
        console.log(ui.events.gameStarted(event.playerCount));
        break;

      case 'phase_change':
        currentRound = event.round;
        if (event.to === 'night_start') {
          console.log(fmt.phaseHeader('night', currentRound));
          console.log(`\n  ${ui.events.nightFalls}`);
        } else if (event.to === 'day_start') {
          console.log(fmt.phaseHeader('day', currentRound));
          console.log(`\n  ${ui.events.dayBreaks}`);
        } else if (event.to === 'thief_turn') {
          console.log(`\n  ${ui.events.thiefWake}`);
        } else if (event.to === 'seer_turn') {
          console.log(`\n  ${ui.events.seerWake}`);
        } else if (event.to === 'werewolf_turn') {
          console.log(`\n  ${ui.events.werewolvesWake}`);
        } else if (event.to === 'witch_turn') {
          console.log(`\n  ${ui.events.werewolvesSleep}${ui.events.witchWake}`);
        } else if (event.to === 'night_resolve') {
          console.log(`\n  ${ui.events.witchSleep}`);
        } else if (event.to === 'discussion') {
          console.log(fmt.turnHeader('discussion'));
        } else if (event.to === 'voting') {
          console.log(fmt.turnHeader('voting'));
        } else if (event.to === 'hunter_revenge') {
          console.log(fmt.turnHeader('hunter'));
        } else if (event.to === 'cupid_turn') {
          console.log(`\n  ${ui.events.cupidWake}`);
        } else if (event.to === 'couple_reveal') {
          console.log(`\n  ${ui.events.cupidSleep}${ui.events.coupleMeet}`);
        }
        break;

      case 'werewolf_discuss': {
        const wolf = getPlayer(event.werewolfId);
        if (wolf) {
          const icon = ICONS[wolf.roleId] ?? '👤';
          console.log(`\n  ${icon} ${C.red}${C.bold}${wolf.name}${C.reset} ${C.dim}(${wolf.roleDisplay}) [${wolf.model}]${C.reset}`);
          console.log(`     ${C.gray}💬 ${ui.events.proposedTarget || '提議殺'}: ${C.bold}${event.proposedTarget}${C.reset}`);
          // Werewolf discussion is silent - don't display reasoning to preserve secrecy
        }
        break;
      }

      case 'werewolf_kill': {
        // This now just shows the final decision (after discussion)
        console.log(`     ${ICONS.kill} ${ui.events.decidedToKill}: ${C.red}${C.bold}${event.targetName}${C.reset}`);
        break;
      }

      case 'seer_result': {
        const seer = getPlayer(event.seerId);
        if (seer) {
          const isWolf = event.isWerewolf;
          const resultColor = isWolf ? C.red : C.green;
          const resultText = isWolf ? ui.events.werewolf : ui.events.villager;
          console.log(`\n  ${ICONS.seer} ${C.blue}${C.bold}${seer.name}${C.reset} ${C.dim}(${seer.roleDisplay}) [${seer.model}]${C.reset}`);
          if (event.reasoning) console.log(`     ${C.gray}${ICONS.think} ${event.reasoning}${C.reset}`);
          console.log(`     ${ICONS.check} ${ui.events.checked} ${C.bold}${event.targetName}${C.reset} → ${resultColor}${C.bold}${resultText}${C.reset}`);
        }
        break;
      }

      case 'witch_action': {
        const witch = getPlayer(event.witchId);
        if (witch) {
          console.log(`\n  ${ICONS.witch} ${C.magenta}${C.bold}${witch.name}${C.reset} ${C.dim}(${witch.roleDisplay}) [${witch.model}]${C.reset}`);
          if (event.reasoning) console.log(`     ${C.gray}${ICONS.think} ${event.reasoning}${C.reset}`);
          if (event.saved) {
            console.log(`     ${ICONS.save} ${C.green}${ui.events.usedAntidote}${C.reset} ${C.bold}${event.savedTarget}${C.reset}`);
          } else if (event.poisoned) {
            console.log(`     ${ICONS.poison} ${C.red}${ui.events.usedPoison}${C.reset} ${C.bold}${event.poisonTarget}${C.reset}`);
          } else {
            console.log(`     ${ICONS.pass} ${C.yellow}${ui.events.noPotion}${C.reset}`);
          }
        }
        break;
      }

      case 'discussion': {
        const speaker = getPlayer(event.speakerId);
        if (speaker) {
          const icon = ICONS[speaker.roleId] ?? '👤';
          console.log(`\n${icon} ${C.bold}${C.green}${speaker.name}${C.reset} ${C.dim}(${speaker.roleDisplay}) [${speaker.model}]${C.reset}`);
          if (event.reasoning) console.log(`  ${C.gray}${ICONS.think} ${event.reasoning}${C.reset}`);
          console.log(`  ${ICONS.speak} ${C.cyan}"${event.message}"${C.reset}`);
        }
        break;
      }

      case 'listen': {
        const listener = getPlayer(event.playerId);
        if (listener) {
          const icon = ICONS[listener.roleId] ?? '👤';
          console.log(`  ${C.dim}${icon} ${listener.name} (${listener.roleDisplay})${C.reset} ${C.blue}${ui.events.listening}${C.reset}`);
          if (event.reasoning) console.log(`    ${C.gray}${ICONS.think} ${event.reasoning}${C.reset}`);
        }
        break;
      }

      case 'vote': {
        const voter = getPlayer(event.voterId);
        if (voter) {
          const target = event.targetName ?? 'Abstain';
          console.log(`${C.yellow}  ${voter.name}${C.reset} → ${C.bold}${target}${C.reset}`);
          if (event.reasoning) console.log(`${C.gray}    ${ICONS.think} ${event.reasoning}${C.reset}`);
        }
        break;
      }

      case 'vote_result':
        if (event.isTie) {
          console.log(`\n  ${ui.events.voteTied}`);
        } else if (event.eliminatedName) {
          console.log(`\n  ${ui.events.eliminated(event.eliminatedName)}`);
        }
        break;

      case 'death': {
        const deadPlayer = engine.getState().players.find(p => p.id === event.playerId);
        const roleName = i18n.roles[event.roleId].name;
        const persona = deadPlayer?.persona?.styleLabel;
        const roleDisplay = persona ? `${roleName}/${persona}` : roleName;
        console.log(fmt.death(event.playerName, roleDisplay, event.description));
        break;
      }

      case 'night_summary':
        if (event.peacefulNight) console.log(`\n  ${ui.events.peacefulNight}`);
        break;

      case 'hunter_revenge': {
        const hunter = getPlayer(event.hunterId);
        if (hunter) {
          console.log(`\n  ${ICONS.hunter} ${C.yellow}${C.bold}${hunter.name}${C.reset} ${C.dim}(${hunter.roleDisplay}) [${hunter.model}]${C.reset}`);
          if (event.reasoning) console.log(`     ${C.gray}${ICONS.think} ${event.reasoning}${C.reset}`);
          console.log(`     ${ICONS.target} ${C.red}${ui.events.shotAndKilled}${C.reset} ${C.bold}${event.targetName}${C.reset}`);
        }
        break;
      }

      case 'cupid_select': {
        const cupid = getPlayer(event.cupidId);
        if (cupid) {
          console.log(`\n  ${ICONS.cupid} ${C.magenta}${C.bold}${cupid.name}${C.reset} ${C.dim}(${cupid.roleDisplay}) [${cupid.model}]${C.reset}`);
          if (event.reasoning) console.log(`     ${C.gray}${ICONS.think} ${event.reasoning}${C.reset}`);
          console.log(`     ${ICONS.couple} ${ui.events.createdCouple}: ${C.bold}${event.target1Name}${C.reset} & ${C.bold}${event.target2Name}${C.reset}`);
        }
        break;
      }

      case 'couple_reveal': {
        const mixedText = event.isMixedFaction ? ` ${ui.events.mixedFaction}` : '';
        console.log(`\n${C.bold}${C.green}${ICONS.couple} ${event.player1Name} & ${event.player2Name}${C.reset} ${C.dim}${ui.events.becomeCouple}${mixedText}${C.reset}`);
        console.log(`  ${event.player1Name}: ${i18n.roles[event.player1Role].name}`);
        console.log(`  ${event.player2Name}: ${i18n.roles[event.player2Role].name}`);
        break;
      }

      case 'couple_death':
        console.log(`\n${C.yellow}💔 ${event.playerName}${C.reset} ${ui.events.diedOfHeartbreak}`);
        break;

      case 'thief_swap': {
        const thief = getPlayer(event.thiefId);
        if (thief) {
          const chosenText = event.chosenRole
            ? i18n.roles[event.chosenRole].name
            : ui.events.keptOriginal;
          // Always show original role as "thief" since role may already be swapped
          console.log(`\n  ${ICONS.thief} ${C.magenta}${C.bold}${thief.name}${C.reset} ${C.dim}(${i18n.roles.thief.name}) [${thief.model}]${C.reset}`);
          if (event.reasoning) console.log(`     ${C.gray}${ICONS.think} ${event.reasoning}${C.reset}`);
          console.log(`     ${ICONS.check} ${ui.events.availableCards}: ${i18n.roles[event.availableCards[0]].name}, ${i18n.roles[event.availableCards[1]].name}`);
          console.log(`     ${ICONS.target} ${ui.events.chose}: ${C.bold}${chosenText}${C.reset}`);
        }
        break;
      }

      case 'little_girl_peek': {
        const littleGirl = getPlayer(event.playerId);
        if (littleGirl) {
          console.log(`\n  ${ICONS.little_girl} ${C.cyan}${C.bold}${littleGirl.name}${C.reset} ${C.dim}(${littleGirl.roleDisplay}) [${littleGirl.model}]${C.reset}`);
          if (event.reasoning) console.log(`     ${C.gray}${ICONS.think} ${event.reasoning}${C.reset}`);
          if (event.peeked) {
            if (event.caught) {
              console.log(`     ${C.red}${C.bold}⚠️ ${ui.events.caughtPeeking}${C.reset}`);
            } else if (event.sawWerewolves && event.sawWerewolves.length > 0) {
              const names = event.sawWerewolves.join(ui.separator);
              console.log(`     ${ICONS.check} ${ui.events.sawWerewolves}: ${C.red}${C.bold}${names}${C.reset}`);
            }
          } else {
            console.log(`     ${ICONS.pass} ${C.yellow}${ui.events.choseNotToPeek}${C.reset}`);
          }
        }
        break;
      }

      case 'game_end': {
        const winnerName = event.winner === 'werewolf' ? ui.endGame.werewolfFaction : ui.endGame.villagerFaction;
        console.log(fmt.gameEnd(event.winner, event.winnerDescription));
        console.log(`\n${ui.endGame.survivors}:`);
        for (const p of event.survivors) {
          const roleName = i18n.roles[p.roleId].name;
          const persona = p.persona?.styleLabel;
          const roleDisplay = persona ? `${roleName}/${persona}` : roleName;
          console.log(`  + ${p.name} (${roleDisplay}) - ${p.model}`);
        }
        console.log(`\n${ui.endGame.casualties}:`);
        for (const p of event.casualties) {
          const roleName = i18n.roles[p.roleId].name;
          const persona = p.persona?.styleLabel;
          const roleDisplay = persona ? `${roleName}/${persona}` : roleName;
          console.log(`  - ${p.name} (${roleDisplay}) - ${p.model}`);
        }
        console.log('\n' + '-'.repeat(60));
        console.log(`${ui.endGame.modelPerformance}:`);
        console.log('-'.repeat(60));
        for (const stat of event.modelStats) {
          const winRate = stat.players > 0 ? ((stat.onWinningTeam / stat.players) * 100).toFixed(0) : '0';
          console.log(`  ${stat.model} (${stat.provider}):`);
          console.log(`    Players: ${stat.players} | Survivors: ${stat.survivors} | Win Rate: ${winRate}%`);
        }
        break;
      }
    }
  });

  // Show player assignments
  console.log(`${ui.game.playerAssignments}:`);
  for (const player of engine.getState().players) {
    const roleName = i18n.roles[player.roleId].name;
    const roleIcon = ICONS[player.roleId] ?? '👤';
    const personaLabel = player.persona?.styleLabel ?? '-';
    console.log(`  ${roleIcon} ${player.name.padEnd(8)} | ${player.model.padEnd(25)} | ${roleName.padEnd(6)} | ${personaLabel}`);
  }
  console.log();

  await waitForEnter(ui.game.pressEnter);
  console.log();

  try {
    const winner = await engine.run();
    const winnerName = winner === 'werewolf' ? ui.endGame.werewolfFaction : ui.endGame.villagerFaction;
    console.log(`\n${ui.endGame.gameComplete(winnerName)}`);
  } catch (error) {
    console.error('\nGame error:', error);
    process.exit(1);
  }
}

main().catch(console.error);
