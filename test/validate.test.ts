import { describe, expect, it } from 'vitest';

import { validateTicker } from '../src/core/validate.js';

describe('validateTicker', () => {
  it('accepts clean tickers and uppercases', () => {
    expect(validateTicker('aapl')).toBe('AAPL');
  });

  it('rejects invalid tickers', () => {
    expect(() => validateTicker('AAPL!')).toThrow();
    expect(() => validateTicker('TOOLONG')).toThrow();
  });
});
