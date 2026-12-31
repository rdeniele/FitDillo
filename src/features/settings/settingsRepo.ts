import type { SqlExecutor } from '@/db/types';

/** Small key-value preferences that do not deserve their own table. */
export async function getSetting(db: SqlExecutor, key: string): Promise<string | null> {
  const row = await db.first<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', [
    key,
  ]);
  return row?.value ?? null;
}

export async function setSetting(db: SqlExecutor, key: string, value: string): Promise<void> {
  await db.run(
    `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, value, Date.now()],
  );
}

export async function getAllSettings(db: SqlExecutor): Promise<Record<string, string>> {
  const rows = await db.all<{ key: string; value: string }>('SELECT key, value FROM app_settings');
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export const SETTING_KEYS = {
  starterExercisesVersion: 'seed.starter_exercises.version',
  defaultRestSeconds: 'workout.default_rest_seconds',
  module: (id: string) => `module.${id}`,
} as const;
