import type { Migration } from './runner';

export interface MigrationVersions {
  [version: number]: Migration;
}

export function createMigration(version: number, name: string, up: Migration['up'], down?: Migration['down']): Migration {
  return { version, name, up, down };
}

export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = pa[i] ?? 0;
    const nb = pb[i] ?? 0;
    if (na !== nb) return na - nb;
  }
  return 0;
}

export function latestVersion(migrations: Migration[]): Migration | undefined {
  if (migrations.length === 0) return undefined;
  return migrations.reduce((latest, m) => m.version > latest.version ? m : latest);
}
