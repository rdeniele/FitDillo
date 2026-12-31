import type { Migration } from '../migrate';
export const schedules: Migration = {
  version: 8,
  name: 'schedules',
  sql: `
CREATE TABLE daily_events(id TEXT PRIMARY KEY NOT NULL,label TEXT NOT NULL,clock TEXT NOT NULL,notification TEXT);
CREATE TABLE challenges(id TEXT PRIMARY KEY NOT NULL,label TEXT NOT NULL,start_day TEXT NOT NULL,duration INTEGER NOT NULL CHECK(duration BETWEEN 1 AND 3650));
CREATE TABLE milestones(id TEXT PRIMARY KEY NOT NULL,challenge TEXT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,logged TEXT NOT NULL,note TEXT NOT NULL);
`,
};
