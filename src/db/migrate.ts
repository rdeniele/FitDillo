import type { Database } from './types';

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

/** Thrown when the stored database was written by a newer app version than this one. */
export class DatabaseTooNewError extends Error {
  constructor(
    readonly found: number,
    readonly supported: number,
  ) {
    super(`Database schema version ${found} is newer than supported version ${supported}.`);
    this.name = 'DatabaseTooNewError';
  }
}

export async function getSchemaVersion(db: Database): Promise<number> {
  const row = await db.first<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/**
 * Applies pending migrations in order, each in its own transaction together with the
 * version bump, so a failed migration leaves the database at the previous version.
 * Returns the versions that were applied.
 */
export async function migrate(db: Database, migrations: readonly Migration[]): Promise<number[]> {
  migrations.forEach((migration, index) => {
    if (migration.version !== index + 1) {
      throw new Error(`Migration "${migration.name}" must have version ${index + 1}.`);
    }
  });

  const latest = migrations.length;
  const current = await getSchemaVersion(db);
  if (current > latest) throw new DatabaseTooNewError(current, latest);

  const applied: number[] = [];
  for (const migration of migrations.slice(current)) {
    await db.transaction(async (tx) => {
      await tx.exec(migration.sql);
      await tx.exec(`PRAGMA user_version = ${migration.version}`);
    });
    applied.push(migration.version);
  }
  return applied;
}
