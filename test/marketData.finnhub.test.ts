import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { FinnhubMarketDataService } from '../src/services/marketData.finnhub.js';
import * as http from '../src/util/http.js';

describe('FinnhubMarketDataService mapping', () => {
  let spy: any;

  beforeEach(() => {
    spy = vi.spyOn(http, 'httpGetJson').mockImplementation(async (url: string) => {
      if (url.includes('/stock/profile2')) {
        return { marketCapitalization: 4035126, shareOutstanding: 14800000, sector: 'Technology', industry: 'Software', beta: 1.1, dividendYield: 0.0038 };
      }
      if (url.includes('/quote')) {
        return { c: 273.08, d: -0.68, dp: -0.2484, v: 28600 };
      }
      if (url.includes('/stock/metric')) {
        return {
          metric: {
            peTTM: 36.04,
            revenuePerShareTTM: 18.0,
            epsTTM: 5.0,
            roeTTM: 164.05,
            netProfitMarginTTM: 26.92,
            totalDebt: 1000000,
            totalEquity: 1000000,
            fcfPerShareTTM: 0.05,
            dividendYield: 0.0038,
          },
        } as any;
      }
      // financials endpoint: return minimal data array shape
      if (url.includes('/stock/financials-reported')) {
        return { data: [{ report: { financials: { annual: [{ totalRevenue: 100000000, freeCashFlow: 2500000, eps: 5 }] } } }] };
      }
      return null;
    });
  });

  afterEach(() => {
    spy.mockRestore();
  });

  it('maps key values from Finnhub responses', async () => {
    const svc = new FinnhubMarketDataService();
    const snap = await svc.fetchSnapshot('AAPL');

    expect(snap.price).toBeCloseTo(273.08, 2);
    expect(snap.marketCap).toBeGreaterThan(0);
    expect(snap.trailingPE).toBeCloseTo(36.04, 2);
    expect(snap.returnOnEquity).toBeCloseTo(164.05, 2);
    expect(snap.profitMargin).toBeGreaterThan(20);
    expect(snap.dividendYield).toBeGreaterThanOrEqual(0);
  });
});
