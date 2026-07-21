import { BaseStorageAdapter } from '../interface';
import type { Key, JsonValue, TableName } from '../../core/types';

interface TableData {
  [key: Key]: JsonValue;
}

export class MemoryAdapter extends BaseStorageAdapter {
  readonly kind = 'memory' as const;
  private tables = new Map<TableName, TableData>();
  private _ready = false;

  async init(): Promise<void> {
    this._ready = true;
  }

  async close(): Promise<void> {
    this.tables.clear();
    this._ready = false;
  }

  async ensureTable(name: TableName): Promise<void> {
    if (!this.tables.has(name)) this.tables.set(name, {});
  }

  async listTables(): Promise<TableName[]> {
    return [...this.tables.keys()];
  }

  async dropTable(name: TableName): Promise<void> {
    this.tables.delete(name);
  }

  async has(table: TableName, key: Key): Promise<boolean> {
    const t = this.tables.get(table);
    return t !== undefined && key in t;
  }

  async get(table: TableName, key: Key): Promise<JsonValue | undefined> {
    return this.tables.get(table)?.[key];
  }

  async set(table: TableName, key: Key, value: JsonValue): Promise<void> {
    let t = this.tables.get(table);
    if (!t) {
      t = {};
      this.tables.set(table, t);
    }
    t[key] = value;
  }

  async delete(table: TableName, key: Key): Promise<boolean> {
    const t = this.tables.get(table);
    if (!t || !(key in t)) return false;
    delete t[key];
    return true;
  }

  async entries(table: TableName): Promise<[Key, JsonValue][]> {
    const t = this.tables.get(table);
    return t ? Object.entries(t) : [];
  }
}
