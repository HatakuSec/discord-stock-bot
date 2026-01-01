import { describe, expect, it } from 'vitest';

import { validateTicker } from '../src/core/validate.js';

describe('validateTicker', () => {
  it('accepts clean tickers and uppercases', () => {
    expect(validateTicker('aapl')).toBe('AAPL');
  });

  it('accepts tickers with digits', () => {
    expect(validateTicker('spy1')).toBe('SPY1');
  });

  it('accepts tickers with dots (e.g., BRK.A)', () => {
    expect(validateTicker('brk.a')).toBe('BRK.A');
  });

  it('rejects invalid tickers', () => {
    expect(() => validateTicker('AAPL!')).toThrow();
    expect(() => validateTicker('WAYTOOLONGTICKERRR')).toThrow();
    expect(() => validateTicker('')).toThrow();
  });
});
