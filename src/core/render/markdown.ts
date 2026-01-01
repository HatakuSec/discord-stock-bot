import type { QualityReport } from '../types';

export function renderMarkdown(report: QualityReport): string {
  const lines: string[] = [];
  lines.push(`# ${report.ticker} Quality Snapshot`);
  lines.push(`As of ${new Date(report.asOf).toLocaleDateString('en-GB')}`);
  // Price snapshot (if available)
  if (report.market.price !== undefined) {
    lines.push('');
    const priceChange = report.market.priceChange ?? 0;
    const priceChangePercent = report.market.priceChangePercent ?? 0;
    const priceLine = `$${report.market.price.toFixed(2)} ` +
      `(${priceChange >= 0 ? '+' : ''}${priceChange.toFixed(2)}, ${priceChangePercent >= 0 ? '+' : ''}${priceChangePercent.toFixed(2)}%)`;
    lines.push(priceLine);
    const meta: string[] = [];
    if (report.market.marketCap) meta.push(`Market cap: $${Math.round(report.market.marketCap).toLocaleString()}`);
    if (report.market.trailingPE) meta.push(`P/E: ${report.market.trailingPE.toFixed(2)}`);
    if (report.market.volume) meta.push(`Vol: ${Math.round(report.market.volume).toLocaleString()}`);
    if (meta.length) lines.push(meta.join(' • '));
  }
  lines.push('');
  lines.push(`**Overall Score:** ${report.score.total}/100 (${report.score.tier})`);
  lines.push('');
  lines.push('## Highlights');
  lines.push('| Metric | Score | Notes |');
  lines.push('| --- | --- | --- |');
  for (const item of report.score.breakdown) {
    lines.push(`| ${item.metric} | ${item.score.toFixed(1)} | ${item.details} |`);
  }
  lines.push('');
  lines.push('## Market Snap');
  lines.push('- Sector: ' + (report.market.sector || 'Unknown'));
  lines.push('- Industry: ' + (report.market.industry || 'Unknown'));
  lines.push('- Revenue Growth: ' + report.market.revenueGrowth.toFixed(2) + '%');
  lines.push('- EPS Growth: ' + report.market.epsGrowth.toFixed(2) + '%');
  lines.push('- Return on Equity: ' + report.market.returnOnEquity.toFixed(2) + '%');
  lines.push('- Profit Margin: ' + report.market.profitMargin.toFixed(2) + '%');
  lines.push('- Debt / Equity: ' + report.market.debtToEquity.toFixed(2));
  lines.push('- FCF Yield: ' + report.market.freeCashFlowYield.toFixed(2) + '%');
  lines.push('- Dividend Yield: ' + report.market.dividendYield.toFixed(2) + '%');
  lines.push('');
  lines.push('## Filing Signals');
  lines.push(`- Timely filings: ${report.filings.timelyFilings ? 'Yes' : 'No'}`);
  lines.push(`- Recent buybacks: ${report.filings.recentBuybacks ? 'Yes' : 'No'}`);
  lines.push(`- Audit concerns: ${report.filings.auditorNoIssues ? 'None' : 'Present'}`);
  lines.push('');
  lines.push('---');
  lines.push('');
  lines.push(`Data source: ${report.dataSource ?? 'Yahoo Finance and SEC EDGAR'}`);
  lines.push('');
  lines.push('_Not financial advice. For educational purposes only._');

  return lines.join('\n');
}
