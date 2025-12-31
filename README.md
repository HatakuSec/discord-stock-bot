# discord-stock-bot (phase 1)

Local CLI that generates a fundamentals-based quality report for a stock ticker. Services are mocked today so you can run immediately; the core is structured so real market/EDGAR integrations and a Discord bot can be added without rewiring the logic.

## What it does
- Validates a ticker, pulls mocked market and filing signals, scores them into a 0-100 quality score with tiers, and renders a markdown report to stdout.
 - Uses an in-memory cache with TTL to avoid repeated work during a single process run.
- Includes unit tests for validation, scoring buckets, and cache eviction.

## Safety / disclaimer
Not financial advice. For educational purposes only. Mocked data is not real and should not be used for investment decisions.

## Quick start
1. Install deps: `pnpm install`
2. Run in development (long-lived server + Discord bot):

```bash
pnpm dev
```

To run the CLI-only report (one-off) use:

```bash
FINNHUB_KEY=<your_key> USE_REAL_DATA=true pnpm dev -- <TICKER>
```

## Scripts
- `pnpm dev -- <TICKER>`: Run CLI via ts-node (ESM)
- `pnpm build`: TypeScript build to `dist`
- `pnpm start -- <TICKER>`: Run built CLI
- `pnpm test`: Run vitest
- `pnpm lint`: ESLint
- `pnpm format`: Prettier write

## Env vars
 - `CACHE_TTL_SECONDS` (default `86400`): TTL for cached reports (in-memory)
 - `LOG_LEVEL` (default `info`)
 - `PORT` (default `3000`): port for health server
- `LOG_LEVEL` (default `info`)
 - `USE_REAL_DATA` (default `false`): when `true` the CLI loads real services (`finnhub` + `sec edgar`) instead of mocks
 - `FINNHUB_KEY`: required when `USE_REAL_DATA=true` to enable Finnhub requests
 - `FINNHUB_DEBUG` (optional): set to `true` to print raw Finnhub JSON responses to aid debugging/mapping
 - `CACHE_TTL_SECONDS` (default `86400`): TTL for cached reports (in-memory)
 - `LOG_LEVEL` (default `info`)
 - `PORT` (default `3000`): port for health server

## Data sources (current phase)
- Market data: mocked via `MockMarketDataService`
- SEC/EDGAR signals: mocked via `MockSecEdgarService`

When `USE_REAL_DATA=true` the project dynamically loads real implementations:

- `src/services/marketData.finnhub.ts` — Finnhub-backed market data mapper. Prefers explicit YoY metrics and per-share metrics (scaled by `shareOutstanding`), and tries `stock/financials-reported` (falls back to `cik=` when needed).
- `src/services/secEdgar.edgar.ts` — SEC EDGAR submissions and filing-text extraction; also provides `resolveCIK(ticker)` used by the Finnhub fallback.

There is a helper debug script `scripts/finnhub_debug.mjs` that fetches `profile`, `quote`, `metric`, and `financials` for a symbol and writes `tmp/finnhub_<SYMBOL>_<endpoint>.json` for inspection.

## Docker & Kubernetes

We provide a `Dockerfile` and a Helm chart under `charts/discord-stock-bot` to deploy the long-lived service (Discord bot + health server).

Build and push image locally (example using GHCR):

```bash
docker build -t ghcr.io/<org>/discord-stock-bot:dev .
docker push ghcr.io/<org>/discord-stock-bot:dev
```

Install via Helm (adjust secrets/values as needed):

```bash
helm upgrade --install discord-stock-bot charts/discord-stock-bot \
	--set image.repository=ghcr.io/<org>/discord-stock-bot \
	--set image.tag=dev \
	--set image.pullPolicy=Always
```

- Private registry / GHCR notes

- If your image is hosted on GitHub Container Registry (GHCR) and is private, the cluster needs credentials to pull it. Create a Personal Access Token (fine-grained or classic) with Packages read access and add it as a repository secret named `GHCR_PAT`.

- Create a `docker-registry` secret in the target namespace (example):

```bash
kubectl create secret docker-registry ghcr-creds \
	--namespace default \
	--docker-server=ghcr.io \
	--docker-username="YOUR_GITHUB_USERNAME" \
	--docker-password="<GHCR_PAT>" \
	--docker-email="you@example.com"
```

- You can also let the deploy workflow create this secret automatically if you provide `GHCR_PAT` as a repository secret; the workflow will create `ghcr-creds` for the target namespace.

Secrets required (provide via `existingSecret` or values):
- `DISCORD_TOKEN` — Bot token
- `DISCORD_CLIENT_ID` — Application client id
- `FINNHUB_KEY` — Finnhub API key (optional; adapter degrades to mocks)
- `SEC_USER_AGENT` — Contact email for SEC requests

Helm chart knobs for pulling private images:

- `values.image.pullSecrets` (array): list of image pull secret names to add to the Pod spec (e.g. `['ghcr-creds']`).
- `existingSecret`: if set, the chart will mount the named secret into the container environment instead of using individual values.

Deployment recommendations:

- Prefer deploying by digest (immutable): have CI capture the pushed image digest and deploy `ghcr.io/<org>/discord-stock-bot@sha256:<DIGEST>` to guarantee the exact artifact runs on the cluster.
- If using mutable tags (e.g., `latest`), set `image.pullPolicy=Always` so kubelet checks the registry and pulls the tag's current digest rather than using a possibly stale cached copy.
- For CI-driven rollouts, include the image digest or a `deployTimestamp` annotation in the Helm upgrade so Helm triggers a new ReplicaSet even when using the same tag.


Swap in real implementations later by conforming to the service interfaces under `src/services/`.

## Caching policy
- In-memory cache storing recent `QualityReport` payloads with an expiry timestamp.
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
