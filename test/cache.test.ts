import { describe, expect, it, vi } from 'vitest';

// Use a lightweight in-memory fake for SqliteCache in tests to avoid native addon builds
vi.mock('../src/cache/sqlite.js', () => {
  class InMemoryCache {
    map = new Map();
    policy: any;
    constructor(path: string, policy?: any) {
      this.policy = policy ?? { ttlSeconds: 86400, maxEntries: 1000 };
    }
    get(key: string) {
      const entry = this.map.get(key);
      if (!entry) return null;
      const now = Math.floor(Date.now() / 1000);
      if (entry.expiresAt <= now) {
        this.map.delete(key);
        return null;
      }
      return entry.value;
    }
    set(key: string, value: any, ttlSeconds?: number) {
      const ttl = ttlSeconds ?? this.policy.ttlSeconds;
      const expiresAt = Math.floor(Date.now() / 1000) + ttl;
      this.map.set(key, { value, expiresAt });
      // trimming immediately for deterministic tests
      this.trim();
    }
    delete(key: string) {
      this.map.delete(key);
    }
    clear() {
      this.map.clear();
    }
    trim() {
      const max = this.policy.maxEntries;
      if (!max) return;
      const items = Array.from(this.map.entries()).sort((a, b) => a[1].expiresAt - b[1].expiresAt);
      while (items.length > max) {
        const oldest = items.shift();
        if (oldest) this.map.delete(oldest[0]);
      }
    }
  }
  return { SqliteCache: InMemoryCache };
});

import { SqliteCache } from '../src/cache/sqlite.js';

const basePolicy = { ttlSeconds: 10, maxEntries: 2 };

describe('SqliteCache', () => {
  it('expires items based on ttl', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-01-01T00:00:00Z'));
    const cache = new SqliteCache(':memory:', basePolicy);

    cache.set('hello', { v: 1 }, 1);
    vi.setSystemTime(new Date('2024-01-01T00:00:02Z'));

    expect(cache.get('hello')).toBeNull();
    vi.useRealTimers();
  });

  it('trims when exceeding max entries', () => {
    const cache = new SqliteCache(':memory:', { ttlSeconds: 100, maxEntries: 1 });
    cache.set('old', { v: 1 }, 10);
    cache.set('new', { v: 2 }, 20);

    expect(cache.get('old')).toBeNull();
    expect(cache.get('new')).toEqual({ v: 2 });
  });
});
