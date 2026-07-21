import { describe, it, expect } from 'vitest';
import { BTreeIndex } from '../../src/index/btree';
import { HashIndex } from '../../src/index/hash';
import { UniqueIndex } from '../../src/index/unique';
import { IndexManager } from '../../src/index/manager';

describe('BTreeIndex', () => {
  it('should insert and search', () => {
    const idx = new BTreeIndex<{ id: number }>({
      extractKey: (r) => r.id,
    });
    idx.insert({ id: 5 });
    idx.insert({ id: 3 });
    idx.insert({ id: 7 });
    expect(idx.search(3)).toEqual([{ id: 3 }]);
    expect(idx.search(5)).toEqual([{ id: 5 }]);
    expect(idx.search(10)).toEqual([]);
  });

  it('should range query', () => {
    const idx = new BTreeIndex<number>({
      extractKey: (r) => r,
    });
    idx.insert(1);
    idx.insert(5);
    idx.insert(10);
    idx.insert(3);
    const range = idx.range(3, 7);
    expect(range.sort()).toEqual([3, 5]);
  });

  it('should handle multiple values with same key', () => {
    const idx = new BTreeIndex<{ id: number; name: string }>({
      extractKey: (r) => r.id,
    });
    idx.insert({ id: 1, name: 'a' });
    idx.insert({ id: 1, name: 'b' });
    expect(idx.search(1)).toHaveLength(2);
  });

  it('should return size', () => {
    const idx = new BTreeIndex<number>({ extractKey: (r) => r });
    idx.insert(1);
    idx.insert(2);
    expect(idx.size()).toBe(2);
  });
});

describe('HashIndex', () => {
  it('should insert and lookup', () => {
    const idx = new HashIndex();
    idx.insert('alice', 'u1');
    idx.insert('alice', 'u2');
    expect(idx.lookup('alice')).toEqual(['u1', 'u2']);
  });

  it('should return empty for missing', () => {
    const idx = new HashIndex();
    expect(idx.lookup('missing')).toEqual([]);
  });

  it('should remove', () => {
    const idx = new HashIndex();
    idx.insert('alice', 'u1');
    idx.remove('alice', 'u1');
    expect(idx.lookup('alice')).toEqual([]);
  });

  it('should check has', () => {
    const idx = new HashIndex();
    idx.insert('alice', 'u1');
    expect(idx.has('alice')).toBe(true);
    expect(idx.has('bob')).toBe(false);
  });

  it('should return size', () => {
    const idx = new HashIndex();
    idx.insert('a', '1');
    idx.insert('b', '2');
    expect(idx.size()).toBe(2);
  });

  it('should return keys', () => {
    const idx = new HashIndex();
    idx.insert('a', '1');
    idx.insert('b', '2');
    expect(idx.keys().sort()).toEqual(['a', 'b']);
  });

  it('should clear', () => {
    const idx = new HashIndex();
    idx.insert('a', '1');
    idx.clear();
    expect(idx.size()).toBe(0);
  });
});

describe('UniqueIndex', () => {
  it('should insert and lookup', () => {
    const idx = new UniqueIndex();
    idx.insert('email', 'alice@test.com');
    expect(idx.lookup('alice@test.com')).toBe('email');
  });

  it('should reject duplicates', () => {
    const idx = new UniqueIndex();
    idx.insert('email', 'alice@test.com');
    expect(() => idx.insert('email2', 'alice@test.com')).toThrow();
  });

  it('should remove', () => {
    const idx = new UniqueIndex();
    idx.insert('email', 'alice@test.com');
    idx.remove('alice@test.com');
    expect(idx.lookup('alice@test.com')).toBeUndefined();
  });

  it('should check has', () => {
    const idx = new UniqueIndex();
    idx.insert('email', 'alice@test.com');
    expect(idx.has('alice@test.com')).toBe(true);
    expect(idx.has('bob@test.com')).toBe(false);
  });

  it('should return size', () => {
    const idx = new UniqueIndex();
    idx.insert('a', '1');
    expect(idx.size()).toBe(1);
  });

  it('should clear', () => {
    const idx = new UniqueIndex();
    idx.insert('a', '1');
    idx.clear();
    expect(idx.size()).toBe(0);
  });
});

describe('IndexManager', () => {
  it('should create and drop indexes', () => {
    const mgr = new IndexManager();
    mgr.create({ name: 'idx1', field: 'age', type: 'btree' });
    expect(mgr.has('idx1')).toBe(true);
    mgr.drop('idx1');
    expect(mgr.has('idx1')).toBe(false);
  });

  it('should reject duplicate names', () => {
    const mgr = new IndexManager();
    mgr.create({ name: 'idx1', field: 'age', type: 'btree' });
    expect(() => mgr.create({ name: 'idx1', field: 'name', type: 'hash' })).toThrow();
  });

  it('should return stats', () => {
    const mgr = new IndexManager();
    mgr.create({ name: 'idx1', field: 'age', type: 'btree' });
    mgr.create({ name: 'idx2', field: 'name', type: 'hash' });
    const stats = mgr.stats();
    expect(stats).toHaveLength(2);
  });

  it('should clear all', () => {
    const mgr = new IndexManager();
    mgr.create({ name: 'idx1', field: 'age', type: 'btree' });
    mgr.create({ name: 'idx2', field: 'name', type: 'hash' });
    mgr.clear();
    expect(mgr.stats()).toHaveLength(0);
  });
});
