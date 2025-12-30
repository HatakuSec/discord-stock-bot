import { describe, expect, it, vi } from 'vitest';

// Provide a mocked undici.fetch before importing the module under test
const fakeText = 'This filing contains a share repurchase program and the auditor issued an unqualified opinion.';
vi.mock('undici', () => ({ fetch: vi.fn(() => Promise.resolve({ ok: true, text: async () => fakeText })) }));

import { SecEdgarServiceEdgar } from '../src/services/secEdgar.edgar.js';
import * as http from '../src/util/http.js';

describe('SecEdgarServiceEdgar', () => {
  it('resolves CIK and extracts filing signals from mocked EDGAR data', async () => {
    const companyTickers = [{ ticker: 'TST', cik_str: '0000123456' }];

    const submissions = {
      filings: {
        recent: {
          form: ['10-Q'],
          accessionNumber: ['0000123456-23-000001'],
          filingDate: [new Date().toISOString().split('T')[0]],
          primaryDocument: ['testdoc.htm'],
        },
      },
    };

    const spy = vi.spyOn(http, 'httpGetJson');
    spy.mockResolvedValueOnce(companyTickers as any).mockResolvedValueOnce(submissions as any);

    const svc = new SecEdgarServiceEdgar();
    const signals = await svc.fetchSignals('TST');

    expect(signals.recentBuybacks).toBe(true);
    expect(signals.auditorNoIssues).toBe(true);

    spy.mockRestore();
  });
});
