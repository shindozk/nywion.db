import { describe, it, expect } from 'vitest';
import { LruCache } from '../../src/cache/lru';
import { LfuCache } from '../../src/cache/lfu';
import { Cache } from '../../src/cache';

describe('LruCache', () => {
  it('should set and get', () => {
    const cache = new LruCache<string>({ maxSize: 10 });
    cache.set('k1', { value: 'v1', key: 'k1', freq: 0, lastAccess: Date.now() });
    expect(cache.get('k1')?.value).toBe('v1');
  });

  it('should evict LRU when full', () => {
    const cache = new LruCache<string>({ maxSize: 2 });
    cache.set('a', { value: '1', key: 'a', freq: 0, lastAccess: Date.now() });
    cache.set('b', { value: '2', key: 'b', freq: 0, lastAccess: Date.now() });
    cache.set('c', { value: '3', key: 'c', freq: 0, lastAccess: Date.now() });
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')?.value).toBe('2');
    expect(cache.get('c')?.value).toBe('3');
  });

  it('should delete', () => {
    const cache = new LruCache<string>({ maxSize: 10 });
    cache.set('k1', { value: 'v1', key: 'k1', freq: 0, lastAccess: Date.now() });
    cache.delete('k1');
    expect(cache.get('k1')).toBeUndefined();
  });

  it('should check has', () => {
    const cache = new LruCache<string>({ maxSize: 10 });
    cache.set('k1', { value: 'v1', key: 'k1', freq: 0, lastAccess: Date.now() });
    expect(cache.has('k1')).toBe(true);
    expect(cache.has('k2')).toBe(false);
  });

  it('should return size', () => {
    const cache = new LruCache<string>({ maxSize: 10 });
    cache.set('a', { value: '1', key: 'a', freq: 0, lastAccess: Date.now() });
    expect(cache.size()).toBe(1);
  });

  it('should clear', () => {
    const cache = new LruCache<string>({ maxSize: 10 });
    cache.set('a', { value: '1', key: 'a', freq: 0, lastAccess: Date.now() });
    cache.clear();
    expect(cache.size()).toBe(0);
  });

  it('should return keys', () => {
    const cache = new LruCache<string>({ maxSize: 10 });
    cache.set('a', { value: '1', key: 'a', freq: 0, lastAccess: Date.now() });
    cache.set('b', { value: '2', key: 'b', freq: 0, lastAccess: Date.now() });
    expect(cache.keys().sort()).toEqual(['a', 'b']);
  });

  it('should refresh on access', () => {
    const cache = new LruCache<string>({ maxSize: 2 });
    cache.set('a', { value: '1', key: 'a', freq: 0, lastAccess: Date.now() });
    cache.set('b', { value: '2', key: 'b', freq: 0, lastAccess: Date.now() });
    cache.get('a');
    cache.set('c', { value: '3', key: 'c', freq: 0, lastAccess: Date.now() });
    expect(cache.get('a')?.value).toBe('1');
    expect(cache.get('b')).toBeUndefined();
  });
});

describe('LfuCache', () => {
  it('should set and get', () => {
    const cache = new LfuCache<string>({ maxSize: 10 });
    cache.set('k1', { value: 'v1', key: 'k1', freq: 0, lastAccess: Date.now() });
    expect(cache.get('k1')?.value).toBe('v1');
  });

  it('should evict LFU when full', () => {
    const cache = new LfuCache<string>({ maxSize: 2 });
    cache.set('a', { value: '1', key: 'a', freq: 0, lastAccess: Date.now() });
    cache.set('b', { value: '2', key: 'b', freq: 0, lastAccess: Date.now() });
    cache.get('b');
    cache.set('c', { value: '3', key: 'c', freq: 0, lastAccess: Date.now() });
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')?.value).toBe('2');
  });

  it('should clear', () => {
    const cache = new LfuCache<string>({ maxSize: 10 });
    cache.set('a', { value: '1', key: 'a', freq: 0, lastAccess: Date.now() });
    cache.clear();
    expect(cache.size()).toBe(0);
  });

  it('should delete', () => {
    const cache = new LfuCache<string>({ maxSize: 10 });
    cache.set('k1', { value: 'v1', key: 'k1', freq: 0, lastAccess: Date.now() });
    cache.delete('k1');
    expect(cache.get('k1')).toBeUndefined();
  });
});

describe('Cache', () => {
  it('should set and get with LRU', () => {
    const cache = new Cache<string>({ maxSize: 10, strategy: 'lru' });
    cache.set('k1', 'v1');
    expect(cache.get('k1')).toBe('v1');
  });

  it('should set and get with LFU', () => {
    const cache = new Cache<string>({ maxSize: 10, strategy: 'lfu' });
    cache.set('k1', 'v1');
    expect(cache.get('k1')).toBe('v1');
  });

  it('should delete', () => {
    const cache = new Cache<string>({ maxSize: 10 });
    cache.set('k1', 'v1');
    cache.delete('k1');
    expect(cache.get('k1')).toBeUndefined();
  });

  it('should check has', () => {
    const cache = new Cache<string>({ maxSize: 10 });
    cache.set('k1', 'v1');
    expect(cache.has('k1')).toBe(true);
  });

  it('should clear', () => {
    const cache = new Cache<string>({ maxSize: 10 });
    cache.set('a', '1');
    cache.clear();
    expect(cache.size()).toBe(0);
  });

  it('should return keys', () => {
    const cache = new Cache<string>({ maxSize: 10 });
    cache.set('a', '1');
    cache.set('b', '2');
    expect(cache.keys().sort()).toEqual(['a', 'b']);
  });
});
