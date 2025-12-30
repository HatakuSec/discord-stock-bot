import type { FilingSignals, Ticker } from '../core/types.js';

export class MockSecEdgarService {
  async fetchSignals(ticker: Ticker): Promise<FilingSignals> {
    const seed = ticker.length;
    return {
      timelyFilings: seed % 2 === 0,
      recentBuybacks: seed % 3 === 0,
      auditorNoIssues: true,
    };
  }
}
