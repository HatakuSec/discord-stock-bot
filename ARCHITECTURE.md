*** Updated architecture (compact) ***

### What this project does

- Local CLI that produces a fundamentals-based "Quality Snapshot" for a ticker and prints Markdown.
- Run: `pnpm dev -- <TICKER>` (CLI uses `tsx` to run ESM TypeScript).

### Request flow (short)

1. Arg parse: `src/index.ts` → first non-flag arg is ticker.
2. Validate: `src/core/validate.ts` (Zod) → trims and uppercases input or throws.
3. Cache: `src/cache/sqlite.ts` → `get('report:<TICKER>')` (if valid and not expired → render). `SKIP_CACHE=true` bypasses cache (useful for demos/tests when native SQLite binding is unavailable).
4. Fetch (on miss): by default the deterministic mocks `MockMarketDataService` + `MockSecEdgarService` provide market + filings. Set `USE_REAL_DATA=true` to dynamically load real services: Finnhub and SEC EDGAR (requires `FINNHUB_KEY`).
5. Score: `src/core/score/scorer.ts` → per-metric scores (sector-aware buckets), filing score, normalization to 0–100. Use exported `generateReport(ticker)` for programmatic reuse (e.g., bot integrations).
6. Persist: `SqliteCache.set(...)` with TTL from `src/cache/policy.ts` (unless `SKIP_CACHE=true`).
7. Render: `src/core/render/markdown.ts` → Markdown to stdout, includes price/market snapshot and a data-source footer.

### Notable recent additions and changes

- **Real services:** `src/services/marketData.finnhub.ts` (Finnhub mapping) and `src/services/secEdgar.edgar.ts` (SEC submissions + filing-text heuristics). Both are optional and enabled via `USE_REAL_DATA=true` (set `FINNHUB_KEY` to enable Finnhub).
- **Real services:** `src/services/marketData.finnhub.ts` (Finnhub mapping) and `src/services/secEdgar.edgar.ts` (SEC submissions + filing-text heuristics). Both are optional and enabled via `USE_REAL_DATA=true` (set `FINNHUB_KEY` to enable Finnhub). Use `FINNHUB_DEBUG=true` to dump raw Finnhub JSON for mapping diagnostics.
- **Flags:** `USE_REAL_DATA` toggles real vs mock services; `SKIP_CACHE=true` bypasses the SQLite cache for environments without native bindings.
- **Types extended:** `MarketSnapshot` now includes `sector`, `industry`, and price/market metadata (`price`, `marketCap`, `volume`, `52wkHigh/Low`, `beta`, etc.).
- **Scoring:** Rules in `src/core/score/rules.ts` support `bySector` buckets. `scorer.ts` uses sector-aware buckets when available and coerces missing metric values to `0` before scoring.
- **generateReport export:** `src/index.ts` exports `generateReport(ticker)` so the pipeline can be reused by a Discord bot or other integrations.
- **Cache handling:** `SqliteCache` (uses `better-sqlite3`) remains the persistent cache. Tests and demos can avoid native module issues by using `SKIP_CACHE=true`; tests mock or replace the cache with an in-memory substitute.
- **Cache handling:** `SqliteCache` (uses `better-sqlite3`) remains the persistent cache. Tests and demos can avoid native module issues by using `SKIP_CACHE=true`; tests mock or replace the cache with an in-memory substitute. The implementation lazily imports `better-sqlite3` and falls back to an in-memory cache when native bindings are unavailable.
- **Runtime guard:** `src/index.ts` no longer auto-executes `main()` on import in test contexts — it uses a runtime check/async IIFE to only run when invoked as the main script. This prevents `process.exit` during tests.
- **Error handling:** Real-service fetches are wrapped in try/catch and fall back to mocks on failure; fallbacks set `report.dataSource` to indicate partial/mock data.

### Scoring Rules (source: `src/core/score/rules.ts`)

All metric thresholds and weights live in `metricRules` (authoritative). Highlights:

- **Fields covered:** `revenueGrowth`, `epsGrowth`, `returnOnEquity`, `profitMargin`, `debtToEquity`, `freeCashFlowYield`, `dividendYield`.
- **Sector-aware:** `profitMargin`, `debtToEquity`, and `freeCashFlowYield` include `bySector` buckets for certain sectors (e.g., Technology, Financials).
- **Filing discipline:** computed in `scorer.ts` as 3 boolean flags × 5 points (max 15).
- **Normalization:** `totalRaw` divided by `maxPossible` (sum of top-bucket points × weight + 15) and scaled to 0–100; tiers via `tierForScore` (>=85 Excellent, >=70 Good, >=50 Fair, else Poor).

### Data sources & caching

- **Mocked (default):**
  - `src/services/marketData.ts` → deterministic `MarketSnapshot` (no HTTP).
  - `src/services/secEdgar.ts` → deterministic `FilingSignals`.

- **Real (optional):**
  - `src/services/marketData.finnhub.ts` → Finnhub mapping. Computes metrics like free-cash-flow yield as `freeCashflow / marketCap * 100` and defensively handles missing fields. Notes:
    - Prefers explicit YoY metrics when present (e.g., `revenueGrowthTTMYoy`, `epsGrowthTTMYoy`).
    - Prefers per-share metrics (e.g., `revenuePerShareTTM`, `fcfPerShareTTM`) and scales by `profile.shareOutstanding` when appropriate.
    - Calls the documented `stock/financials-reported` endpoint and — when that returns empty or HTML for certain keys/plans — resolves the issuer's CIK via `src/services/secEdgar.edgar.ts` and retries `stock/financials-reported?cik=` as a fallback.
  - `src/services/secEdgar.edgar.ts` → SEC EDGAR submissions JSON and filing-text extraction. Includes a `User-Agent` header per SEC policies (replace the placeholder contact email before heavy use). It exposes `resolveCIK(ticker)` used by the Finnhub adapter when the `symbol=` financials response is unusable.
  - Both use `src/util/http.ts` (`httpGetJson`) for network requests and are loaded dynamically only when `USE_REAL_DATA=true`.

- **Cache:** `src/cache/sqlite.ts` persists JSON `QualityReport` with `expiresAt`. `src/cache/policy.ts` sets TTL (`CACHE_TTL_SECONDS`, default 86400) and `maxEntries`. Tests mock or replace the cache to avoid requiring `better-sqlite3` native builds.

### Tests and CI notes

- Unit tests live under `test/` and include:
  - `test/validate.test.ts` — ticker validation behavior.
  - `test/score.test.ts` — scoring and sector-aware rule behavior.
  - `test/marketData.yahoo.test.ts` — mapping from Yahoo response to `MarketSnapshot` fields. (Note: Yahoo wiring has been replaced by Finnhub; add `marketData.finnhub` tests that mock metric/financials shapes and the CIK fallback.)
  - `test/secEdgar.edgar.test.ts` — EDGAR fetching/parsing heuristics (mocks `undici.fetch`).
  - `test/generateReport.test.ts` — integration-style test asserting fallback behavior when real services fail.
  - `test/cache.test.ts` — verifies cache behavior; tests use an in-memory/mock cache to avoid native `better-sqlite3` dependencies in CI.

- Practical notes:
  - The repo has been adjusted so tests don't auto-run the CLI (guard around `main()`), and `undici.fetch` is mocked at module load time when needed to avoid redefining non-configurable globals.
  - A Node 20 runtime is recommended for local development (native module ABI compatibility with `better-sqlite3`). When native builds aren't available, use `SKIP_CACHE=true` for demos/tests.

### Per-file index (one-liners)

- `src/index.ts` — CLI: parse, validate, cache, fetch (mock or real), score, cache-write, render (pino logs); exports `generateReport` for reuse.
- `src/core/types.ts` — domain types for market, filings, scores, and the report (includes sector/industry and price/market metadata).
- `src/core/validate.ts` — Zod-based ticker validation & normalization.
- `src/core/score/rules.ts` — `metricRules`, `bySector` buckets, and tier thresholds.
- `src/core/score/scorer.ts` — scoring logic, coerces missing metric values to numeric defaults, computes filing discipline score, and assembles `QualityReport`.
- `src/core/render/markdown.ts` — report → Markdown string (header, highlights table, market snapshot, filings, footer with data source).
- `src/services/marketData.ts` — mock market snapshot generator (deterministic for tests).
-- `src/services/marketData.finnhub.ts` — Finnhub-backed real market data mapper (optional; defensive mapping).
- `src/services/secEdgar.ts` — mock filing signals generator.
- `src/services/secEdgar.edgar.ts` — SEC EDGAR-backed real filing signals extractor (optional; uses `undici.fetch` and `httpGetJson`).
- `src/cache/sqlite.ts` — `SqliteCache` (better-sqlite3): `get`, `set`, `delete`, `clear`, `trim` (can be bypassed with `SKIP_CACHE=true`).
- `src/cache/policy.ts` — cache TTL and trimming helpers.
- `src/util/http.ts` — `httpGetJson` with retry/backoff.
- `src/util/time.ts` — `now()` / `nowSeconds()` helpers.
- `test/*.test.ts` — unit tests for validation, scoring, data mapping, EDGAR parsing, generateReport fallback, and cache behaviour.

### Quick next steps (recommended)

- If you add a Discord bot, call the exported `generateReport(ticker)` wrapper that reuses this pipeline.
- Harden Yahoo and EDGAR mappings (more defensive parsing, additional endpoints for historical metrics).
- Consider adding an integration test that runs against a real SQLite DB on CI runners that support native builds, while keeping unit tests using the in-memory mock.
- Replace the placeholder contact email in `src/services/secEdgar.edgar.ts` before making many requests to the SEC.

---

Last updated: include recent changes (real services, flags, tests, and runtime guards). 


