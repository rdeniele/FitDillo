import type { ThemePreference } from '@/design/theme';
import { insertMany } from '@/db/database';
import type { Database, SqlExecutor } from '@/db/types';
import type { DistanceUnit, LengthUnit, WeightUnit } from '@/lib/units';

import { DEFAULT_PROFILE, GOALS, type GoalId, type Profile } from './types';

interface ProfileRow {
  name: string;
  birth_year: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  weight_unit: WeightUnit;
  length_unit: LengthUnit;
  distance_unit: DistanceUnit;
  theme: ThemePreference;
  active_environment_id: string | null;
  onboarded_at: number | null;
}

const knownGoals: readonly string[] = GOALS.map((goal) => goal.id);

/** The saved profile, or defaults when nothing has been saved yet. */
export async function loadProfile(db: SqlExecutor): Promise<Profile> {
  const row = await db.first<ProfileRow>("SELECT * FROM profile WHERE id = 'me'");
  if (!row) return { ...DEFAULT_PROFILE };
  const goals = await db.all<{ goal: string }>('SELECT goal FROM profile_goals ORDER BY position');
  return {
    name: row.name,
    birthYear: row.birth_year,
    heightCm: row.height_cm,
    weightKg: row.weight_kg,
    weightUnit: row.weight_unit,
    lengthUnit: row.length_unit,
    distanceUnit: row.distance_unit,
    theme: row.theme,
    goals: goals
      .map((goal) => goal.goal)
      .filter((goal): goal is GoalId => knownGoals.includes(goal)),
    activeEnvironmentId: row.active_environment_id,
    onboardedAt: row.onboarded_at,
  };
}

export async function saveProfile(db: Database, profile: Profile): Promise<void> {
  return db.transaction((tx) => writeProfile(tx, profile));
}
export async function writeProfile(tx: SqlExecutor, profile: Profile) {
  const now = Date.now();
  await tx.run(
    `INSERT INTO profile (id, name, birth_year, height_cm, weight_kg, weight_unit, length_unit,
         distance_unit, theme, active_environment_id, onboarded_at, created_at, updated_at)
       VALUES ('me', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name, birth_year = excluded.birth_year, height_cm = excluded.height_cm,
         weight_kg = excluded.weight_kg, weight_unit = excluded.weight_unit,
         length_unit = excluded.length_unit, distance_unit = excluded.distance_unit,
         theme = excluded.theme, active_environment_id = excluded.active_environment_id,
         onboarded_at = excluded.onboarded_at, updated_at = excluded.updated_at`,
    [
      profile.name.trim(),
      profile.birthYear,
      profile.heightCm,
      profile.weightKg,
      profile.weightUnit,
      profile.lengthUnit,
      profile.distanceUnit,
      profile.theme,
      profile.activeEnvironmentId,
      profile.onboardedAt,
      now,
      now,
    ],
  );
  await tx.run('DELETE FROM profile_goals');
  await insertMany(
    tx,
    'profile_goals',
    ['goal', 'position'],
    [...new Set(profile.goals)].map((goal, position) => [goal, position]),
  );
}
