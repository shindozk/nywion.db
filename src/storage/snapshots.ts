import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import type { Key, JsonValue, TableName } from '../core/types';

export interface SnapshotMeta {
  name: string;
  createdAt: number;
  tables: TableName[];
  checksum: string;
}

export class SnapshotManager {
  private dir: string;
  private maxSnapshots: number;

  constructor(basePath: string, opts?: { maxSnapshots?: number }) {
    this.dir = path.join(basePath, '.snapshots');
    this.maxSnapshots = opts?.maxSnapshots ?? 5;
  }

  async init(): Promise<void> {
    await fs.mkdir(this.dir, { recursive: true });
  }

  async save(name: string, data: Record<TableName, Record<Key, JsonValue>>): Promise<SnapshotMeta> {
    const meta: SnapshotMeta = {
      name,
      createdAt: Date.now(),
      tables: Object.keys(data),
      checksum: this.checksum(data),
    };
    const snapDir = path.join(this.dir, name);
    await fs.mkdir(snapDir, { recursive: true });
    await fs.writeFile(path.join(snapDir, 'meta.json'), JSON.stringify(meta), 'utf-8');
    for (const [table, entries] of Object.entries(data)) {
      await fs.writeFile(path.join(snapDir, `${table}.json`), JSON.stringify(entries), 'utf-8');
    }
    await this.prune();
    return meta;
  }

  async load(name: string): Promise<Record<TableName, Record<Key, JsonValue>> | undefined> {
    const snapDir = path.join(this.dir, name);
    try {
      const files = await fs.readdir(snapDir);
      const result: Record<TableName, Record<Key, JsonValue>> = {};
      for (const file of files) {
        if (!file.endsWith('.json') || file === 'meta.json') continue;
        const table = file.slice(0, -5);
        const raw = await fs.readFile(path.join(snapDir, file), 'utf-8');
        result[table] = JSON.parse(raw);
      }
      return result;
    } catch {
      return undefined;
    }
  }

  async list(): Promise<SnapshotMeta[]> {
    try {
      const dirs = await fs.readdir(this.dir);
      const metas: SnapshotMeta[] = [];
      for (const dir of dirs) {
        try {
          const raw = await fs.readFile(path.join(this.dir, dir, 'meta.json'), 'utf-8');
          metas.push(JSON.parse(raw));
        } catch {}
      }
      return metas.sort((a, b) => b.createdAt - a.createdAt);
    } catch {
      return [];
    }
  }

  async deleteSnapshot(name: string): Promise<boolean> {
    try {
      await fs.rm(path.join(this.dir, name), { recursive: true, force: true });
      return true;
    } catch {
      return false;
    }
  }

  private async prune(): Promise<void> {
    const snaps = await this.list();
    if (snaps.length <= this.maxSnapshots) return;
    for (const snap of snaps.slice(this.maxSnapshots)) {
      await this.deleteSnapshot(snap.name);
    }
  }

  private checksum(data: Record<TableName, Record<Key, JsonValue>>): string {
    const str = JSON.stringify(data);
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) + hash + str.charCodeAt(i)) | 0;
    }
    return (hash >>> 0).toString(36);
  }
}
