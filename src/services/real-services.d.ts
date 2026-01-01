declare module './services/marketData.yahoo' {
  import type { Ticker, MarketSnapshot } from '../core/types.js';
  export class YahooMarketDataService {
    fetchSnapshot(ticker: Ticker): Promise<MarketSnapshot>;
  }
}

declare module './services/secEdgar.edgar' {
  import type { Ticker, FilingSignals } from '../core/types.js';
  export class SecEdgarServiceEdgar {
    fetchSignals(ticker: Ticker): Promise<FilingSignals>;
  }
}
