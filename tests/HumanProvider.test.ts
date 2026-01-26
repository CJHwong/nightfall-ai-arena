/**
 * Tests for HumanProvider - Human player input handling
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { HumanProvider, setHumanInputHandler } from '../src/llm/HumanProvider.js';
import type { LLMRequest } from '../src/types/index.js';

describe('HumanProvider', () => {
  let mockInputHandler: ReturnType<typeof vi.fn>;
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    mockInputHandler = vi.fn();
    setHumanInputHandler(mockInputHandler);
    consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
  });

  describe('action type detection', () => {
    it('should detect listen action and return silently', async () => {
      const provider = new HumanProvider('志明');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: 'You are a Villager.' },
          { role: 'user', content: 'Listen to the discussion and form your opinion. You will not speak this round.' },
        ],
      };

      const response = await provider.complete(request);

      // Should NOT call input handler for listen
      expect(mockInputHandler).not.toHaveBeenCalled();
      expect(response.content).toContain('Human player listening');
    });

    it('should detect listen action in Chinese', async () => {
      const provider = new HumanProvider('志明');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: '你是村民。' },
          { role: 'user', content: '請聆聽討論並形成你的看法。這輪你不需要發言，但請仔細觀察。' },
        ],
      };

      const response = await provider.complete(request);

      expect(mockInputHandler).not.toHaveBeenCalled();
      expect(response.content).toContain('listening');
    });

    it('should detect discussion action', async () => {
      mockInputHandler.mockResolvedValue('我覺得家豪很可疑');
      const provider = new HumanProvider('志明');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: 'You are a Villager.' },
          { role: 'user', content: "It's discussion time. Share your observations." },
        ],
      };

      const response = await provider.complete(request);

      expect(mockInputHandler).toHaveBeenCalled();
      const parsed = JSON.parse(response.content);
      expect(parsed.message).toBe('我覺得家豪很可疑');
    });

    it('should detect discussion action in Chinese', async () => {
      mockInputHandler.mockResolvedValue('我懷疑怡君');
      const provider = new HumanProvider('志明');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: '你是村民。' },
          { role: 'user', content: '現在是討論時間。請分享你的觀察。' },
        ],
      };

      const response = await provider.complete(request);

      expect(mockInputHandler).toHaveBeenCalled();
      const parsed = JSON.parse(response.content);
      expect(parsed.message).toBe('我懷疑怡君');
    });

    it('should detect vote action', async () => {
      mockInputHandler.mockResolvedValue('1');
      const provider = new HumanProvider('志明');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: 'You are a Villager.' },
          { role: 'user', content: "It's time to vote. Choose one player to eliminate from: 家豪, 怡君, 春嬌.\nYou may also choose to abstain.\nValid targets: 家豪, 怡君, 春嬌" },
        ],
      };

      const response = await provider.complete(request);

      expect(mockInputHandler).toHaveBeenCalled();
      const parsed = JSON.parse(response.content);
      expect(parsed.target).toBe('家豪');
    });

    it('should detect vote action in Chinese', async () => {
      mockInputHandler.mockResolvedValue('2');
      const provider = new HumanProvider('志明');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: '你是村民。' },
          { role: 'user', content: '現在是投票時間。請從以下玩家中選擇一位處決：家豪、怡君、春嬌。\n你也可以選擇棄權。\n可選目標：家豪、怡君、春嬌' },
        ],
      };

      const response = await provider.complete(request);

      expect(mockInputHandler).toHaveBeenCalled();
      const parsed = JSON.parse(response.content);
      expect(parsed.target).toBe('怡君');
    });

    it('should detect werewolf kill action', async () => {
      mockInputHandler.mockResolvedValue('1');
      const provider = new HumanProvider('志明');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: 'You are a Werewolf.' },
          { role: 'user', content: 'Choose one player to kill tonight. Valid targets: 家豪, 怡君, 春嬌' },
        ],
      };

      const response = await provider.complete(request);

      expect(mockInputHandler).toHaveBeenCalled();
      const parsed = JSON.parse(response.content);
      expect(parsed.target).toBe('家豪');
    });

    it('should detect werewolf kill action in Chinese', async () => {
      mockInputHandler.mockResolvedValue('2');
      const provider = new HumanProvider('志明');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: '你是狼人。' },
          { role: 'user', content: '請選擇今晚要殺害的目標。可選目標：家豪、怡君、春嬌' },
        ],
      };

      const response = await provider.complete(request);

      expect(mockInputHandler).toHaveBeenCalled();
      const parsed = JSON.parse(response.content);
      expect(parsed.target).toBe('怡君');
    });

    it('should show werewolf allies when selecting kill target', async () => {
      mockInputHandler.mockResolvedValue('1');
      const provider = new HumanProvider('志明');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: '你是狼人。你的狼人同伴是：俊傑、建宏' },
          { role: 'user', content: '你是狼人。你的同伴是：俊傑、建宏。\n請選擇今晚要殺害的目標。可選目標：家豪、怡君、春嬌' },
        ],
      };

      const response = await provider.complete(request);

      // Verify output includes allies (check console.log was called with allies info)
      expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining('俊傑'));
      expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining('建宏'));

      expect(mockInputHandler).toHaveBeenCalled();
      const parsed = JSON.parse(response.content);
      expect(parsed.target).toBe('家豪');
    });

    it('should show werewolf allies in English', async () => {
      mockInputHandler.mockResolvedValue('1');
      const provider = new HumanProvider('John');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: 'You are a Werewolf. Your werewolf allies are: Bob, Charlie' },
          { role: 'user', content: 'You are a werewolf. Your allies are: Bob, Charlie.\nChoose one player to kill tonight. Valid targets: Alice, Diana, Karen' },
        ],
      };

      const response = await provider.complete(request);

      // Verify output includes allies
      expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining('Bob'));
      expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining('Charlie'));

      expect(mockInputHandler).toHaveBeenCalled();
      const parsed = JSON.parse(response.content);
      expect(parsed.target).toBe('Alice');
    });

    it('should detect seer check action', async () => {
      mockInputHandler.mockResolvedValue('1');
      const provider = new HumanProvider('淑芬');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: 'You are a Seer.' },
          { role: 'user', content: 'Choose a player to investigate. Valid targets: 家豪, 怡君, 春嬌' },
        ],
      };

      const response = await provider.complete(request);

      expect(mockInputHandler).toHaveBeenCalled();
      const parsed = JSON.parse(response.content);
      expect(parsed.target).toBe('家豪');
    });

    it('should detect seer check action in Chinese', async () => {
      mockInputHandler.mockResolvedValue('2');
      const provider = new HumanProvider('淑芬');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: '你是預言家。' },
          { role: 'user', content: '請選擇一位玩家進行查驗。可選目標：家豪、怡君、春嬌' },
        ],
      };

      const response = await provider.complete(request);

      expect(mockInputHandler).toHaveBeenCalled();
      const parsed = JSON.parse(response.content);
      expect(parsed.target).toBe('怡君');
    });

    it('should detect witch save action', async () => {
      mockInputHandler.mockResolvedValue('1'); // Yes
      const provider = new HumanProvider('俊傑');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: 'You are a Witch.' },
          { role: 'user', content: '志明 was attacked. Do you want to use your antidote to save them?' },
        ],
      };

      const response = await provider.complete(request);

      expect(mockInputHandler).toHaveBeenCalled();
      const parsed = JSON.parse(response.content);
      expect(parsed.decision).toBe(true);
    });

    it('should detect witch save action in Chinese', async () => {
      mockInputHandler.mockResolvedValue('2'); // No
      const provider = new HumanProvider('俊傑');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: '你是女巫。' },
          { role: 'user', content: '志明被攻擊了。你要使用解藥救他嗎？' },
        ],
      };

      const response = await provider.complete(request);

      expect(mockInputHandler).toHaveBeenCalled();
      const parsed = JSON.parse(response.content);
      expect(parsed.decision).toBe(false);
    });

    it('should detect witch poison action', async () => {
      mockInputHandler
        .mockResolvedValueOnce('1') // Yes to poison
        .mockResolvedValueOnce('2'); // Target index
      const provider = new HumanProvider('俊傑');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: 'You are a Witch.' },
          { role: 'user', content: 'Do you want to use your poison? Valid targets: 家豪, 怡君, 春嬌' },
        ],
      };

      const response = await provider.complete(request);

      expect(mockInputHandler).toHaveBeenCalledTimes(2);
      const parsed = JSON.parse(response.content);
      expect(parsed.decision).toBe(true);
      expect(parsed.target).toBe('怡君');
    });

    it('should detect witch poison action in Chinese', async () => {
      mockInputHandler.mockResolvedValue('2'); // No
      const provider = new HumanProvider('俊傑');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: '你是女巫。' },
          { role: 'user', content: '你要使用毒藥嗎？可選目標：家豪、怡君、春嬌' },
        ],
      };

      const response = await provider.complete(request);

      const parsed = JSON.parse(response.content);
      expect(parsed.decision).toBe(false);
    });
  });

  describe('vote skip/abstain', () => {
    it('should allow vote abstain with 0', async () => {
      mockInputHandler.mockResolvedValue('0');
      const provider = new HumanProvider('志明');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: 'You are a Villager.' },
          { role: 'user', content: "It's time to vote. Choose one player to eliminate from: 家豪, 怡君, 春嬌.\nValid targets: 家豪, 怡君, 春嬌" },
        ],
      };

      const response = await provider.complete(request);

      const parsed = JSON.parse(response.content);
      expect(parsed.target).toBeNull();
    });

    it('should allow vote abstain with skip', async () => {
      mockInputHandler.mockResolvedValue('skip');
      const provider = new HumanProvider('志明');

      const request: LLMRequest = {
        messages: [
          { role: 'system', content: 'You are a Villager.' },
          { role: 'user', content: "It's time to vote. Choose one player to eliminate from: 家豪, 怡君, 春嬌.\nValid targets: 家豪, 怡君, 春嬌" },
        ],
      };

      const response = await provider.complete(request);

      const parsed = JSON.parse(response.content);
      expect(parsed.target).toBeNull();
    });
  });

  describe('provider metadata', () => {
    it('should return correct type', () => {
      const provider = new HumanProvider('志明');
      expect(provider.type).toBe('human');
    });

    it('should return player name in model', () => {
      const provider = new HumanProvider('志明');
      expect(provider.getModel()).toBe('human:志明');
    });

    it('should not support tool calling', () => {
      const provider = new HumanProvider('志明');
      expect(provider.supportsToolCalling()).toBe(false);
    });
  });
});
