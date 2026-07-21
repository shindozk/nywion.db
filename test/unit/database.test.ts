import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Database } from '../../src';

describe('Database', () => {
  let db: Database;

  beforeEach(async () => {
    db = new Database({
      storage: { adapter: 'memory' },
      cache: { maxSize: 100, strategy: 'lru' },
      security: { encryption: { enabled: false }, compression: { enabled: false } },
    });
    await db.init();
  });

  afterEach(async () => {
    await db.close();
  });

  it('should create and drop tables', async () => {
    await db.createTable('users');
    const tables = await db.listTables();
    expect(tables).toContain('users');

    await db.dropTable('users');
    const tablesAfter = await db.listTables();
    expect(tablesAfter).not.toContain('users');
  });

  it('should set and get values', async () => {
    await db.createTable('users');
    await db.set('user1', { name: 'Alice', age: 30 }, 'users');
    const user = await db.get('user1', 'users');
    expect(user).toEqual({ name: 'Alice', age: 30 });
  });

  it('should delete values', async () => {
    await db.createTable('users');
    await db.set('user1', { name: 'Alice' }, 'users');
    const deleted = await db.delete('user1', 'users');
    expect(deleted).toBe(true);
    const user = await db.get('user1', 'users');
    expect(user).toBeUndefined();
  });

  it('should return false when deleting non-existent key', async () => {
    await db.createTable('users');
    const deleted = await db.delete('nonexistent', 'users');
    expect(deleted).toBe(false);
  });

  it('should query with filters', async () => {
    await db.createTable('users');
    await db.set('u1', { name: 'Alice', age: 30 }, 'users');
    await db.set('u2', { name: 'Bob', age: 25 }, 'users');
    await db.set('u3', { name: 'Charlie', age: 35 }, 'users');

    const result = await db.query('users', { field: 'age', op: 'gt', value: 28 });
    expect(result.data.length).toBe(2);
    expect(result.data.map((r) => r.name)).toContain('Alice');
    expect(result.data.map((r) => r.name)).toContain('Charlie');
  });

  it('should handle transactions', async () => {
    await db.createTable('default');
    await db.set('counter', 0);

    await db.transaction(async (tx) => {
      const val = await tx.get<number>('counter');
      await tx.set('counter', (val ?? 0) + 1);
    });

    const val = await db.get<number>('counter');
    expect(val).toBe(1);
  });

  it('should track stats', () => {
    const stats = db.getStats();
    expect(stats).toHaveProperty('uptime');
    expect(stats).toHaveProperty('tables');
    expect(stats).toHaveProperty('totalKeys');
    expect(stats).toHaveProperty('cache');
  });

  it('should support read-only sessions', async () => {
    await db.createTable('users');
    await db.set('u1', { name: 'Alice' }, 'users');
    const session = db.createSession({ readOnly: true });
    expect(() => session.set('u2', { name: 'Bob' })).toThrow('Read-only session');
  });
});

describe('Database Bug Fixes', () => {
  it('should invalidate cache on delete (bug fix)', async () => {
    const db = new Database({ storage: { adapter: 'memory' } });
    await db.init();
    await db.createTable('users');

    await db.set('u1', { name: 'Alice' }, 'users');
    const v1 = await db.get('u1', 'users');
    expect(v1).toEqual({ name: 'Alice' });

    const deleted = await db.delete('u1', 'users');
    expect(deleted).toBe(true);

    const v2 = await db.get('u1', 'users');
    expect(v2).toBeUndefined();
    await db.close();
  });

  it('should accept QueryBuilder result in db.query() (bug fix)', async () => {
    const db = new Database({ storage: { adapter: 'memory' } });
    await db.init();
    await db.createTable('users');
    await db.set('u1', { name: 'Alice', age: 30 }, 'users');
    await db.set('u2', { name: 'Bob', age: 25 }, 'users');

    const q = db.buildQuery().where('age', 'gt', 26);
    const result = await db.query('users', q.build());
    expect(result.data.length).toBe(1);
    expect(result.data[0].name).toBe('Alice');
    await db.close();
  });

  it('should support transactions with named tables (bug fix)', async () => {
    const db = new Database({ storage: { adapter: 'memory' } });
    await db.init();
    await db.createTable('users');
    await db.createTable('orders');
    await db.set('u1', { name: 'Alice' }, 'users');

    await db.transaction(async (tx) => {
      const user = await tx.get('u1', 'users');
      expect(user).toEqual({ name: 'Alice' });
      await tx.set('o1', { item: 'book', user: 'u1' }, 'orders');
    });

    const order = await db.get('o1', 'orders');
    expect(order).toEqual({ item: 'book', user: 'u1' });
    await db.close();
  });

  it('should decrypt encrypted data from cache (bug fix)', async () => {
    const db = new Database({
      storage: { adapter: 'memory' },
      security: { encryption: { enabled: true, key: Buffer.alloc(32, 'k').toString('base64') } },
    });
    await db.init();
    await db.createTable('users');
    await db.set('u1', { name: 'Alice', secret: 'hidden' }, 'users');

    const v1 = await db.get('u1', 'users');
    expect(v1).toEqual({ name: 'Alice', secret: 'hidden' });

    const v2 = await db.get('u1', 'users');
    expect(v2).toEqual({ name: 'Alice', secret: 'hidden' });
    await db.close();
  });

  it('should encrypt strings on disk (bug fix)', async () => {
    const db = new Database({
      storage: { adapter: 'memory' },
      security: { encryption: { enabled: true, key: Buffer.alloc(32, 'k').toString('base64') } },
    });
    await db.init();
    await db.createTable('users');
    await db.set('u1', 'plain text string', 'users');

    const raw = await db.adapter.get('users', 'u1');
    expect(typeof raw).toBe('string');
    expect(raw).not.toBe('plain text string');

    const v = await db.get('u1', 'users');
    expect(v).toBe('plain text string');
    await db.close();
  });
});
