import { describe, it, expect, vi } from 'vitest';

import { YahooMarketDataService } from '../src/services/marketData.yahoo.js';
import * as http from '../src/util/http.js';

describe('YahooMarketDataService', () => {
  it('maps Yahoo quoteSummary to MarketSnapshot fields', async () => {
    const sample = {
      quoteSummary: {
        result: [
          {
            summaryProfile: { sector: 'Technology', industry: 'Software' },
            financialData: {
              revenueGrowth: { raw: 18 },
              epsGrowth: { raw: 15 },
              returnOnEquity: { raw: 24 },
              profitMargins: { raw: 20 },
              totalDebt: { raw: 1000000 },
              totalStockholderEquity: { raw: 1000000 },
              freeCashflow: { raw: 110000 },
              dividendYield: { raw: 0.075 },
            },
            price: {
              regularMarketPrice: { raw: 136 },
              regularMarketChange: { raw: -1 },
              regularMarketChangePercent: { raw: -0.01 },
              marketCap: { raw: 1000000 },
              regularMarketVolume: { raw: 28600 },
              fiftyTwoWeekHigh: { raw: 150 },
              fiftyTwoWeekLow: { raw: 50 },
            },
            summaryDetail: {
              trailingPE: { raw: 21 },
              forwardPE: { raw: 18 },
              averageDailyVolume3Month: { raw: 20000 },
            },
            defaultKeyStatistics: { beta: { raw: 1.2 } },
          },
        ],
      },
    };

    const spy = vi.spyOn(http, 'httpGetJson').mockResolvedValue(sample as any);

    const svc = new YahooMarketDataService();
    const snap = await svc.fetchSnapshot('AAPL');

    expect(snap.sector).toBe('Technology');
    expect(snap.industry).toBe('Software');
    expect(snap.revenueGrowth).toBeCloseTo(18);
    expect(snap.epsGrowth).toBeCloseTo(15);
    expect(snap.returnOnEquity).toBeCloseTo(24);
    expect(snap.profitMargin).toBeCloseTo(20);
    expect(snap.price).toBeCloseTo(136);
    expect(snap.priceChange).toBeCloseTo(-1);
    expect(snap.priceChangePercent).toBeCloseTo(-0.01);
    expect(snap.marketCap).toBeGreaterThan(0);
    // freeCashFlowYield = freeCashflow / marketCap * 100 = 110000 / 1000000 *100 = 11
    expect(snap.freeCashFlowYield).toBeCloseTo(11);
    expect(snap.dividendYield).toBeCloseTo(0.075);
    expect(snap.trailingPE).toBeCloseTo(21);
    expect(snap.beta).toBeCloseTo(1.2);

    spy.mockRestore();
  });
});
import { describe, expect, it, vi } from 'vitest';

import { YahooMarketDataService } from '../src/services/marketData.yahoo.js';
import * as http from '../src/util/http.js';

describe('YahooMarketDataService', () => {
  it('maps Yahoo JSON to MarketSnapshot fields', async () => {
    const sample = {
      quoteSummary: {
        result: [
          {
            financialData: {
              revenueGrowth: { raw: 12 },
              epsGrowth: { raw: 8 },
              returnOnEquity: { raw: 15 },
              profitMargins: { raw: 10 },
              totalDebt: { raw: 100 },
              totalStockholderEquity: { raw: 200 },
              freeCashflow: { raw: 5 },
              dividendYield: { raw: 2 },
            },
            summaryProfile: { sector: 'Technology', industry: 'Software' },
          },
        ],
      },
    };

    const spy = vi.spyOn(http, 'httpGetJson').mockResolvedValue(sample as any);

    const svc = new YahooMarketDataService();
    const snap = await svc.fetchSnapshot('AAPL');

    expect(snap.revenueGrowth).toBe(12);
    expect(snap.returnOnEquity).toBe(15);
    expect(snap.debtToEquity).toBeCloseTo(0.5);
    expect(snap.sector).toBe('Technology');
    expect(snap.industry).toBe('Software');

    spy.mockRestore();
  });
});
