import type { CacheEntry, CacheOptions, CacheStore } from './interface';

export class LruCache<V> implements CacheStore<V> {
  private map = new Map<string, CacheEntry<V>>();
  private maxSize: number;
  private defaultTtl: number;
  private ttlMap = new Map<string, number>();

  constructor(opts: CacheOptions) {
    this.maxSize = opts.maxSize;
    this.defaultTtl = opts.defaultTtl ?? 0;
  }

  get(key: string): CacheEntry<V> | undefined {
    this.checkTtl(key);
    const entry = this.map.get(key);
    if (!entry) return undefined;
    entry.lastAccess = Date.now();
    this.map.delete(key);
    this.map.set(key, entry);
    return entry;
  }

  set(key: string, value: CacheEntry<V>, ttl?: number): void {
    if (this.map.has(key)) this.map.delete(key);
    if (this.map.size >= this.maxSize) this.evict();
    this.map.set(key, value);
    const effectiveTtl = ttl ?? this.defaultTtl;
    if (effectiveTtl > 0) {
      this.ttlMap.set(key, Date.now() + effectiveTtl);
    }
  }

  delete(key: string): boolean {
    this.ttlMap.delete(key);
    return this.map.delete(key);
  }

  has(key: string): boolean {
    this.checkTtl(key);
    return this.map.has(key);
  }

  size(): number { return this.map.size; }

  *entries(): IterableIterator<CacheEntry<V>> {
    for (const entry of this.map.values()) {
      this.checkTtl(entry.key);
      if (this.map.has(entry.key)) yield entry;
    }
  }

  keys(): string[] {
    return [...this.map.keys()];
  }

  clear(): void {
    this.map.clear();
    this.ttlMap.clear();
  }

  private evict(): void {
    const first = this.map.keys().next().value;
    if (first !== undefined) {
      this.map.delete(first);
      this.ttlMap.delete(first);
    }
  }

  private checkTtl(key: string): void {
    const expiry = this.ttlMap.get(key);
    if (expiry !== undefined && Date.now() > expiry) {
      this.map.delete(key);
      this.ttlMap.delete(key);
    }
  }
}
