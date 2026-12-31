export type SqlValue = string | number | null;

/**
 * The smallest surface a SQLite binding has to provide. Implemented by expo-sqlite in the
 * app (`expoConnection.ts`) and by `node:sqlite` in tests (`tests/support/nodeConnection.ts`),
 * so repositories and migrations are exercised against real SQLite without a device.
 */
export interface RawConnection {
  exec(sql: string): Promise<void>;
  run(sql: string, params: SqlValue[]): Promise<void>;
  all<T>(sql: string, params: SqlValue[]): Promise<T[]>;
  close(): Promise<void>;
}

/** What repositories receive: either the database itself or an open transaction. */
export interface SqlExecutor {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<void>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  first<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
}

export interface Database extends SqlExecutor {
  /**
   * Runs `work` inside one SQL transaction. Use only the `tx` executor inside `work`:
   * calling the outer database from within would wait on the transaction it is part of.
   */
  transaction<T>(work: (tx: SqlExecutor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
