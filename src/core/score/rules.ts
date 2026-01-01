import type { MarketSnapshot } from '../types.js';

export type NumericMetric = Exclude<keyof MarketSnapshot, 'sector' | 'industry'>;

export interface Bucket {
  threshold: number;
  points: number;
  direction?: 'higher' | 'lower';
  description: string;
}

export interface MetricRule {
  key: NumericMetric;
  weight: number;
  buckets: Bucket[];
  bySector?: Record<string, Bucket[]>;
}

export const qualityTiers = [
  { min: 85, label: 'Excellent' as const },
  { min: 70, label: 'Good' as const },
  { min: 50, label: 'Fair' as const },
  { min: 0, label: 'Poor' as const },
];

export const metricRules: MetricRule[] = [
  {
    key: 'revenueGrowth',
    weight: 1.5,
    buckets: [
      { threshold: 20, points: 10, description: 'Robust double-digit revenue growth' },
      { threshold: 10, points: 7, description: 'Healthy revenue growth' },
      { threshold: 0, points: 4, description: 'Flat revenue' },
      { threshold: -Infinity, points: 1, description: 'Shrinking revenue' },
    ],
  },
  {
    key: 'epsGrowth',
    weight: 1,
    buckets: [
      { threshold: 20, points: 10, description: 'EPS growing fast' },
      { threshold: 5, points: 7, description: 'EPS growing' },
      { threshold: 0, points: 4, description: 'Flat EPS' },
      { threshold: -Infinity, points: 1, description: 'Declining EPS' },
    ],
  },
  {
    key: 'returnOnEquity',
    weight: 1.5,
    buckets: [
      { threshold: 20, points: 10, description: 'Excellent ROE' },
      { threshold: 10, points: 8, description: 'Solid ROE' },
      { threshold: 5, points: 5, description: 'Okay ROE' },
      { threshold: -Infinity, points: 2, description: 'Weak ROE' },
    ],
  },
  {
    key: 'profitMargin',
    weight: 1,
    buckets: [
      { threshold: 20, points: 10, description: 'Wide margins' },
      { threshold: 10, points: 7, description: 'Healthy margins' },
      { threshold: 0, points: 4, description: 'Breakeven margins' },
      { threshold: -Infinity, points: 1, description: 'Negative margins' },
    ],
    bySector: {
      Technology: [
        { threshold: 15, points: 10, description: 'Tech: strong margins' },
        { threshold: 8, points: 7, description: 'Tech: decent margins' },
        { threshold: 0, points: 4, description: 'Tech: low margins' },
        { threshold: -Infinity, points: 1, description: 'Tech: negative margins' },
      ],
      Financials: [
        { threshold: 10, points: 10, description: 'Fin: strong margins' },
        { threshold: 6, points: 7, description: 'Fin: decent margins' },
        { threshold: 0, points: 4, description: 'Fin: low margins' },
        { threshold: -Infinity, points: 1, description: 'Fin: negative margins' },
      ],
      Industrials: [
        { threshold: 18, points: 10, description: 'Ind: wide margins' },
        { threshold: 10, points: 7, description: 'Ind: healthy margins' },
        { threshold: 0, points: 4, description: 'Ind: thin margins' },
        { threshold: -Infinity, points: 1, description: 'Ind: negative margins' },
      ],
    },
  },
  {
    key: 'debtToEquity',
    weight: 1,
    buckets: [
      { threshold: 0.5, points: 10, direction: 'lower', description: 'Low leverage' },
      { threshold: 1.0, points: 7, direction: 'lower', description: 'Manageable leverage' },
      { threshold: 2.0, points: 4, direction: 'lower', description: 'High leverage' },
      { threshold: Infinity, points: 1, direction: 'lower', description: 'Very high leverage' },
    ],
    bySector: {
      Financials: [
        { threshold: 2.0, points: 10, direction: 'lower', description: 'Fin: acceptable leverage' },
        { threshold: 3.0, points: 7, direction: 'lower', description: 'Fin: moderate leverage' },
        { threshold: 5.0, points: 4, direction: 'lower', description: 'Fin: high leverage' },
        { threshold: Infinity, points: 1, direction: 'lower', description: 'Fin: very high leverage' },
      ],
    },
  },
  {
    key: 'freeCashFlowYield',
    weight: 1.5,
    buckets: [
      { threshold: 8, points: 10, description: 'Very attractive FCF yield' },
      { threshold: 4, points: 7, description: 'Reasonable FCF yield' },
      { threshold: 0, points: 4, description: 'Thin FCF yield' },
      { threshold: -Infinity, points: 1, description: 'Negative FCF yield' },
    ],
    bySector: {
      Technology: [
        { threshold: 6, points: 10, description: 'Tech: strong FCF yield' },
        { threshold: 3, points: 7, description: 'Tech: reasonable FCF yield' },
        { threshold: 0, points: 4, description: 'Tech: thin FCF yield' },
        { threshold: -Infinity, points: 1, description: 'Tech: negative FCF yield' },
      ],
    },
  },
  {
    key: 'dividendYield',
    weight: 0.5,
    buckets: [
      { threshold: 4, points: 8, description: 'Generous dividend' },
      { threshold: 2, points: 6, description: 'Moderate dividend' },
      { threshold: 0, points: 3, description: 'No dividend' },
      { threshold: -Infinity, points: 0, description: 'Negative yield (unlikely)' },
    ],
  },
];

export function tierForScore(total: number) {
  const found = qualityTiers.find((tier) => total >= tier.min);
  return found ? found.label : 'Poor';
}
