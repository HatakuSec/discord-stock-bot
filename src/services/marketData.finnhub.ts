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

function pickMetric(metricObj: any, candidates: string[]): number {
  if (!metricObj) return 0;
  // Direct keys first
  for (const k of candidates) {
    if (k in metricObj && metricObj[k] != null) return toNumber(metricObj[k]);
  }

  // Deep search: walk object to find numeric-like properties matching candidates
  const queue: any[] = [metricObj];
  while (queue.length) {
    const cur = queue.shift();
    if (cur && typeof cur === 'object') {
      for (const [key, val] of Object.entries(cur)) {
        if (typeof key === 'string') {
          for (const cand of candidates) {
            if (key.toLowerCase().includes(cand.toLowerCase()) && val != null) {
              return toNumber(val);
            }
          }
        }
        if (val && typeof val === 'object') queue.push(val);
      }
    }
  }

  return 0;
}

function latestSeries(metricObj: any, name: string): number {
  if (!metricObj || !metricObj.series) return 0;
  const s = metricObj.series;
  // prefer annual, then ttm, then quarterly
  const buckets = ['annual', 'ttm', 'quarterly', 'interim'];
  for (const b of buckets) {
    const bucket = s[b];
    if (bucket && bucket[name] && Array.isArray(bucket[name]) && bucket[name].length) {
      const first = bucket[name][0];
      if (first && typeof first.v !== 'undefined') return toNumber(first.v);
    }
  }
  return 0;
}

export class FinnhubMarketDataService {
  private apiKey: string | undefined;

  constructor() {
    this.apiKey = process.env.FINNHUB_KEY;
  }

  async fetchSnapshot(ticker: Ticker): Promise<MarketSnapshot> {
    const key = this.apiKey ?? '';
    const base = 'https://finnhub.io/api/v1';

    const profileUrl = `${base}/stock/profile2?symbol=${encodeURIComponent(ticker)}&token=${encodeURIComponent(
      key
    )}`;
    const quoteUrl = `${base}/quote?symbol=${encodeURIComponent(ticker)}&token=${encodeURIComponent(key)}`;
    const metricUrl = `${base}/stock/metric?symbol=${encodeURIComponent(ticker)}&metric=all&token=${encodeURIComponent(
      key
    )}`;

    const [profile, quote, metric] = await Promise.all([
      httpGetJson<any>(profileUrl, { retries: 2, backoffMs: 300 }),
      httpGetJson<any>(quoteUrl, { retries: 2, backoffMs: 300 }),
      httpGetJson<any>(metricUrl, { retries: 2, backoffMs: 300 }),
    ]).catch(() => [null, null, null]);

    // Optionally fetch filed financials to compute YoY growths if metrics are missing
    let financials: any = null;
    try {
      // Use documented `stock/financials-reported` endpoint which returns JSON
      const finUrl = `${base}/stock/financials-reported?symbol=${encodeURIComponent(ticker)}&freq=annual`;
      financials = await httpGetJson<any>(finUrl, { retries: 1, backoffMs: 300, headers: { Accept: 'application/json' } });
    } catch (e) {
      // fallback: try older company path if available
      try {
        const finUrl2 = `${base}/company/financials-reported?symbol=${encodeURIComponent(ticker)}`;
        financials = await httpGetJson<any>(finUrl2, { retries: 1, backoffMs: 300, headers: { Accept: 'application/json' } });
      } catch (e2) {
        financials = null;
      }

      // If we didn't get useful financials, try resolving CIK via SEC EDGAR and re-fetch
      const looksEmpty =
        !financials ||
        (typeof financials === 'object' && (!financials.data || (Array.isArray(financials.data) && financials.data.length === 0))) ||
        (typeof financials === 'object' && Object.keys(financials).length === 0) ||
        (financials && typeof financials._raw === 'string' && financials._raw.trim().startsWith('<'));

      if (looksEmpty) {
        try {
          const secMod = await import('./secEdgar.edgar.js');
          const secSvc = new secMod.SecEdgarServiceEdgar();
          const cik = await secSvc.resolveCIK(ticker);
          if (cik) {
            try {
              const finUrlByCik = `${base}/stock/financials-reported?cik=${encodeURIComponent(
                String(cik)
              )}&freq=annual`;
              const byCik = await httpGetJson<any>(finUrlByCik, { retries: 1, backoffMs: 300, headers: { Accept: 'application/json' } });
              if (byCik && byCik.data && byCik.data.length) financials = byCik;
            } catch (e) {
              // ignore and keep financials as-is
            }
          }
        } catch (e) {
          // ignore resolution failures
        }
      }
    }

    if (process.env.FINNHUB_DEBUG) {
      // eslint-disable-next-line no-console
      console.debug('FINNHUB DEBUG profile:', JSON.stringify(profile?.result ?? profile ?? {}, null, 2));
      // eslint-disable-next-line no-console
      console.debug('FINNHUB DEBUG quote:', JSON.stringify(quote ?? {}, null, 2));
      // eslint-disable-next-line no-console
      console.debug('FINNHUB DEBUG metric:', JSON.stringify(metric ?? {}, null, 2));
      // eslint-disable-next-line no-console
      console.debug('FINNHUB DEBUG financials:', JSON.stringify(financials ?? {}, null, 2));
    }

    const marketCap = toNumber(profile?.marketCapitalization ?? profile?.marketCap ?? 0);
    const price = toNumber(quote?.c ?? 0);
    const priceChange = toNumber(quote?.d ?? 0);
    const priceChangePercent = toNumber(quote?.dp ?? 0);
    const volume = toNumber(quote?.v ?? 0);
    const trailingPE = pickMetric(metric?.metric, ['peNormalizedAnnual', 'peNormalizedTTM', 'peBasicExclExtraTTM', 'peTTM']);
    const forwardPE = pickMetric(metric?.metric, ['forwardPERatio', 'forwardPERatioAnnual']);
    const beta = toNumber(profile?.beta ?? 0);

    // Derive growth and balance sheet metrics defensively
    // Try to find revenue and previous revenue to compute YoY growth
    // Prefer per-share metrics if available and convert using shareOutstanding
    const shareOutstanding = toNumber(profile?.shareOutstanding ?? profile?.sharesOutstanding ?? 0);
    let revenue = 0;
    let revenuePrev = 0;

    const revPerShare = pickMetric(metric?.metric, ['revenuePerShareTTM', 'revenuePerShareAnnual', 'revenuePerShare']);
    if (revPerShare && shareOutstanding) {
      revenue = revPerShare * shareOutstanding;
    } else {
      revenue = pickMetric(metric?.metric, ['revenue', 'totalRevenue', 'revenueAnnual', 'revenueTTM']);
      if (!revenue) revenue = latestSeries(metric, 'revenue');
    }

    const revPrevPerShare = pickMetric(metric?.metric, ['revenuePerSharePrev', 'revenuePerShareAnnualPrev']);
    if (revPrevPerShare && shareOutstanding) {
      revenuePrev = revPrevPerShare * shareOutstanding;
    } else {
      revenuePrev = pickMetric(metric?.metric, ['revenuePrev', 'revenueAnnualPrev', 'revenuePrevious', 'totalRevenuePrev']);
      if (!revenuePrev) revenuePrev = latestSeries(metric, 'revenuePrev') || latestSeries(metric, 'revenue') || 0;
    }

    if ((!revenue || !revenuePrev) && financials) {
      // Try extracting from reported financials (annual) as fallback.
      // Finnhub can return either `data[].report` (with bs/ic/cf) or a
      // `report.financials.annual` array; support both shapes.
      try {
        const dataArr = Array.isArray(financials?.data) ? financials.data : null;
        if (dataArr && dataArr.length >= 1) {
          const latestEntry = dataArr[0];
          const priorEntry = dataArr[1];
          const latestReport = latestEntry?.report ?? latestEntry;
          const priorReport = priorEntry ? priorEntry.report ?? priorEntry : null;

          // If the older `financials.annual` shape exists, prefer that
          const annualFromLatest = latestReport?.financials?.annual ?? null;
          if (annualFromLatest && Array.isArray(annualFromLatest) && annualFromLatest.length >= 1) {
            const latest = annualFromLatest[0];
            const prior = annualFromLatest[1] ?? null;
            revenue = revenue || pickMetric(latest, ['totalRevenue', 'revenue', 'Revenue', 'netSales']);
            revenuePrev = revenuePrev || (prior ? pickMetric(prior, ['totalRevenue', 'revenue', 'Revenue', 'netSales']) : 0);
            if (!revenue && shareOutstanding) {
              const revPer = pickMetric(latest, ['revenuePerShare', 'revenuePerShareAnnual']);
              if (revPer) revenue = revPer * shareOutstanding;
            }
            if (!revenuePrev && shareOutstanding && prior) {
              const revPerPrev = pickMetric(prior, ['revenuePerShare', 'revenuePerShareAnnual']);
              if (revPerPrev) revenuePrev = revPerPrev * shareOutstanding;
            }
          } else {
            // `data[].report` shape: latestReport may contain bs/ic/cf or flattened fields
            revenue = revenue || pickMetric(latestReport, ['totalRevenue', 'revenue', 'Revenue', 'netSales', 'SalesRevenueNet']);
            if (priorReport) revenuePrev = revenuePrev || pickMetric(priorReport, ['totalRevenue', 'revenue', 'Revenue', 'netSales', 'SalesRevenueNet']);
            if (!revenue && shareOutstanding) {
              const revPer = pickMetric(latestReport, ['revenuePerShare', 'revenuePerShareAnnual']);
              if (revPer) revenue = revPer * shareOutstanding;
            }
            if (!revenuePrev && shareOutstanding && priorReport) {
              const revPerPrev = pickMetric(priorReport, ['revenuePerShare', 'revenuePerShareAnnual']);
              if (revPerPrev) revenuePrev = revPerPrev * shareOutstanding;
            }
          }
        }
      } catch (e) {
        // ignore
      }
    }
    // Prefer explicit YoY growth metrics provided by Finnhub if available
    let revenueGrowth = pickMetric(metric?.metric, ['revenueGrowthTTMYoy', 'revenueGrowthQuarterlyYoy', 'revenueGrowthTTM', 'revenueGrowth']) || 0;
    if (!revenueGrowth && revenuePrev && Math.abs(revenuePrev) > 0) {
      const growth = ((revenue - revenuePrev) / Math.abs(revenuePrev)) * 100;
      revenueGrowth = Number.isFinite(growth) ? Number(growth.toFixed(2)) : 0;
    }

    let eps = pickMetric(metric?.metric, ['epsTTM', 'eps', 'epsBasicTTM', 'epsDilutedTTM', 'epsBasicAnnual']);
    let epsPrev = pickMetric(metric?.metric, ['epsPrev', 'epsBasicPrev', 'epsBasicAnnualPrev']);
    if ((!eps || !epsPrev) && financials) {
      try {
        const dataArr = Array.isArray(financials?.data) ? financials.data : null;
        if (dataArr && dataArr.length >= 1) {
          const latestEntry = dataArr[0];
          const priorEntry = dataArr[1];
          const latestReport = latestEntry?.report ?? latestEntry;
          const priorReport = priorEntry ? priorEntry.report ?? priorEntry : null;

          const annualFromLatest = latestReport?.financials?.annual ?? null;
          if (annualFromLatest && Array.isArray(annualFromLatest) && annualFromLatest.length >= 1) {
            const latest = annualFromLatest[0];
            const prior = annualFromLatest[1] ?? null;
            eps = eps || pickMetric(latest, ['eps', 'basicEps', 'epsBasic']);
            epsPrev = epsPrev || (prior ? pickMetric(prior, ['eps', 'basicEps', 'epsBasic']) : 0);
            if (!eps) eps = pickMetric(latest, ['epsTTM', 'epsAnnual']);
            if (!epsPrev && prior) epsPrev = pickMetric(prior, ['epsTTM', 'epsAnnual']);
          } else {
            eps = eps || pickMetric(latestReport, ['eps', 'basicEps', 'epsBasic', 'EarningsPerShareDiluted', 'EarningsPerShareBasic']);
            if (priorReport) epsPrev = epsPrev || pickMetric(priorReport, ['eps', 'basicEps', 'epsBasic', 'EarningsPerShareDiluted', 'EarningsPerShareBasic']);
            if (!eps) eps = pickMetric(latestReport, ['epsTTM', 'epsAnnual']);
            if (!epsPrev && priorReport) epsPrev = pickMetric(priorReport, ['epsTTM', 'epsAnnual']);
          }
        }
      } catch (e) {
        // ignore
      }
    }
    // Prefer explicit EPS YoY metrics
    let epsGrowth = pickMetric(metric?.metric, ['epsGrowthTTMYoy', 'epsGrowthQuarterlyYoy', 'epsGrowthTTM', 'epsGrowth']) || 0;
    if (!epsGrowth && epsPrev && Math.abs(epsPrev) > 0) {
      const growth = ((eps - epsPrev) / Math.abs(epsPrev)) * 100;
      epsGrowth = Number.isFinite(growth) ? Number(growth.toFixed(2)) : 0;
    }

    const returnOnEquity = pickMetric(metric?.metric, ['roeTTM', 'roeAnnual', 'returnOnEquity']);
    const profitMargin = pickMetric(metric?.metric, ['netProfitMarginTTM', 'netProfitMarginAnnual', 'profitMargin']);

    const totalDebt = pickMetric(metric?.metric, ['totalDebt', 'totalDebtAnnual']);
    const totalEquity = pickMetric(metric?.metric, ['totalEquity', 'totalEquityAnnual', 'totalShareholderEquity']);
    let debtToEquity = 0;
    if (totalEquity > 0) debtToEquity = Number((totalDebt / totalEquity).toFixed(2));
    else if (totalDebt > 0) debtToEquity = 999;

    // Free cash flow: prefer per-share fcf then multiply by shares, else total freeCashFlow
    let freeCashflowRaw = 0;
    const fcfPerShare = pickMetric(metric?.metric, ['fcfPerShareTTM', 'fcfPerShareAnnual', 'fcfPerShare', 'freeCashFlowPerShare', 'cashFlowPerShareTTM', 'cashFlowPerShareAnnual']);
    if (fcfPerShare && shareOutstanding) freeCashflowRaw = fcfPerShare * shareOutstanding;
    else freeCashflowRaw = pickMetric(metric?.metric, ['freeCashFlow', 'freeCashFlowTTM', 'operatingCashFlow', 'netCashProvidedByOperatingActivities']);

    if (!freeCashflowRaw && financials) {
      try {
        const dataArr = Array.isArray(financials?.data) ? financials.data : null;
        if (dataArr && dataArr.length >= 1) {
          const latestEntry = dataArr[0];
          const latestReport = latestEntry?.report ?? latestEntry;
          const annualFromLatest = latestReport?.financials?.annual ?? null;
          if (annualFromLatest && Array.isArray(annualFromLatest) && annualFromLatest.length >= 1) {
            const latest = annualFromLatest[0];
            freeCashflowRaw = freeCashflowRaw || pickMetric(latest, ['freeCashFlow', 'netCashProvidedByOperatingActivities', 'operatingCashFlow']);
            if (!freeCashflowRaw && shareOutstanding) {
              const fcfPer = pickMetric(latest, ['freeCashFlowPerShare', 'fcfPerShare', 'cashFlowPerShare']);
              if (fcfPer) freeCashflowRaw = fcfPer * shareOutstanding;
            }
          } else {
            freeCashflowRaw = freeCashflowRaw || pickMetric(latestReport, ['freeCashFlow', 'netCashProvidedByOperatingActivities', 'operatingCashFlow']);
            if (!freeCashflowRaw && shareOutstanding) {
              const fcfPer = pickMetric(latestReport, ['freeCashFlowPerShare', 'fcfPerShare', 'cashFlowPerShare']);
              if (fcfPer) freeCashflowRaw = fcfPer * shareOutstanding;
            }
          }
        }
      } catch (e) {
        // ignore
      }
    }
    const freeCashFlowYield = marketCap > 0 ? Number(((freeCashflowRaw / marketCap) * 100).toFixed(2)) : 0;
    const dividendYield = pickMetric(metric?.metric, ['dividendYield', 'dividendYieldAnnual']) || toNumber(profile?.dividendYield ?? 0);

    const avgVolume = pickMetric(metric?.metric, ['avg10Volume', 'avg30Volume', 'averageVolume']);
    const fiftyTwoWeekHigh = pickMetric(metric?.metric, ['52WeekHigh', 'fiftyTwoWeekHigh']);
    const fiftyTwoWeekLow = pickMetric(metric?.metric, ['52WeekLow', 'fiftyTwoWeekLow']);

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
      sector: String(profile?.finnhubIndustry ?? profile?.sector ?? 'Unknown'),
      industry: String(profile?.industry ?? profile?.finnhubIndustry ?? 'Unknown'),
    };
  }
}
