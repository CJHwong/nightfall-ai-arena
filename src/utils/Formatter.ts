/**
 * Terminal formatter utility for God's View output
 * Uses Unicode box-drawing characters for pretty formatting
 */

import type { Locale } from '../types/index.js';
import { getI18n, type I18nStrings } from '../i18n/index.js';

// ANSI color codes
const COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',

  // Foreground
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  gray: '\x1b[90m',

  // Background
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
  bgYellow: '\x1b[43m',
  bgBlue: '\x1b[44m',
  bgMagenta: '\x1b[45m',
  bgCyan: '\x1b[46m',
};

// Box drawing characters
const BOX = {
  topLeft: '┌',
  topRight: '┐',
  bottomLeft: '└',
  bottomRight: '┘',
  horizontal: '─',
  vertical: '│',
  teeRight: '├',
  teeLeft: '┤',
};

// Double line box for headers
const DOUBLE_BOX = {
  topLeft: '╔',
  topRight: '╗',
  bottomLeft: '╚',
  bottomRight: '╝',
  horizontal: '═',
  vertical: '║',
};

export interface FormatterOptions {
  locale: Locale;
  width?: number;
}

export class Formatter {
  private readonly i18n: I18nStrings;
  private readonly width: number;

  constructor(options: FormatterOptions) {
    this.i18n = getI18n(options.locale);
    this.width = options.width ?? 70;
  }

  // ===== Labels (from i18n) =====

  private get labels() {
    return {
      ...this.i18n.formatter,
      thinking: this.i18n.ui.thinking,
    };
  }

  // ===== Helpers =====

  private color(text: string, ...codes: string[]): string {
    return codes.join('') + text + COLORS.reset;
  }

  private repeatChar(char: string, count: number): string {
    return char.repeat(Math.max(0, count));
  }

  /**
   * Calculate the visible width of a string in terminal columns.
   * CJK characters are 2 columns wide, ANSI codes are 0 width.
   */
  private getVisibleWidth(text: string): number {
    const stripped = this.stripAnsi(text);
    let width = 0;
    for (const char of stripped) {
      const code = char.charCodeAt(0);
      // CJK Unified Ideographs and other wide character ranges
      if (
        (code >= 0x1100 && code <= 0x115f) ||  // Hangul Jamo
        (code >= 0x2e80 && code <= 0x9fff) ||  // CJK
        (code >= 0xac00 && code <= 0xd7a3) ||  // Hangul Syllables
        (code >= 0xf900 && code <= 0xfaff) ||  // CJK Compatibility Ideographs
        (code >= 0xfe10 && code <= 0xfe1f) ||  // Vertical forms
        (code >= 0xfe30 && code <= 0xfe6f) ||  // CJK Compatibility Forms
        (code >= 0xff00 && code <= 0xff60) ||  // Fullwidth forms
        (code >= 0xffe0 && code <= 0xffe6)     // Fullwidth symbols
      ) {
        width += 2;
      } else {
        width += 1;
      }
    }
    return width;
  }

  private padCenter(text: string, width: number): string {
    const visibleWidth = this.getVisibleWidth(text);
    const padding = Math.max(0, width - visibleWidth);
    const leftPad = Math.floor(padding / 2);
    const rightPad = padding - leftPad;
    return ' '.repeat(leftPad) + text + ' '.repeat(rightPad);
  }

  private stripAnsi(text: string): string {
    // eslint-disable-next-line no-control-regex
    return text.replace(/\x1b\[[0-9;]*m/g, '');
  }

  /**
   * Wrap text to fit within maxWidth columns, accounting for wide characters.
   */
  private wrapText(text: string, maxWidth: number): string[] {
    const lines: string[] = [];
    let currentLine = '';
    let currentWidth = 0;

    // Split by whitespace but preserve it
    const segments = text.split(/(\s+)/);

    for (const segment of segments) {
      const segmentWidth = this.getVisibleWidth(segment);

      if (currentWidth + segmentWidth <= maxWidth) {
        currentLine += segment;
        currentWidth += segmentWidth;
      } else {
        if (currentLine.trim()) {
          lines.push(currentLine.trimEnd());
        }
        // Start new line, but skip leading whitespace
        if (segment.trim()) {
          currentLine = segment;
          currentWidth = segmentWidth;
        } else {
          currentLine = '';
          currentWidth = 0;
        }
      }
    }

    if (currentLine.trim()) {
      lines.push(currentLine.trimEnd());
    }

    return lines.length ? lines : [''];
  }

  // ===== Phase Headers =====

  phaseHeader(phase: 'night' | 'day', round: number): string {
    const label = phase === 'night'
      ? `${this.labels.night} ${round}`
      : `${this.labels.day} ${round}`;

    const inner = this.padCenter(this.color(label, COLORS.bold, COLORS.white), this.width - 4);
    const line = this.repeatChar(DOUBLE_BOX.horizontal, this.width - 2);

    return [
      '',
      DOUBLE_BOX.topLeft + line + DOUBLE_BOX.topRight,
      DOUBLE_BOX.vertical + inner + DOUBLE_BOX.vertical,
      DOUBLE_BOX.bottomLeft + line + DOUBLE_BOX.bottomRight,
      '',
    ].join('\n');
  }

  // ===== Turn Headers =====

  turnHeader(turnType: 'seer' | 'werewolf' | 'witch' | 'hunter' | 'discussion' | 'voting'): string {
    const labelMap: Record<string, string> = {
      seer: this.labels.seerTurn,
      werewolf: this.labels.werewolfTurn,
      witch: this.labels.witchTurn,
      hunter: this.labels.hunterTurn,
      discussion: this.labels.discussionPhase,
      voting: this.labels.votingPhase,
    };

    const label = labelMap[turnType] ?? turnType;
    const colorCode = turnType === 'werewolf' ? COLORS.red :
                      turnType === 'seer' ? COLORS.cyan :
                      turnType === 'witch' ? COLORS.magenta :
                      turnType === 'hunter' ? COLORS.yellow :
                      COLORS.green;

    return this.color(`\n[${label}]`, colorCode, COLORS.bold);
  }

  // ===== Player Box =====

  playerBox(options: {
    name: string;
    role: string;
    model: string;
    status?: string;
    reasoning?: string;
    action?: string;
    target?: string;
    result?: string;
    speech?: string;
  }): string {
    const lines: string[] = [];
    const innerWidth = this.width - 4;

    // Header line with player info
    const header = `${options.name} (${options.role}) [${options.model}]`;
    const headerWidth = this.getVisibleWidth(header);
    const headerLine = ` ${BOX.horizontal} ${header} ${this.repeatChar(BOX.horizontal, Math.max(0, this.width - headerWidth - 6))}`;

    lines.push(BOX.topLeft + headerLine + BOX.topRight);

    // Status
    if (options.status) {
      lines.push(this.boxLine(this.color(options.status, COLORS.yellow), innerWidth));
    }

    // Internal reasoning
    if (options.reasoning) {
      lines.push(this.boxLine('', innerWidth));
      lines.push(this.boxLine(this.color(`💭 ${this.labels.internalReasoning}:`, COLORS.dim), innerWidth));
      const reasoningLines = this.wrapText(options.reasoning, innerWidth - 3);
      for (const line of reasoningLines) {
        lines.push(this.boxLine(this.color(`   ${line}`, COLORS.gray), innerWidth));
      }
    }

    // Action/Target/Result
    if (options.action || options.target || options.result) {
      lines.push(this.boxLine('', innerWidth));
      if (options.action) {
        lines.push(this.boxLine(this.color(`🎯 ${this.labels.action}: ${options.action}`, COLORS.cyan), innerWidth));
      }
      if (options.target) {
        lines.push(this.boxLine(this.color(`   ${this.labels.target}: ${options.target}`, COLORS.white), innerWidth));
      }
      if (options.result) {
        const resultColor = options.result.includes('WEREWOLF') || options.result.includes('狼人')
          ? COLORS.red : COLORS.green;
        lines.push(this.boxLine(this.color(`   ${this.labels.result}: ${options.result}`, resultColor), innerWidth));
      }
    }

    // Public speech
    if (options.speech) {
      lines.push(this.boxLine('', innerWidth));
      lines.push(this.boxLine(this.color(`🗣️ ${this.labels.publicSpeech}:`, COLORS.green), innerWidth));
      const speechLines = this.wrapText(`"${options.speech}"`, innerWidth - 3);
      for (const line of speechLines) {
        lines.push(this.boxLine(`   ${line}`, innerWidth));
      }
    }

    // Bottom
    lines.push(BOX.bottomLeft + this.repeatChar(BOX.horizontal, this.width - 2) + BOX.bottomRight);

    return lines.join('\n');
  }

  private boxLine(content: string, innerWidth: number): string {
    const visibleWidth = this.getVisibleWidth(content);
    const padding = Math.max(0, innerWidth - visibleWidth);
    return BOX.vertical + ' ' + content + ' '.repeat(padding) + ' ' + BOX.vertical;
  }

  // ===== Simple Messages =====

  thinking(name: string, role: string): string {
    return this.color(`  ${name} (${role}) ${this.labels.thinking}`, COLORS.yellow);
  }

  vote(voter: string, target: string | null): string {
    if (target) {
      return this.color(`  ${voter} → ${target}`, COLORS.white);
    }
    return this.color(`  ${voter} → [${this.labels.abstain}]`, COLORS.gray);
  }

  death(name: string, role: string, cause: string): string {
    return this.color(`  💀 ${name} (${role}) - ${cause}`, COLORS.red);
  }

  // ===== Game End =====

  gameEnd(winner: 'werewolf' | 'villager', description: string): string {
    const color = winner === 'werewolf' ? COLORS.red : COLORS.green;
    const emoji = winner === 'werewolf' ? '🐺' : '🏆';

    const line = this.repeatChar(DOUBLE_BOX.horizontal, this.width - 2);
    const inner = this.padCenter(this.color(`${emoji} ${description}`, color, COLORS.bold), this.width - 4);

    return [
      '',
      DOUBLE_BOX.topLeft + line + DOUBLE_BOX.topRight,
      DOUBLE_BOX.vertical + inner + DOUBLE_BOX.vertical,
      DOUBLE_BOX.bottomLeft + line + DOUBLE_BOX.bottomRight,
      '',
    ].join('\n');
  }
}

export function createFormatter(options: FormatterOptions): Formatter {
  return new Formatter(options);
}
