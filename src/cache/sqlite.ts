import Database from 'better-sqlite3';

import { calculateExpiry, defaultPolicy, isExpired, shouldTrim, type CachePolicy } from './policy.js';

interface CacheEntry<T> {
  key: string;
  value: T;
  expiresAt: number;
}

export class SqliteCache {
  private db: Database.Database;
  private policy: CachePolicy;

  constructor(path: string, policy: CachePolicy = defaultPolicy) {
    this.db = new Database(path);
    this.policy = policy;
    this.ensureTable();
  }

  private ensureTable() {
    this.db
      .prepare(
        'CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, value TEXT NOT NULL, expiresAt INTEGER NOT NULL)'
      )
      .run();
  }

  get<T>(key: string): T | null {
    const row = this.db.prepare('SELECT value, expiresAt FROM cache WHERE key = ?').get(key) as { value: string; expiresAt: number } | undefined;
    if (!row) return null;

    if (isExpired(row.expiresAt)) {
      this.delete(key);
      return null;
    }

    try {
      return JSON.parse(row.value) as T;
    } catch (error) {
      this.delete(key);
      return null;
    }
  }

  set<T>(key: string, value: T, ttlSeconds: number = this.policy.ttlSeconds) {
    const expiresAt = calculateExpiry(ttlSeconds);
    const payload = JSON.stringify(value);
    this.db
      .prepare('INSERT OR REPLACE INTO cache (key, value, expiresAt) VALUES (?, ?, ?)')
      .run(key, payload, expiresAt);
    this.trim();
  }

  delete(key: string) {
    this.db.prepare('DELETE FROM cache WHERE key = ?').run(key);
  }

  clear() {
    this.db.prepare('DELETE FROM cache').run();
  }

  trim() {
    // Remove expired entries first.
    this.db.prepare('DELETE FROM cache WHERE expiresAt <= ?').run(Date.now());

    const countRow = this.db.prepare('SELECT COUNT(*) as count FROM cache').get() as { count: number } | undefined;
    const count = countRow?.count ?? 0;
    if (!shouldTrim(count, this.policy)) return;

    const overflow = count - this.policy.maxEntries;
    if (overflow <= 0) return;

    this.db.prepare('DELETE FROM cache WHERE key IN (SELECT key FROM cache ORDER BY expiresAt ASC LIMIT ?)').run(overflow);
  }
}
