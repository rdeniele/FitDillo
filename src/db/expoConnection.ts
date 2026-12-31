import { openDatabaseAsync } from 'expo-sqlite';

import type { RawConnection, SqlValue } from './types';

/** The only file that talks to expo-sqlite. Everything else goes through `Database`. */
export async function openExpoConnection(fileName: string): Promise<RawConnection> {
  const native = await openDatabaseAsync(fileName);
  return {
    exec: (sql) => native.execAsync(sql),
    run: async (sql, params) => {
      await native.runAsync(sql, params);
    },
    all: <T>(sql: string, params: SqlValue[]) => native.getAllAsync<T>(sql, params),
    close: () => native.closeAsync(),
  };
}
