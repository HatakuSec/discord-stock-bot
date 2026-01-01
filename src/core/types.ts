export type Ticker = string;

export interface MarketSnapshot {
  revenueGrowth: number; // YoY growth
  epsGrowth: number; // YoY growth
  returnOnEquity: number; // percentage
  profitMargin: number; // percentage
  debtToEquity: number; // ratio
  freeCashFlowYield: number; // percentage
  dividendYield: number; // percentage
  sector: string;
  industry: string;
  // optional price / market metadata
  price?: number;
  priceChange?: number;
  priceChangePercent?: number;
  marketCap?: number;
  volume?: number;
  avgVolume?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  trailingPE?: number;
  forwardPE?: number;
  beta?: number;
}

export interface FilingSignals {
  timelyFilings: boolean;
  recentBuybacks: boolean;
  auditorNoIssues: boolean;
}

export interface MetricScore {
  metric: keyof MarketSnapshot | 'filingDiscipline';
  score: number;
  details: string;
}

export interface QualityScore {
  total: number; // 0-100
  tier: 'Excellent' | 'Good' | 'Fair' | 'Poor';
  breakdown: MetricScore[];
}

export interface QualityReport {
  ticker: Ticker;
  asOf: string;
  market: MarketSnapshot;
  filings: FilingSignals;
  score: QualityScore;
  dataSource?: string;
}
