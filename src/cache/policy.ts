export interface CachePolicy {
  ttlSeconds: number;
  maxEntries: number;
}

export const defaultPolicy: CachePolicy = {
  ttlSeconds: Number(process.env.CACHE_TTL_SECONDS ?? 60 * 60 * 24),
  maxEntries: 1000,
};

export function isExpired(expiresAt: number): boolean {
  return expiresAt > 0 && Date.now() > expiresAt;
}

export function calculateExpiry(ttlSeconds: number): number {
  return Date.now() + ttlSeconds * 1000;
}

export function shouldTrim(currentCount: number, policy: CachePolicy): boolean {
  return currentCount > policy.maxEntries;
}
