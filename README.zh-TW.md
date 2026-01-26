[![en](https://img.shields.io/badge/lang-en-red.svg)](README.md)
[![zh-TW](https://img.shields.io/badge/lang-zh--TW-green.svg)](README.zh-TW.md)

# Nightfall AI Arena 天黑請閉眼

讓 AI 大型語言模型玩經典社交推理遊戲**狼人殺**！觀看不同 AI 模型互相欺騙、推理、投票處決的精彩對決。

## 功能特色

- **多模型對戰** - 讓不同的 LLM 互相對決（GPT-4、Claude、Llama、Mistral 等）
- **多種服務商** - 支援 OpenAI、Ollama 等
- **完整狼人殺規則** - 狼人、村民、預言家、女巫、獵人、丘比特、小偷、小女孩
- **雙語支援** - 英文和繁體中文
- **人類玩家** - 你也可以加入 AI 一起玩
- **上帝視角** - 觀看所有角色的行動、推理和隱藏資訊

## 系統需求

- **Node.js** 18+（建議使用 [nvm](https://github.com/nvm-sh/nvm) 或 [fnm](https://github.com/Schniz/fnm)）
- **pnpm** 套件管理器（`npm install -g pnpm`）

## 安裝設定

### 1. 安裝依賴

```bash
pnpm install
```

### 2. 取得 API 金鑰（雲端 LLM）

**方案 A：OpenAI**（推薦，效果最佳）

1. 前往 [platform.openai.com](https://platform.openai.com/)
2. 註冊或登入
3. 進入 API Keys → 建立新的密鑰
4. 複製金鑰（以 `sk-` 開頭）

**方案 B：Ollama**（本地運行，免費，不需 API 金鑰）

1. 從 [ollama.com](https://ollama.com/) 安裝 Ollama
2. 下載模型：`ollama pull llama3.2` 或 `ollama pull mistral`

### 3. 設定環境變數（OpenAI）

```bash
# Linux/macOS - 加入 ~/.bashrc 或 ~/.zshrc
export OPENAI_API_KEY="sk-your-key-here"

# 或在執行時直接設定
OPENAI_API_KEY="sk-your-key-here" pnpm play
```

### 4. 建立設定檔

```bash
cp examples/config.example.ts examples/config.ts
```

編輯 `examples/config.ts` 啟用你的模型：

```typescript
// 使用 OpenAI：
export const MODELS: Record<string, LLMProviderConfig> = {
  'gpt-4o-mini': {
    type: 'openai',
    model: 'gpt-4o-mini',
    apiKey: process.env.OPENAI_API_KEY ?? '',
  },
};

// 使用 Ollama（本地）：
export const MODELS: Record<string, LLMProviderConfig> = {
  'llama3': {
    type: 'ollama',
    model: 'llama3.2',
    baseUrl: 'http://localhost:11434',
  },
};
```

### 5. 開始遊戲

```bash
pnpm play
```

## 快速開始（簡化版）

```bash
pnpm install
cp examples/config.example.ts examples/config.ts
# 編輯 config.ts 設定模型
OPENAI_API_KEY="sk-..." pnpm play
```

## 設定說明

設定檔（`examples/config.ts`）控制以下項目：

- **MODELS** - LLM 服務商和模型
- **PLAYER_NAMES** - 各語系的玩家名稱
- **PERSONAS** - 影響代理行為的性格設定
- **DEFAULTS** - 語系、玩家數、討論回合數
- **ROLE_PRESETS** - 預設的角色分配

詳見 `examples/config.example.ts` 了解所有選項。

## 支援的服務商

| 服務商          | 模型                        | 備註                        |
|-----------------|-----------------------------|-----------------------------|
| **Ollama**      | Llama、Mistral、Qwen 等       | 本地運行，免費，不需 API 金鑰 |
| **OpenAI**      | GPT-4o、GPT-4o-mini、o1、GPT-5 | 需要 API 金鑰               |
| **OpenAI 相容** | 任意                        | 使用 `baseUrl` 選項         |

## 遊戲角色

| 角色   | 陣營     | 能力                           |
|--------|----------|--------------------------------|
| 狼人   | 狼人陣營 | 每晚殺死一名玩家               |
| 村民   | 村民陣營 | 無特殊能力，靠推理取勝          |
| 預言家 | 村民陣營 | 每晚查驗一名玩家的陣營         |
| 女巫   | 村民陣營 | 一瓶解藥（救人）+ 一瓶毒藥（殺人） |
| 獵人   | 村民陣營 | 死亡時可開槍帶走一人           |
| 丘比特 | 村民陣營 | 第一晚指定一對情侶             |
| 小偷   | 村民陣營 | 第一晚可交換身份               |
| 小女孩 | 村民陣營 | 可在狼人行動時偷看（有風險！）    |

## 模型分配策略

開始遊戲時，選擇如何分配模型給玩家：

- **隨機** - 隨機分配模型給玩家
- **輪流** - 按順序循環分配模型
- **陣營** - 第一個模型 = 狼人，其他 = 村民
- **按角色** - 指定特定模型給特定角色

## 專案結構

```
nightfall-ai-arena/
├── examples/
│   ├── play.ts          # 範例遊戲執行檔
│   ├── config.ts        # 你的本地設定（不會被 git 追蹤）
│   └── config.example.ts # 設定範本
├── src/
│   ├── agents/          # LLM 代理邏輯
│   ├── core/            # 遊戲引擎
│   ├── llm/             # LLM 服務商
│   ├── i18n/            # 國際化
│   ├── roles/           # 角色定義
│   └── types/           # TypeScript 類型
├── locales/             # UI 翻譯
└── tests/               # 測試套件
```

## 開發

```bash
# 執行測試
pnpm test

# 類型檢查
pnpm typecheck

# 建置
pnpm build
```

## 環境變數

```bash
# API 金鑰（雲端服務商必須）
OPENAI_API_KEY=sk-...
```

如需除錯輸出，請在初始化引擎時使用 `onDebug` 回呼函式（見下方程式庫用法）。

## 程式庫用法

在你的專案中作為程式庫使用：

```typescript
import { GameEngine } from 'nightfall-ai-arena';

const engine = new GameEngine({
  locale: 'zh-TW',
  onDebug: (info) => {
    // 處理除錯輸出（提示詞、推理等）
    console.log(`[${info.agentName}] ${info.decisionType}`);
  },
  onError: (info) => {
    // 處理代理錯誤
    console.error(`代理錯誤：${info.error}`);
  },
  decisionTimeoutMs: 60000, // 每個決策 60 秒逾時
});
```

## 授權條款

MIT
