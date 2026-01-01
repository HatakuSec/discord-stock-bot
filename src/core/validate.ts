import { z } from 'zod';

import type { Ticker } from './types.js';

const tickerSchema = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .refine((value) => /^[A-Z0-9.]{1,10}$/u.test(value), {
    message: 'Ticker must be 1–10 alphanumeric characters (A-Z, 0-9, or dot).',
  });

export function validateTicker(input: string): Ticker {
  const parsed = tickerSchema.safeParse(input);
  if (!parsed.success) {
    const messages = parsed.error.errors.map((e) => e.message).join('; ');
    throw new Error(`Invalid ticker: ${messages}`);
  }

  return parsed.data;
}
