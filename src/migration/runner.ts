import type { JsonObject } from '../core/types';
import { MigrationError } from '../core/errors';

export interface Migration {
  version: number;
  name: string;
  up: (ctx: MigrationContext) => Promise<void>;
  down?: (ctx: MigrationContext) => Promise<void>;
}

export interface MigrationContext {
  renameTable: (from: string, to: string) => Promise<void>;
  dropTable: (name: string) => Promise<void>;
  addField: (table: string, field: string, defaultValue: unknown) => Promise<void>;
  removeField: (table: string, field: string) => Promise<void>;
  migrateData: (table: string, transform: (record: JsonObject) => JsonObject) => Promise<void>;
}

export interface MigrationState {
  version: number;
  applied: Array<{ version: number; name: string; appliedAt: number }>;
}

export class MigrationRunner {
  private migrations: Migration[] = [];
  private state: MigrationState = { version: 0, applied: [] };

  register(...migrations: Migration[]): void {
    this.migrations.push(...migrations);
    this.migrations.sort((a, b) => a.version - b.version);
  }

  setState(state: MigrationState): void {
    this.state = state;
  }

  getState(): MigrationState {
    return { ...this.state, applied: [...this.state.applied] };
  }

  async up(targetVersion?: number, ctx?: MigrationContext): Promise<number> {
    const target = targetVersion ?? (this.migrations.length > 0 ? this.migrations[this.migrations.length - 1]!.version : 0);
    let migrated = 0;

    for (const migration of this.migrations) {
      if (migration.version <= this.state.version) continue;
      if (targetVersion !== undefined && migration.version > target) break;

      try {
        const migrationCtx = ctx ?? {
          renameTable: async () => {},
          dropTable: async () => {},
          addField: async () => {},
          removeField: async () => {},
          migrateData: async () => {},
        };
        await migration.up(migrationCtx);
        this.state.version = migration.version;
        this.state.applied.push({
          version: migration.version,
          name: migration.name,
          appliedAt: Date.now(),
        });
        migrated++;
      } catch (err) {
        throw new MigrationError(migration.version, err);
      }
    }

    return migrated;
  }

  async down(version: number, ctx?: MigrationContext): Promise<number> {
    let rolledBack = 0;

    const toRollback = this.state.applied
      .filter((a) => a.version > version)
      .sort((a, b) => b.version - a.version);

    for (const applied of toRollback) {
      const migration = this.migrations.find((m) => m.version === applied.version);
      if (!migration?.down) continue;

      try {
        if (ctx) {
          await migration.down(ctx);
        }
        this.state.version = version;
        this.state.applied = this.state.applied.filter((a) => a.version !== applied.version);
        rolledBack++;
      } catch (err) {
        throw new MigrationError(applied.version, err);
      }
    }

    return rolledBack;
  }

  getPending(): Migration[] {
    return this.migrations.filter((m) => m.version > this.state.version);
  }

  getApplied(): Migration[] {
    return this.migrations.filter((m) => m.version <= this.state.version);
  }
}
