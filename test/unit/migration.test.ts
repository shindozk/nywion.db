import { describe, it, expect } from 'vitest';
import { MigrationRunner, type Migration, type MigrationContext } from '../../src/migration/runner';
import { createMigration, compareVersions, latestVersion } from '../../src/migration/versions';

describe('MigrationRunner', () => {
  it('should register and run migrations', async () => {
    const runner = new MigrationRunner();
    let migrated = false;
    runner.register(
      createMigration(1, 'init', async () => { migrated = true; }),
    );
    const count = await runner.up();
    expect(count).toBe(1);
    expect(migrated).toBe(true);
  });

  it('should track applied migrations', async () => {
    const runner = new MigrationRunner();
    runner.register(
      createMigration(1, 'v1', async () => {}),
      createMigration(2, 'v2', async () => {}),
    );
    await runner.up();
    expect(runner.getState().version).toBe(2);
    expect(runner.getApplied()).toHaveLength(2);
  });

  it('should only run pending migrations', async () => {
    const runner = new MigrationRunner();
    runner.register(
      createMigration(1, 'v1', async () => {}),
      createMigration(2, 'v2', async () => {}),
    );
    runner.setState({ version: 1, applied: [{ version: 1, name: 'v1', appliedAt: Date.now() }] });
    const count = await runner.up();
    expect(count).toBe(1);
  });

  it('should rollback', async () => {
    const runner = new MigrationRunner();
    runner.register(
      createMigration(1, 'v1', async () => {}),
      createMigration(2, 'v2', async () => {}, async () => {}),
    );
    await runner.up();
    const rolledBack = await runner.down(0);
    expect(rolledBack).toBe(1);
    expect(runner.getState().version).toBe(0);
  });

  it('should get pending', async () => {
    const runner = new MigrationRunner();
    runner.register(
      createMigration(1, 'v1', async () => {}),
      createMigration(2, 'v2', async () => {}),
    );
    expect(runner.getPending()).toHaveLength(2);
    await runner.up();
    expect(runner.getPending()).toHaveLength(0);
  });

  it('should run to specific version', async () => {
    const runner = new MigrationRunner();
    runner.register(
      createMigration(1, 'v1', async () => {}),
      createMigration(2, 'v2', async () => {}),
      createMigration(3, 'v3', async () => {}),
    );
    await runner.up(2);
    expect(runner.getState().version).toBe(2);
  });

  it('should call context methods', async () => {
    const runner = new MigrationRunner();
    const ctx: MigrationContext = {
      renameTable: async () => {},
      dropTable: async () => {},
      addField: async () => {},
      removeField: async () => {},
      migrateData: async () => {},
    };
    let called = false;
    runner.register(
      createMigration(1, 'v1', async () => { called = true; }),
    );
    await runner.up(undefined, ctx);
    expect(called).toBe(true);
  });
});

describe('versions', () => {
  it('should compare versions', () => {
    expect(compareVersions('1.0.0', '1.0.1')).toBeLessThan(0);
    expect(compareVersions('1.0.1', '1.0.0')).toBeGreaterThan(0);
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
  });

  it('should find latest version', () => {
    const migrations = [
      createMigration(1, 'v1', async () => {}),
      createMigration(3, 'v3', async () => {}),
      createMigration(2, 'v2', async () => {}),
    ];
    expect(latestVersion(migrations)?.version).toBe(3);
  });

  it('should handle empty migrations', () => {
    expect(latestVersion([])).toBeUndefined();
  });
});
