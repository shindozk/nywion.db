import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { MemoryAdapter } from '../../src/storage/adapters/memory';

describe('MemoryAdapter', () => {
  let adapter: MemoryAdapter;

  beforeEach(async () => {
    adapter = new MemoryAdapter();
    await adapter.init();
  });

  afterEach(async () => { await adapter.close(); });

  it('should have correct kind', () => {
    expect(adapter.kind).toBe('memory');
  });

  it('should ensure and list tables', async () => {
    await adapter.ensureTable('users');
    await adapter.ensureTable('posts');
    const tables = await adapter.listTables();
    expect(tables).toContain('users');
    expect(tables).toContain('posts');
  });

  it('should drop tables', async () => {
    await adapter.ensureTable('users');
    await adapter.dropTable('users');
    const tables = await adapter.listTables();
    expect(tables).not.toContain('users');
  });

  it('should set and get values', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'u1', { name: 'Alice' });
    const val = await adapter.get('users', 'u1');
    expect(val).toEqual({ name: 'Alice' });
  });

  it('should return undefined for missing keys', async () => {
    const val = await adapter.get('users', 'missing');
    expect(val).toBeUndefined();
  });

  it('should check has', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'u1', 'hello');
    expect(await adapter.has('users', 'u1')).toBe(true);
    expect(await adapter.has('users', 'x')).toBe(false);
  });

  it('should delete keys', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'u1', 'hello');
    const deleted = await adapter.delete('users', 'u1');
    expect(deleted).toBe(true);
    expect(await adapter.has('users', 'u1')).toBe(false);
  });

  it('should return false when deleting missing', async () => {
    const deleted = await adapter.delete('users', 'x');
    expect(deleted).toBe(false);
  });

  it('should list keys', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'a', 1);
    await adapter.set('users', 'b', 2);
    const keys = await adapter.keys('users');
    expect(keys.sort()).toEqual(['a', 'b']);
  });

  it('should list entries', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'a', 1);
    await adapter.set('users', 'b', 2);
    const entries = await adapter.entries('users');
    expect(entries).toHaveLength(2);
  });

  it('should return all', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'a', 1);
    await adapter.set('users', 'b', 2);
    const all = await adapter.all('users');
    expect(all).toEqual({ a: 1, b: 2 });
  });

  it('should return size', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'a', 1);
    expect(await adapter.size('users')).toBe(1);
  });

  it('should clear table', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'a', 1);
    await adapter.set('users', 'b', 2);
    await adapter.clear('users');
    expect(await adapter.size('users')).toBe(0);
  });

  it('should compute checksum', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'a', 1);
    const cs1 = await adapter.checksum('users');
    await adapter.set('users', 'a', 2);
    const cs2 = await adapter.checksum('users');
    expect(cs1).not.toBe(cs2);
  });
});
