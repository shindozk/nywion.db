import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { FileAdapter } from '../../src/storage/adapters/file';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

const TEST_DIR = '/tmp/nywion_test_file_adapter';

describe('FileAdapter', () => {
  let adapter: FileAdapter;

  beforeEach(async () => {
    adapter = new FileAdapter({ root: TEST_DIR });
    await adapter.init();
  });

  afterEach(async () => {
    await adapter.close();
    await fs.rm(TEST_DIR, { recursive: true, force: true });
  });

  it('should have correct kind', () => {
    expect(adapter.kind).toBe('file');
  });

  it('should ensure and list tables', async () => {
    await adapter.ensureTable('users');
    await adapter.ensureTable('posts');
    const tables = await adapter.listTables();
    expect(tables).toContain('users');
    expect(tables).toContain('posts');
  });

  it('should set and get values', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'u1', { name: 'Alice' });
    const val = await adapter.get('users', 'u1');
    expect(val).toEqual({ name: 'Alice' });
  });

  it('should persist to disk', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'u1', { name: 'Alice' });
    const raw = await fs.readFile(path.join(TEST_DIR, 'users', 'u1.json'), 'utf-8');
    expect(JSON.parse(raw)).toEqual({ name: 'Alice' });
  });

  it('should delete', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'u1', 'hello');
    const deleted = await adapter.delete('users', 'u1');
    expect(deleted).toBe(true);
    expect(await adapter.has('users', 'u1')).toBe(false);
  });

  it('should list entries', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'a', 1);
    await adapter.set('users', 'b', 2);
    const entries = await adapter.entries('users');
    expect(entries).toHaveLength(2);
  });

  it('should drop table', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'a', 1);
    await adapter.dropTable('users');
    const tables = await adapter.listTables();
    expect(tables).not.toContain('users');
  });

  it('should clear', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'a', 1);
    await adapter.clear('users');
    expect(await adapter.size('users')).toBe(0);
  });

  it('should compute checksum', async () => {
    await adapter.ensureTable('users');
    await adapter.set('users', 'a', 1);
    const cs = await adapter.checksum('users');
    expect(typeof cs).toBe('string');
  });

  it('should handle pretty print', async () => {
    const prettyAdapter = new FileAdapter({ root: TEST_DIR + '_pretty', pretty: true });
    await prettyAdapter.init();
    await prettyAdapter.ensureTable('users');
    await prettyAdapter.set('users', 'u1', { a: 1 });
    const raw = await fs.readFile(path.join(TEST_DIR + '_pretty', 'users', 'u1.json'), 'utf-8');
    expect(raw).toContain('\n');
    await prettyAdapter.close();
    await fs.rm(TEST_DIR + '_pretty', { recursive: true, force: true });
  });
});
