import { fetch } from 'undici';
import { httpGetJson } from '../util/http.js';
import type { MarketSnapshot, Ticker } from '../core/types.js';

function toNumber(v: any): number {
  if (v == null) return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    const n = Number(v.replace(/[^0-9.-]+/g, ''));
    return Number.isFinite(n) ? n : 0;
  }
  if (typeof v === 'object') {
    if ('raw' in v && typeof v.raw === 'number') return v.raw;
    if ('fmt' in v && typeof v.fmt === 'string') return toNumber(v.fmt);
  }
  return 0;
}

export class YahooMarketDataService {
  async fetchSnapshot(ticker: Ticker): Promise<MarketSnapshot> {
    const url = `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(
      ticker
    )}?modules=financialData,summaryProfile,price,summaryDetail,defaultKeyStatistics`;

    const headers = { 'User-Agent': `discord-stock-bot (contact: raajbrench@gmail.com)` };
    const data = await httpGetJson<any>(url, { headers, retries: 2, backoffMs: 300 });

    const profile = data?.quoteSummary?.result?.[0]?.summaryProfile ?? {};
    const financial = data?.quoteSummary?.result?.[0]?.financialData ?? {};
    const priceObj = data?.quoteSummary?.result?.[0]?.price ?? {};
    const summary = data?.quoteSummary?.result?.[0]?.summaryDetail ?? {};
    const stats = data?.quoteSummary?.result?.[0]?.defaultKeyStatistics ?? {};

    const revenueGrowth = toNumber(financial.revenueGrowth ?? 0);
    const epsGrowth = toNumber(financial.epsGrowth ?? financial.trailingEps ?? 0);
    const returnOnEquity = toNumber(financial.returnOnEquity ?? 0);
    const profitMargin = toNumber(financial.profitMargins ?? 0);
    const totalDebt = toNumber(financial.totalDebt ?? 0);
    const totalEquity = toNumber(financial.totalStockholderEquity ?? 0);
    let debtToEquity = 0;
    if (totalEquity > 0) debtToEquity = totalDebt / totalEquity;
    else if (totalDebt > 0) debtToEquity = 999; // high leverage sentinel when equity missing

    const freeCashflowRaw = toNumber(financial.freeCashflow ?? 0);
    const marketCap = toNumber(priceObj?.marketCap ?? 0);
    const price = toNumber(priceObj?.regularMarketPrice ?? 0);
    const priceChange = toNumber(priceObj?.regularMarketChange ?? 0);
    const priceChangePercent = toNumber(priceObj?.regularMarketChangePercent ?? 0);
    const volume = toNumber(priceObj?.regularMarketVolume ?? 0);
    const avgVolume = toNumber(summary?.averageDailyVolume3Month ?? summary?.averageDailyVolume10Day ?? 0);
    const fiftyTwoWeekHigh = toNumber(priceObj?.fiftyTwoWeekHigh ?? 0);
    const fiftyTwoWeekLow = toNumber(priceObj?.fiftyTwoWeekLow ?? 0);
    const trailingPE = toNumber(summary?.trailingPE ?? stats?.trailingPE ?? 0);
    const forwardPE = toNumber(summary?.forwardPE ?? financial?.forwardPE ?? 0);
    const beta = toNumber(stats?.beta ?? summary?.beta ?? 0);
    // compute FCF yield as percentage: (free cashflow / marketCap) * 100
    const freeCashFlowYield = marketCap > 0 ? Number(((freeCashflowRaw / marketCap) * 100).toFixed(2)) : 0;
    const dividendYield = toNumber(financial.dividendYield ?? 0);

    return {
      revenueGrowth,
      epsGrowth,
      returnOnEquity,
      profitMargin,
      debtToEquity,
      freeCashFlowYield,
      dividendYield,
      price,
      priceChange,
      priceChangePercent,
      marketCap,
      volume,
      avgVolume,
      fiftyTwoWeekHigh,
      fiftyTwoWeekLow,
      trailingPE,
      forwardPE,
      beta,
      sector: String(profile.sector ?? 'Unknown'),
      industry: String(profile.industry ?? 'Unknown'),
    };
  }
}
