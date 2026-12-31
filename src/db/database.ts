import type { Database, RawConnection, SqlExecutor, SqlValue } from './types';

/**
 * Wraps a raw connection with a FIFO queue so statements never interleave with an open
 * transaction. expo-sqlite's own `withTransactionAsync` does not guarantee that, and its
 * exclusive variant uses a second connection where foreign keys are not enforced.
 */
export function createDatabase(raw: RawConnection): Database {
  let tail: Promise<unknown> = Promise.resolve();

  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = tail.then(task);
    tail = result.catch(() => undefined);
    return result;
  }

  const direct: SqlExecutor = {
    exec: (sql) => raw.exec(sql),
    run: (sql, params = []) => raw.run(sql, params),
    all: <T>(sql: string, params: SqlValue[] = []) => raw.all<T>(sql, params),
    first: async <T>(sql: string, params: SqlValue[] = []) =>
      (await raw.all<T>(sql, params))[0] ?? null,
  };

  return {
    exec: (sql) => enqueue(() => direct.exec(sql)),
    run: (sql, params) => enqueue(() => direct.run(sql, params)),
    all: <T>(sql: string, params?: SqlValue[]) => enqueue(() => direct.all<T>(sql, params)),
    first: <T>(sql: string, params?: SqlValue[]) => enqueue(() => direct.first<T>(sql, params)),
    transaction: (work) =>
      enqueue(async () => {
        await raw.exec('BEGIN IMMEDIATE');
        try {
          const result = await work(direct);
          await raw.exec('COMMIT');
          return result;
        } catch (error) {
          await raw.exec('ROLLBACK').catch(() => undefined);
          throw error;
        }
      }),
    close: () => enqueue(() => raw.close()),
  };
}

/** Builds `(?, ?), (?, ?)` for multi-row inserts. */
export function placeholders(rows: number, columns: number): string {
  const row = `(${Array.from({ length: columns }, () => '?').join(', ')})`;
  return Array.from({ length: rows }, () => row).join(', ');
}

/** Inserts many rows in chunks, staying far below SQLite's bound-parameter limit. */
export async function insertMany(
  db: SqlExecutor,
  table: string,
  columns: readonly string[],
  rows: readonly SqlValue[][],
  conflictClause = '',
): Promise<void> {
  const chunkSize = Math.max(1, Math.floor(500 / columns.length));
  for (let start = 0; start < rows.length; start += chunkSize) {
    const chunk = rows.slice(start, start + chunkSize);
    await db.run(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${placeholders(chunk.length, columns.length)} ${conflictClause}`,
      chunk.flat(),
    );
  }
}
