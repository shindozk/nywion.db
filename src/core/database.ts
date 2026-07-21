import * as path from 'node:path';
import type { DatabaseConfig, Key, JsonValue, JsonObject, Filter, FilterCondition, SortSpec, ProjectionSpec, QueryResult, TableName, StorageAdapter } from './types';
import { mergeConfig } from './config';
import { DatabaseError, NotFoundError, ValidationError } from './errors';
import { MemoryAdapter } from '../storage/adapters/memory';
import { FileAdapter } from '../storage/adapters/file';
import { HybridAdapter } from '../storage/adapters/hybrid';
import { Cache } from '../cache';
import { Encryption } from '../security/encryption';
import { Compression } from '../security/compression';
import { AccessControl } from '../security/access';
import { Logger } from '../observability/logger';
import { Metrics } from '../observability/metrics';
import { Tracer } from '../observability/tracer';
import { Validator } from '../validation/validator';
import { MigrationRunner } from '../migration/runner';
import { TransactionManager, type TransactionContext } from '../session/transaction';
import { Session } from '../session/manager';
import { QueryBuilder } from '../query/builder';
import { executeQuery } from '../query/executor';
import { IndexManager } from '../index/manager';
import { SnapshotManager } from '../storage/snapshots';
import { WalManager } from '../storage/wal';
import { deepClone, getPath, setPath } from '../util/object';

export interface DatabaseEvents {
  onTableCreate?: (name: string) => void;
  onTableDrop?: (name: string) => void;
  onSet?: (table: string, key: Key, value: JsonValue) => void;
  onDelete?: (table: string, key: Key) => void;
}

export class Database {
  private config: DatabaseConfig;
  private adapter!: StorageAdapter;
  private cache: Cache<JsonValue>;
  private encryption: Encryption;
  private compression: Compression;
  private access: AccessControl;
  private logger: Logger;
  private metrics: Metrics;
  private tracer: Tracer;
  private validator: Validator;
  private migrations: MigrationRunner;
  private txManager: TransactionManager;
  private indexManager: IndexManager;
  private snapshotMgr: SnapshotManager | null = null;
  private wal: WalManager | null = null;
  private tables = new Map<TableName, Map<Key, JsonValue>>();
  private schemas = new Map<TableName, Record<string, unknown>>();
  private events: DatabaseEvents;
  private startedAt = Date.now();
  private _closed = false;

  constructor(config: Partial<DatabaseConfig> = {}, events: DatabaseEvents = {}) {
    this.config = mergeConfig(config);
    this.events = events;

    this.cache = new Cache<JsonValue>(this.config.cache);
    this.encryption = new Encryption(this.config.security?.encryption);
    this.compression = new Compression(this.config.security?.compression);
    this.access = new AccessControl();
    this.logger = new Logger({ enabled: this.config.observability?.logging ?? true });
    this.metrics = new Metrics();
    this.tracer = new Tracer();
    this.validator = new Validator();
    this.migrations = new MigrationRunner();
    this.txManager = new TransactionManager();
    this.indexManager = new IndexManager();
  }

  async init(): Promise<void> {
    this.tracer.start('db.init');
    try {
      switch (this.config.storage.adapter) {
        case 'memory':
          this.adapter = new MemoryAdapter();
          break;
        case 'file':
          this.adapter = new FileAdapter({
            root: path.join(this.config.storage.path ?? './data', '.nywion'),
            pretty: this.config.storage.pretty,
          });
          break;
        case 'hybrid':
        default:
          this.adapter = new HybridAdapter({
            root: path.join(this.config.storage.path ?? './data', '.nywion'),
            pretty: this.config.storage.pretty,
          });
          break;
      }

      await this.adapter.init();

      if (this.config.storage.wal && this.config.storage.adapter !== 'memory') {
        this.wal = new WalManager(this.config.storage.path ?? './data');
        await this.wal.init();
        await this.wal.replay((entry) => {
          if (!this.adapter) return;
          const tableData = this.tables.get(entry.table);
          if (entry.op === 'set') {
            if (entry.value !== undefined) {
              if (!tableData) this.tables.set(entry.table, new Map());
              this.tables.get(entry.table)!.set(entry.key, entry.value);
            }
          } else if (entry.op === 'delete') {
            tableData?.delete(entry.key);
          }
        });
      }

      if (this.config.storage.adapter !== 'memory') {
        this.snapshotMgr = new SnapshotManager(this.config.storage.path ?? './data');
        await this.snapshotMgr.init();
      }

      const tableNames = await this.adapter.listTables();
      for (const name of tableNames) {
        const entries = await this.adapter.entries(name);
        const map = new Map<Key, JsonValue>(entries);
        this.tables.set(name, map);
        for (const [k] of entries) {
          this.cache.set(`${name}:${k}`, map.get(k)!);
        }
      }

      this.logger.info('Database initialized', { adapter: this.config.storage.adapter, tables: tableNames.length });
    } finally {
      this.tracer.end(this.tracer.getSpans()[this.tracer.getSpans().length - 1]?.id ?? '');
    }
  }

  async close(): Promise<void> {
    if (this._closed) return;
    this._closed = true;
    if (this.wal) await this.wal.close();
    await this.adapter.close();
    this.cache.clear();
    this.logger.info('Database closed');
  }

  get closed(): boolean { return this._closed; }

  // --- Table management ---

  async createTable(name: TableName): Promise<void> {
    await this.adapter.ensureTable(name);
    if (!this.tables.has(name)) this.tables.set(name, new Map());
    this.events.onTableCreate?.(name);
    this.logger.info(`Table created: ${name}`);
  }

  async dropTable(name: TableName): Promise<void> {
    await this.adapter.dropTable(name);
    this.tables.delete(name);
    this.schemas.delete(name);
    this.cache.clear();
    this.events.onTableDrop?.(name);
    this.logger.info(`Table dropped: ${name}`);
  }

  async listTables(): Promise<TableName[]> {
    return [...this.tables.keys()];
  }

  // --- Schema ---

  setSchema(table: TableName, definition: Record<string, unknown>): void {
    this.schemas.set(table, definition);
    this.validator.register(table, definition as never);
  }

  getSchema(table: TableName): Record<string, unknown> | undefined {
    return this.schemas.get(table);
  }

  // --- CRUD ---

  async get<T = JsonValue>(key: Key, table: TableName = 'default'): Promise<T | undefined> {
    this.metrics.counter('db.get');

    const tableData = this.tables.get(table);
    if (!tableData || !tableData.has(key)) {
      this.cache.delete(`${table}:${key}`);
      return undefined;
    }

    const cacheKey = `${table}:${key}`;
    const cached = this.cache.get(cacheKey);
    if (cached !== undefined) {
      if (this.encryption.isEnabled && typeof cached === 'object' && cached !== null && '__encrypted' in (cached as Record<string, unknown>)) {
        return this.encryption.decryptObject(cached as Record<string, unknown>) as T;
      }
      if (this.encryption.isEnabled && typeof cached === 'string') {
        try {
          return this.encryption.decrypt(cached) as T;
        } catch {
          return cached as T;
        }
      }
      return cached as T;
    }

    let value = tableData.get(key);
    if (value === undefined) return undefined;

    if (this.encryption.isEnabled && typeof value === 'object' && value !== null && '__encrypted' in (value as Record<string, unknown>)) {
      const decrypted = this.encryption.decryptObject(value as Record<string, unknown>) as JsonValue;
      this.cache.set(cacheKey, value);
      return decrypted as T;
    }

    if (this.encryption.isEnabled && typeof value === 'string') {
      try {
        const decrypted = this.encryption.decrypt(value);
        this.cache.set(cacheKey, value);
        return decrypted as T;
      } catch {
        this.cache.set(cacheKey, value);
        return value as T;
      }
    }

    this.cache.set(cacheKey, value);
    return value as T;
  }

  async set(key: Key, value: JsonValue, table: TableName = 'default', ttl?: number): Promise<void> {
    this.metrics.counter('db.set');

    const schema = this.schemas.get(table);
    if (schema && typeof value === 'object' && value !== null) {
      this.validator.validateOrThrow(table, value as JsonObject);
    }

    let stored: JsonValue = value;
    if (this.compression.isEnabled && typeof value === 'object') {
      const compressed = this.compression.compress(JSON.stringify(value));
      stored = compressed.toString('base64');
    }

    if (this.encryption.isEnabled) {
      if (typeof stored === 'object' && stored !== null) {
        stored = this.encryption.encryptObject(stored as Record<string, unknown>) as JsonValue;
      } else if (typeof stored === 'string') {
        stored = this.encryption.encrypt(stored) as JsonValue;
      }
    }

    if (!this.tables.has(table)) this.tables.set(table, new Map());
    this.tables.get(table)!.set(key, stored);

    const cacheKey = `${table}:${key}`;
    this.cache.set(cacheKey, stored, ttl);

    await this.adapter.set(table, key, stored);

    if (typeof value === 'object' && value !== null) {
      this.indexManager.updateOnSet(table, key, value as Record<string, unknown>);
    }

    if (this.wal) {
      await this.wal.append({ op: 'set', table, key, value: stored });
    }

    this.events.onSet?.(table, key, value);
  }

  async delete(key: Key, table: TableName = 'default'): Promise<boolean> {
    this.metrics.counter('db.delete');
    const tableData = this.tables.get(table);
    if (!tableData || !tableData.has(key)) return false;

    const value = tableData.get(key);
    if (typeof value === 'object' && value !== null) {
      this.indexManager.updateOnDelete(table, key, value as Record<string, unknown>);
    }

    tableData.delete(key);
    this.cache.delete(`${table}:${key}`);

    const deleted = await this.adapter.delete(table, key);
    if (this.wal) {
      await this.wal.append({ op: 'delete', table, key });
    }

    this.events.onDelete?.(table, key);
    return deleted;
  }

  async has(key: Key, table: TableName = 'default'): Promise<boolean> {
    const tableData = this.tables.get(table);
    return tableData?.has(key) ?? false;
  }

  // --- Query ---

  async query<T = JsonObject>(
    table: TableName,
    filter?: Filter | { filters: FilterCondition[]; fnFilters: Array<(r: JsonObject) => boolean>; sorts?: SortSpec[]; limit?: number | null; offset?: number; projection?: ProjectionSpec | null },
    opts: { sort?: SortSpec[]; projection?: ProjectionSpec; limit?: number; offset?: number } = {},
  ): Promise<QueryResult<T>> {
    this.metrics.counter('db.query');
    const tableData = this.tables.get(table);
    if (!tableData) return { data: [], count: 0, total: 0, limit: null, offset: 0 };

    let resolvedFilter: Filter | undefined;
    let resolvedOpts = { ...opts };

    if (filter && typeof filter === 'object' && 'filters' in filter && 'fnFilters' in filter) {
      const qbResult = filter as { filters: FilterCondition[]; fnFilters: Array<(r: JsonObject) => boolean>; sorts?: SortSpec[]; limit?: number | null; offset?: number; projection?: ProjectionSpec | null };
      if (qbResult.filters.length === 1 && qbResult.fnFilters.length === 0) {
        resolvedFilter = qbResult.filters[0];
      } else if (qbResult.filters.length > 0 || qbResult.fnFilters.length > 0) {
        const allFilters: Filter[] = [...qbResult.filters];
        for (const fn of qbResult.fnFilters) {
          allFilters.push(fn as Filter);
        }
        resolvedFilter = allFilters.length === 1 ? allFilters[0] : { $and: allFilters };
      }
      if (qbResult.sorts) resolvedOpts.sort = qbResult.sorts;
      if (qbResult.limit !== undefined && qbResult.limit !== null) resolvedOpts.limit = qbResult.limit;
      if (qbResult.offset !== undefined) resolvedOpts.offset = qbResult.offset;
      if (qbResult.projection) resolvedOpts.projection = qbResult.projection;
    } else {
      resolvedFilter = filter as Filter | undefined;
    }

    const result = executeQuery({ data: tableData }, { filter: resolvedFilter, ...resolvedOpts });
    return result as QueryResult<T>;
  }

  buildQuery(): QueryBuilder {
    return new QueryBuilder();
  }

  // --- Indexes ---

  createIndex(def: { name: string; field: string; type: 'btree' | 'hash' | 'unique' }): void {
    this.indexManager.create(def);
  }

  dropIndex(name: string): boolean {
    return this.indexManager.drop(name);
  }

  getIndexStats() {
    return this.indexManager.stats();
  }

  // --- Sessions ---

  createSession(opts?: { readOnly?: boolean; autoCommit?: boolean }): Session {
    return new Session(this.txManager, opts);
  }

  // --- Transactions ---

  async transaction<T>(fn: (ctx: TransactionContext) => Promise<T>, opts?: { timeout?: number; readOnly?: boolean; label?: string }): Promise<T> {
    this.metrics.counter('db.transaction');
    return this.txManager.begin(fn, opts, {
      get: async (key: Key, table?: string) => this.get(key, (table ?? 'default') as TableName),
      set: async (key: Key, value: JsonValue, table?: string) => this.set(key, value, (table ?? 'default') as TableName),
      delete: async (key: Key, table?: string) => this.delete(key, (table ?? 'default') as TableName),
      has: async (key: Key, table?: string) => this.has(key, (table ?? 'default') as TableName),
    });
  }

  // --- Snapshots ---

  async createSnapshot(name?: string): Promise<string> {
    if (!this.snapshotMgr) throw new DatabaseError('NO_SNAPSHOT', 'Snapshots not configured');
    const snapName = name ?? `snap_${Date.now()}`;
    const data: Record<TableName, Record<Key, JsonValue>> = {};
    for (const [table, map] of this.tables) {
      data[table] = Object.fromEntries(map);
    }
    await this.snapshotMgr.save(snapName, data);
    this.logger.info(`Snapshot created: ${snapName}`);
    return snapName;
  }

  async restoreSnapshot(name: string): Promise<void> {
    if (!this.snapshotMgr) throw new DatabaseError('NO_SNAPSHOT', 'Snapshots not configured');
    const data = await this.snapshotMgr.load(name);
    if (!data) throw new NotFoundError(`Snapshot "${name}"`);
    this.tables.clear();
    for (const [table, entries] of Object.entries(data)) {
      this.tables.set(table, new Map(Object.entries(entries)));
      await this.adapter.ensureTable(table);
      for (const [k, v] of Object.entries(entries)) {
        await this.adapter.set(table, k, v);
      }
    }
    this.cache.clear();
    this.logger.info(`Snapshot restored: ${name}`);
  }

  // --- Migrations ---

  async runMigrations(): Promise<number> {
    const ctx = {
      renameTable: async (from: string, to: string) => {
        await this.adapter.ensureTable(to);
        const entries = await this.adapter.entries(from);
        for (const [k, v] of entries) await this.adapter.set(to, k, v);
        await this.adapter.dropTable(from);
      },
      dropTable: async (name: string) => this.dropTable(name),
      addField: async (table: string, field: string, defaultValue: unknown) => {
        const data = this.tables.get(table);
        if (data) {
          for (const [k, v] of data) {
            if (typeof v === 'object' && v !== null) {
              (v as Record<string, unknown>)[field] = defaultValue;
              await this.adapter.set(table, k, v);
            }
          }
        }
      },
      removeField: async (table: string, field: string) => {
        const data = this.tables.get(table);
        if (data) {
          for (const [k, v] of data) {
            if (typeof v === 'object' && v !== null) {
              delete (v as Record<string, unknown>)[field];
              await this.adapter.set(table, k, v);
            }
          }
        }
      },
      migrateData: async (table: string, transform: (r: JsonObject) => JsonObject) => {
        const data = this.tables.get(table);
        if (data) {
          for (const [k, v] of data) {
            const transformed = transform(v as JsonObject);
            data.set(k, transformed);
            await this.adapter.set(table, k, transformed);
          }
        }
      },
    };
    return this.migrations.up(undefined, ctx);
  }

  // --- Observability ---

  getStats() {
    let totalKeys = 0;
    for (const map of this.tables.values()) totalKeys += map.size;
    return {
      uptime: Date.now() - this.startedAt,
      tables: this.tables.size,
      totalKeys,
      cache: this.cache.size(),
      metrics: this.metrics.snapshot(),
      transactions: this.txManager.getStats(),
    };
  }

  getLogger(): Logger { return this.logger; }
  getMetrics(): Metrics { return this.metrics; }
  getTracer(): Tracer { return this.tracer; }
  getValidator(): Validator { return this.validator; }
  getMigrations(): MigrationRunner { return this.migrations; }
  getAccess(): AccessControl { return this.access; }
  getIndexManager(): IndexManager { return this.indexManager; }
}
