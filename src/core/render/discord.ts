import { EmbedBuilder } from 'discord.js';

import type { QualityReport } from '../types';

function scoreColor(score: number): number {
  // green / yellow / red
  if (score >= 75) return 0x2ecc71; // green
  if (score >= 50) return 0xf1c40f; // yellow
  return 0xe74c3c; // red
}

export function buildReportEmbed(report: QualityReport): any {
  const color = scoreColor(report.score.total ?? 0);
  const title = `${report.ticker} Quality Snapshot`;
  const description = `As of ${new Date(report.asOf).toLocaleDateString('en-GB')}`;

  const embed = new EmbedBuilder()
    .setTitle(title)
    .setColor(color)
    .setDescription(description)
    .setFooter({ text: `Data source: ${report.dataSource ?? 'Finnhub / SEC EDGAR'} • Not financial advice` });

  // Price & meta
  if (report.market?.price !== undefined) {
    const p = report.market.price;
    const change = report.market.priceChange ?? 0;
    const pct = report.market.priceChangePercent ?? 0;
    const priceLine = `$${p.toFixed(2)} (${change >= 0 ? '+' : ''}${change.toFixed(2)}, ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)`;
    const meta: string[] = [];
    if (report.market.marketCap) meta.push(`Market cap: $${Math.round(report.market.marketCap).toLocaleString()}`);
    if (report.market.trailingPE) meta.push(`P/E: ${report.market.trailingPE.toFixed(2)}`);
    if (report.market.volume) meta.push(`Vol: ${Math.round(report.market.volume).toLocaleString()}`);
    embed.addFields({ name: priceLine, value: meta.join(' • ') || '\u200b' });
  }

  // Summary score
  embed.addFields({ name: 'Overall Score', value: `${report.score.total}/100 — ${report.score.tier}`, inline: false });

  // Highlights as a compact field
  const highlights = report.score.breakdown
    .slice(0, 8)
    .map((it) => `**${it.metric}**: ${it.score.toFixed(1)} — ${it.details}`)
    .join('\n');
  if (highlights) embed.addFields({ name: 'Highlights', value: highlights });

  // Market snap split into multiple inline fields
  const mk = report.market;
  embed.addFields(
    { name: 'Sector', value: mk.sector || 'Unknown', inline: true },
    { name: 'Industry', value: mk.industry || 'Unknown', inline: true },
    { name: 'Revenue Growth', value: `${(mk.revenueGrowth ?? 0).toFixed(2)}%`, inline: true },
    { name: 'EPS Growth', value: `${(mk.epsGrowth ?? 0).toFixed(2)}%`, inline: true },
    { name: 'ROE', value: `${(mk.returnOnEquity ?? 0).toFixed(2)}%`, inline: true },
    { name: 'Profit Margin', value: `${(mk.profitMargin ?? 0).toFixed(2)}%`, inline: true },
    { name: 'Debt/Equity', value: `${(mk.debtToEquity ?? 0).toFixed(2)}`, inline: true },
    { name: 'FCF Yield', value: `${(mk.freeCashFlowYield ?? 0).toFixed(2)}%`, inline: true },
    { name: 'Dividend Yield', value: `${(mk.dividendYield ?? 0).toFixed(2)}%`, inline: true }
  );

  // Filing signals
  embed.addFields({
    name: 'Filing Signals',
    value: `Timely filings: ${report.filings.timelyFilings ? 'Yes' : 'No'} • Recent buybacks: ${report.filings.recentBuybacks ? 'Yes' : 'No'} • Auditor issues: ${report.filings.auditorNoIssues ? 'None' : 'Present'}`,
  });

  return embed;
}
