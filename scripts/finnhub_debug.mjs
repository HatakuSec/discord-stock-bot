#!/usr/bin/env node
import fs from 'fs/promises';

const key = process.env.FINNHUB_KEY;
const symbol = process.argv[2] || 'AAPL';
if (!key) {
  console.error('ERROR: Set FINNHUB_KEY env var');
  process.exit(2);
}

const base = 'https://finnhub.io/api/v1';
const headers = {
  Accept: 'application/json',
  'User-Agent': 'discord-stock-bot-debug/1.0',
};

async function fetchJson(path) {
  const url = `${base}${path}${path.includes('?') ? '&' : '?'}token=${encodeURIComponent(key)}`;
  try {
    const res = await fetch(url, { headers });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch (e) { json = { _raw: text }; }
    return { ok: res.ok, status: res.status, url, json };
  } catch (err) {
    return { ok: false, status: 0, url, error: String(err) };
  }
}

(async () => {
  console.log(`# Finnhub debug for symbol: ${symbol}\n`);

  const endpoints = [
    { name: 'profile', path: `/stock/profile2?symbol=${encodeURIComponent(symbol)}` },
    { name: 'quote', path: `/quote?symbol=${encodeURIComponent(symbol)}` },
    { name: 'metric', path: `/stock/metric?symbol=${encodeURIComponent(symbol)}&metric=all` },
    { name: 'financials_reported', path: `/company/financials-reported?symbol=${encodeURIComponent(symbol)}` },
  ];

  await fs.mkdir('tmp', { recursive: true });

  for (const ep of endpoints) {
    console.log('--- ' + ep.name + ' ---');
    const out = await fetchJson(ep.path);
    if (out.error) {
      console.error('fetch error:', out.error);
    }
    console.log('URL:', out.url);
    console.log('HTTP:', out.status, 'OK:', out.ok);
    const fname = `tmp/finnhub_${symbol}_${ep.name}.json`;
    try {
      await fs.writeFile(fname, JSON.stringify(out.json, null, 2), 'utf8');
      console.log('Saved:', fname);
    } catch (e) {
      console.error('Failed to save', fname, e);
    }
    console.log(JSON.stringify(out.json, null, 2).slice(0, 2000));
    console.log('\n');
  }

  process.exit(0);
})();
