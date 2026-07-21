import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import type { Key, JsonValue, TableName } from '../core/types';

export interface WalEntry {
  id: string;
  op: 'set' | 'delete';
  table: TableName;
  key: Key;
  value?: JsonValue;
  timestamp: number;
}

export type WalApplyFn = (entry: WalEntry) => Promise<void> | void;

export class WalManager {
  private dir: string;
  private buffer: WalEntry[] = [];
  private _id = 0;

  constructor(basePath: string) {
    this.dir = path.join(basePath, '.wal');
  }

  async init(): Promise<void> {
    await fs.mkdir(this.dir, { recursive: true });
  }

  async append(entry: Omit<WalEntry, 'id' | 'timestamp'>): Promise<void> {
    const full: WalEntry = {
      ...entry,
      id: String(++this._id),
      timestamp: Date.now(),
    };
    this.buffer.push(full);
    const line = JSON.stringify(full) + '\n';
    await fs.appendFile(path.join(this.dir, 'wal.log'), line, 'utf-8');
  }

  async flush(): Promise<WalEntry[]> {
    const entries = [...this.buffer];
    this.buffer = [];
    const walPath = path.join(this.dir, 'wal.log');
    try {
      await fs.writeFile(walPath, '', 'utf-8');
    } catch {}
    return entries;
  }

  async replay(applyFn?: WalApplyFn): Promise<WalEntry[]> {
    const walPath = path.join(this.dir, 'wal.log');
    const entries: WalEntry[] = [];
    try {
      const content = await fs.readFile(walPath, 'utf-8');
      for (const line of content.split('\n')) {
        if (!line.trim()) continue;
        const entry = JSON.parse(line) as WalEntry;
        entries.push(entry);
        this._id = Math.max(this._id, parseInt(entry.id) || 0);
        if (applyFn) {
          await applyFn(entry);
        }
      }
    } catch {}
    return entries;
  }

  async getEntries(): Promise<WalEntry[]> {
    return this.replay();
  }

  async close(): Promise<void> {
    this.buffer = [];
  }
}
