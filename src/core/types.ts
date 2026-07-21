// NywionDB - Core Types
// Foundational type definitions for the database system.

export type JsonPrimitive = null | boolean | number | string;
export type JsonObject = { [key: string]: JsonValue };
export type JsonArray = JsonValue[];
export type JsonValue = JsonPrimitive | JsonObject | JsonArray;

/** Primary key type */
export type Key = string;
/** Path within a JSON object */
export type Path = string;
/** Database namespace/table */
export type TableName = string;

/** Configuration options */
export interface DatabaseConfig {
  /** Database identifier for logging */
  name?: string;

  /** Storage settings */
  storage: {
    /** Storage engine: 'memory', 'file' or 'hybrid' */
    adapter: 'memory' | 'file' | 'hybrid';
    /** Base directory for file storage */
    path?: string;
    /** Pretty-print JSON files */
    pretty?: boolean;
    /** Enable Write-Ahead Logging */
    wal?: boolean;
    /** Auto-compact interval in ms */
    compactInterval?: number;
  };

  /** Cache configuration */
  cache: {
    /** Max items in cache */
    maxSize: number;
    /** Default TTL in ms */
    defaultTtl?: number;
    /** Cache eviction strategy: 'lru' or 'lfu' */
    strategy: 'lru' | 'lfu';
  };

  /** Security settings */
  security?: {
    encryption?: {
      enabled: boolean;
      /** AES-256 key in base64 */
      key?: string;
      /** Encryption algorithm ('aes-256-gcm' by default) */
      algorithm?: string;
    };
    compression?: {
      enabled: boolean;
      /** 'gzip', 'brotli', or 'deflate' */
      algorithm?: 'gzip' | 'brotli' | 'deflate';
    };
  };

  /** Transaction settings */
  transactions?: {
    /** Default transaction timeout in ms */
    timeout?: number;
    /** Default isolation level */
    isolation?: 'snapshot' | 'read-uncommitted' | 'read-committed';
  };

  /** Observability */
  observability?: {
    logging?: boolean;
    metrics?: boolean;
    /** Send performance metrics */
    telemetry?: boolean;
  };
}

/** Result type for operations */
export interface Result<T> {
  success: boolean;
  value?: T;
  error?: Error;
}

/** Storage adapter interface */
export interface StorageAdapter {
  readonly kind: 'memory' | 'file' | 'hybrid';
  
  /** Initialize storage */
  init(): Promise<void>;
  /** Cleanup resources */
  close(): Promise<void>;
  
  /** Ensure table existence */
  ensureTable(table: TableName): Promise<void>;
  /** List available tables */
  listTables(): Promise<TableName[]>;
  /** Remove table */
  dropTable(table: TableName): Promise<void>;
  
  /** Check if key exists */
  has(table: TableName, key: Key): Promise<boolean>;
  /** Get value by key */
  get(table: TableName, key: Key): Promise<JsonValue | undefined>;
  /** Store value */
  set(table: TableName, key: Key, value: JsonValue): Promise<void>;
  /** Remove value */
  delete(table: TableName, key: Key): Promise<boolean>;
  /** Clear all values in table */
  clear(table: TableName): Promise<void>;
  
  /** Get all keys in table */
  keys(table: TableName): Promise<Key[]>;
  /** Get all entries in table */
  entries(table: TableName): Promise<[Key, JsonValue][]>;
  /** Get all values as dictionary */
  all(table: TableName): Promise<Record<Key, JsonValue>>;
  
  /** Get total entries count */
  size(table: TableName): Promise<number>;
  /** Calculate checksum */
  checksum(table: TableName): Promise<string>;
  /** Create snapshot */
  snapshot?(name: string, tables: Record<TableName, Record<Key, JsonValue>>): Promise<void>;
  /** Restore from snapshot */
  restore?(name: string): Promise<Record<TableName, Record<Key, JsonValue>>>;
}

/** Query filter types */
export type FilterOperator =
  | 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' // Comparison
  | 'in' | 'nin' | 'contains' | 'regex' // Set operations
  | 'exists' // Existence
  | 'type' // Type checking
  | 'all' | 'size'; // Array operations

export interface FilterCondition {
  field: Path;
  op: FilterOperator;
  value: unknown;
}

export type Filter =
  | FilterCondition
  | { $and: Filter[]; $or?: never; $not?: never }
  | { $or: Filter[]; $and?: never; $not?: never }
  | { $not: Filter; $and?: never; $or?: never }
  | ((record: JsonObject) => boolean);

/** Query sorting */
export type SortDirection = 'asc' | 'desc' | 1 | -1;

export interface SortSpec {
  field: Path;
  direction?: SortDirection;
}

/** Projection specification */
export interface ProjectionSpec {
  include?: Path[];
  exclude?: Path[];
}

/** Query execution options */
export interface QueryOptions {
  filter?: Filter;
  sort?: SortSpec[];
  projection?: ProjectionSpec;
  limit?: number;
  offset?: number;
}

/** Query execution result */
export interface QueryResult<T> {
  data: T[];
  count: number;
  total: number;
  limit: number | null;
  offset: number;
}