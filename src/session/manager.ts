import type { Key, JsonValue, JsonObject, Filter, SortSpec, ProjectionSpec, QueryResult } from '../core/types';
import { IdentityMap } from './identity-map';
import { TransactionManager, type TransactionOptions } from './transaction';
import { executeQuery } from '../query/executor';

export interface SessionOptions {
  readOnly?: boolean;
  autoCommit?: boolean;
}

export class Session {
  private identityMap = new IdentityMap();
  private txManager: TransactionManager;
  private opts: SessionOptions;

  constructor(txManager: TransactionManager, opts: SessionOptions = {}) {
    this.txManager = txManager;
    this.opts = opts;
  }

  get<T = JsonValue>(key: Key): T | undefined {
    return this.identityMap.get(key) as T | undefined;
  }

  set(key: Key, value: JsonValue): void {
    if (this.opts.readOnly) throw new Error('Read-only session');
    this.identityMap.set(key, value as JsonObject);
    if (this.opts.autoCommit) this.flush();
  }

  delete(key: Key): void {
    if (this.opts.readOnly) throw new Error('Read-only session');
    this.identityMap.delete(key);
    if (this.opts.autoCommit) this.flush();
  }

  has(key: Key): boolean {
    return this.identityMap.has(key);
  }

  isDirty(key: Key): boolean {
    return this.identityMap.isDirty(key);
  }

  dirtyKeys(): Key[] {
    return this.identityMap.dirtyKeys();
  }

  rollback(): void {
    this.identityMap.rollbackAll();
  }

  flush(): void {
    for (const key of this.identityMap.dirtyKeys()) {
      if (this.identityMap.isDeleted(key)) {
        this.txManager.getPendingOps().push({ table: 'default', op: 'delete', key });
      } else {
        const value = this.identityMap.getCurrent(key);
        if (value) {
          this.txManager.getPendingOps().push({ table: 'default', op: 'set', key, value });
        }
      }
      this.identityMap.clearDirty(key);
    }
  }

  query(data: Map<Key, JsonValue>, opts: { filter?: Filter; sort?: SortSpec[]; projection?: ProjectionSpec; limit?: number; offset?: number } = {}): QueryResult<JsonObject> {
    return executeQuery({ data }, opts);
  }

  getTrackedKeys(): Key[] {
    return this.identityMap.keys();
  }
}

export class ReadOnlyView {
  private tableName: string;

  constructor(tableName: string) {
    this.tableName = tableName;
  }

  get<T = JsonValue>(key: Key, data: Map<Key, JsonValue>): T | undefined {
    return data.get(key) as T | undefined;
  }

  query(data: Map<Key, JsonValue>, opts: { filter?: Filter; sort?: SortSpec[]; projection?: ProjectionSpec; limit?: number; offset?: number } = {}): QueryResult<JsonObject> {
    return executeQuery({ data }, opts);
  }
}
