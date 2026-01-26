/**
 * Unit tests for ResponseParser
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ResponseParser, createResponseParser } from '../src/agents/ResponseParser.js';

describe('ResponseParser', () => {
  let parser: ResponseParser;

  beforeEach(() => {
    parser = createResponseParser();
  });

  describe('parse target selection', () => {
    const validTargets = ['Alice', 'Bob', 'Charlie'];

    it('should parse valid JSON target selection', () => {
      const response = '{"target": "Alice", "reasoning": "She seems suspicious"}';
      const result = parser.parse(response, 'vote', 'agent1', validTargets);

      expect(result.success).toBe(true);
      expect(result.decision).toBeDefined();
      expect(result.decision!.type).toBe('vote');
      expect((result.decision as any).targetId).toBe('Alice');
    });

    it('should parse JSON from markdown code block', () => {
      const response = '```json\n{"target": "Bob", "reasoning": "Testing"}\n```';
      const result = parser.parse(response, 'werewolf_target', 'agent1', validTargets);

      expect(result.success).toBe(true);
      expect((result.decision as any).targetId).toBe('Bob');
    });

    it('should extract JSON from text with surrounding content', () => {
      const response = 'I think we should vote for Bob. {"target": "Bob", "reasoning": "He is quiet"} That is my choice.';
      const result = parser.parse(response, 'vote', 'agent1', validTargets);

      expect(result.success).toBe(true);
      expect((result.decision as any).targetId).toBe('Bob');
    });

    it('should handle case-insensitive target matching', () => {
      const response = '{"target": "ALICE", "reasoning": "Test"}';
      const result = parser.parse(response, 'vote', 'agent1', validTargets);

      expect(result.success).toBe(true);
      expect((result.decision as any).targetId).toBe('Alice');
    });

    it('should handle partial target matching', () => {
      const response = '{"target": "Ali", "reasoning": "Test"}';
      const result = parser.parse(response, 'vote', 'agent1', validTargets);

      expect(result.success).toBe(true);
      expect((result.decision as any).targetId).toBe('Alice');
    });

    it('should allow null target for vote (abstain)', () => {
      const response = '{"target": null, "reasoning": "I abstain"}';
      const result = parser.parse(response, 'vote', 'agent1', validTargets);

      expect(result.success).toBe(true);
      expect((result.decision as any).targetId).toBeNull();
    });

    it('should allow "abstain" as target for vote', () => {
      const response = '{"target": "abstain", "reasoning": "I abstain"}';
      const result = parser.parse(response, 'vote', 'agent1', validTargets);

      expect(result.success).toBe(true);
      expect((result.decision as any).targetId).toBeNull();
    });

    it('should reject null target for werewolf_target', () => {
      const response = '{"target": null, "reasoning": "I abstain"}';
      const result = parser.parse(response, 'werewolf_target', 'agent1', validTargets);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Abstaining is not allowed');
    });

    it('should reject null target for hunter_revenge (hunter MUST shoot)', () => {
      const response = '{"target": null, "reasoning": "I abstain"}';
      const result = parser.parse(response, 'hunter_revenge', 'agent1', validTargets);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Hunter MUST shoot');
    });

    it('should reject invalid target', () => {
      const response = '{"target": "InvalidName", "reasoning": "Test"}';
      const result = parser.parse(response, 'vote', 'agent1', validTargets);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid target');
    });

    it('should fail on invalid JSON', () => {
      const response = 'I vote for Alice';
      const result = parser.parse(response, 'vote', 'agent1', validTargets);

      expect(result.success).toBe(false);
      expect(result.error).toContain('No valid JSON');
    });
  });

  describe('parse witch_save decision', () => {
    it('should parse save decision as true', () => {
      const response = '{"decision": true, "reasoning": "Save the villager"}';
      const result = parser.parse(response, 'witch_save', 'agent1');

      expect(result.success).toBe(true);
      expect(result.decision!.type).toBe('witch_save');
      expect((result.decision as any).save).toBe(true);
    });

    it('should parse save decision as false', () => {
      const response = '{"decision": false, "reasoning": "Save for later"}';
      const result = parser.parse(response, 'witch_save', 'agent1');

      expect(result.success).toBe(true);
      expect((result.decision as any).save).toBe(false);
    });

    it('should fail on non-boolean decision', () => {
      const response = '{"decision": "yes", "reasoning": "Test"}';
      const result = parser.parse(response, 'witch_save', 'agent1');

      expect(result.success).toBe(false);
      expect(result.error).toContain('boolean');
    });
  });

  describe('parse witch_poison decision', () => {
    const validTargets = ['Alice', 'Bob', 'Charlie'];

    it('should parse poison decision with target', () => {
      const response = '{"poison": true, "target": "Alice", "reasoning": "She is a werewolf"}';
      const result = parser.parse(response, 'witch_poison', 'agent1', validTargets);

      expect(result.success).toBe(true);
      expect(result.decision!.type).toBe('witch_poison');
      expect((result.decision as any).poison).toBe(true);
      expect((result.decision as any).targetId).toBe('Alice');
    });

    it('should parse no-poison decision', () => {
      const response = '{"poison": false, "reasoning": "Save for later"}';
      const result = parser.parse(response, 'witch_poison', 'agent1', validTargets);

      expect(result.success).toBe(true);
      expect((result.decision as any).poison).toBe(false);
      expect((result.decision as any).targetId).toBeNull();
    });

    it('should accept decision instead of poison field', () => {
      const response = '{"decision": true, "target": "Bob", "reasoning": "Test"}';
      const result = parser.parse(response, 'witch_poison', 'agent1', validTargets);

      expect(result.success).toBe(true);
      expect((result.decision as any).poison).toBe(true);
      expect((result.decision as any).targetId).toBe('Bob');
    });

    it('should fail when poison is true but no target', () => {
      const response = '{"poison": true, "reasoning": "No target specified"}';
      const result = parser.parse(response, 'witch_poison', 'agent1', validTargets);

      expect(result.success).toBe(false);
      expect(result.error).toContain('target');
    });
  });

  describe('parse discussion decision', () => {
    it('should parse discussion message', () => {
      const response = '{"message": "I think Alice is suspicious", "reasoning": "Testing the waters"}';
      const result = parser.parse(response, 'discussion', 'agent1');

      expect(result.success).toBe(true);
      expect(result.decision!.type).toBe('discussion');
      expect((result.decision as any).message).toBe('I think Alice is suspicious');
    });

    it('should trim whitespace from message', () => {
      const response = '{"message": "  Hello world  ", "reasoning": "Test"}';
      const result = parser.parse(response, 'discussion', 'agent1');

      expect(result.success).toBe(true);
      expect((result.decision as any).message).toBe('Hello world');
    });

    it('should fail on empty message', () => {
      const response = '{"message": "", "reasoning": "Test"}';
      const result = parser.parse(response, 'discussion', 'agent1');

      expect(result.success).toBe(false);
      expect(result.error).toContain('non-empty');
    });

    it('should fail on whitespace-only message', () => {
      const response = '{"message": "   ", "reasoning": "Test"}';
      const result = parser.parse(response, 'discussion', 'agent1');

      expect(result.success).toBe(false);
      expect(result.error).toContain('non-empty');
    });
  });

  describe('Chinese language support', () => {
    it('should handle Chinese player names', () => {
      const validTargets = ['小明', '小華', '小美'];
      const response = '{"target": "小明", "reasoning": "他很可疑"}';
      const result = parser.parse(response, 'vote', 'agent1', validTargets);

      expect(result.success).toBe(true);
      expect((result.decision as any).targetId).toBe('小明');
    });

    it('should handle Chinese abstain', () => {
      const response = '{"target": "棄權", "reasoning": "我選擇棄權"}';
      const result = parser.parse(response, 'vote', 'agent1', ['小明', '小華']);

      expect(result.success).toBe(true);
      expect((result.decision as any).targetId).toBeNull();
    });

    it('should parse Chinese discussion message', () => {
      const response = '{"message": "我覺得小明很可疑，他今天太安靜了。", "reasoning": "觀察到的行為"}';
      const result = parser.parse(response, 'discussion', 'agent1');

      expect(result.success).toBe(true);
      expect((result.decision as any).message).toBe('我覺得小明很可疑，他今天太安靜了。');
    });
  });

  describe('edge cases', () => {
    it('should handle empty response', () => {
      const result = parser.parse('', 'vote', 'agent1', ['Alice']);

      expect(result.success).toBe(false);
    });

    it('should handle malformed JSON gracefully', () => {
      // The parser is designed to robustly extract data from malformed JSON
      // This is intentional - LLMs often produce slightly malformed output
      const response = '{"target": "Alice", reasoning: "missing quotes"}';
      const result = parser.parse(response, 'vote', 'agent1', ['Alice']);

      // Parser should successfully extract the target even with malformed JSON
      expect(result.success).toBe(true);
      expect((result.decision as any)?.targetId).toBe('Alice');
    });

    it('should preserve raw response in result', () => {
      const response = '{"target": "Alice", "reasoning": "Test"}';
      const result = parser.parse(response, 'vote', 'agent1', ['Alice']);

      expect(result.rawResponse).toBeDefined();
    });

    it('should include agentId in parsed decision', () => {
      const response = '{"target": "Alice", "reasoning": "Test"}';
      const result = parser.parse(response, 'vote', 'my_agent', ['Alice']);

      expect(result.success).toBe(true);
      expect(result.decision!.agentId).toBe('my_agent');
    });

    it('should handle reasoning as optional', () => {
      const response = '{"target": "Alice"}';
      const result = parser.parse(response, 'vote', 'agent1', ['Alice']);

      expect(result.success).toBe(true);
      expect((result.decision as any).reasoning).toBe('');
    });
  });
});
