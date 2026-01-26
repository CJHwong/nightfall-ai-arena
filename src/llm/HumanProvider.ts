/**
 * Human player provider - prompts for user input via console
 */

import * as readline from 'readline';
import type { LLMRequest, LLMResponse } from '../types/index.js';
import { LLMProvider } from './LLMProvider.js';

// ANSI colors
const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  yellow: '\x1b[33m',
  green: '\x1b[32m',
  magenta: '\x1b[35m',
};

/**
 * Global input handler - can be overridden for testing
 */
let inputHandler: ((prompt: string) => Promise<string>) | null = null;

/**
 * Set the global input handler for human providers
 */
export function setHumanInputHandler(handler: (prompt: string) => Promise<string>): void {
  inputHandler = handler;
}

/**
 * Default console input handler
 */
async function defaultInputHandler(prompt: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

/**
 * Get input from user
 */
async function getInput(prompt: string): Promise<string> {
  const handler = inputHandler ?? defaultInputHandler;
  return handler(prompt);
}

/**
 * Extract action type from the prompt
 * Uses exact phrases from the i18n prompts to detect action type
 */
function extractActionType(messages: readonly { role: string; content: string }[]): string {
  const userMessage = messages.find(m => m.role === 'user')?.content ?? '';

  // ===== LISTEN (silent - no action needed from human) =====
  // "Listen to the discussion" / "請聆聽討論" / "will not speak"
  if (userMessage.includes('Listen to the discussion') || userMessage.includes('請聆聽討論') ||
      userMessage.includes('will not speak') || userMessage.includes('不需要發言')) {
    return 'listen';
  }

  // ===== DAY PHASE ACTIONS =====

  // Discussion: "discussion time" / "討論時間"
  if (userMessage.includes('discussion time') || userMessage.includes('討論時間')) {
    return 'discussion';
  }

  // Vote: "time to vote" / "投票時間"
  if (userMessage.includes('time to vote') || userMessage.includes('投票時間')) {
    return 'vote';
  }

  // ===== NIGHT PHASE ACTIONS =====

  // Werewolf kill: "kill tonight" / "今晚要殺害"
  if (userMessage.includes('kill tonight') || userMessage.includes('今晚要殺害')) {
    return 'werewolf_target';
  }

  // Seer check: "investigate" / "查驗"
  if (userMessage.includes('investigate') || userMessage.includes('查驗')) {
    return 'seer_check';
  }

  // Witch save: "antidote" / "解藥"
  if (userMessage.includes('antidote') || userMessage.includes('解藥')) {
    return 'witch_save';
  }

  // Witch poison: "poison" / "毒藥"
  if (userMessage.includes('poison') || userMessage.includes('毒藥')) {
    return 'witch_poison';
  }

  // Hunter revenge: "shoot" / "開槍"
  if (userMessage.includes('shoot') || userMessage.includes('開槍')) {
    return 'hunter_revenge';
  }

  // Cupid select: "couple" / "情侶"
  if (userMessage.includes('couple') || userMessage.includes('情侶')) {
    return 'cupid_select';
  }

  // Thief swap: "swap" or "card" / "卡牌" or "身分卡"
  if (userMessage.includes('swap') || userMessage.includes('卡牌') || userMessage.includes('身分卡')) {
    return 'thief_swap';
  }

  // Little Girl peek: "peek" / "偷看"
  if (userMessage.includes('peek') || userMessage.includes('偷看')) {
    return 'little_girl_peek';
  }

  return 'discussion'; // Default
}

/**
 * Extract valid targets from the prompt
 */
function extractValidTargets(messages: readonly { role: string; content: string }[]): string[] {
  const userMessage = messages.find(m => m.role === 'user')?.content ?? '';

  // Look for "Valid targets:" or "Alive:" patterns
  const targetMatch = userMessage.match(/(?:Valid targets|Alive|可選目標|存活玩家)[：:]\s*([^\n]+)/i);
  if (targetMatch) {
    return targetMatch[1]!
      .split(/[,、]/)
      .map(s => s.trim())
      .filter(s => s.length > 0);
  }

  return [];
}

/**
 * Extract werewolf allies from the prompt
 */
function extractWerewolfAllies(messages: readonly { role: string; content: string }[]): string[] {
  const userMessage = messages.find(m => m.role === 'user')?.content ?? '';
  const systemMessage = messages.find(m => m.role === 'system')?.content ?? '';

  // Check both user and system messages for allies
  const allContent = userMessage + '\n' + systemMessage;

  // English: "Your allies are: X, Y" or "Your werewolf allies are: X, Y"
  // Chinese: "你的同伴是：X、Y" or "你的狼人同伴是：X、Y"
  const allyMatch = allContent.match(/(?:Your (?:werewolf )?allies are|你的(?:狼人)?同伴是)[：:]\s*([^\n.。]+)/i);
  if (allyMatch) {
    return allyMatch[1]!
      .split(/[,、]/)
      .map(s => s.trim())
      .filter(s => s.length > 0);
  }

  return [];
}

/**
 * Display numbered options and get selection with validation
 */
async function selectFromOptions(
  options: string[],
  prompt: string,
  allowSkip: boolean = false
): Promise<string | null> {
  const showOptions = () => {
    console.log(`${C.cyan}${prompt}${C.reset}`);
    options.forEach((opt, idx) => {
      console.log(`  ${C.yellow}[${idx + 1}]${C.reset} ${opt}`);
    });
    if (allowSkip) {
      console.log(`  ${C.dim}[0] 跳過 / Skip${C.reset}`);
    }
  };

  showOptions();

  for (;;) {
    const input = await getInput(`${C.green}> ${C.reset}`);
    const trimmed = input.trim();
    const num = parseInt(trimmed);

    // Check for skip
    if (allowSkip && (num === 0 || trimmed.toLowerCase() === 'skip' || trimmed === '跳過')) {
      return null;
    }

    // Check for valid number
    if (num >= 1 && num <= options.length) {
      return options[num - 1]!;
    }

    // Check for name match (case insensitive)
    const match = options.find(o => o.toLowerCase() === trimmed.toLowerCase());
    if (match) return match;

    // Invalid input - show error and retry
    console.log(`${C.red}⚠ 無效輸入 / Invalid input. 請輸入 1-${options.length}${allowSkip ? ' 或 0 跳過' : ''} / Please enter 1-${options.length}${allowSkip ? ' or 0 to skip' : ''}${C.reset}`);
  }
}

/**
 * Ask yes/no question with validation
 */
async function askYesNo(prompt: string): Promise<boolean> {
  console.log(`${C.cyan}${prompt}${C.reset}`);
  console.log(`  ${C.yellow}[1]${C.reset} Yes / 是`);
  console.log(`  ${C.yellow}[2]${C.reset} No / 否`);

  for (;;) {
    const input = await getInput(`${C.green}> ${C.reset}`);
    const trimmed = input.trim().toLowerCase();
    const num = parseInt(trimmed);

    if (num === 1 || trimmed === 'yes' || trimmed === 'y' || trimmed === '是') {
      return true;
    }
    if (num === 2 || trimmed === 'no' || trimmed === 'n' || trimmed === '否') {
      return false;
    }

    // Invalid input - show error and retry
    console.log(`${C.red}⚠ 無效輸入 / Invalid input. 請輸入 1 或 2 / Please enter 1 or 2${C.reset}`);
  }
}

/**
 * Human player provider
 */
export class HumanProvider extends LLMProvider {
  readonly type = 'human' as const;
  private readonly playerName: string;

  constructor(playerName: string = 'Human') {
    super();
    this.playerName = playerName;
  }

  async complete(request: LLMRequest): Promise<LLMResponse> {
    const actionType = extractActionType(request.messages);
    const validTargets = extractValidTargets(request.messages);

    // Listen action - completely silent for human players
    if (actionType === 'listen') {
      return {
        content: JSON.stringify({ reasoning: 'Human player listening' }),
        finishReason: 'stop',
      };
    }

    console.log();
    console.log(`${C.bold}${C.magenta}═══════════════════════════════════════${C.reset}`);
    console.log(`${C.bold}${C.magenta}  輪到你了 / YOUR TURN: ${this.playerName}${C.reset}`);
    console.log(`${C.bold}${C.magenta}═══════════════════════════════════════${C.reset}`);

    let response: string;

    switch (actionType) {

      case 'discussion': {
        console.log(`${C.cyan}你想對大家說什麼？ / What do you want to say?${C.reset}`);
        const message = await getInput(`${C.green}> ${C.reset}`);
        response = JSON.stringify({
          message: message || '我沒有什麼要說的。',
          reasoning: 'Human player input',
        });
        break;
      }

      case 'vote': {
        if (validTargets.length > 0) {
          const target = await selectFromOptions(
            validTargets,
            '投票處決誰？ / Who do you vote to eliminate?',
            true
          );
          response = JSON.stringify({
            target: target,
            reasoning: 'Human player vote',
          });
        } else {
          response = JSON.stringify({ target: null, reasoning: 'No valid targets' });
        }
        break;
      }

      case 'werewolf_target': {
        // Show werewolf allies first (per game rules: werewolves confirm allies when they wake)
        const allies = extractWerewolfAllies(request.messages);
        if (allies.length > 0) {
          console.log(`${C.red}🐺 你的狼人同伴 / Your werewolf allies: ${C.bold}${allies.join(', ')}${C.reset}`);
          console.log();
        }

        if (validTargets.length > 0) {
          const target = await selectFromOptions(
            validTargets,
            '🐺 今晚要殺誰？ / Who do you want to kill tonight?',
            false
          );
          response = JSON.stringify({
            target: target,
            reasoning: 'Human player kill choice',
          });
        } else {
          response = JSON.stringify({ target: null, reasoning: 'No valid targets' });
        }
        break;
      }

      case 'seer_check': {
        if (validTargets.length > 0) {
          const target = await selectFromOptions(
            validTargets,
            '🔮 要查驗誰？ / Who do you want to investigate?',
            false
          );
          response = JSON.stringify({
            target: target,
            reasoning: 'Human player investigation',
          });
        } else {
          response = JSON.stringify({ target: null, reasoning: 'No valid targets' });
        }
        break;
      }

      case 'witch_save': {
        const save = await askYesNo('💊 要使用解藥救人嗎？ / Use antidote to save?');
        response = JSON.stringify({
          decision: save,
          reasoning: 'Human player choice',
        });
        break;
      }

      case 'witch_poison': {
        const usePoison = await askYesNo('☠️ 要使用毒藥嗎？ / Use poison?');
        if (usePoison && validTargets.length > 0) {
          const target = await selectFromOptions(
            validTargets,
            '要毒殺誰？ / Who do you want to poison?',
            false
          );
          response = JSON.stringify({
            decision: true,
            target: target,
            reasoning: 'Human player choice',
          });
        } else {
          response = JSON.stringify({
            decision: false,
            target: null,
            reasoning: 'Human player declined',
          });
        }
        break;
      }

      case 'hunter_revenge': {
        if (validTargets.length > 0) {
          const target = await selectFromOptions(
            validTargets,
            '🎯 你死了！要開槍射殺誰？ / You died! Who do you shoot?',
            false
          );
          response = JSON.stringify({
            target: target,
            reasoning: 'Human player revenge',
          });
        } else {
          response = JSON.stringify({ target: null, reasoning: 'No valid targets' });
        }
        break;
      }

      case 'cupid_select': {
        if (validTargets.length >= 2) {
          console.log(`${C.cyan}💘 選擇兩位玩家成為情侶 / Select two players to become a couple${C.reset}`);
          const target1 = await selectFromOptions(validTargets, '第一位 / First player:', false);
          const remainingTargets = validTargets.filter(t => t !== target1);
          const target2 = await selectFromOptions(remainingTargets, '第二位 / Second player:', false);
          response = JSON.stringify({
            target1: target1,
            target2: target2,
            reasoning: 'Human player choice',
          });
        } else {
          response = JSON.stringify({ target1: null, target2: null, reasoning: 'Not enough targets' });
        }
        break;
      }

      case 'thief_swap': {
        const options = ['card1 / 卡牌1', 'card2 / 卡牌2', 'pass / 不換'];
        const choice = await selectFromOptions(
          options,
          '🎭 選擇要拿哪張卡牌？ / Which card do you want?',
          false
        );
        let chosenCard = 'pass';
        if (choice?.includes('card1')) chosenCard = 'card1';
        else if (choice?.includes('card2')) chosenCard = 'card2';
        response = JSON.stringify({
          choice: chosenCard,
          reasoning: 'Human player choice',
        });
        break;
      }

      case 'little_girl_peek': {
        const peek = await askYesNo('👧 要偷看狼人嗎？(有風險！) / Peek at werewolves? (risky!)');
        response = JSON.stringify({
          decision: peek,
          reasoning: 'Human player choice',
        });
        break;
      }

      default: {
        console.log(`${C.cyan}請輸入 / Enter your response:${C.reset}`);
        const message = await getInput(`${C.green}> ${C.reset}`);
        response = JSON.stringify({
          message: message,
          reasoning: 'Human player input',
        });
      }
    }

    console.log(`${C.dim}═══════════════════════════════════════${C.reset}`);
    console.log();

    return {
      content: response,
      finishReason: 'stop',
    };
  }

  supportsToolCalling(): boolean {
    return false;
  }

  getModel(): string {
    return `human:${this.playerName}`;
  }
}
