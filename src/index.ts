#!/usr/bin/env node
import pino from 'pino';

// `SqliteCache` loads a native addon (`better-sqlite3`). Import it lazily
// below only when caching is enabled so `SKIP_CACHE=true` prevents loading
// the native module in demo/test environments where the binary may be missing.
import { assembleReport } from './core/score/scorer.js';
import { renderMarkdown } from './core/render/markdown.js';
import { validateTicker } from './core/validate.js';
import type { QualityReport, Ticker } from './core/types.js';
import { MockMarketDataService, MockSecEdgarService } from './services/index.js';

export async function generateReport(tickerInput: string): Promise<QualityReport> {
  const ticker = validateTicker(tickerInput);
  const cachePath = process.env.CACHE_PATH ?? './cache.sqlite';
  const skipCache = String(process.env.SKIP_CACHE ?? '').toLowerCase() === 'true';
  type CacheLike = {
    get<T = any>(key: string): T | null;
    set<T = any>(key: string, value: T): void;
    delete?(key: string): void;
    clear?(): void;
  };

  let cache: CacheLike | null = null;
  const cacheKey = `report:${ticker}`;

  let report: QualityReport | null = null;
  if (!skipCache) {
    // Lazy/dynamic import so `better-sqlite3` native binding is only loaded
    // when caching is actually enabled in the environment. If the native
    // binding cannot be loaded (different Node ABI or missing build), fall
    // back to a lightweight in-memory cache to avoid crashing the CLI.
    try {
      const cacheMod = await import('./cache/sqlite.js');
      cache = new cacheMod.SqliteCache(cachePath);
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.warn('SqliteCache unavailable, using in-memory fallback cache:', err?.message ?? err);
      const mem = new Map<string, any>();
      cache = {
        get<T = any>(key: string): T | null {
          return (mem.has(key) ? (mem.get(key) as T) : null);
        },
        set<T = any>(key: string, value: T) {
          mem.set(key, value);
        },
        delete(key: string) {
          mem.delete(key);
        },
        clear() {
          mem.clear();
        },
      };
    }

    report = cache.get<QualityReport>(cacheKey);
    if (report) return report;
  }

  const useReal = String(process.env.USE_REAL_DATA ?? '').toLowerCase() === 'true';

  let marketService: any;
  let secService: any;

  if (useReal) {
    // dynamic import to keep dev workflow when real modules missing
    // Use Finnhub adapter for market data; if `FINNHUB_KEY` is not set the
    // service may still be instantiated (requests will likely fail and be
    // caught later, which triggers the mock fallback behavior in tests).
    const marketMod = await import('./services/marketData.finnhub.js');
    const secMod = await import('./services/secEdgar.edgar');
    marketService = new marketMod.FinnhubMarketDataService();
    secService = new secMod.SecEdgarServiceEdgar();
    if (!process.env.FINNHUB_KEY) {
      // eslint-disable-next-line no-console
      console.warn('USE_REAL_DATA=true but FINNHUB_KEY is not set; real requests may fail.');
    }
  } else {
    marketService = new MockMarketDataService();
    secService = new MockSecEdgarService();
  }
  let market: any;
  let filings: any;

  if (useReal) {
    try {
      market = await marketService.fetchSnapshot(ticker);
      filings = await secService.fetchSignals(ticker);
    } catch (err: any) {
      // fall back to mocks on any real-data failure, but record the fallback
      // eslint-disable-next-line no-console
      console.warn('Real data fetch failed, falling back to mock services:', err?.message ?? err);
      market = await new MockMarketDataService().fetchSnapshot(ticker);
      filings = await new MockSecEdgarService().fetchSignals(ticker);
      report = assembleReport(ticker, market, filings, new Date());
      report.dataSource = 'Partial: real service failed, used mock data';
      if (!skipCache && cache) cache.set(cacheKey, report);
      return report;
    }
  } else {
    market = await marketService.fetchSnapshot(ticker);
    filings = await secService.fetchSignals(ticker);
  }

  report = assembleReport(ticker, market, filings, new Date());
  report.dataSource = useReal && process.env.FINNHUB_KEY ? 'Finnhub + SEC EDGAR' : 'Mock data (deterministic)';
  if (!skipCache && cache) cache.set(cacheKey, report);

  return report;
}

const logger = pino({ level: process.env.LOG_LEVEL ?? 'info' });

async function main() {
  const argv = process.argv.slice(2);
  const tickerArg = argv.find((a) => a !== '--' && !a.startsWith('-'));
  if (!tickerArg) {
    console.error('Usage: pnpm dev -- <TICKER>');
    process.exit(1);
  }
  const report = await generateReport(tickerArg);
  const markdown = renderMarkdown(report);
  process.stdout.write(markdown + '\n');
}

if (typeof process !== 'undefined') {
  // Only run main when executed directly (not when imported in tests)
  (async function maybeRunMain() {
    try {
      // runtime check: import.meta may not be available in some test harnesses
      // compare the executing script path to the module file path
      // Only call main when the script was invoked directly.
      const { fileURLToPath } = await import('url');
      const entry = process.argv && process.argv[1] ? process.argv[1] : null;
      if (entry && fileURLToPath(import.meta.url) === entry) {
        main().catch((error: any) => {
          logger.error({ err: error }, 'CLI failed');
          process.exit(1);
        });
      }
    } catch (err: any) {
      // If any environment lacks URL utilities, avoid auto-running main.
    }
  })();
}
