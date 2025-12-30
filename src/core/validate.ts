import { z } from 'zod';

import type { Ticker } from './types.js';

const tickerSchema = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .refine((value) => /^[A-Z]{1,5}$/u.test(value), {
    message: 'Ticker must be 1-5 letters (A-Z).',
  });

export function validateTicker(input: string): Ticker {
  const parsed = tickerSchema.safeParse(input);
  if (!parsed.success) {
    const messages = parsed.error.errors.map((e) => e.message).join('; ');
    throw new Error(`Invalid ticker: ${messages}`);
  }

  return parsed.data;
}
