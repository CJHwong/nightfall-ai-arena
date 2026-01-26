/**
 * Mock LLM provider for testing - generates deterministic responses
 */

import type { LLMRequest, LLMResponse, LLMProviderType } from '../types/index.js';
import { LLMProvider } from './LLMProvider.js';

/**
 * Strategy for generating mock responses
 */
export type MockStrategy = 'random' | 'first' | 'smart';

/**
 * Configuration for mock provider
 */
export interface MockProviderConfig {
  /** Response generation strategy */
  strategy?: MockStrategy;
  /** Delay in ms to simulate network latency */
  delay?: number;
  /** Custom response generator */
  responseGenerator?: (request: LLMRequest) => string;
}

/**
 * Mock LLM provider that generates test responses without API calls
 */
export class MockProvider extends LLMProvider {
  readonly type: LLMProviderType = 'mock';
  private readonly strategy: MockStrategy;
  private readonly delay: number;
  private readonly customGenerator: ((request: LLMRequest) => string) | undefined;

  constructor(config: MockProviderConfig = {}) {
    super();
    this.strategy = config.strategy ?? 'smart';
    this.delay = config.delay ?? 0;
    this.customGenerator = config.responseGenerator;
  }

  async complete(request: LLMRequest): Promise<LLMResponse> {
    // Simulate network delay
    if (this.delay > 0) {
      await new Promise(resolve => setTimeout(resolve, this.delay));
    }

    // Use custom generator if provided
    if (this.customGenerator) {
      return {
        content: this.customGenerator(request),
        finishReason: 'stop',
      };
    }

    // Parse the user message to determine what kind of response is needed
    // Use the LAST user message since Agent maintains conversation history
    const userMessages = request.messages.filter(m => m.role === 'user');
    const userMessage = userMessages[userMessages.length - 1]?.content ?? '';
    const systemMessage = request.messages.find(m => m.role === 'system')?.content ?? '';

    // Track system message for language detection
    this.lastSystemMessage = systemMessage;

    // Use JSON schema to determine response type (most reliable)
    const response = request.jsonSchema
      ? this.generateResponseFromSchema(request.jsonSchema, userMessage, systemMessage)
      : this.generateResponse(userMessage, systemMessage);

    return {
      content: response,
      finishReason: 'stop',
      usage: {
        promptTokens: 100,
        completionTokens: 50,
        totalTokens: 150,
      },
    };
  }

  /**
   * Generate response based on JSON schema (most reliable method)
   */
  private generateResponseFromSchema(
    schema: LLMRequest['jsonSchema'],
    userMessage: string,
    systemMessage: string
  ): string {
    if (!schema?.required) {
      return this.generateResponse(userMessage, systemMessage);
    }

    const required = schema.required;
    const targets = this.extractTargets(userMessage);
    const isWerewolf = systemMessage.includes('Werewolf') || systemMessage.includes('狼人');

    // Listen - only reasoning required
    if (required.length === 1 && required[0] === 'reasoning') {
      return this.generateListenResponse();
    }

    // Cupid couple selection - target1 and target2
    if (required.includes('target1') && required.includes('target2')) {
      return this.generateCupidResponse(targets);
    }

    // Thief card choice - choice field
    if (required.includes('choice')) {
      return this.generateThiefResponse(userMessage);
    }

    // Werewolf discuss - proposedTarget and message required
    if (required.includes('proposedTarget') && required.includes('message')) {
      return this.generateWerewolfDiscussResponse(targets);
    }

    // Discussion - message required (but not proposedTarget)
    if (required.includes('message') && !required.includes('proposedTarget')) {
      const isSeer = systemMessage.includes('Seer') || systemMessage.includes('預言家');
      const isWitch = systemMessage.includes('Witch') || systemMessage.includes('女巫');
      return this.generateDiscussionResponse(isWerewolf, isSeer, isWitch);
    }

    // Yes/No decision - decision (boolean) required, no target
    if (required.includes('decision') && !required.includes('target')) {
      // Witch save or poison, little girl peek, etc.
      if (userMessage.includes('poison') || userMessage.includes('毒')) {
        return this.generatePoisonResponse(targets);
      }
      return this.generateSaveResponse();
    }

    // Target selection with optional decision (witch poison)
    if (required.includes('decision') && schema.properties?.['target']) {
      return this.generatePoisonResponse(targets);
    }

    // Target selection - target required
    if (required.includes('target')) {
      // Check if this is a vote (can abstain) or must have target
      // Vote prompts have very specific patterns - be precise to avoid false positives
      const isVoteDecision = /Voting time|投票時間|Vote to eliminate|可投票處決/i.test(userMessage);
      if (isVoteDecision) {
        return this.generateVoteResponse(targets, isWerewolf);
      }
      // All other target selections (seer_check, werewolf_target, hunter_revenge) MUST have a target
      return this.generateTargetResponse(targets);
    }

    // Fallback
    return this.generateResponse(userMessage, systemMessage);
  }

  supportsToolCalling(): boolean {
    return false;
  }

  getModel(): string {
    return 'mock-model';
  }

  /**
   * Generate a response based on the prompt content
   */
  private generateResponse(userMessage: string, systemMessage: string): string {
    // Detect role from system message
    const isWerewolf = systemMessage.includes('Werewolf') || systemMessage.includes('狼人');
    const isSeer = systemMessage.includes('Seer') || systemMessage.includes('預言家');
    const isWitch = systemMessage.includes('Witch') || systemMessage.includes('女巫');
    const isLittleGirl = systemMessage.includes('Little Girl') || systemMessage.includes('小女孩');

    // Extract valid targets from the message
    const targets = this.extractTargets(userMessage);

    // Detect by JSON schema hint in the prompt (most reliable)
    // Look for the response format instruction

    // Listen request - {"reasoning": "..."}
    if (userMessage.includes('"reasoning"') && !userMessage.includes('"target"') && !userMessage.includes('"message"') && !userMessage.includes('"decision"')) {
      return this.generateListenResponse();
    }

    // Discussion - {"message": "...", "reasoning": "..."}
    if (userMessage.includes('"message"') && userMessage.includes('discussion')) {
      return this.generateDiscussionResponse(isWerewolf, isSeer, isWitch);
    }

    // Yes/No decisions - {"decision": true/false}
    if (userMessage.includes('"decision": true/false') || userMessage.includes('"decision":true/false')) {
      // Could be witch_save, little_girl_peek, etc.
      if (isWitch && (userMessage.includes('antidote') || userMessage.includes('save') || userMessage.includes('解藥'))) {
        return this.generateSaveResponse();
      }
      if (isLittleGirl || userMessage.includes('peek') || userMessage.includes('偷看')) {
        return this.generatePeekResponse();
      }
      // Default yes/no response
      return this.generateSaveResponse();
    }

    // Cupid couple selection - {"target1": "...", "target2": "..."}
    if (userMessage.includes('"target1"') && userMessage.includes('"target2"')) {
      return this.generateCupidResponse(targets);
    }

    // Thief card selection - {"choice": "card1"/"card2"/"pass"}
    if (userMessage.includes('"choice"') && (userMessage.includes('card1') || userMessage.includes('card2'))) {
      return this.generateThiefResponse(userMessage);
    }

    // Witch poison - has decision AND target
    if (isWitch && (userMessage.includes('poison') || userMessage.includes('毒'))) {
      return this.generatePoisonResponse(targets);
    }

    // Target selection - {"target": "..."}
    if (userMessage.includes('"target"')) {
      // Distinguish between different target selections
      // Vote prompts have very specific patterns - be precise to avoid false positives
      if (/Voting time|投票時間|Vote to eliminate|可投票處決/i.test(userMessage)) {
        return this.generateVoteResponse(targets, isWerewolf);
      }
      // All other target selections (werewolf kill, seer check, hunter revenge)
      return this.generateTargetResponse(targets);
    }

    // Fallback based on role and keywords
    if (userMessage.includes('kill') || (isWerewolf && userMessage.includes('tonight'))) {
      return this.generateTargetResponse(targets);
    }

    if (userMessage.includes('check') || userMessage.includes('investigate') || userMessage.includes('查驗')) {
      return this.generateTargetResponse(targets);
    }

    // Default: discussion if targets are not clear
    return this.generateDiscussionResponse(isWerewolf, isSeer, isWitch);
  }

  /**
   * Extract target names from message
   * Prioritizes explicit target lists to respect game rules (can't target self, etc.)
   */
  private extractTargets(message: string): string[] {
    // Priority 1: Look for explicit target/player lists with various keywords
    // Using multiline patterns that capture until end of line
    const explicitTargetPatterns = [
      // English patterns - specific first, using flexible matching
      /ALIVE targets[^:：]*[：:]\s*([^\n]+)/i,           // Hunter: "ALIVE targets you can shoot:"
      /ALIVE players[：:]\s*([^\n]+)/i,                 // Seer: "ONLY check these ALIVE players:"
      /Vote to eliminate[：:]\s*([^\n]+)/i,             // Vote
      /Targets[：:]\s*([^\n]+)/i,                       // Werewolf: "Targets:"
      /(?:Valid|Available|Potential)\s*(?:targets|players)[：:]\s*([^\n]+)/i,
      // Chinese patterns
      /存活.*目標[：:]\s*([^\n]+)/,                     // Hunter: "存活目標"
      /存活.*玩家[：:]\s*([^\n]+)/,                     // Seer: "存活玩家"
      /可投票處決的玩家[：:]\s*([^\n]+)/,               // Vote
      /可選目標[：:]\s*([^\n]+)/,                       // Werewolf discuss
      /可選玩家[：:]\s*([^\n]+)/,                       // Cupid
      /可毒殺的目標[：:]\s*([^\n]+)/,                   // Witch poison
      /目標[：:]\s*([^\n]+)/,                           // Generic
    ];

    for (const pattern of explicitTargetPatterns) {
      const match = message.match(pattern);
      if (match?.[1]) {
        const names = this.parseNameList(match[1]);
        if (names.length > 0) {
          return names;
        }
      }
    }

    // Priority 2: Look for "Alive" lists as fallback
    const alivePatterns = [
      /Alive[：:]\s*([^\n]+)/i,
      /存活(?:玩家)?[：:]\s*([^\n]+)/,
    ];

    for (const pattern of alivePatterns) {
      const match = message.match(pattern);
      if (match?.[1]) {
        const names = this.parseNameList(match[1]);
        if (names.length > 0) {
          return names;
        }
      }
    }

    return [];
  }

  /**
   * Parse a comma/、 separated name list
   */
  private parseNameList(text: string): string[] {
    return text
      .split(/[,、]|\s+and\s+/)
      .map(t => t.trim())
      .filter(t =>
        t.length > 0 &&
        t.length < 20 && // Avoid capturing long phrases
        !t.includes('Dead') &&
        !t.includes('死') &&
        !t.includes('(') && // Avoid "(You can only use it once)" etc.
        !t.toLowerCase().includes('you') &&
        !t.includes('注意') && // Chinese "note"
        !t.includes('Note') &&
        !t.includes('玩家名稱') && // Chinese "player_name" placeholder
        !t.includes('player_name') &&
        !t.includes('"') // Filter out quoted example strings like "玩家名稱"
      );
  }

  /**
   * Generate a vote response
   */
  private generateVoteResponse(targets: string[], isWerewolf: boolean): string {
    // Filter out potential self-references and ensure we have valid targets
    const validTargets = targets.filter(t =>
      t.length > 0 &&
      t.length < 20 &&
      !t.toLowerCase().includes('you')
    );

    if (validTargets.length === 0) {
      return JSON.stringify({
        target: null,
        reasoning: 'No clear suspect, abstaining.',
      });
    }

    // Usually vote for someone (90%) - abstaining is rare in real games
    const shouldAbstain = Math.random() < 0.1;
    if (shouldAbstain) {
      return JSON.stringify({
        target: null,
        reasoning: 'Not enough evidence to vote against anyone.',
      });
    }

    const target = this.selectTarget(validTargets);
    const reasoning = isWerewolf
      ? 'Voting to blend in with the village.'
      : 'This player seems suspicious based on their behavior.';

    return JSON.stringify({ target, reasoning });
  }

  /**
   * Generate a discussion response
   */
  private generateDiscussionResponse(isWerewolf: boolean, isSeer: boolean, isWitch: boolean): string {
    let message: string;
    let reasoning: string;

    // Detect language from system message
    const isChinese = this.lastSystemMessage?.includes('繁體中文') ||
                      this.lastSystemMessage?.includes('狼人') ||
                      this.lastSystemMessage?.includes('村民');

    if (isWerewolf) {
      const messages = isChinese ? [
        "我覺得我們應該仔細觀察每個人的發言，找出真正的狼人。",
        "不要急著下定論，我們需要更多資訊。",
        "我只是個普通村民，想幫助大家找出狼人。大家怎麼看？",
      ] : [
        "I think we should focus on finding the real wolves. Has anyone noticed suspicious behavior?",
        "Let's not rush to judgment. We need more information before voting.",
        "I'm just a villager trying to help the town. What do others think?",
      ];
      message = messages[Math.floor(Math.random() * messages.length)]!;
      reasoning = isChinese ? '轉移懷疑，融入村民。' : 'Deflecting suspicion and blending in.';
    } else if (isSeer) {
      const messages = isChinese ? [
        "我有一些資訊可能對大家有幫助，讓我們仔細討論。",
        "根據我的觀察，有些玩家的行為值得注意。",
        "我覺得我們方向是對的，繼續收集資訊吧。",
      ] : [
        "I have some information that might help us. Let's discuss carefully.",
        "Based on my observations, we should pay attention to certain players.",
        "I think we're on the right track. Let's continue gathering information.",
      ];
      message = messages[Math.floor(Math.random() * messages.length)]!;
      reasoning = isChinese ? '透露線索但不暴露身份。' : 'Sharing hints without revealing my role.';
    } else if (isWitch) {
      const messages = isChinese ? [
        "我們投票時要謹慎，不要冤枉好人。",
        "我一直在仔細聽大家的發言，有些地方不太對勁。",
        "讓我們用邏輯來分析誰可能是狼人。",
      ] : [
        "We need to be careful about who we vote for today.",
        "I've been watching the discussions closely. Some things don't add up.",
        "Let's think logically about who could be the wolves.",
      ];
      message = messages[Math.floor(Math.random() * messages.length)]!;
      reasoning = isChinese ? '參與討論但保護身份。' : 'Contributing to discussion while protecting my identity.';
    } else {
      const messages = isChinese ? [
        "我還不確定該相信誰，讓大家都發表一下意見吧。",
        "上次投票感覺有點奇怪，大家覺得呢？",
        "我們必須團結合作才能找出狼人。",
      ] : [
        "I'm not sure who to trust yet. Let's hear from everyone.",
        "Something feels off about the last vote. What do you all think?",
        "We need to work together to find the wolves.",
      ];
      message = messages[Math.floor(Math.random() * messages.length)]!;
      reasoning = isChinese ? '參與村民討論。' : 'Participating in village discussion.';
    }

    return JSON.stringify({ message, reasoning });
  }

  // Track last system message for language detection
  private lastSystemMessage: string | undefined;

  /**
   * Generate a target selection response
   */
  private generateTargetResponse(targets: string[]): string {
    if (targets.length === 0) {
      // No valid targets found - this indicates a parsing issue
      // Throw an error to surface the problem during testing
      throw new Error('MockProvider: No targets could be extracted from prompt');
    }

    const target = this.selectTarget(targets);
    return JSON.stringify({
      target,
      reasoning: 'Selected based on game strategy.',
    });
  }

  /**
   * Generate a save decision response
   */
  private generateSaveResponse(): string {
    // 50% chance to save
    const save = Math.random() > 0.5;
    return JSON.stringify({
      decision: save,
      reasoning: save ? 'Saving this player could help the village.' : 'Preserving antidote for later.',
    });
  }

  /**
   * Generate a poison decision response
   */
  private generatePoisonResponse(targets: string[]): string {
    // Can only use poison if we have valid targets
    if (targets.length === 0) {
      return JSON.stringify({
        decision: false,
        reasoning: 'Preserving poison for a better opportunity.',
      });
    }

    // 30% chance to use poison
    const usePoison = Math.random() > 0.7;

    if (!usePoison) {
      return JSON.stringify({
        decision: false,
        reasoning: 'Preserving poison for a better opportunity.',
      });
    }

    const target = this.selectTarget(targets);
    return JSON.stringify({
      decision: true,
      target,
      reasoning: 'This player seems suspicious.',
    });
  }

  /**
   * Generate a listen response (observation without speaking)
   */
  private generateListenResponse(): string {
    return JSON.stringify({
      reasoning: 'Observing the discussion to gather information.',
    });
  }

  /**
   * Generate a Cupid couple selection response
   */
  private generateCupidResponse(targets: string[]): string {
    if (targets.length < 2) {
      // Not enough targets found - this indicates a parsing issue
      throw new Error('MockProvider: Need at least 2 targets for Cupid couple selection');
    }

    // Select two different targets
    const shuffled = [...targets].sort(() => Math.random() - 0.5);
    return JSON.stringify({
      target1: shuffled[0],
      target2: shuffled[1],
      reasoning: 'Selected a couple that might create interesting dynamics.',
    });
  }

  /**
   * Generate a Thief swap response
   */
  private generateThiefResponse(userMessage: string): string {
    // Check if must choose (both werewolves)
    const mustChoose = userMessage.includes('MUST') || userMessage.includes('必須');

    if (mustChoose) {
      return JSON.stringify({
        choice: 'card1',
        reasoning: 'Forced to choose a werewolf card.',
      });
    }

    // 50% chance to swap
    const choices = ['card1', 'card2', 'pass'] as const;
    const choice = choices[Math.floor(Math.random() * choices.length)];

    return JSON.stringify({
      choice,
      reasoning: choice === 'pass'
        ? 'Keeping my original identity.'
        : 'Swapping to a new identity.',
    });
  }

  /**
   * Generate a Little Girl peek response
   */
  private generatePeekResponse(): string {
    // 40% chance to peek (risky action)
    const peek = Math.random() > 0.6;

    return JSON.stringify({
      decision: peek,
      reasoning: peek
        ? 'Taking the risk to gather valuable information.'
        : 'Playing it safe, the risk is too high.',
    });
  }

  /**
   * Generate a werewolf discuss response
   */
  private generateWerewolfDiscussResponse(targets: string[]): string {
    if (targets.length === 0) {
      throw new Error('MockProvider: No targets could be extracted for werewolf discussion');
    }

    const target = this.selectTarget(targets);
    const messages = [
      `I think we should kill ${target} tonight.`,
      `Let's go for ${target}, they seem suspicious to the village.`,
      `${target} might be a threat, I vote to eliminate them.`,
      `I agree with killing ${target}.`,
    ];
    const message = messages[Math.floor(Math.random() * messages.length)]!;

    return JSON.stringify({
      proposedTarget: target,
      message,
    });
  }

  /**
   * Select a target based on strategy
   */
  private selectTarget(targets: string[]): string {
    if (targets.length === 0) {
      throw new Error('No targets available');
    }

    switch (this.strategy) {
      case 'first':
        return targets[0]!;
      case 'random':
      case 'smart':
      default:
        return targets[Math.floor(Math.random() * targets.length)]!;
    }
  }
}

/**
 * Create a mock provider
 */
export function createMockProvider(config?: MockProviderConfig): MockProvider {
  return new MockProvider(config);
}
