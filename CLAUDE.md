# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Install dependencies (first time)
npm install

# Run the demo (visible browser window)
npm run demo

# Run headlessly
npm run demo:headless
```

## Environment

Copy `.env.example` to `.env` and set:

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Required — Claude API key used by Stagehand |
| `HEADLESS` | `false` (default) shows the browser window; `true` runs silently |

## Architecture

### Stagehand v3 core concepts

Stagehand wraps a CDP-backed Chrome browser with three AI-powered methods:

| Method | Signature | What it does |
|---|---|---|
| `act` | `act(instruction: string)` or `act(observeResult)` | AI locates the right element and performs the action |
| `extract` | `extract(instruction, zodSchema)` | AI reads the DOM and returns structured JSON matching the schema |
| `observe` | `observe(instruction)` | AI lists available interactions; returns objects that can be passed directly to `act` |

**Always `observe()` before `act()`** — passing an observe result to `act()` is more reliable than a plain string because Stagehand has the selector cached.

### Stagehand v3 API changes from v1/v2

| v1/v2 | v3 |
|---|---|
| `modelName: "claude-3-5-sonnet-20241022"` | `model: "anthropic/claude-sonnet-4-6"` (provider/model format) |
| `act({ action: "..." })` | `act("...")` (string directly) |
| `extract({ instruction, schema })` | `extract("instruction", schema)` (two args) |
| `stagehand.page` | `stagehand.context.pages()[0]` |
| Playwright-backed | CDP-backed Chrome (via chrome-launcher) |

### Model format

```
"anthropic/claude-haiku-4-5-20251001"   ← cheaper, higher rate limit, used in demo
"anthropic/claude-sonnet-4-6"           ← more capable, lower rate limit
"openai/gpt-4o"                         ← OpenAI alternative (needs OPENAI_API_KEY)
```

The API key is loaded automatically from env vars based on the provider prefix (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, etc.).

### Page navigation

The v3 page (`stagehand.context.pages()[0]`) is a CDP page, not a standard Playwright Page. Available methods: `goto`, `waitForLoadState`, `waitForSelector`, `waitForTimeout`. **`waitForURL` is not available** — use `waitForLoadState("domcontentloaded", timeoutMs)` instead.

Use `page.goto()` for reliable navigation to known URLs; reserve `act()` for in-page interactions where you'd need fragile CSS selectors.

### Key files

- `src/demo.ts` — 9-task demo: navigate → extract → observe → act (×2) → extract → observe → act → extract → observe
- `package.json` — `tsx` runs TypeScript directly without a build step

### Rate limits

Stagehand sends the full page accessibility tree to the LLM on every call. Wikipedia pages can be 15–40k tokens. With `claude-sonnet-4-6` the free-tier limit is ~30k tokens/minute; switch to `claude-haiku-4-5-20251001` to stay under limits or add `await page.waitForTimeout(2000)` between calls.
