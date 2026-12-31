import { createDatabase } from '@/db/database';
import { migrate } from '@/db/migrate';
import { migrations } from '@/db/migrations';
import type { Database, RawConnection, SqlValue } from '@/db/types';

interface NodeStatement {
  run(...params: SqlValue[]): unknown;
  all(...params: SqlValue[]): unknown[];
}
interface NodeDatabase {
  exec(sql: string): void;
  prepare(sql: string): NodeStatement;
  close(): void;
}
interface NodeSqliteModule {
  DatabaseSync: new (path: string) => NodeDatabase;
}

/**
 * `node:sqlite` is a prefix-only builtin that Jest 29's module registry cannot `require`,
 * so it is fetched through `process.getBuiltinModule` (Node 22.3+).
 */
function loadNodeSqlite(): NodeSqliteModule {
  const getBuiltin = (process as unknown as { getBuiltinModule?: (id: string) => unknown })
    .getBuiltinModule;
  const sqlite = getBuiltin?.call(process, 'node:sqlite') as NodeSqliteModule | undefined;
  if (!sqlite) throw new Error('Database tests need Node 22.5 or newer (node:sqlite).');
  return sqlite;
}

function createNodeConnection(): RawConnection {
  const { DatabaseSync } = loadNodeSqlite();
  const native = new DatabaseSync(':memory:');
  return {
    exec: async (sql) => native.exec(sql),
    run: async (sql, params) => {
      native.prepare(sql).run(...params);
    },
    all: async <T>(sql: string, params: SqlValue[]) =>
      // node:sqlite returns null-prototype rows; copy them so `toEqual` compares cleanly.
      native
        .prepare(sql)
        .all(...params)
        .map((row) => ({ ...(row as object) })) as T[],
    close: async () => native.close(),
  };
}

/** An empty in-memory database with foreign keys on and no schema. */
export async function openEmptyDatabase(): Promise<Database> {
  const db = createDatabase(createNodeConnection());
  await db.exec('PRAGMA foreign_keys = ON');
  return db;
}

/** A fully migrated in-memory database, the same schema the app runs on. */
export async function openTestDatabase(): Promise<Database> {
  const db = await openEmptyDatabase();
  await migrate(db, migrations);
  return db;
}
