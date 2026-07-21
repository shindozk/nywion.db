import type { Key, JsonValue, JsonObject } from '../core/types';
import { IdentityMap } from './identity-map';
import { Mutex } from '../util/async';
import { TransactionError, ConflictError } from '../core/errors';

export type IsolationLevel = 'snapshot' | 'read-uncommitted' | 'read-committed';

export interface TransactionOptions {
  isolation?: IsolationLevel;
  timeout?: number;
  readOnly?: boolean;
  label?: string;
}

export interface TransactionContext {
  id: string;
  readOnly: boolean;
  isolation: IsolationLevel;
  get<T = JsonValue>(key: Key, table?: string): Promise<T | undefined>;
  set(key: Key, value: JsonValue, table?: string): Promise<void>;
  delete(key: Key, table?: string): Promise<boolean>;
  has(key: Key, table?: string): Promise<boolean>;
  commit(): Promise<void>;
  rollback(): Promise<void>;
}

interface PendingOp {
  table: string;
  op: 'set' | 'delete';
  key: Key;
  value?: JsonValue;
}

export class TransactionManager {
  private mutex = new Mutex();
  private active: TransactionContext | null = null;
  private pendingOps: PendingOp[] = [];
  private store: { get: (key: Key, table?: string) => Promise<JsonValue | undefined>; set: (key: Key, value: JsonValue, table?: string) => Promise<void>; delete: (key: Key, table?: string) => Promise<boolean>; has: (key: Key, table?: string) => Promise<boolean> } | null = null;
  private stats = { total: 0, committed: 0, rolledBack: 0, durations: [] as number[] };

  get current(): TransactionContext | null { return this.active; }
  get isLocked(): boolean { return this.active !== null; }

  getPendingOps(): PendingOp[] { return [...this.pendingOps]; }
  clearPendingOps(): void { this.pendingOps = []; }

  async begin<T>(
    fn: (ctx: TransactionContext) => Promise<T>,
    opts: TransactionOptions = {},
    store?: { get: (key: Key, table?: string) => Promise<JsonValue | undefined>; set: (key: Key, value: JsonValue, table?: string) => Promise<void>; delete: (key: Key, table?: string) => Promise<boolean>; has: (key: Key, table?: string) => Promise<boolean> },
  ): Promise<T> {
    return this.mutex.runExclusive(async () => {
      if (this.active) {
        throw new TransactionError('begin', 'Another transaction is active');
      }

      this.store = store ?? null;
      const id = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const timeout = opts.timeout ?? 30_000;
      const startedAt = Date.now();
      let timer: ReturnType<typeof setTimeout> | null = null;

      const ctx: TransactionContext = {
        id,
        readOnly: opts.readOnly ?? false,
        isolation: opts.isolation ?? 'snapshot',
        get: async <V = JsonValue>(key: Key, table?: string) => {
          if (store) return store.get(key, table) as V | undefined;
          return undefined;
        },
        set: async (key: Key, value: JsonValue, table?: string) => {
          if (ctx.readOnly) throw new TransactionError('set', 'Read-only transaction');
          this.pendingOps.push({ table: table ?? 'default', op: 'set', key, value });
          if (store) await store.set(key, value, table);
        },
        delete: async (key: Key, table?: string) => {
          if (ctx.readOnly) throw new TransactionError('delete', 'Read-only transaction');
          this.pendingOps.push({ table: table ?? 'default', op: 'delete', key });
          if (store) return await store.delete(key, table);
          return true;
        },
        has: async (key: Key, table?: string) => {
          if (store) return store.has(key, table);
          return false;
        },
        commit: async () => {},
        rollback: async () => {},
      };

      this.active = ctx;
      this.stats.total++;

      if (timeout > 0) {
        timer = setTimeout(() => {
          this.rollbackSync();
          throw new TransactionError('timeout', `Transaction ${id} timed out`);
        }, timeout);
      }

      try {
        const result = await fn(ctx);
        await this.commitSync();
        this.stats.committed++;
        this.stats.durations.push(Date.now() - startedAt);
        return result;
      } catch (err) {
        await this.rollbackSync();
        this.stats.rolledBack++;
        throw err;
      } finally {
        if (timer) clearTimeout(timer);
        this.active = null;
        this.pendingOps = [];
        this.store = null;
      }
    });
  }

  private async commitSync(): Promise<void> {
    if (this.store) {
      for (const op of this.pendingOps) {
        if (op.op === 'set' && op.value !== undefined) {
          await this.store.set(op.key, op.value, op.table);
        } else if (op.op === 'delete') {
          await this.store.delete(op.key, op.table);
        }
      }
    }
    this.pendingOps = [];
  }

  private rollbackSync(): void {
    this.pendingOps = [];
  }

  getStats() {
    const avg = this.stats.durations.length > 0
      ? this.stats.durations.reduce((a, b) => a + b, 0) / this.stats.durations.length
      : 0;
    return {
      active: this.isLocked ? 1 : 0,
      total: this.stats.total,
      committed: this.stats.committed,
      rolledBack: this.stats.rolledBack,
      averageDuration: avg,
    };
  }
}
