import { setTimeout as delay } from 'node:timers/promises';

import { fetch } from 'undici';

export interface HttpOptions {
  retries?: number;
  backoffMs?: number;
  headers?: Record<string, string>;
}

export async function httpGetJson<T>(url: string, options: HttpOptions = {}): Promise<T> {
  const retries = options.retries ?? 2;
  const backoffMs = options.backoffMs ?? 300;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const res = await fetch(url, { headers: options.headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } catch (error) {
      if (attempt === retries) throw error;
      await delay(backoffMs * (attempt + 1));
    }
  }

  throw new Error('Unreachable');
}
