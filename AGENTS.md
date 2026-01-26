# AGENTS.md

This file provides guidance to AI coding assistants when working with code in this repository.

## Project Overview

Nightfall AI Arena is a game engine that lets LLM agents play Werewolf (狼人殺). AI models make decisions via structured prompts while the engine enforces role-based information isolation.

## Commands

```bash
pnpm build          # Compile TypeScript
pnpm test           # Run all tests (vitest)
pnpm test:watch     # Run tests in watch mode
pnpm typecheck      # Type check without emitting
pnpm lint           # ESLint check
pnpm play           # Run a game (requires examples/config.ts)

# Run single test file
npx vitest run tests/Agent.test.ts

# Debug mode - shows agent prompts and reasoning
DEBUG_PROMPTS=1 pnpm play
```

## Architecture

### Core Flow

```
GameEngine (orchestrator)
    ├─ GameStateManager (immutable state snapshots)
    ├─ PhaseManager (state machine for game phases)
    ├─ VictoryChecker (win condition evaluation)
    ├─ ActionResolver (resolve night/day outcomes)
    ├─ WerewolfConsensus (multi-wolf target agreement)
    ├─ EventLog (append-only event stream)
    └─ Agent Map (one per player)
         ├─ InformationFilter (role-based visibility rules)
         ├─ PromptBuilder (localized prompt generation)
         ├─ LLMProvider (OpenAI, Ollama, Mock, Human)
         └─ ResponseParser (extract JSON decisions from LLM)
```

### Agent Decision Flow

1. GameEngine calls `Agent.decide()` with decision type and game state
2. `InformationFilter.filterForPlayer()` creates role-filtered view (prevents cheating)
3. `PromptBuilder.buildFullPrompt()` generates localized system + user prompts
4. `LLMProvider.complete()` calls LLM with JSON schema for structured output
5. `ResponseParser.parse()` validates and extracts typed decision
6. Retry loop (3 attempts) handles parse failures

### Key Patterns

**Immutable State**: All state mutations return new `GameStateManager` instances. Use `this.state = this.state.killPlayer(id)` pattern.

**Information Isolation**: `VisibilityRules.ts` defines which events each role sees. Werewolves see pack chat; Seer results are private; death reveals roles. Enforced per-prompt.

**Phase State Machine**: `PhaseManager` validates transitions. See it for phase ordering rules.

### i18n System

Two locales: `en` and `zh-TW` in `src/i18n/locales/`. Prompts, role descriptions, UI messages all localized. Agent reasoning happens in configured language.

Display strings in `locales/` (separate from game prompts in `src/i18n/locales/`).

### Extension Points

- **New Roles**: Extend `BaseRole`, add to `RoleRegistry`, add decision types
- **New LLM Providers**: Extend `LLMProvider`, add to `ProviderFactory`
- **New Locales**: Add `src/i18n/locales/xx-XX.ts` implementing `I18nStrings`

## Key Files

- `src/core/GameEngine.ts` - Main orchestrator, phase processors
- `src/agents/Agent.ts` - LLM decision wrapper, JSON schemas
- `src/isolation/VisibilityRules.ts` - Role-based event filtering rules
- `src/i18n/locales/*.ts` - Game prompts and role descriptions
- `locales/*.ts` - Display/UI translations
- `examples/play.ts` - CLI game runner with event display
- `examples/config.ts` - Local configuration (gitignored), copy from `examples/config.example.ts`

## Testing

Tests use Vitest with MockProvider for deterministic LLM responses. Key test files:

- `GameEngine.integration.test.ts` - Full game loop tests
- `InformationFilter.test.ts` - Visibility rule enforcement
- `ResponseParser.test.ts` - JSON parsing edge cases

Note: Some integration tests are flaky due to MockProvider randomly selecting targets. These pass on retry.
