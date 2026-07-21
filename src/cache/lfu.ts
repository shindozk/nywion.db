import type { CacheEntry, CacheOptions, CacheStore } from './interface';

export class LfuCache<V> implements CacheStore<V> {
  private map = new Map<string, CacheEntry<V>>();
  private freqBuckets = new Map<number, Set<string>>();
  private maxSize: number;
  private minFreq = 0;

  constructor(opts: CacheOptions) {
    this.maxSize = opts.maxSize;
  }

  get(key: string): CacheEntry<V> | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    this.incrementFreq(entry);
    return entry;
  }

  set(key: string, value: CacheEntry<V>, ttl?: number): void {
    if (this.map.has(key)) {
      const old = this.map.get(key)!;
      this.removeFromFreq(old.freq, key);
      value.freq = old.freq;
    }
    if (this.map.size >= this.maxSize && !this.map.has(key)) {
      this.evict();
    }
    this.map.set(key, value);
    this.addToFreq(value.freq, key);
    value.lastAccess = Date.now();
    if (ttl && ttl > 0) {
      setTimeout(() => {
        if (this.map.has(key) && this.map.get(key)!.lastAccess === value.lastAccess) {
          this.delete(key);
        }
      }, ttl);
    }
  }

  delete(key: string): boolean {
    const entry = this.map.get(key);
    if (entry) {
      this.removeFromFreq(entry.freq, key);
    }
    return this.map.delete(key);
  }

  has(key: string): boolean {
    return this.map.has(key);
  }

  size(): number { return this.map.size; }

  *entries(): IterableIterator<CacheEntry<V>> {
    for (const entry of this.map.values()) yield entry;
  }

  keys(): string[] {
    return [...this.map.keys()];
  }

  clear(): void {
    this.map.clear();
    this.freqBuckets.clear();
    this.minFreq = 0;
  }

  private incrementFreq(entry: CacheEntry<V>): void {
    this.removeFromFreq(entry.freq, entry.key);
    const oldFreq = entry.freq;
    entry.freq++;
    this.addToFreq(entry.freq, entry.key);
    if (this.freqBuckets.get(oldFreq)?.size === 0) {
      this.freqBuckets.delete(oldFreq);
      if (this.minFreq === oldFreq) {
        this.minFreq = entry.freq;
      }
    }
  }

  private addToFreq(freq: number, key: string): void {
    if (!this.freqBuckets.has(freq)) this.freqBuckets.set(freq, new Set());
    this.freqBuckets.get(freq)!.add(key);
  }

  private removeFromFreq(freq: number, key: string): void {
    const bucket = this.freqBuckets.get(freq);
    if (bucket) {
      bucket.delete(key);
      if (bucket.size === 0) {
        this.freqBuckets.delete(freq);
      }
    }
  }

  private evict(): void {
    const bucket = this.freqBuckets.get(this.minFreq);
    if (!bucket || bucket.size === 0) { this.minFreq = this.findMinFreq(); return this.evict(); }
    const key = bucket.values().next().value!;
    bucket.delete(key);
    if (bucket.size === 0) {
      this.freqBuckets.delete(this.minFreq);
    }
    this.map.delete(key);
    this.minFreq = this.map.size > 0 ? this.findMinFreq() : 0;
  }

  private findMinFreq(): number {
    if (this.freqBuckets.size === 0) return 0;
    return Math.min(...this.freqBuckets.keys());
  }
}
