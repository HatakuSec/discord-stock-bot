# discord-stock-bot

A Discord bot that generates fundamentals-based quality reports for stock tickers. It can run as a long-lived service (Discord client + health server) or as a one-off CLI tool.

## What it does

- Accepts `/report <TICKER>` slash commands in Discord
- Fetches market data (via Finnhub) and SEC filing signals (via EDGAR)
- Scores the ticker on key fundamentals (revenue growth, ROE, margins, leverage, FCF yield, etc.)
- Replies with a rich embed and optional markdown attachment

**Important**: This is for educational purposes only. It is not financial advice.

## Quick start

### Prerequisites

- Node.js 20+
- pnpm 9+
- A Discord bot token and client ID

### Installation

```bash
pnpm install
```

### Configuration

Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

Required environment variables for bot mode:

| Variable | Description |
|----------|-------------|
| `DISCORD_TOKEN` | Your Discord bot token |
| `DISCORD_CLIENT_ID` | Your Discord application's client ID |
| `DISCORD_GUILD_ID` | (Optional) Guild ID for fast command registration |

Optional variables for real market data:

| Variable | Description |
|----------|-------------|
| `USE_REAL_DATA` | Set to `true` to use Finnhub + SEC EDGAR |
| `FINNHUB_KEY` | Your Finnhub API key |
| `SEC_USER_AGENT` | Contact email for SEC requests (required by SEC policy) |

### Running locally

**Long-lived server (Discord bot + health endpoints):**

```bash
pnpm dev
```

**One-off CLI report:**

```bash
USE_REAL_DATA=true FINNHUB_KEY=xxx pnpm dev -- AAPL
```

### Running tests

```bash
pnpm test
```

## Docker & Kubernetes

We provide a multi-stage `Dockerfile` and a Helm chart under `charts/discord-stock-bot`.

### Building the image

```bash
docker build -t ghcr.io/<your-org>/discord-stock-bot:latest .
docker push ghcr.io/<your-org>/discord-stock-bot:latest
```

### Deploying with Helm

```bash
helm upgrade --install discord-stock-bot charts/discord-stock-bot \
  --set image.repository=ghcr.io/<your-org>/discord-stock-bot \
  --set image.tag=latest \
  --set existingSecret=discord-stock-bot-secrets
```

Create the secret beforehand:

```bash
kubectl create secret generic discord-stock-bot-secrets \
  --from-literal=DISCORD_TOKEN="xxx" \
  --from-literal=DISCORD_CLIENT_ID="xxx" \
  --from-literal=FINNHUB_KEY="xxx" \
  --from-literal=USE_REAL_DATA="true" \
  --from-literal=SEC_USER_AGENT="your-email@example.com"
```

### Private registry (GHCR)

If your image is private, create an image pull secret:

```bash
kubectl create secret docker-registry ghcr-creds \
  --docker-server=ghcr.io \
  --docker-username="YOUR_GITHUB_USERNAME" \
  --docker-password="YOUR_GHCR_PAT"
```

Then set `image.pullSecrets` in values:

```bash
helm upgrade --install discord-stock-bot charts/discord-stock-bot \
  --set image.pullSecrets={ghcr-creds} \
  ...
```

## Inviting the bot

Use the OAuth2 URL generator in the Discord Developer Portal with:
- **Scopes**: `bot`, `applications.commands`
- **Bot permissions**: `Send Messages`, `Embed Links`, `Attach Files`

## Project structure

```
src/
├── bot.ts              # Discord client, slash command handling
├── server.ts           # Entry point (starts bot + health server)
├── health.ts           # /healthz and /readyz endpoints
├── index.ts            # Core generateReport() logic
├── core/
│   ├── types.ts        # Domain types
│   ├── validate.ts     # Ticker validation (Zod)
│   ├── score/          # Scoring rules and logic
│   └── render/         # Markdown and Discord embed renderers
├── services/
│   ├── marketData.ts           # Mock market data service
│   ├── marketData.finnhub.ts   # Finnhub adapter
│   ├── secEdgar.ts             # Mock SEC EDGAR service
│   └── secEdgar.edgar.ts       # Real SEC EDGAR adapter
├── cache/              # In-memory cache with TTL
└── util/               # HTTP helpers, time utilities
```

## Scripts

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start dev server (tsx) |
| `pnpm build` | TypeScript build |
| `pnpm start` | Run production build |
| `pnpm test` | Run tests (vitest) |
| `pnpm lint` | ESLint |
| `pnpm format` | Prettier |

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run `pnpm test` and `pnpm lint`
5. Open a pull request

## Licence

MIT — see [LICENSE](./LICENSE).

---

_Not financial advice. For educational purposes only._
