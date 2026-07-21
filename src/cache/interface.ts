export interface CacheEntry<V> {
  value: V;
  key: string;
  freq: number;
  lastAccess: number;
}

export interface CacheOptions {
  maxSize: number;
  defaultTtl?: number;
  strategy?: 'lru' | 'lfu';
}

export interface CacheStore<V> {
  get(key: string): CacheEntry<V> | undefined;
  set(key: string, value: CacheEntry<V>, ttl?: number): void;
  delete(key: string): boolean;
  has(key: string): boolean;
  size(): number;
  entries(): IterableIterator<CacheEntry<V>>;
  keys(): string[];
  clear(): void;
}
