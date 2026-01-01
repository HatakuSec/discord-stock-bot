import type { MarketSnapshot, FilingSignals, Ticker } from '../core/types.js';

import { MockMarketDataService } from './marketData.js';
import { MockSecEdgarService } from './secEdgar.js';

export interface MarketDataService {
  fetchSnapshot(ticker: Ticker): Promise<MarketSnapshot>;
}

export interface SecEdgarService {
  fetchSignals(ticker: Ticker): Promise<FilingSignals>;
}

export { MockMarketDataService, MockSecEdgarService };

export default {};
