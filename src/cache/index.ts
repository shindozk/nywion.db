import type { CacheOptions } from './interface';
import type { CacheStore, CacheEntry } from './interface';
import { LruCache } from './lru';
import { LfuCache } from './lfu';

export class Cache<V> {
  private store: CacheStore<V>;
  private defaultTtl: number;

  constructor(opts: CacheOptions) {
    this.defaultTtl = opts.defaultTtl ?? 0;
    if (opts.strategy === 'lfu') {
      this.store = new LfuCache<V>(opts);
    } else {
      this.store = new LruCache<V>(opts);
    }
  }

  get(key: string): V | undefined {
    const entry = this.store.get(key);
    return entry?.value;
  }

  set(key: string, value: V, ttl?: number): void {
    const entry: CacheEntry<V> = {
      value,
      key,
      freq: 0,
      lastAccess: Date.now(),
    };
    this.store.set(key, entry, ttl);
  }

  has(key: string): boolean {
    return this.store.has(key);
  }

  delete(key: string): boolean {
    return this.store.delete(key);
  }

  size(): number {
    return this.store.size();
  }

  clear(): void {
    this.store.clear();
  }

  keys(): string[] {
    return this.store.keys();
  }
}
