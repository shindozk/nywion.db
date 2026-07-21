import type { Key, JsonObject } from '../core/types';
import { deepClone } from '../util/object';

interface TrackedRecord {
  original: JsonObject;
  current: JsonObject;
  dirty: boolean;
  deleted: boolean;
  isNew: boolean;
}

export class IdentityMap {
  private store = new Map<Key, TrackedRecord>();

  get(key: Key): JsonObject | undefined {
    const entry = this.store.get(key);
    if (!entry || entry.deleted) return undefined;
    return deepClone(entry.current);
  }

  getCurrent(key: Key): JsonObject | undefined {
    return this.store.get(key)?.current;
  }

  set(key: Key, value: JsonObject): void {
    const existing = this.store.get(key);
    if (existing) {
      existing.current = { ...existing.current, ...value };
      existing.dirty = true;
    } else {
      this.store.set(key, {
        original: deepClone(value),
        current: deepClone(value),
        dirty: true,
        deleted: false,
        isNew: true,
      });
    }
  }

  delete(key: Key): void {
    const entry = this.store.get(key);
    if (entry) {
      entry.deleted = true;
      entry.dirty = true;
    } else {
      this.store.set(key, {
        original: {},
        current: {},
        dirty: true,
        deleted: true,
        isNew: true,
      });
    }
  }

  isDirty(key: Key): boolean {
    return this.store.get(key)?.dirty ?? false;
  }

  isDeleted(key: Key): boolean {
    return this.store.get(key)?.deleted ?? false;
  }

  has(key: Key): boolean {
    const entry = this.store.get(key);
    return entry !== undefined && !entry.deleted;
  }

  keys(): Key[] {
    return [...this.store.keys()];
  }

  dirtyKeys(): Key[] {
    return [...this.store.entries()].filter(([, v]) => v.dirty).map(([k]) => k);
  }

  clearDirty(key: Key): void {
    const entry = this.store.get(key);
    if (entry) {
      entry.original = deepClone(entry.current);
      entry.dirty = false;
      entry.isNew = false;
    }
  }

  rollback(key: Key): void {
    const entry = this.store.get(key);
    if (entry && entry.dirty) {
      if (entry.isNew) {
        this.store.delete(key);
      } else {
        entry.current = deepClone(entry.original);
        entry.dirty = false;
        entry.deleted = false;
      }
    }
  }

  rollbackAll(): void {
    for (const [key, entry] of this.store) {
      if (entry.dirty) {
        if (entry.isNew) {
          this.store.delete(key);
        } else if (!entry.deleted) {
          entry.current = deepClone(entry.original);
          entry.dirty = false;
          entry.deleted = false;
        } else if (entry.deleted) {
          this.store.delete(key);
        }
      }
    }
  }

  clear(): void {
    this.store.clear();
  }

  size(): number {
    return this.store.size;
  }
}
