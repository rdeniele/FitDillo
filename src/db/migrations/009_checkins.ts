import type { Migration } from '../migrate';
export const checkins: Migration = {
  version: 9,
  name: 'checkins',
  sql: `CREATE TABLE checkins(
 day TEXT PRIMARY KEY NOT NULL,
 weight REAL CHECK(weight>0),
 waist REAL CHECK(waist>0),
 hips REAL CHECK(hips>0),
 chest REAL CHECK(chest>0),
 photo TEXT CHECK(length(photo)<=900000),
 CHECK(coalesce(weight,waist,hips,chest,photo) IS NOT NULL)
 ) WITHOUT ROWID;`,
};
