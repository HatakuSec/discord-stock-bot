# Architecture

This document describes the runtime architecture of `discord-stock-bot`: a long-lived Node.js service that runs a Discord client alongside an HTTP health server.

## Overview

```
┌──────────────────────────────────────────────────────────┐
│                      server.ts                           │
│  ┌─────────────────┐      ┌────────────────────────────┐ │
│  │   health.ts     │      │         bot.ts             │ │
│  │  /healthz       │      │  Discord.js client         │ │
│  │  /readyz        │      │  /report <TICKER> command  │ │
│  └─────────────────┘      └────────────────────────────┘ │
└──────────────────────────────────────────────────────────┘
                              │
                              ▼
                       ┌──────────────┐
                       │  index.ts    │
                       │ generateReport()
                       └──────────────┘
                              │
              ┌───────────────┴───────────────┐
              ▼                               ▼
     ┌─────────────────┐             ┌─────────────────┐
     │ MarketData      │             │ SecEdgar        │
     │ (Finnhub/Mock)  │             │ (EDGAR/Mock)    │
     └─────────────────┘             └─────────────────┘
              │                               │
              └───────────────┬───────────────┘
                              ▼
                       ┌──────────────┐
                       │   scorer.ts  │
                       │ buildQualityScore()
                       └──────────────┘
                              │
                              ▼
                       ┌──────────────┐
                       │  Renderers   │
                       │ discord.ts / │
                       │ markdown.ts  │
                       └──────────────┘
```

## Components

### Entry point: `src/server.ts`

Starts the health server and Discord bot. Handles graceful shutdown on `SIGTERM`/`SIGINT`.

### Health server: `src/health.ts`

- `GET /healthz` — liveness probe (always 200)
- `GET /readyz` — readiness probe (200 when bot is connected)

### Discord bot: `src/bot.ts`

- Connects using `discord.js`
- Registers the `/report` slash command (guild-scoped if `DISCORD_GUILD_ID` set, otherwise global)
- Uses a semaphore to limit concurrent report generation
- Defers reply, generates report, then edits with embed or attachment

### Report generation: `src/index.ts`

- `generateReport(ticker)` — main entry point
- Validates ticker, checks in-memory cache, fetches data, scores, and caches result
- Dynamically loads real services (Finnhub + EDGAR) if `USE_REAL_DATA=true`
- Falls back to mocks on failure

### Adapters

| File | Description |
|------|-------------|
| `src/services/marketData.finnhub.ts` | Finnhub adapter (profile, quote, metrics, financials) |
| `src/services/secEdgar.edgar.ts` | SEC EDGAR adapter (CIK resolution, filing signals) |
| `src/services/marketData.ts` | Mock market data (deterministic per ticker) |
| `src/services/secEdgar.ts` | Mock filing signals |

### Scoring: `src/core/score/`

- `rules.ts` — metric rules with thresholds, weights, and sector-specific buckets
- `scorer.ts` — applies rules to produce a 0–100 score with tier

### Rendering: `src/core/render/`

- `discord.ts` — `EmbedBuilder` for rich Discord replies
- `markdown.ts` — plain markdown for CLI or attachments

### Caching: `src/cache/`

In-memory cache with TTL (default 24h). No persistent storage.

## Deployment

### Dockerfile

Multi-stage build:
1. Builder stage: installs deps and runs `tsc`
2. Runtime stage: copies `dist/` and `node_modules`, runs as `node` user

Entry: `node dist/src/server.js`

### Helm chart: `charts/discord-stock-bot/`

- `values.yaml` — image, replicas, env, secrets
- `templates/deployment.yaml` — deployment with liveness/readiness probes
- Supports `existingSecret` for injecting credentials
- Supports `image.pullSecrets` for private registries

### CI/CD

| Workflow | Trigger | Actions |
|----------|---------|---------|
| `ci.yml` | push/PR to main | Lint, test, build, push multi-arch image |
| `deploy.yml` | manual dispatch | Create secrets, helm upgrade |

## Environment variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DISCORD_TOKEN` | Yes (bot) | — | Bot token |
| `DISCORD_CLIENT_ID` | Yes (bot) | — | Application client ID |
| `DISCORD_GUILD_ID` | No | — | Guild for fast command registration |
| `USE_REAL_DATA` | No | `false` | Enable real adapters |
| `FINNHUB_KEY` | If real data | — | Finnhub API key |
| `SEC_USER_AGENT` | If real data | — | Contact email for SEC requests |
| `PORT` | No | `3000` | Health server port |
| `LOG_LEVEL` | No | `info` | Pino log level |
| `CACHE_TTL_SECONDS` | No | `86400` | Cache TTL in seconds |

## Security notes

- Never commit `.env` or real credentials
- Use `existingSecret` in Helm for production
- CI uses `GHCR_PAT` secret for registry auth
- Gitleaks runs on every CI build to catch accidental secret commits



