import { describe, it, expect, vi } from 'vitest';

import { generateReport } from '../src/index.js';
import * as http from '../src/util/http.js';

describe('generateReport fallback', () => {
  it('falls back to mocks when real services fail', async () => {
    const spy = vi.spyOn(http, 'httpGetJson').mockRejectedValue(new Error('HTTP 401'));
    // ensure cache is skipped in test
    process.env.SKIP_CACHE = 'true';
    process.env.USE_REAL_DATA = 'true';

    const report = await generateReport('AAPL');

    expect(report.dataSource).toContain('Partial');
    expect(report.market.sector).toMatch(/^Sector/);

    spy.mockRestore();
    delete process.env.SKIP_CACHE;
    delete process.env.USE_REAL_DATA;
  });
});
