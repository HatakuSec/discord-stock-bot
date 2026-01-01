import type { FilingSignals, MarketSnapshot, MetricScore, QualityReport, QualityScore, Ticker } from '../types.js';

import { metricRules, tierForScore } from './rules.js';

function scoreMetric(key: keyof MarketSnapshot, value: number, sector?: string): MetricScore {
  const rule = metricRules.find((r) => r.key === key);
  if (!rule) {
    return { metric: key, score: 0, details: 'No rule' };
  }

  const buckets = sector && rule.bySector && rule.bySector[sector] ? rule.bySector[sector] : rule.buckets;

  const bucket = buckets.find((b) => {
    if (b.direction === 'lower') return value <= b.threshold;
    return value >= b.threshold;
  }) ?? buckets[buckets.length - 1];

  return {
    metric: key,
    score: bucket.points * rule.weight,
    details: `${bucket.description} (${value.toFixed(2)})`,
  };
}

function scoreFilings(signals: FilingSignals): MetricScore {
  const score = [signals.timelyFilings, signals.recentBuybacks, signals.auditorNoIssues]
    .map((flag) => (flag ? 5 : 0))
    .reduce<number>((acc, val) => acc + val, 0);
  return {
    metric: 'filingDiscipline',
    score,
    details: `${signals.timelyFilings ? 'On-time' : 'Late'} filings; ${
      signals.recentBuybacks ? 'recent buybacks' : 'no buybacks'
    }; ${signals.auditorNoIssues ? 'clean audit' : 'audit concerns'}`,
  };
}

export function buildQualityScore(market: MarketSnapshot, filings: FilingSignals): QualityScore {
  const metricScores = metricRules.map((rule) => {
    const raw = market[rule.key] as unknown as number | undefined;
    const val = Number(raw ?? 0);
    return scoreMetric(rule.key, val, market.sector);
  });
  const filingScore = scoreFilings(filings);
  const breakdown: MetricScore[] = [...metricScores, filingScore];

  const totalRaw = breakdown.reduce((sum, entry) => sum + entry.score, 0);
  const maxPossible = metricRules.reduce((sum, rule) => sum + rule.buckets[0].points * rule.weight, 0) + 15;
  const normalized = Math.min(100, Math.round((totalRaw / maxPossible) * 100));

  return {
    total: normalized,
    tier: tierForScore(normalized),
    breakdown,
  };
}

export function assembleReport(
  ticker: Ticker,
  market: MarketSnapshot,
  filings: FilingSignals,
  asOf: Date
): QualityReport {
  const score = buildQualityScore(market, filings);
  return {
    ticker,
    asOf: asOf.toISOString(),
    market,
    filings,
    score,
  };
}
