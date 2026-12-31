import { Platform } from 'react-native';

import { createDatabase } from './database';
import { openExpoConnection } from './expoConnection';
import { migrate } from './migrate';
import { migrations } from './migrations';
import type { Database } from './types';

/**
 * A new file name, not the prototype's `nourish.db`: the prototype stored JSON blobs in a
 * different shape, and its file is left untouched rather than overwritten.
 */
const DATABASE_FILE = 'nourishbase.db';

let database: Database | null = null;
let opening: Promise<Database> | null = null;

async function open(): Promise<Database> {
  const db = createDatabase(await openExpoConnection(DATABASE_FILE));
  // Must be set per connection, before any transaction.
  await db.exec('PRAGMA foreign_keys = ON');
  // Write-ahead logging keeps reads responsive during writes. Not applicable to web's VFS.
  if (Platform.OS !== 'web') await db.exec('PRAGMA journal_mode = WAL');
  await migrate(db, migrations);
  return db;
}

/** Opens and migrates the app database once; later calls reuse it. */
export function openAppDatabase(): Promise<Database> {
  if (database) return Promise.resolve(database);
  opening ??= open().then(
    (db) => {
      database = db;
      return db;
    },
    (error: unknown) => {
      opening = null;
      throw error;
    },
  );
  return opening;
}

/** The open database. Only valid after the app has finished starting (see bootstrap). */
export function getDb(): Database {
  if (!database) throw new Error('The database is not open yet.');
  return database;
}
