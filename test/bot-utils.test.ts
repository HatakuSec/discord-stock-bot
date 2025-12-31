import { describe, it, expect } from 'vitest';

import { shouldAttachReport, makeReportFilename } from '../src/bot-utils.js';

describe('bot-utils', () => {
  it('decides to attach large reports', () => {
    const small = 'hello';
    const big = 'x'.repeat(2000);
    expect(shouldAttachReport(small)).toBe(false);
    expect(shouldAttachReport(big)).toBe(true);
  });

  it('generates safe filenames', () => {
    expect(makeReportFilename('AAPL')).toBe('report_AAPL.md');
    expect(makeReportFilename('BRK.B')).toBe('report_BRK_B.md');
  });
});
