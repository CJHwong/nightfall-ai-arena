/**
 * Game Configuration Template
 *
 * To use:
 *   1. Copy this file to config.ts
 *   2. Edit config.ts with your settings
 *
 * config.ts is gitignored, so your local settings won't be committed.
 */

import type { LLMProviderConfig, Persona } from './src/types/index.js';

// ============================================================================
// AVAILABLE MODELS
// ============================================================================
// Add your models here. Each model needs a unique key and provider config.

export const MODELS: Record<string, LLMProviderConfig> = {
  // ----- Ollama Models (local) -----
  // Uncomment and adjust to add Ollama models:
  // ministral: {
  //   type: 'ollama',
  //   model: 'ministral-3',
  //   baseUrl: 'http://localhost:11434',
  // },
  // qwen3: {
  //   type: 'ollama',
  //   model: 'qwen3',
  //   baseUrl: 'http://localhost:11434',
  // },
  // 'llama3.1': {
  //   type: 'ollama',
  //   model: 'llama3.1',
  //   baseUrl: 'http://localhost:11434',
  // },

  // ----- OpenAI Models (cloud) -----
  // Uncomment and add your API key to use OpenAI:
  // 'gpt-4o': {
  //   type: 'openai',
  //   model: 'gpt-4o',
  //   apiKey: process.env.OPENAI_API_KEY ?? '',
  // },
  'gpt-4o-mini': {
    type: 'openai',
    model: 'gpt-4o-mini',
    apiKey: process.env.OPENAI_API_KEY ?? '',
  },
};

// ============================================================================
// PLAYER NAMES
// ============================================================================
// Names to use for players in each locale.
// To add a new locale: add a new key with an array of 10 names.
// Example: ja: ['太郎', '花子', '一郎', ...]

export const PLAYER_NAMES: Record<string, string[]> = {
  en: ['Alice', 'Bob', 'Charlie', 'Diana', 'Edward', 'Fiona', 'George', 'Helen', 'Ivan', 'Julia'],
  'zh-TW': ['小明', '小華', '小美', '阿強', '小玲', '阿偉', '小芳', '阿傑', '小雯', '阿龍'],
  // Add more locales here:
  // ja: ['太郎', '花子', '一郎', '良子', '次郎', '愛子', '三郎', '幸子', '健一', '美香'],
};

/** Get player names for a locale, falling back to English */
export function getPlayerNames(locale: string): string[] {
  return PLAYER_NAMES[locale] ?? PLAYER_NAMES['en'] ?? [];
}

// ============================================================================
// PERSONAS - Personality profiles for agents
// ============================================================================
// Each persona defines a distinct personality that affects how agents speak
// and behave. Inspired by wolfcha's character generation system.
//
// styleLabel: Short descriptor of the personality
// voiceRules: Speech patterns and behavioral tendencies
// temperament: Overall conflict style (aggressive/passive/balanced)

export const PERSONAS: Record<string, Persona> = {
  // ----- Analytical Types -----
  analytical: {
    styleLabel: 'analytical',
    voiceRules: [
      'speaks with data and logic',
      'references voting patterns and behavioral evidence',
      'avoids emotional appeals',
      'methodically walks through reasoning step by step',
    ],
    temperament: 'balanced',
  },
  detective: {
    styleLabel: 'detective',
    voiceRules: [
      'asks probing questions to catch inconsistencies',
      'remembers and references previous statements',
      'builds cases methodically before accusing',
      'speaks like solving a puzzle',
    ],
    temperament: 'balanced',
  },

  // ----- Dramatic Types -----
  dramatic: {
    styleLabel: 'dramatic',
    voiceRules: [
      'uses vivid and emotional language',
      'makes bold accusations with theatrical flair',
      'tells stories and paints scenarios',
      'reacts strongly to betrayal or lies',
    ],
    temperament: 'aggressive',
  },
  passionate: {
    styleLabel: 'passionate',
    voiceRules: [
      'speaks from the heart with conviction',
      'defends allies fiercely',
      'shows visible frustration when disbelieved',
      'makes emotional appeals to the group',
    ],
    temperament: 'aggressive',
  },

  // ----- Cautious Types -----
  cautious: {
    styleLabel: 'cautious',
    voiceRules: [
      'hedges statements and avoids absolutes',
      'asks clarifying questions before committing',
      'waits to see how others vote before deciding',
      'rarely makes the first accusation',
    ],
    temperament: 'passive',
  },
  observer: {
    styleLabel: 'observer',
    voiceRules: [
      'watches and listens more than speaks',
      'comments on group dynamics and alliances',
      'notices who defends whom',
      'speaks softly but makes pointed observations',
    ],
    temperament: 'passive',
  },

  // ----- Aggressive Types -----
  confrontational: {
    styleLabel: 'confrontational',
    voiceRules: [
      'directly challenges suspicious behavior',
      'demands explanations and accountability',
      'impatient with vague answers',
      'pushes hard once a suspect is identified',
    ],
    temperament: 'aggressive',
  },
  alpha: {
    styleLabel: 'alpha',
    voiceRules: [
      'takes charge and directs discussion',
      'proposes voting strategies',
      'expects others to follow their lead',
      'speaks with authority and confidence',
    ],
    temperament: 'aggressive',
  },

  // ----- Social Types -----
  friendly: {
    styleLabel: 'friendly',
    voiceRules: [
      'builds coalitions and seeks consensus',
      'uses inclusive language like "we" and "us"',
      'tries to keep the peace and mediate conflicts',
      'gives people benefit of the doubt',
    ],
    temperament: 'passive',
  },
  charming: {
    styleLabel: 'charming',
    voiceRules: [
      'uses humor to defuse tension',
      'compliments others strategically',
      'deflects suspicion with wit',
      'likeable and hard to vote against',
    ],
    temperament: 'balanced',
  },

  // ----- Skeptical Types -----
  sarcastic: {
    styleLabel: 'sarcastic',
    voiceRules: [
      'uses dry humor and irony',
      'asks rhetorical questions',
      'skeptical of emotional defenses',
      'points out the obvious with a smirk',
    ],
    temperament: 'balanced',
  },
  cynic: {
    styleLabel: 'cynic',
    voiceRules: [
      'trusts no one completely',
      'assumes hidden motives',
      'questions everything including allies',
      'expects betrayal',
    ],
    temperament: 'balanced',
  },

  // ----- Mysterious Types -----
  enigmatic: {
    styleLabel: 'enigmatic',
    voiceRules: [
      'speaks in riddles and implications',
      'reveals information slowly and strategically',
      'maintains an air of mystery',
      'lets others draw their own conclusions',
    ],
    temperament: 'passive',
  },
  stoic: {
    styleLabel: 'stoic',
    voiceRules: [
      'shows little emotion regardless of events',
      'speaks briefly and to the point',
      'unbothered by accusations',
      'calm under pressure',
    ],
    temperament: 'balanced',
  },
};

// Chinese persona variants (same personalities, localized voice rules)
export const PERSONAS_ZH: Record<string, Persona> = {
  analytical: {
    styleLabel: '分析型',
    voiceRules: [
      '用數據和邏輯說話',
      '引用投票模式和行為證據',
      '避免情緒化的訴求',
      '有條理地一步步說明推理',
    ],
    temperament: 'balanced',
  },
  detective: {
    styleLabel: '偵探型',
    voiceRules: [
      '提出探究性問題來抓矛盾',
      '記住並引用之前的發言',
      '在指控前有系統地建立論據',
      '像在解謎一樣說話',
    ],
    temperament: 'balanced',
  },
  dramatic: {
    styleLabel: '戲劇型',
    voiceRules: [
      '使用生動和情緒化的語言',
      '用戲劇性的方式大膽指控',
      '喜歡講故事和描繪場景',
      '對背叛或謊言反應強烈',
    ],
    temperament: 'aggressive',
  },
  passionate: {
    styleLabel: '熱情型',
    voiceRules: [
      '發自內心地堅定發言',
      '激烈地保護盟友',
      '不被相信時明顯沮喪',
      '對群體發出情感訴求',
    ],
    temperament: 'aggressive',
  },
  cautious: {
    styleLabel: '謹慎型',
    voiceRules: [
      '說話保守，避免絕對化',
      '做決定前先問清楚',
      '等看別人怎麼投票再決定',
      '很少第一個提出指控',
    ],
    temperament: 'passive',
  },
  observer: {
    styleLabel: '觀察型',
    voiceRules: [
      '觀察和傾聽多於發言',
      '評論群體動態和聯盟關係',
      '注意誰在保護誰',
      '說話輕聲但觀點尖銳',
    ],
    temperament: 'passive',
  },
  confrontational: {
    styleLabel: '對抗型',
    voiceRules: [
      '直接質疑可疑行為',
      '要求解釋和負責',
      '對含糊的回答沒耐心',
      '一旦鎖定嫌疑人就窮追猛打',
    ],
    temperament: 'aggressive',
  },
  alpha: {
    styleLabel: '領導型',
    voiceRules: [
      '主導並引導討論方向',
      '提出投票策略',
      '期望別人聽從自己',
      '說話有權威和自信',
    ],
    temperament: 'aggressive',
  },
  friendly: {
    styleLabel: '友善型',
    voiceRules: [
      '建立聯盟並尋求共識',
      '使用包容性語言如「我們」',
      '試圖維持和平並調解衝突',
      '給人懷疑的空間',
    ],
    temperament: 'passive',
  },
  charming: {
    styleLabel: '魅力型',
    voiceRules: [
      '用幽默化解緊張',
      '策略性地讚美他人',
      '用機智轉移嫌疑',
      '討人喜歡，很難被投票出局',
    ],
    temperament: 'balanced',
  },
  sarcastic: {
    styleLabel: '諷刺型',
    voiceRules: [
      '使用冷幽默和反諷',
      '問修辭性問題',
      '對情緒化的辯護持懷疑態度',
      '帶著嘲諷指出顯而易見的事',
    ],
    temperament: 'balanced',
  },
  cynic: {
    styleLabel: '憤世型',
    voiceRules: [
      '不完全相信任何人',
      '假設背後有隱藏動機',
      '質疑一切包括盟友',
      '預期會被背叛',
    ],
    temperament: 'balanced',
  },
  enigmatic: {
    styleLabel: '神秘型',
    voiceRules: [
      '說話帶謎語和暗示',
      '慢慢地、策略性地透露信息',
      '保持神秘感',
      '讓別人自己得出結論',
    ],
    temperament: 'passive',
  },
  stoic: {
    styleLabel: '冷靜型',
    voiceRules: [
      '無論發生什麼都很少表露情緒',
      '說話簡短扼要',
      '對指控無動於衷',
      '壓力下保持冷靜',
    ],
    temperament: 'balanced',
  },
};

/** Get personas for a locale */
export function getPersonas(locale: string): Record<string, Persona> {
  return locale === 'zh-TW' ? PERSONAS_ZH : PERSONAS;
}

/** Get persona pool as array for a locale */
export function getPersonaPool(locale: string): Persona[] {
  const personas = getPersonas(locale);
  return Object.values(personas);
}

// ============================================================================
// DEFAULT SETTINGS
// ============================================================================

export const DEFAULTS = {
  /** Default language */
  locale: 'zh-TW' as const,

  /** Default player count */
  playerCount: 6,

  /** Number of discussion rounds per day */
  discussionRounds: 1,

  /** Default model assignment strategy */
  modelAssignment: 'random' as 'random' | 'round-robin' | 'teams' | 'by-role',

  /** Default persona assignment strategy */
  personaAssignment: 'random' as 'random' | 'round-robin' | 'none',
};

// ============================================================================
// ROLE PRESETS
// ============================================================================
// Pre-configured role distributions for different game sizes.
// To add translations: add locale keys to the `names` object.

export type RolePreset = {
  /** Display names by locale (fallback to 'en' if locale not found) */
  names: Record<string, string>;
  /** Minimum players needed */
  minPlayers: number;
  /** Function to generate distribution for given player count */
  getDistribution: (playerCount: number) => Record<string, number>;
};

/** Get preset name for a locale, falling back to English */
export function getPresetName(preset: RolePreset, locale: string): string {
  return preset.names[locale] ?? preset.names['en'] ?? 'Unknown';
}

// ============================================================================
// ROLE PRESETS - All roles are from the basic Werewolf game (狼人殺基本版)
// ============================================================================
// Available roles: Werewolf, Villager, Seer, Witch, Hunter, Cupid, Thief, Little Girl
// Presets are organized by complexity and player count.

export const ROLE_PRESETS: RolePreset[] = [
  {
    names: {
      en: 'Minimal',
      'zh-TW': '極簡',
    },
    minPlayers: 6,
    getDistribution: (n) => {
      const wolves = Math.max(1, Math.floor(n / 3));
      return {
        werewolf: wolves,
        villager: n - wolves - 2,
        seer: 1,
        witch: 1,
      };
    },
  },
  {
    names: {
      en: 'Classic',
      'zh-TW': '經典',
    },
    minPlayers: 6,
    getDistribution: (n) => {
      const wolves = Math.max(1, Math.floor(n / 3));
      return {
        werewolf: wolves,
        villager: n - wolves - 3,
        seer: 1,
        witch: 1,
        hunter: 1,
      };
    },
  },
  {
    names: {
      en: 'With Thief',
      'zh-TW': '小偷模式',
    },
    minPlayers: 6,
    getDistribution: (n) => {
      const wolves = Math.max(1, Math.floor(n / 3));
      return {
        werewolf: wolves,
        villager: n - wolves - 3,
        seer: 1,
        witch: 1,
        thief: 1,
      };
    },
  },
  {
    names: {
      en: 'With Cupid',
      'zh-TW': '丘比特模式',
    },
    minPlayers: 6,
    getDistribution: (n) => {
      const wolves = Math.max(1, Math.floor(n / 3));
      return {
        werewolf: wolves,
        villager: n - wolves - 3,
        seer: 1,
        witch: 1,
        cupid: 1,
      };
    },
  },
  {
    names: {
      en: 'With Little Girl',
      'zh-TW': '小女孩模式',
    },
    minPlayers: 6,
    getDistribution: (n) => {
      const wolves = Math.max(1, Math.floor(n / 3));
      return {
        werewolf: wolves,
        villager: n - wolves - 3,
        seer: 1,
        witch: 1,
        little_girl: 1,
      };
    },
  },
  {
    names: {
      en: 'Full',
      'zh-TW': '完整版',
    },
    minPlayers: 10,
    getDistribution: (n) => {
      const wolves = Math.min(3, Math.floor(n / 3));
      return {
        werewolf: wolves,
        villager: n - wolves - 6,
        seer: 1,
        witch: 1,
        hunter: 1,
        thief: 1,
        cupid: 1,
        little_girl: 1,
      };
    },
  },
];
