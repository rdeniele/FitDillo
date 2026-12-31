import type { Migration } from '../migrate';
export const foodLibrary: Migration = {
  version: 7,
  name: 'food_library',
  sql: `CREATE TABLE food_library(
id TEXT PRIMARY KEY NOT NULL,
barcode TEXT UNIQUE,
snapshot TEXT NOT NULL
);`,
};
