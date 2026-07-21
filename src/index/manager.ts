import { BTreeIndex } from './btree';
import { HashIndex } from './hash';
import { UniqueIndex } from './unique';

export interface IndexDefinition {
  name: string;
  field: string;
  type: 'btree' | 'hash' | 'unique';
}

export interface IndexStats {
  name: string;
  field: string;
  type: string;
  size: number;
}

export class IndexManager {
  private indexes = new Map<string, { def: IndexDefinition; idx: BTreeIndex<Record<string, unknown>> | HashIndex | UniqueIndex }>();

  create(def: IndexDefinition): void {
    if (this.indexes.has(def.name)) {
      throw new Error(`Index "${def.name}" already exists`);
    }
    let idx: BTreeIndex<Record<string, unknown>> | HashIndex | UniqueIndex;
    switch (def.type) {
      case 'btree':
        idx = new BTreeIndex<Record<string, unknown>>({
          extractKey: (r) => (r[def.field] as number) ?? 0,
        });
        break;
      case 'hash':
        idx = new HashIndex();
        break;
      case 'unique':
        idx = new UniqueIndex();
        break;
    }
    this.indexes.set(def.name, { def, idx });
  }

  drop(name: string): boolean {
    return this.indexes.delete(name);
  }

  get(name: string): { def: IndexDefinition; idx: BTreeIndex<Record<string, unknown>> | HashIndex | UniqueIndex } | undefined {
    return this.indexes.get(name);
  }

  has(name: string): boolean {
    return this.indexes.has(name);
  }

  indexesForTable(_table: string): Array<{ def: IndexDefinition; idx: BTreeIndex<Record<string, unknown>> | HashIndex | UniqueIndex }> {
    return [...this.indexes.values()];
  }

  updateOnSet(table: string, key: string, value: Record<string, unknown>): void {
    for (const { def, idx } of this.indexes.values()) {
      if (def.type === 'unique') {
        const fieldVal = value[def.field];
        if (fieldVal !== undefined) {
          (idx as UniqueIndex).insert(def.field, String(fieldVal));
        }
      } else if (def.type === 'hash') {
        const fieldVal = value[def.field];
        if (fieldVal !== undefined) {
          (idx as HashIndex).insert(String(fieldVal), key);
        }
      } else if (def.type === 'btree') {
        (idx as BTreeIndex<Record<string, unknown>>).insert(value);
      }
    }
  }

  updateOnDelete(table: string, key: string, value: Record<string, unknown>): void {
    for (const { def, idx } of this.indexes.values()) {
      if (def.type === 'unique') {
        const fieldVal = value[def.field];
        if (fieldVal !== undefined) {
          (idx as UniqueIndex).remove(String(fieldVal));
        }
      } else if (def.type === 'hash') {
        const fieldVal = value[def.field];
        if (fieldVal !== undefined) {
          (idx as HashIndex).remove(String(fieldVal), key);
        }
      }
    }
  }

  stats(): IndexStats[] {
    return [...this.indexes.entries()].map(([name, { def, idx }]) => ({
      name,
      field: def.field,
      type: def.type,
      size: idx.size(),
    }));
  }

  clear(): void {
    this.indexes.clear();
  }
}
