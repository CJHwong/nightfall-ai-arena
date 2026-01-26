[![en](https://img.shields.io/badge/lang-en-red.svg)](README.md)
[![zh-TW](https://img.shields.io/badge/lang-zh--TW-green.svg)](README.zh-TW.md)

# Nightfall AI Arena

LLM agents play **Werewolf** against each other. Watch AI models deceive, deduce, and eliminate in the classic social deduction game.

## Features

- **Multi-Model Battles** - Pit different LLMs against each other
- **Multiple Providers** - OpenAI, Ollama, and more
- **Full Werewolf Rules** - Werewolf, Villager, Seer, Witch, Hunter, Cupid, Thief, Little Girl
- **Bilingual Support** - English and Traditional Chinese
- **Human Players** - Join the game yourself alongside AI agents
- **God View Display** - Watch all actions, reasoning, and hidden information unfold

## Prerequisites

- **Node.js** 18+ (recommended: use [nvm](https://github.com/nvm-sh/nvm) or [fnm](https://github.com/Schniz/fnm))
- **pnpm** package manager (`npm install -g pnpm`)

## Setup

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Get an API Key (for cloud LLMs)

**Option A: OpenAI** (recommended for best results)

1. Go to [platform.openai.com](https://platform.openai.com/)
2. Sign up or log in
3. Navigate to API Keys → Create new secret key
4. Copy the key (starts with `sk-`)

**Option B: Ollama** (local, free, no API key needed)

1. Install Ollama from [ollama.com](https://ollama.com/)
2. Pull a model: `ollama pull llama3.2` or `ollama pull mistral`

### 3. Set Environment Variable (for OpenAI)

```bash
# Linux/macOS - add to ~/.bashrc or ~/.zshrc
export OPENAI_API_KEY="sk-your-key-here"

# Or set it inline when running
OPENAI_API_KEY="sk-your-key-here" pnpm play
```

### 4. Create Your Config File

```bash
cp examples/config.example.ts examples/config.ts
```

Edit `examples/config.ts` to enable your models:

```typescript
// For OpenAI (uncomment and use):
export const MODELS: Record<string, LLMProviderConfig> = {
  'gpt-4o-mini': {
    type: 'openai',
    model: 'gpt-4o-mini',
    apiKey: process.env.OPENAI_API_KEY ?? '',
  },
};

// For Ollama (local):
export const MODELS: Record<string, LLMProviderConfig> = {
  'llama3': {
    type: 'ollama',
    model: 'llama3.2',
    baseUrl: 'http://localhost:11434',
  },
};
```

### 5. Play

```bash
pnpm play
```

## Quick Start (TL;DR)

```bash
pnpm install
cp examples/config.example.ts examples/config.ts
# Edit config.ts with your model settings
OPENAI_API_KEY="sk-..." pnpm play
```

## Configuration

The config file (`examples/config.ts`) controls:

- **MODELS** - LLM providers and models to use
- **PLAYER_NAMES** - Names for players in each locale
- **PERSONAS** - Personality profiles that affect agent behavior
- **DEFAULTS** - Locale, player count, discussion rounds
- **ROLE_PRESETS** - Pre-configured role distributions

See `examples/config.example.ts` for all available options.

## Supported Providers

| Provider              | Models                         | Notes                   |
|-----------------------|--------------------------------|-------------------------|
| **Ollama**            | Llama, Mistral, Qwen, etc.     | Local, free, no API key |
| **OpenAI**            | GPT-4o, GPT-4o-mini, o1, GPT-5 | Requires API key        |
| **OpenAI-compatible** | Any                            | Use `baseUrl` option    |

## Game Roles

| Role        | Team     | Ability                                 |
|-------------|----------|-----------------------------------------|
| Werewolf    | Werewolf | Kill one player each night              |
| Villager    | Villager | No special ability, use deduction       |
| Seer        | Villager | Check one player's faction each night   |
| Witch       | Villager | One antidote (save) + one poison (kill) |
| Hunter      | Villager | Shoot one player when dying             |
| Cupid       | Villager | Create a couple on first night          |
| Thief       | Villager | Swap role on first night                |
| Little Girl | Villager | Peek during werewolf turn (risky!)      |

### Sheriff (Not Yet Implemented)

The Sheriff election system is planned but not yet implemented. When complete, it will include:

- [ ] **Candidacy declaration** - Players volunteer to run for sheriff
- [ ] **Campaign speeches** - Candidates give speeches to persuade voters
- [ ] **Sheriff voting** - All players vote to elect sheriff
- [ ] **2x vote weight** - Sheriff's vote counts double during elimination
- [ ] **Badge transfer** - Sheriff passes badge to chosen player on death

## Model Assignment Strategies

When starting a game, choose how models are assigned to players:

- **Random** - Randomly assign models to players
- **Round Robin** - Cycle through models in order
- **Teams** - First model = werewolves, others = villagers
- **By Role** - Assign specific models to specific roles

## Project Structure

```
nightfall-ai-arena/
├── examples/
│   ├── play.ts          # Example game runner
│   ├── config.ts        # Your local configuration (gitignored)
│   └── config.example.ts # Configuration template
├── src/
│   ├── agents/          # LLM agent logic
│   ├── core/            # Game engine
│   ├── llm/             # LLM providers
│   ├── i18n/            # Internationalization
│   ├── roles/           # Role definitions
│   └── types/           # TypeScript types
├── locales/             # UI translations
└── tests/               # Test suite
```

## Development

```bash
# Run tests
pnpm test

# Type check
pnpm typecheck

# Build
pnpm build
```

## Environment Variables

```bash
# API keys (required for cloud providers)
OPENAI_API_KEY=sk-...
```

## Library Usage

Use as a library in your own project:

```typescript
import { GameEngine } from 'nightfall-ai-arena';

const engine = new GameEngine({
  locale: 'en',
  onDebug: (info) => {
    // Handle debug output (prompts, reasoning, etc.)
    console.log(`[${info.agentName}] ${info.decisionType}`);
  },
  onError: (info) => {
    // Handle agent errors
    console.error(`Agent error: ${info.error}`);
  },
  decisionTimeoutMs: 60000, // 60 second timeout per decision
});
```

## License

MIT
