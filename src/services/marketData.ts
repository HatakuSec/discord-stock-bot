import type { MarketSnapshot, Ticker } from '../core/types.js';

export class MockMarketDataService {
  async fetchSnapshot(ticker: Ticker): Promise<MarketSnapshot> {
    // Deterministic pseudo-randomness to keep mocked data stable per ticker.
    const seed = ticker.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const normalize = (val: number) => Number((val + (seed % 7)).toFixed(2));

    return {
      revenueGrowth: normalize(12),
      epsGrowth: normalize(9),
      returnOnEquity: normalize(18),
      profitMargin: normalize(14),
      debtToEquity: normalize(0.8),
      freeCashFlowYield: normalize(5),
      dividendYield: normalize(1.5),
      sector: `Sector ${seed % 5}`,
      industry: `Industry ${seed % 3}`,
      price: Number((100 + (seed % 50)).toFixed(2)),
      priceChange: Number(((seed % 5) - 2).toFixed(2)),
      priceChangePercent: Number(((seed % 5) - 2).toFixed(2)), // already a percentage
      marketCap: Number(((seed % 100) * 1e6).toFixed(0)),
      volume: Number(((seed % 1000) * 100).toFixed(0)),
      avgVolume: Number(((seed % 800) * 80).toFixed(0)),
      fiftyTwoWeekHigh: Number((150 + (seed % 50)).toFixed(2)),
      fiftyTwoWeekLow: Number((50 + (seed % 20)).toFixed(2)),
      trailingPE: Number((15 + (seed % 10)).toFixed(2)),
      forwardPE: Number((12 + (seed % 8)).toFixed(2)),
      beta: Number(((seed % 200) / 100).toFixed(2)),
    };
  }
}
