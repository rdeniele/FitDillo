import type { Migration } from '../migrate';
// A check-in may consist of the day's logged activity alone.
export const statsCheckins: Migration = {
  version: 10,
  name: 'stats_checkins',
  sql: `
CREATE TABLE checkins_new (
 day TEXT PRIMARY KEY NOT NULL,
 weight REAL CHECK(weight>0), waist REAL CHECK(waist>0),
 hips REAL CHECK(hips>0), chest REAL CHECK(chest>0),
 photo TEXT CHECK(length(photo)<=900000)
) WITHOUT ROWID;
INSERT INTO checkins_new SELECT day,weight,waist,hips,chest,photo FROM checkins;
DROP TABLE checkins;
ALTER TABLE checkins_new RENAME TO checkins;
`,
};
