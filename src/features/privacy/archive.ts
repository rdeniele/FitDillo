import type { Database, SqlValue } from '@/db/types';
import { getSchemaVersion } from '@/db/migrate';
import { z } from 'zod';

const tables = [
  'app_settings',
  'equipment',
  'environments',
  'environment_equipment',
  'available_weights',
  'profile',
  'profile_goals',
  'exercises',
  'exercise_aliases',
  'exercise_muscles',
  'exercise_equipment',
  'routines',
  'routine_exercises',
  'routine_sets',
  'workout_plans',
  'workouts',
  'workout_exercises',
  'workout_sets',
  'workout_muscles',
  'personal_records',
  'food_log',
  'food_library',
  'daily_events',
  'challenges',
  'milestones',
  'checkins',
];
const archive = z.object({
  format: z.literal('NourishBase-1'),
  version: z.number(),
  records: z.record(
    z.string(),
    z.array(z.record(z.string(), z.union([z.string(), z.number(), z.null()]))),
  ),
});
type Records = z.infer<typeof archive>['records'];

export function snapshot(db: Database, photos = false) {
  return db.transaction(async (tx) => {
    const records: Records = {};
    for (const table of tables) {
      const fields =
        table === 'checkins' && !photos ? 'day,weight,waist,hips,chest,NULL AS photo' : '*';
      records[table] = await tx.all<Record<string, SqlValue>>(
        'SELECT ' + fields + ' FROM ' + table,
      );
    }
    return JSON.stringify({
      format: 'NourishBase-1',
      version: (await tx.first<{ user_version: number }>('PRAGMA user_version'))?.user_version,
      records,
    });
  });
}

export async function replaceRecords(db: Database, backup?: string) {
  const data = backup === undefined ? null : archive.parse(JSON.parse(backup));
  const version = await getSchemaVersion(db);
  if (data && data.version !== version && !(version === 10 && data.version === 9))
    throw Error('Incompatible schema');
  await db.transaction(async (tx) => {
    const lock = await tx.first<{ value: string }>(
      "SELECT value FROM app_settings WHERE key='privacy.deviceLock'",
    );
    for (const table of [...tables].reverse()) await tx.run('DELETE FROM ' + table);
    if (!data) return;
    for (const table of tables) {
      const columns = (await tx.all<{ name: string }>('PRAGMA table_info(' + table + ')')).map(
        (c) => c.name,
      );
      const sql =
        'INSERT INTO ' +
        table +
        ' (' +
        columns.join(',') +
        ') VALUES (' +
        columns.map(() => '?').join(',') +
        ')';
      for (const row of data.records[table]!) {
        if (!columns.every((key) => Object.hasOwn(row, key))) throw Error('Incomplete record');
        if (table === 'daily_events') row.notification = null;
        if (
          table === 'app_settings' &&
          (row.key === 'workout.restAlerts' || row.key === 'privacy.deviceLock')
        )
          continue;
        await tx.run(
          sql,
          columns.map((key) => row[key]!),
        );
      }
    }
    if (lock?.value === 'on')
      await tx.run(
        "INSERT INTO app_settings(key,value,updated_at) VALUES('privacy.deviceLock','on',?)",
        [Date.now()],
      );
    if ((await tx.all('PRAGMA foreign_key_check')).length) throw Error('Broken reference');
  });
}
