import { describe, it, expect } from 'vitest';
import { IdentityMap } from '../../src/session/identity-map';

describe('IdentityMap', () => {
  it('should set and get', () => {
    const map = new IdentityMap();
    map.set('k1', { name: 'Alice' });
    expect(map.get('k1')).toEqual({ name: 'Alice' });
  });

  it('should return deep clone', () => {
    const map = new IdentityMap();
    map.set('k1', { name: 'Alice' });
    const val = map.get('k1');
    (val as Record<string, unknown>).name = 'Bob';
    expect(map.get('k1')?.name).toBe('Alice');
  });

  it('should track dirty', () => {
    const map = new IdentityMap();
    map.set('k1', { name: 'Alice' });
    expect(map.isDirty('k1')).toBe(true);
  });

  it('should clear dirty', () => {
    const map = new IdentityMap();
    map.set('k1', { name: 'Alice' });
    map.clearDirty('k1');
    expect(map.isDirty('k1')).toBe(false);
  });

  it('should delete', () => {
    const map = new IdentityMap();
    map.set('k1', { name: 'Alice' });
    map.delete('k1');
    expect(map.get('k1')).toBeUndefined();
  });

  it('should rollback', () => {
    const map = new IdentityMap();
    map.set('k1', { name: 'Alice' });
    map.clearDirty('k1');
    map.set('k1', { name: 'Bob' });
    expect(map.isDirty('k1')).toBe(true);
    map.rollback('k1');
    expect(map.isDirty('k1')).toBe(false);
    expect(map.get('k1')?.name).toBe('Alice');
  });

  it('should rollback all', () => {
    const map = new IdentityMap();
    map.set('k1', { name: 'Alice' });
    map.clearDirty('k1');
    map.set('k1', { name: 'Bob' });
    map.set('k2', { name: 'Charlie' });
    map.rollbackAll();
    expect(map.get('k1')?.name).toBe('Alice');
    expect(map.has('k2')).toBe(false);
  });

  it('should return dirtyKeys', () => {
    const map = new IdentityMap();
    map.set('k1', { a: 1 });
    map.clearDirty('k1');
    map.set('k2', { b: 2 });
    expect(map.dirtyKeys()).toContain('k2');
    expect(map.dirtyKeys()).not.toContain('k1');
  });

  it('should return all keys', () => {
    const map = new IdentityMap();
    map.set('a', {});
    map.set('b', {});
    expect(map.keys()).toHaveLength(2);
  });

  it('should handle has', () => {
    const map = new IdentityMap();
    expect(map.has('x')).toBe(false);
    map.set('x', {});
    expect(map.has('x')).toBe(true);
    map.delete('x');
    expect(map.has('x')).toBe(false);
  });

  it('should clear', () => {
    const map = new IdentityMap();
    map.set('a', {});
    map.set('b', {});
    map.clear();
    expect(map.size()).toBe(0);
  });

  it('should return size', () => {
    const map = new IdentityMap();
    expect(map.size()).toBe(0);
    map.set('a', {});
    expect(map.size()).toBe(1);
  });
});
