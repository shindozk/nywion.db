import type { Key, JsonValue, JsonObject, TableName, StorageAdapter } from '../core/types';
import { StorageError } from '../core/errors';

export abstract class BaseStorageAdapter implements StorageAdapter {
  abstract readonly kind: 'memory' | 'file' | 'hybrid';

  abstract init(): Promise<void>;
  abstract close(): Promise<void>;
  abstract ensureTable(name: TableName): Promise<void>;
  abstract listTables(): Promise<TableName[]>;
  abstract dropTable(name: TableName): Promise<void>;
  abstract has(table: TableName, key: Key): Promise<boolean>;
  abstract get(table: TableName, key: Key): Promise<JsonValue | undefined>;
  abstract set(table: TableName, key: Key, value: JsonValue): Promise<void>;
  abstract delete(table: TableName, key: Key): Promise<boolean>;
  abstract entries(table: TableName): Promise<[Key, JsonValue][]>;

  async keys(table: TableName): Promise<Key[]> {
    return (await this.entries(table)).map(([k]) => k);
  }

  async all(table: TableName): Promise<Record<Key, JsonValue>> {
    const entries = await this.entries(table);
    const result: Record<Key, JsonValue> = {};
    for (const [k, v] of entries) result[k] = v;
    return result;
  }

  async size(table: TableName): Promise<number> {
    return (await this.keys(table)).length;
  }

  async clear(table: TableName): Promise<void> {
    for (const key of await this.keys(table)) {
      await this.delete(table, key);
    }
  }

  async checksum(table: TableName): Promise<string> {
    const entries = await this.entries(table);
    let hash = 5381;
    for (const [k, v] of entries) {
      const str = k + JSON.stringify(v);
      for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) + hash + str.charCodeAt(i)) | 0;
      }
    }
    return (hash >>> 0).toString(36);
  }

  protected assertReady(op: string): void {
    if (!(this as unknown as { _ready: boolean })._ready) {
      throw new StorageError(op, 'Adapter not initialized');
    }
  }
}
