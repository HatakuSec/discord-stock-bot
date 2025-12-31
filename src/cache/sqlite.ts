import { calculateExpiry, defaultPolicy, isExpired, shouldTrim, type CachePolicy } from './policy.js';

interface CacheEntry<T> {
  key: string;
  value: T;
  expiresAt: number;
}

/**
 * In-memory cache implementation that preserves the SqliteCache API used in the codebase.
 * This removes the native `better-sqlite3` dependency and keeps behavior deterministic for tests.
 */
export class SqliteCache {
  private store: Map<string, CacheEntry<any>> = new Map();
  private policy: CachePolicy;

  constructor(_path?: string, policy: CachePolicy = defaultPolicy) {
    this.policy = policy;
  }

  get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (isExpired(entry.expiresAt)) {
      this.delete(key);
      return null;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlSeconds: number = this.policy.ttlSeconds) {
    const expiresAt = calculateExpiry(ttlSeconds);
    this.store.set(key, { key, value, expiresAt });
    this.trim();
  }

  delete(key: string) {
    this.store.delete(key);
  }

  clear() {
    this.store.clear();
  }

  trim() {
    const now = Date.now();
    // Remove expired entries
    for (const [k, v] of this.store.entries()) {
      if (isExpired(v.expiresAt)) this.store.delete(k);
    }

    const count = this.store.size;
    if (!shouldTrim(count, this.policy)) return;

    const overflow = count - this.policy.maxEntries;
    if (overflow <= 0) return;

    // Remove the oldest by expiresAt (ascending)
    const items = Array.from(this.store.values()).sort((a, b) => a.expiresAt - b.expiresAt);
    for (let i = 0; i < overflow; i++) {
      this.store.delete(items[i].key);
    }
  }
}
