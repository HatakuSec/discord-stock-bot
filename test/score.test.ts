import { describe, expect, it } from 'vitest';

import { buildQualityScore } from '../src/core/score/scorer.js';
import type { FilingSignals, MarketSnapshot } from '../src/core/types.js';

describe('buildQualityScore', () => {
  const strongMarket: MarketSnapshot = {
    revenueGrowth: 25,
    epsGrowth: 22,
    returnOnEquity: 28,
    profitMargin: 25,
    debtToEquity: 0.4,
    freeCashFlowYield: 9,
    dividendYield: 3,
    sector: 'Technology',
    industry: 'Software',
  };

  const weakMarket: MarketSnapshot = {
    revenueGrowth: -5,
    epsGrowth: -10,
    returnOnEquity: 0,
    profitMargin: -3,
    debtToEquity: 3,
    freeCashFlowYield: -2,
    dividendYield: 0,
    sector: 'Industrials',
    industry: 'Manufacturing',
  };

  const goodFilings: FilingSignals = {
    timelyFilings: true,
    recentBuybacks: true,
    auditorNoIssues: true,
  };

  const badFilings: FilingSignals = {
    timelyFilings: false,
    recentBuybacks: false,
    auditorNoIssues: false,
  };

  it('scores strong companies as excellent', () => {
    const score = buildQualityScore(strongMarket, goodFilings);
    expect(score.total).toBeGreaterThanOrEqual(85);
    expect(score.tier).toBe('Excellent');
  });

  it('scores weak companies as poor', () => {
    const score = buildQualityScore(weakMarket, badFilings);
    expect(score.total).toBeLessThan(50);
    expect(score.tier).toBe('Poor');
  });

  it('applies sector-specific buckets (Technology profit margin)', () => {
    const base: MarketSnapshot = {
      revenueGrowth: 5,
      epsGrowth: 2,
      returnOnEquity: 8,
      profitMargin: 9,
      debtToEquity: 0.8,
      freeCashFlowYield: 2,
      dividendYield: 0,
      sector: 'Technology',
      industry: 'Software',
    };

    const other = { ...base, sector: 'Industrials' } as MarketSnapshot;

    const scoreTech = buildQualityScore(base, goodFilings);
    const scoreInd = buildQualityScore(other, goodFilings);

    // Tech with profitMargin 9 should score better than Industrials for same metrics
    expect(scoreTech.total).toBeGreaterThanOrEqual(scoreInd.total);
  });
});
