import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { BaseStorageAdapter } from '../interface';
import type { Key, JsonValue, TableName } from '../../core/types';
import { MemoryAdapter } from './memory';

export interface HybridAdapterOptions {
  root: string;
  pretty?: boolean;
  cacheSize?: number;
}

export class HybridAdapter extends BaseStorageAdapter {
  readonly kind = 'hybrid' as const;
  private root: string;
  private pretty: boolean;
  private memory: MemoryAdapter;
  private cacheMax: number;
  private accessOrder: string[] = [];
  private _ready = false;

  constructor(opts: HybridAdapterOptions) {
    super();
    this.root = opts.root;
    this.pretty = opts.pretty ?? true;
    this.memory = new MemoryAdapter();
    this.cacheMax = opts.cacheSize ?? 1000;
  }

  private tableDir(name: TableName): string { return path.join(this.root, name); }
  private filePath(table: TableName, key: Key): string {
    return path.join(this.tableDir(table), `${key.replace(/[/\\]/g, '_').replace(/\.\./g, '_')}.json`);
  }

  async init(): Promise<void> {
    await fs.mkdir(this.root, { recursive: true });
    await this.memory.init();
    this._ready = true;
    const tables = await this.listTables();
    for (const table of tables) {
      const entries = await this.entries(table);
      for (const [key, value] of entries) {
        await this.memory.set(table, key, value);
        this.touch(table + ':' + key);
      }
    }
  }

  async close(): Promise<void> {
    await this.memory.close();
    this._ready = false;
  }

  async ensureTable(name: TableName): Promise<void> {
    await fs.mkdir(this.tableDir(name), { recursive: true });
  }

  async listTables(): Promise<TableName[]> {
    try {
      const entries = await fs.readdir(this.root, { withFileTypes: true });
      return entries.filter((e) => e.isDirectory()).map((e) => e.name);
    } catch { return []; }
  }

  async dropTable(name: TableName): Promise<void> {
    await fs.rm(this.tableDir(name), { recursive: true, force: true });
  }

  async has(table: TableName, key: Key): Promise<boolean> {
    if (await this.memory.has(table, key)) return true;
    try { await fs.access(this.filePath(table, key)); return true; } catch { return false; }
  }

  async get(table: TableName, key: Key): Promise<JsonValue | undefined> {
    const ck = table + ':' + key;
    const cached = await this.memory.get(table, key);
    if (cached !== undefined) { this.touch(ck); return cached; }
    try {
      const raw = await fs.readFile(this.filePath(table, key), 'utf-8');
      const value = JSON.parse(raw) as JsonValue;
      await this.memory.set(table, key, value);
      this.touch(ck);
      return value;
    } catch { return undefined; }
  }

  async set(table: TableName, key: Key, value: JsonValue): Promise<void> {
    await this.memory.set(table, key, value);
    const fp = this.filePath(table, key);
    await fs.mkdir(path.dirname(fp), { recursive: true });
    await fs.writeFile(fp, JSON.stringify(value, null, this.pretty ? 2 : undefined), 'utf-8');
    this.touch(table + ':' + key);
  }

  async delete(table: TableName, key: Key): Promise<boolean> {
    await this.memory.delete(table, key);
    try { await fs.unlink(this.filePath(table, key)); } catch {}
    const idx = this.accessOrder.indexOf(table + ':' + key);
    if (idx !== -1) this.accessOrder.splice(idx, 1);
    return true;
  }

  async entries(table: TableName): Promise<[Key, JsonValue][]> {
    const memoryEntries = await this.memory.entries(table);
    const memoryMap = new Map(memoryEntries);
    const dir = this.tableDir(table);
    try {
      const files = await fs.readdir(dir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const key = file.slice(0, -5);
        if (!memoryMap.has(key)) {
          const raw = await fs.readFile(path.join(dir, file), 'utf-8');
          const value = JSON.parse(raw) as JsonValue;
          memoryMap.set(key, value);
          await this.memory.set(table, key, value);
          this.touch(table + ':' + key);
        }
      }
    } catch {}
    return [...memoryMap.entries()];
  }

  async clear(table: TableName): Promise<void> {
    await this.memory.clear(table);
    await fs.rm(this.tableDir(table), { recursive: true, force: true });
    await fs.mkdir(this.tableDir(table), { recursive: true });
  }

  private touch(compositeKey: string): void {
    const idx = this.accessOrder.indexOf(compositeKey);
    if (idx !== -1) this.accessOrder.splice(idx, 1);
    this.accessOrder.push(compositeKey);
    if (this.accessOrder.length > this.cacheMax) {
      const evicted = this.accessOrder.shift()!;
      const [table, ...keyParts] = evicted.split(':');
      this.memory.delete(table!, keyParts.join(':'));
    }
  }
}
