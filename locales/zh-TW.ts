/**
 * Traditional Chinese locale (繁體中文)
 */

import type { GameLocale } from './types.js';

export const zhTW: GameLocale = {
  code: 'zh-TW',
  name: '繁體中文',
  separator: '、',

  setup: {
    title: '🐺 AI 狼人殺 - 遊戲設置',
    chooseLanguage: '選擇語言',
    choosePlayerCount: '選擇玩家人數',
    recommendedPlayers: '建議：6-10人',
    enterCount: '輸入人數',
    chooseRoles: '選擇角色配置',
    enterChoice: '輸入選擇',
    chooseModelAssignment: '選擇模型分配方式',
    availableModels: '可用模型',
    random: '隨機分配',
    roundRobin: '輪流分配',
    teams: '團隊對戰',
    byRole: '依角色分配',
    byRoleDesc: '狼人用第一個模型，其他用第二個',
    noModelsError: '沒有設定模型！請編輯 config.ts 新增模型。',
    // 真人玩家選擇
    chooseHumanPlayers: '加入真人玩家？',
    humanPlayerDesc: '輸入要扮演的玩家編號（用逗號分隔）',
    enterHumanPlayers: '真人玩家',
    noHumans: '無（全 AI）',
    humanPlayersSelected: '真人玩家',
    // 性格選擇
    choosePersonaAssignment: '選擇性格分配',
    personaDesc: '給每個 AI 獨特的性格',
    personaNone: '無（預設行為）',
  },

  game: {
    title: 'AI 狼人殺',
    strategy: '策略',
    locale: '語言',
    players: '玩家',
    roles: '角色',
    playerAssignments: '玩家配置',
    pressEnter: '按 Enter 開始遊戲...',
  },

  events: {
    gameStarted: (count) => `遊戲開始，共 ${count} 位玩家`,
    nightFalls: '天黑了，所有人請閉眼',
    dayBreaks: '天亮了，請睜眼',
    seerWake: '預言家醒過來',
    werewolvesWake: '狼人醒過來',
    werewolvesSleep: '狼人閉眼',
    witchWake: '女巫醒過來',
    witchSleep: '女巫閉眼',
    cupidWake: '丘比特醒過來',
    cupidSleep: '丘比特閉眼',
    coupleMeet: '情侶醒過來',
    decidedToKill: '決定殺害',
    proposedTarget: '提議殺',
    checked: '查驗',
    werewolf: '狼人！',
    villager: '好人',
    usedAntidote: '使用解藥救活',
    usedPoison: '使用毒藥毒殺',
    noPotion: '選擇不使用藥水',
    listening: '聆聽中',
    voteTied: '平票 - 無人被處決',
    eliminated: (name) => `${name} 被處決`,
    peacefulNight: '平安夜 - 無人死亡',
    shotAndKilled: '開槍射殺',
    createdCouple: '指定情侶',
    becomeCouple: '成為情侶',
    mixedFaction: '（跨陣營 - 第三勢力）',
    diedOfHeartbreak: '因愛人死亡而殉情',
    // 小偷事件
    thiefWake: '小偷醒過來',
    thiefSleep: '小偷閉眼',
    availableCards: '可選卡牌',
    chose: '選擇',
    keptOriginal: '保留原身分',
    // 小女孩事件
    littleGirlWake: '小女孩可以偷看',
    caughtPeeking: '偷看被發現了！',
    sawWerewolves: '看到狼人',
    choseNotToPeek: '選擇不偷看',
  },

  endGame: {
    survivors: '存活者',
    casualties: '死亡者',
    modelPerformance: '模型表現',
    gameComplete: (winner) => `遊戲結束！獲勝方：${winner}陣營`,
    werewolfFaction: '狼人',
    villagerFaction: '村民',
  },
};
