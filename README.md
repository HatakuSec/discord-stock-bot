# discord-stock-bot (phase 1)

Local CLI that generates a fundamentals-based quality report for a stock ticker. Services are mocked today so you can run immediately; the core is structured so real market/EDGAR integrations and a Discord bot can be added without rewiring the logic.

## What it does
- Validates a ticker, pulls mocked market and filing signals, scores them into a 0-100 quality score with tiers, and renders a markdown report to stdout.
- Caches reports locally in SQLite with TTL to avoid repeated fetches when mocks are later replaced with live calls.
- Includes unit tests for validation, scoring buckets, and cache eviction.

## Safety / disclaimer
Not financial advice. For educational purposes only. Mocked data is not real and should not be used for investment decisions.

## Quick start
1. Install deps: `pnpm install`
2. Run CLI (mock data): `pnpm dev -- AAPL`

Run with real Finnhub data (requires `FINNHUB_KEY`):

```bash
FINNHUB_KEY=<your_key> USE_REAL_DATA=true pnpm dev -- AAPL
```

## Scripts
- `pnpm dev -- <TICKER>`: Run CLI via ts-node (ESM)
- `pnpm build`: TypeScript build to `dist`
- `pnpm start -- <TICKER>`: Run built CLI
- `pnpm test`: Run vitest
- `pnpm lint`: ESLint
- `pnpm format`: Prettier write

## Env vars
- `CACHE_PATH` (default `./cache.sqlite`): SQLite cache file path
- `CACHE_TTL_SECONDS` (default `86400`): TTL for cached reports
- `LOG_LEVEL` (default `info`)
 - `USE_REAL_DATA` (default `false`): when `true` the CLI loads real services (`finnhub` + `sec edgar`) instead of mocks
 - `FINNHUB_KEY`: required when `USE_REAL_DATA=true` to enable Finnhub requests
 - `FINNHUB_DEBUG` (optional): set to `true` to print raw Finnhub JSON responses to aid debugging/mapping
 - `SKIP_CACHE` (optional): set to `true` to bypass the SQLite cache and use an in-memory fallback (useful when native `better-sqlite3` binaries are unavailable)

## Data sources (current phase)
- Market data: mocked via `MockMarketDataService`
- SEC/EDGAR signals: mocked via `MockSecEdgarService`

When `USE_REAL_DATA=true` the project dynamically loads real implementations:

- `src/services/marketData.finnhub.ts` — Finnhub-backed market data mapper. Prefers explicit YoY metrics and per-share metrics (scaled by `shareOutstanding`), and tries `stock/financials-reported` (falls back to `cik=` when needed).
- `src/services/secEdgar.edgar.ts` — SEC EDGAR submissions and filing-text extraction; also provides `resolveCIK(ticker)` used by the Finnhub fallback.

There is a helper debug script `scripts/finnhub_debug.mjs` that fetches `profile`, `quote`, `metric`, and `financials` for a symbol and writes `tmp/finnhub_<SYMBOL>_<endpoint>.json` for inspection.

Swap in real implementations later by conforming to the service interfaces under `src/services/`.

## Caching policy
- Backed by `better-sqlite3` with a `cache` table storing JSON payloads and expirations.
- TTL defaults to 1 day; configurable via env.
- Max entries default 1000; oldest expirations are trimmed when exceeded.

## Architecture
- `src/index.ts`: CLI entrypoint
- `src/core`: domain types, validation, scoring, rendering
- `src/services`: market data + EDGAR service interfaces and mocks
- `src/cache`: SQLite cache wrapper + policy helpers
- `src/util`: HTTP helper + time utilities
- `test`: vitest coverage for validation, scoring, and cache policy

## Next steps (future phases)
- Replace mocks with real data sources
- Add Discord bot commands that reuse the core scoring/rendering pipeline
- Expand scoring rules and add more tests
