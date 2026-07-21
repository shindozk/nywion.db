import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { BaseStorageAdapter } from '../interface';
import type { Key, JsonValue, TableName } from '../../core/types';
import { StorageError } from '../../core/errors';

export interface FileAdapterOptions {
  root: string;
  pretty?: boolean;
}

export class FileAdapter extends BaseStorageAdapter {
  readonly kind = 'file' as const;
  private root: string;
  private pretty: boolean;
  private _ready = false;

  constructor(opts: FileAdapterOptions) {
    super();
    this.root = opts.root;
    this.pretty = opts.pretty ?? true;
  }

  async init(): Promise<void> {
    await fs.mkdir(this.root, { recursive: true });
    this._ready = true;
  }

  async close(): Promise<void> {
    this._ready = false;
  }

  private tableDir(name: TableName): string {
    return path.join(this.root, name);
  }

  private filePath(table: TableName, key: Key): string {
    const safe = key.replace(/[/\\]/g, '_').replace(/\.\./g, '_');
    return path.join(this.tableDir(table), `${safe}.json`);
  }

  async ensureTable(name: TableName): Promise<void> {
    await fs.mkdir(this.tableDir(name), { recursive: true });
  }

  async listTables(): Promise<TableName[]> {
    try {
      const entries = await fs.readdir(this.root, { withFileTypes: true });
      return entries.filter((e) => e.isDirectory()).map((e) => e.name);
    } catch {
      return [];
    }
  }

  async dropTable(name: TableName): Promise<void> {
    await fs.rm(this.tableDir(name), { recursive: true, force: true });
  }

  async has(table: TableName, key: Key): Promise<boolean> {
    try {
      await fs.access(this.filePath(table, key));
      return true;
    } catch {
      return false;
    }
  }

  async get(table: TableName, key: Key): Promise<JsonValue | undefined> {
    try {
      const raw = await fs.readFile(this.filePath(table, key), 'utf-8');
      return JSON.parse(raw) as JsonValue;
    } catch {
      return undefined;
    }
  }

  async set(table: TableName, key: Key, value: JsonValue): Promise<void> {
    const fp = this.filePath(table, key);
    await fs.mkdir(path.dirname(fp), { recursive: true });
    const data = JSON.stringify(value, null, this.pretty ? 2 : undefined);
    await fs.writeFile(fp, data, 'utf-8');
  }

  async delete(table: TableName, key: Key): Promise<boolean> {
    try {
      await fs.unlink(this.filePath(table, key));
      return true;
    } catch {
      return false;
    }
  }

  async entries(table: TableName): Promise<[Key, JsonValue][]> {
    const dir = this.tableDir(table);
    try {
      const files = await fs.readdir(dir);
      const result: [Key, JsonValue][] = [];
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const key = file.slice(0, -5);
        const raw = await fs.readFile(path.join(dir, file), 'utf-8');
        result.push([key, JSON.parse(raw) as JsonValue]);
      }
      return result;
    } catch {
      return [];
    }
  }

  async clear(table: TableName): Promise<void> {
    await fs.rm(this.tableDir(table), { recursive: true, force: true });
    await fs.mkdir(this.tableDir(table), { recursive: true });
  }
}
