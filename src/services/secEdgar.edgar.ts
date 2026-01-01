import { fetch } from 'undici';

import { httpGetJson } from '../util/http.js';
import type { FilingSignals, Ticker } from '../core/types.js';

function zeroPadCIK(cik: string) {
  const num = cik.replace(/^0+/, '');
  return num.padStart(10, '0');
}

export class SecEdgarServiceEdgar {
  userAgent() {
    const contact = process.env.SEC_USER_AGENT ?? 'discord-stock-bot (contact: you@example.com)';
    return { 'User-Agent': contact };
  }

  async resolveCIK(ticker: string): Promise<string> {
    const url = 'https://www.sec.gov/files/company_tickers.json';
    const data = await httpGetJson<any>(url, { headers: this.userAgent() });
    // data might be an object mapping numeric keys to entries
    const entries: any[] = Array.isArray(data) ? data : Object.values(data || {});
    const found = entries.find((e) => String(e.ticker).toUpperCase() === ticker.toUpperCase());
    if (!found) throw new Error(`CIK not found for ticker ${ticker}`);
    return String(found.cik_str ?? found.cik).replace(/^0+/, '');
  }

  async fetchSignals(ticker: Ticker): Promise<FilingSignals> {
    const cik = await this.resolveCIK(ticker);
    const padded = zeroPadCIK(cik);
    const subsUrl = `https://data.sec.gov/submissions/CIK${padded}.json`;
    const subs = await httpGetJson<any>(subsUrl, { headers: this.userAgent() });

    const recent = subs?.filings?.recent ?? {};
    const forms: string[] = recent.form || [];
    const accessionNumbers: string[] = recent.accessionNumber || [];
    const filingDates: string[] = recent.filingDate || [];
    const primaryDocs: string[] = recent.primaryDocument || [];

    // find latest 10-K or 10-Q
    let idx = forms.findIndex((f: string) => f === '10-K' || f === '10-Q');
    if (idx === -1) idx = 0; // fallback to most recent

    const form = forms[idx] ?? '10-Q';
    const accession = accessionNumbers[idx] ?? accessionNumbers[0] ?? '';
    const filingDate = filingDates[idx] ?? filingDates[0] ?? null;
    const primaryDoc = primaryDocs[idx] ?? primaryDocs[0] ?? '';

    let text = '';
    if (accession && primaryDoc) {
      const accNo = accession.replace(/-/g, '');
      const docUrl = `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accNo}/${primaryDoc}`;
      try {
        const res = await fetch(docUrl, { headers: this.userAgent() });
        if (res.ok) text = await res.text();
      } catch (err) {
        // ignore and leave text empty
      }
    }

    // heuristics
    const now = Date.now();
    let timely = true;
    if (filingDate) {
      const fd = new Date(filingDate).getTime();
      const ageDays = (now - fd) / (1000 * 60 * 60 * 24);
      timely = form === '10-K' ? ageDays < 500 : ageDays < 150;
    }

    const buybackRegex = /share repurchase|repurchases of common stock|share buyback|repurchase/i;
    const concernRegex = /going concern|material weakness in internal control/i;

    const recentBuybacks = Boolean(text && buybackRegex.test(text));
    const auditorNoIssues = !(text && concernRegex.test(text));

    return {
      timelyFilings: timely,
      recentBuybacks,
      auditorNoIssues,
    };
  }
}
