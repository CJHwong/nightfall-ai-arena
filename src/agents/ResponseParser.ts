/**
 * Response parser - validates and parses LLM responses into decisions
 */

import type {
  DecisionType,
  TargetDecision,
  WitchSaveDecision,
  WitchPoisonDecision,
  DiscussionDecision,
  ListenDecision,
  WerewolfDiscussDecision,
  ParsedResponse,
  CupidSelectDecision,
  ThiefSwapDecision,
  LittleGirlPeekDecision,
  SheriffCampaignDecision,
  SheriffSpeechDecision,
  SheriffVoteDecision,
} from '../types/index.js';
import { isAbstainValue } from '../i18n/index.js';

/** JSON schema for target selection */
interface TargetSelectionJSON {
  target: string | null;
  reasoning?: string;
}

/** JSON schema for yes/no decision */
interface YesNoJSON {
  decision: boolean;
  reasoning?: string;
}

/** JSON schema for discussion */
interface DiscussionJSON {
  message: string;
  reasoning?: string;
}

/** JSON schema for poison decision */
interface PoisonJSON {
  poison?: boolean;
  decision?: boolean;
  target?: string | null;
  reasoning?: string;
}

/** JSON schema for cupid selection */
interface CupidSelectJSON {
  target1: string;
  target2: string;
  reasoning?: string;
}

/** JSON schema for thief swap */
interface ThiefSwapJSON {
  choice: string;
  reasoning?: string;
}

/** JSON schema for little girl peek */
interface LittleGirlPeekJSON {
  decision?: boolean;
  peek?: boolean;
  reasoning?: string;
}

/** JSON schema for werewolf discuss */
interface WerewolfDiscussJSON {
  proposedTarget: string;
  message: string;
  reasoning?: string;
}

/**
 * Parse LLM response into a structured decision
 */
export class ResponseParser {
  /**
   * Parse a response for a specific decision type
   */
  parse(
    response: string,
    decisionType: DecisionType,
    agentId: string,
    validTargets?: readonly string[]
  ): ParsedResponse {
    const trimmed = response.trim();

    // Try to extract JSON from the response
    const json = this.extractJSON(trimmed);
    if (!json) {
      return {
        success: false,
        error: 'No valid JSON found in response',
        rawResponse: response,
      };
    }

    try {
      switch (decisionType) {
        case 'werewolf_target':
        case 'seer_check':
        case 'hunter_revenge':
        case 'vote':
          return this.parseTargetDecision(json, decisionType, agentId, validTargets);

        case 'werewolf_discuss':
          return this.parseWerewolfDiscuss(json, agentId, validTargets);

        case 'witch_save':
          return this.parseWitchSave(json, agentId);

        case 'witch_poison':
          return this.parseWitchPoison(json, agentId, validTargets);

        case 'discussion':
          return this.parseDiscussion(json, agentId);

        case 'listen':
          return this.parseListen(json, agentId);

        // New role decision types
        case 'cupid_select':
          return this.parseCupidSelect(json, agentId, validTargets);

        case 'thief_swap':
          return this.parseThiefSwap(json, agentId);

        case 'little_girl_peek':
          return this.parseLittleGirlPeek(json, agentId);

        case 'sheriff_campaign':
          return this.parseSheriffCampaign(json, agentId);

        case 'sheriff_speech':
          return this.parseSheriffSpeech(json, agentId);

        case 'sheriff_vote':
          return this.parseSheriffVote(json, agentId, validTargets);

        default: {
          return {
            success: false,
            error: `Unknown decision type: ${decisionType}`,
            rawResponse: response,
          };
        }
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Parse error',
        rawResponse: response,
      };
    }
  }

  /**
   * Extract JSON from response (handles markdown code blocks and malformed JSON)
   */
  private extractJSON(text: string): unknown | null {
    // Try direct parse first
    try {
      return JSON.parse(text);
    } catch {
      // Continue to other methods
    }

    // Try to find JSON in code blocks (with or without closing ```)
    const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)(?:```|$)/);
    if (codeBlockMatch?.[1]) {
      const cleaned = this.cleanJSON(codeBlockMatch[1].trim());
      try {
        return JSON.parse(cleaned);
      } catch {
        // JSON parsing failed, try regex extraction
      }
    }

    // Try to find JSON object in text (may be truncated, so don't require closing brace)
    const jsonMatch = text.match(/\{[\s\S]*/);
    if (jsonMatch?.[0]) {
      const cleaned = this.cleanJSON(jsonMatch[0]);
      try {
        return JSON.parse(cleaned);
      } catch {
        // JSON parsing failed, try regex extraction
      }
    }

    // Fallback: extract fields using regex (for truncated responses)
    const extracted = this.extractFieldsWithRegex(text);
    if (extracted) {
      return extracted;
    }

    return null;
  }

  /**
   * Extract JSON fields using regex when JSON parsing fails
   * Handles truncated responses where the JSON is incomplete
   */
  private extractFieldsWithRegex(text: string): Record<string, string> | null {
    const result: Record<string, string> = {};

    // Extract "target": "value" pattern
    const targetMatch = text.match(/"target"\s*:\s*"([^"]+)"/);
    if (targetMatch?.[1]) {
      result['target'] = targetMatch[1];
    }

    // Extract "message": "value" - may be truncated
    const messageMatch = text.match(/"message"\s*:\s*"((?:[^"\\]|\\.)*)(?:"|$)/s);
    if (messageMatch?.[1]) {
      // Unescape the message
      result['message'] = messageMatch[1]
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '\r')
        .replace(/\\t/g, '\t')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\');
    }

    // Extract "reasoning": "value" or "reasoning": {...} - may be truncated
    // First try string value
    const reasoningStringMatch = text.match(/"reasoning"\s*:\s*"((?:[^"\\]|\\.)*)(?:"|$)/s);
    if (reasoningStringMatch?.[1]) {
      result['reasoning'] = reasoningStringMatch[1]
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '\r')
        .replace(/\\t/g, '\t')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\');
    } else {
      // Try object value - convert to string summary
      const reasoningObjectMatch = text.match(/"reasoning"\s*:\s*(\{[\s\S]*)/);
      if (reasoningObjectMatch?.[1]) {
        // Try to extract a text summary from the object
        // Look for any string values in the object
        const stringValues: string[] = [];
        const valueMatches = reasoningObjectMatch[1].matchAll(/"([^"]+)"\s*:\s*"([^"]+)"/g);
        for (const match of valueMatches) {
          if (match[2] && match[2].length > 10) {
            stringValues.push(match[2]);
          }
        }
        if (stringValues.length > 0) {
          result['reasoning'] = stringValues.slice(0, 3).join(' | ');
        } else {
          // Just use a truncated version of the object
          result['reasoning'] = reasoningObjectMatch[1].substring(0, 500).replace(/\s+/g, ' ');
        }
      }
    }

    // Extract "decision": true/false
    const decisionMatch = text.match(/"decision"\s*:\s*(true|false)/);
    if (decisionMatch?.[1]) {
      result['decision'] = decisionMatch[1];
    }

    // Extract "save": true/false
    const saveMatch = text.match(/"save"\s*:\s*(true|false)/);
    if (saveMatch?.[1]) {
      result['save'] = saveMatch[1];
    }

    // Extract "poison": true/false
    const poisonMatch = text.match(/"poison"\s*:\s*(true|false)/);
    if (poisonMatch?.[1]) {
      result['poison'] = poisonMatch[1];
    }

    // Return null if we didn't find any useful fields
    if (Object.keys(result).length === 0) {
      return null;
    }

    return result;
  }

  /**
   * Clean malformed JSON (fix unescaped characters in strings, truncated responses)
   */
  private cleanJSON(text: string): string {
    // Fix unescaped characters inside string values
    // This handles cases where LLMs put raw newlines/tabs/etc in JSON strings
    let result = '';
    let inString = false;
    let escapeNext = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i]!;
      const charCode = char.charCodeAt(0);

      if (escapeNext) {
        // Valid escape sequences in JSON: ", \, /, b, f, n, r, t, u
        if ('"\\/bfnrtu'.includes(char)) {
          result += char;
        } else {
          // Invalid escape - just include the character literally
          result += char;
        }
        escapeNext = false;
        continue;
      }

      if (char === '\\') {
        result += char;
        escapeNext = true;
        continue;
      }

      if (char === '"') {
        inString = !inString;
        result += char;
        continue;
      }

      if (inString) {
        // Escape control characters that JSON doesn't allow in strings
        if (charCode < 32) {
          if (char === '\n') {
            result += '\\n';
          } else if (char === '\r') {
            result += '\\r';
          } else if (char === '\t') {
            result += '\\t';
          } else {
            // Other control characters - use unicode escape
            result += '\\u' + charCode.toString(16).padStart(4, '0');
          }
          continue;
        }
      }

      result += char;
    }

    // Handle truncated JSON - try to close it properly
    if (inString) {
      // We're still inside a string, close it
      result += '"';
    }

    // Count braces to see if we need to close the object
    let braceCount = 0;
    inString = false;
    escapeNext = false;
    for (const char of result) {
      if (escapeNext) {
        escapeNext = false;
        continue;
      }
      if (char === '\\') {
        escapeNext = true;
        continue;
      }
      if (char === '"') {
        inString = !inString;
        continue;
      }
      if (!inString) {
        if (char === '{') braceCount++;
        if (char === '}') braceCount--;
      }
    }

    // Close any unclosed braces
    while (braceCount > 0) {
      result += '}';
      braceCount--;
    }

    return result;
  }

  /**
   * Parse target selection decision
   */
  private parseTargetDecision(
    json: unknown,
    decisionType: 'werewolf_target' | 'seer_check' | 'hunter_revenge' | 'vote',
    agentId: string,
    validTargets?: readonly string[]
  ): ParsedResponse<TargetDecision> {
    const data = json as TargetSelectionJSON;

    if (typeof data !== 'object' || data === null) {
      return {
        success: false,
        error: 'Invalid JSON structure',
        rawResponse: JSON.stringify(json),
      };
    }

    const target = data.target;
    const reasoning = data.reasoning ?? '';

    // Validate target (null/abstain only allowed for vote)
    // Note: hunter_revenge MUST have a target per game rules (獵人必須開槍殺死一名存活的玩家)
    if (isAbstainValue(target)) {
      if (decisionType !== 'vote') {
        const errorMsg = decisionType === 'hunter_revenge'
          ? 'Hunter MUST shoot when killed (獵人必須開槍)'
          : `Abstaining is not allowed for ${decisionType}`;
        return {
          success: false,
          error: errorMsg,
          rawResponse: JSON.stringify(json),
        };
      }

      return {
        success: true,
        decision: {
          agentId,
          type: decisionType,
          targetId: null,
          reasoning,
        },
        rawResponse: JSON.stringify(json),
      };
    }

    if (typeof target !== 'string') {
      return {
        success: false,
        error: 'Target must be a string',
        rawResponse: JSON.stringify(json),
      };
    }

    // Resolve target name to ID
    const targetId = this.resolveTarget(target, validTargets);
    if (!targetId && validTargets && validTargets.length > 0) {
      return {
        success: false,
        error: `Invalid target: ${target}. Valid targets: ${validTargets.join(', ')}`,
        rawResponse: JSON.stringify(json),
      };
    }

    // Prevent self-votes
    const resolvedTargetId = targetId ?? target;
    if (decisionType === 'vote' && resolvedTargetId === agentId) {
      return {
        success: false,
        error: 'Cannot vote for yourself (不能投票給自己)',
        rawResponse: JSON.stringify(json),
      };
    }

    return {
      success: true,
      decision: {
        agentId,
        type: decisionType,
        targetId: resolvedTargetId,
        reasoning,
      },
      rawResponse: JSON.stringify(json),
    };
  }

  /**
   * Parse witch save decision
   */
  private parseWitchSave(
    json: unknown,
    agentId: string
  ): ParsedResponse<WitchSaveDecision> {
    const data = json as YesNoJSON;

    if (typeof data !== 'object' || data === null) {
      return {
        success: false,
        error: 'Invalid JSON structure',
        rawResponse: JSON.stringify(json),
      };
    }

    const decision = data.decision;
    if (typeof decision !== 'boolean') {
      return {
        success: false,
        error: 'decision must be a boolean',
        rawResponse: JSON.stringify(json),
      };
    }

    return {
      success: true,
      decision: {
        agentId,
        type: 'witch_save',
        save: decision,
        reasoning: data.reasoning ?? '',
      },
      rawResponse: JSON.stringify(json),
    };
  }

  /**
   * Parse witch poison decision
   */
  private parseWitchPoison(
    json: unknown,
    agentId: string,
    validTargets?: readonly string[]
  ): ParsedResponse<WitchPoisonDecision> {
    const data = json as PoisonJSON;

    if (typeof data !== 'object' || data === null) {
      return {
        success: false,
        error: 'Invalid JSON structure',
        rawResponse: JSON.stringify(json),
      };
    }

    // Handle "poison: false" or "decision: false" as pass
    const usePoison = data.poison ?? data.decision ?? false;
    if (!usePoison) {
      return {
        success: true,
        decision: {
          agentId,
          type: 'witch_poison',
          poison: false,
          targetId: null,
          reasoning: data.reasoning ?? '',
        },
        rawResponse: JSON.stringify(json),
      };
    }

    // Using poison - need a target
    const target = data.target;
    if (!target) {
      return {
        success: false,
        error: 'Must specify target when using poison',
        rawResponse: JSON.stringify(json),
      };
    }

    const targetId = this.resolveTarget(target, validTargets);
    if (!targetId && validTargets && validTargets.length > 0) {
      return {
        success: false,
        error: `Invalid target: ${target}. Valid targets: ${validTargets.join(', ')}`,
        rawResponse: JSON.stringify(json),
      };
    }

    return {
      success: true,
      decision: {
        agentId,
        type: 'witch_poison',
        poison: true,
        targetId: targetId ?? target,
        reasoning: data.reasoning ?? '',
      },
      rawResponse: JSON.stringify(json),
    };
  }

  /**
   * Parse discussion decision
   */
  private parseDiscussion(
    json: unknown,
    agentId: string
  ): ParsedResponse<DiscussionDecision> {
    const data = json as DiscussionJSON;

    if (typeof data !== 'object' || data === null) {
      return {
        success: false,
        error: 'Invalid JSON structure',
        rawResponse: JSON.stringify(json),
      };
    }

    const message = data.message;
    if (typeof message !== 'string' || message.trim().length === 0) {
      return {
        success: false,
        error: 'message must be a non-empty string',
        rawResponse: JSON.stringify(json),
      };
    }

    return {
      success: true,
      decision: {
        agentId,
        type: 'discussion',
        message: message.trim(),
        reasoning: data.reasoning ?? '',
      },
      rawResponse: JSON.stringify(json),
    };
  }

  /**
   * Parse listen decision (player forms opinion without speaking)
   */
  private parseListen(
    json: unknown,
    agentId: string
  ): ParsedResponse<ListenDecision> {
    const data = json as { reasoning?: string };

    if (typeof data !== 'object' || data === null) {
      return {
        success: false,
        error: 'Invalid JSON structure',
        rawResponse: JSON.stringify(json),
      };
    }

    return {
      success: true,
      decision: {
        agentId,
        type: 'listen',
        reasoning: data.reasoning ?? '',
      },
      rawResponse: JSON.stringify(json),
    };
  }

  /**
   * Parse werewolf discuss decision
   */
  private parseWerewolfDiscuss(
    json: unknown,
    agentId: string,
    validTargets?: readonly string[]
  ): ParsedResponse<WerewolfDiscussDecision> {
    const data = json as WerewolfDiscussJSON;

    if (typeof data !== 'object' || data === null) {
      return {
        success: false,
        error: 'Invalid JSON structure',
        rawResponse: JSON.stringify(json),
      };
    }

    const proposedTarget = data.proposedTarget;
    const message = data.message;

    if (typeof proposedTarget !== 'string' || proposedTarget.trim().length === 0) {
      return {
        success: false,
        error: 'proposedTarget must be a non-empty string',
        rawResponse: JSON.stringify(json),
      };
    }

    if (typeof message !== 'string' || message.trim().length === 0) {
      return {
        success: false,
        error: 'message must be a non-empty string',
        rawResponse: JSON.stringify(json),
      };
    }

    // Validate proposed target
    const resolvedTarget = this.resolveTarget(proposedTarget, validTargets);
    if (!resolvedTarget && validTargets && validTargets.length > 0) {
      return {
        success: false,
        error: `Invalid target: ${proposedTarget}. Valid targets: ${validTargets.join(', ')}`,
        rawResponse: JSON.stringify(json),
      };
    }

    return {
      success: true,
      decision: {
        agentId,
        type: 'werewolf_discuss',
        proposedTarget: resolvedTarget ?? proposedTarget,
        message: message.trim(),
        reasoning: data.reasoning ?? '',
      },
      rawResponse: JSON.stringify(json),
    };
  }

  // ===== New Role Decision Parsers =====

  /**
   * Parse cupid selection decision
   */
  private parseCupidSelect(
    json: unknown,
    agentId: string,
    validTargets?: readonly string[]
  ): ParsedResponse<CupidSelectDecision> {
    const data = json as CupidSelectJSON;

    if (typeof data !== 'object' || data === null) {
      return {
        success: false,
        error: 'Invalid JSON structure',
        rawResponse: JSON.stringify(json),
      };
    }

    const target1 = data.target1;
    const target2 = data.target2;

    if (typeof target1 !== 'string' || typeof target2 !== 'string') {
      return {
        success: false,
        error: 'target1 and target2 must be strings',
        rawResponse: JSON.stringify(json),
      };
    }

    if (target1 === target2) {
      return {
        success: false,
        error: 'Cannot select the same player twice for a couple',
        rawResponse: JSON.stringify(json),
      };
    }

    const resolvedTarget1 = this.resolveTarget(target1, validTargets) ?? target1;
    const resolvedTarget2 = this.resolveTarget(target2, validTargets) ?? target2;

    return {
      success: true,
      decision: {
        agentId,
        type: 'cupid_select',
        target1Id: resolvedTarget1,
        target2Id: resolvedTarget2,
        reasoning: data.reasoning ?? '',
      },
      rawResponse: JSON.stringify(json),
    };
  }

  /**
   * Parse thief swap decision
   */
  private parseThiefSwap(
    json: unknown,
    agentId: string
  ): ParsedResponse<ThiefSwapDecision> {
    const data = json as ThiefSwapJSON;

    if (typeof data !== 'object' || data === null) {
      return {
        success: false,
        error: 'Invalid JSON structure',
        rawResponse: JSON.stringify(json),
      };
    }

    const choice = data.choice?.toLowerCase?.();
    if (!choice || !['card1', 'card2', 'pass'].includes(choice)) {
      return {
        success: false,
        error: 'choice must be "card1", "card2", or "pass"',
        rawResponse: JSON.stringify(json),
      };
    }

    return {
      success: true,
      decision: {
        agentId,
        type: 'thief_swap',
        chosenCard: choice as 'card1' | 'card2' | 'pass',
        reasoning: data.reasoning ?? '',
      },
      rawResponse: JSON.stringify(json),
    };
  }

  /**
   * Parse little girl peek decision
   */
  private parseLittleGirlPeek(
    json: unknown,
    agentId: string
  ): ParsedResponse<LittleGirlPeekDecision> {
    const data = json as LittleGirlPeekJSON;

    if (typeof data !== 'object' || data === null) {
      return {
        success: false,
        error: 'Invalid JSON structure',
        rawResponse: JSON.stringify(json),
      };
    }

    const peek = data.decision ?? data.peek ?? false;

    return {
      success: true,
      decision: {
        agentId,
        type: 'little_girl_peek',
        peek: Boolean(peek),
        reasoning: data.reasoning ?? '',
      },
      rawResponse: JSON.stringify(json),
    };
  }

  /**
   * Parse sheriff campaign decision
   */
  private parseSheriffCampaign(
    json: unknown,
    agentId: string
  ): ParsedResponse<SheriffCampaignDecision> {
    const data = json as { decision?: boolean; runForSheriff?: boolean; reasoning?: string };

    if (typeof data !== 'object' || data === null) {
      return {
        success: false,
        error: 'Invalid JSON structure',
        rawResponse: JSON.stringify(json),
      };
    }

    const runForSheriff = data.decision ?? data.runForSheriff ?? false;

    return {
      success: true,
      decision: {
        agentId,
        type: 'sheriff_campaign',
        runForSheriff: Boolean(runForSheriff),
        reasoning: data.reasoning ?? '',
      },
      rawResponse: JSON.stringify(json),
    };
  }

  /**
   * Parse sheriff speech decision
   */
  private parseSheriffSpeech(
    json: unknown,
    agentId: string
  ): ParsedResponse<SheriffSpeechDecision> {
    const data = json as DiscussionJSON;

    if (typeof data !== 'object' || data === null) {
      return {
        success: false,
        error: 'Invalid JSON structure',
        rawResponse: JSON.stringify(json),
      };
    }

    const message = data.message;
    if (typeof message !== 'string' || message.trim().length === 0) {
      return {
        success: false,
        error: 'message must be a non-empty string',
        rawResponse: JSON.stringify(json),
      };
    }

    return {
      success: true,
      decision: {
        agentId,
        type: 'sheriff_speech',
        message: message.trim(),
        reasoning: data.reasoning ?? '',
      },
      rawResponse: JSON.stringify(json),
    };
  }

  /**
   * Parse sheriff vote decision
   */
  private parseSheriffVote(
    json: unknown,
    agentId: string,
    validTargets?: readonly string[]
  ): ParsedResponse<SheriffVoteDecision> {
    const data = json as TargetSelectionJSON;

    if (typeof data !== 'object' || data === null) {
      return {
        success: false,
        error: 'Invalid JSON structure',
        rawResponse: JSON.stringify(json),
      };
    }

    const target = data.target;
    if (isAbstainValue(target)) {
      return {
        success: true,
        decision: {
          agentId,
          type: 'sheriff_vote',
          targetId: null,
          reasoning: data.reasoning ?? '',
        },
        rawResponse: JSON.stringify(json),
      };
    }

    if (typeof target !== 'string') {
      return {
        success: false,
        error: 'target must be a string or null',
        rawResponse: JSON.stringify(json),
      };
    }

    const targetId = this.resolveTarget(target, validTargets) ?? target;

    return {
      success: true,
      decision: {
        agentId,
        type: 'sheriff_vote',
        targetId,
        reasoning: data.reasoning ?? '',
      },
      rawResponse: JSON.stringify(json),
    };
  }

  /**
   * Resolve a target name to an ID
   * Returns the matching ID from validTargets, or null if no match
   */
  private resolveTarget(
    target: string,
    validTargets?: readonly string[]
  ): string | null {
    if (!validTargets || validTargets.length === 0) {
      return target;
    }

    const normalized = target.toLowerCase().trim();

    // Exact match
    const exact = validTargets.find(t => t.toLowerCase() === normalized);
    if (exact) {
      return exact;
    }

    // Partial match
    const partial = validTargets.find(t =>
      t.toLowerCase().includes(normalized) ||
      normalized.includes(t.toLowerCase())
    );
    if (partial) {
      return partial;
    }

    return null;
  }
}

/**
 * Create a new response parser
 */
export function createResponseParser(): ResponseParser {
  return new ResponseParser();
}
