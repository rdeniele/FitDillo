import { insertMany } from '@/db/database';
import type { Database, SqlExecutor } from '@/db/types';
import { SETTING_KEYS, getSetting, setSetting } from '@/features/settings/settingsRepo';
import { newId } from '@/lib/id';

import { EQUIPMENT } from './catalog';
import {
  STARTER_EXERCISES,
  STARTER_EXERCISES_VERSION,
  STARTER_LICENSE,
  STARTER_SOURCE,
} from './seed/starterExercises';
import type { CustomExerciseInput, Difficulty, Exercise, Muscle, TrackingType } from './types';

interface ExerciseRow {
  icon_id: string | null;
  video_url: string | null;
  id: string;
  name: string;
  tracking_type: TrackingType;
  discipline: string;
  movement_pattern: string | null;
  difficulty: Difficulty | null;
  instructions: string;
  common_mistakes: string;
  safety_notes: string;
  is_custom: number;
  is_favorite: number;
  is_reviewed: number;
  source: string;
  license: string;
  archived_at: number | null;
  last_used_at: number | null;
}

const EXERCISE_SELECT = `
  SELECT e.*, (
    SELECT MAX(w.ended_at) FROM workout_exercises we
    JOIN workouts w ON w.id = we.workout_id
    WHERE we.exercise_id = e.id AND w.status = 'completed'
  ) AS last_used_at
  FROM exercises e`;

function groupBy<T>(rows: readonly T[], key: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
}

/** Attaches aliases, muscles and equipment. Pass `onlyId` to load them for one exercise. */
async function hydrate(db: SqlExecutor, rows: ExerciseRow[], onlyId?: string): Promise<Exercise[]> {
  if (rows.length === 0) return [];
  const scope = onlyId === undefined ? '' : 'WHERE exercise_id = ?';
  const params = onlyId === undefined ? [] : [onlyId];
  const aliases = await db.all<{ exercise_id: string; alias: string }>(
    `SELECT exercise_id, alias FROM exercise_aliases ${scope} ORDER BY alias`,
    params,
  );
  const muscles = await db.all<{ exercise_id: string; muscle: Muscle; role: string }>(
    `SELECT exercise_id, muscle, role FROM exercise_muscles ${scope} ORDER BY position`,
    params,
  );
  const equipment = await db.all<{ exercise_id: string; equipment_id: string }>(
    `SELECT ee.exercise_id, ee.equipment_id FROM exercise_equipment ee
     JOIN equipment eq ON eq.id = ee.equipment_id
     ${scope} ORDER BY eq.position`,
    params,
  );
  const aliasesById = groupBy(aliases, (row) => row.exercise_id);
  const musclesById = groupBy(muscles, (row) => row.exercise_id);
  const equipmentById = groupBy(equipment, (row) => row.exercise_id);

  return rows.map((row) => {
    const rowMuscles = musclesById.get(row.id) ?? [];
    return {
      id: row.id,
      name: row.name,
      iconId: row.icon_id ?? undefined,
      videoUrl: row.video_url ?? undefined,
      aliases: (aliasesById.get(row.id) ?? []).map((alias) => alias.alias),
      trackingType: row.tracking_type,
      discipline: row.discipline,
      movementPattern: row.movement_pattern,
      difficulty: row.difficulty,
      instructions: row.instructions,
      commonMistakes: row.common_mistakes,
      safetyNotes: row.safety_notes,
      primaryMuscles: rowMuscles.filter((m) => m.role === 'primary').map((m) => m.muscle),
      secondaryMuscles: rowMuscles.filter((m) => m.role === 'secondary').map((m) => m.muscle),
      equipmentIds: (equipmentById.get(row.id) ?? []).map((item) => item.equipment_id),
      isCustom: row.is_custom === 1,
      isFavorite: row.is_favorite === 1,
      isReviewed: row.is_reviewed === 1,
      source: row.source,
      license: row.license,
      archivedAt: row.archived_at,
      lastUsedAt: row.last_used_at,
    };
  });
}

/** Every exercise that can be chosen today (archived custom exercises are left out). */
export async function listExercises(db: SqlExecutor): Promise<Exercise[]> {
  const rows = await db.all<ExerciseRow>(
    `${EXERCISE_SELECT} WHERE e.archived_at IS NULL ORDER BY e.name`,
  );
  return hydrate(db, rows);
}

/** One exercise by id, including archived ones so history can still describe them. */
export async function getExercise(db: SqlExecutor, id: string): Promise<Exercise | null> {
  const rows = await db.all<ExerciseRow>(`${EXERCISE_SELECT} WHERE e.id = ?`, [id]);
  return (await hydrate(db, rows, id))[0] ?? null;
}

async function replaceDetails(
  tx: SqlExecutor,
  exerciseId: string,
  details: {
    aliases: readonly string[];
    primary: readonly Muscle[];
    secondary: readonly Muscle[];
    equipment: readonly string[];
  },
): Promise<void> {
  await tx.run('DELETE FROM exercise_aliases WHERE exercise_id = ?', [exerciseId]);
  await tx.run('DELETE FROM exercise_muscles WHERE exercise_id = ?', [exerciseId]);
  await tx.run('DELETE FROM exercise_equipment WHERE exercise_id = ?', [exerciseId]);

  const primary = [...new Set(details.primary)];
  const secondary = [...new Set(details.secondary)].filter((muscle) => !primary.includes(muscle));
  await insertMany(
    tx,
    'exercise_aliases',
    ['exercise_id', 'alias'],
    [...new Set(details.aliases)].map((alias) => [exerciseId, alias]),
  );
  await insertMany(
    tx,
    'exercise_muscles',
    ['exercise_id', 'muscle', 'role', 'position'],
    [
      ...primary.map((muscle, index) => [exerciseId, muscle, 'primary', index]),
      ...secondary.map((muscle, index) => [exerciseId, muscle, 'secondary', 100 + index]),
    ],
  );
  await insertMany(
    tx,
    'exercise_equipment',
    ['exercise_id', 'equipment_id'],
    [...new Set(details.equipment)].map((equipmentId) => [exerciseId, equipmentId]),
  );
}

/** Creates a custom exercise, or updates one when `id` is given. Returns its id. */
export async function saveCustomExercise(
  db: Database,
  input: CustomExerciseInput,
  id?: string,
): Promise<string> {
  const exerciseId = id ?? newId();
  const now = Date.now();
  await db.transaction(async (tx) => {
    if (id) {
      const existing = await tx.first<{ is_custom: number }>(
        'SELECT is_custom FROM exercises WHERE id = ?',
        [id],
      );
      if (existing?.is_custom !== 1) throw new Error('Only custom exercises can be edited.');
      await tx.run(
        'UPDATE exercises SET name = ?, tracking_type = ?, instructions = ?, updated_at = ? WHERE id = ?',
        [input.name, input.trackingType, input.instructions, now, id],
      );
    } else {
      await tx.run(
        `INSERT INTO exercises (id, name, tracking_type, discipline, instructions, is_custom,
           source, license, created_at, updated_at)
         VALUES (?, ?, ?, 'custom', ?, 1, 'You', 'Private', ?, ?)`,
        [exerciseId, input.name, input.trackingType, input.instructions, now, now],
      );
    }
    await tx.run('UPDATE exercises SET icon_id = ?, video_url = ? WHERE id = ?', [
      input.iconId ?? null,
      input.videoUrl?.trim() || null,
      exerciseId,
    ]);
    await replaceDetails(tx, exerciseId, {
      aliases: [],
      primary: input.primaryMuscles,
      secondary: input.secondaryMuscles ?? [],
      equipment: input.equipmentIds,
    });
  });
  return exerciseId;
}

/**
 * Hides a custom exercise from the library. It is never deleted, so past workouts and
 * records that reference it stay intact.
 */
export async function archiveCustomExercise(db: SqlExecutor, id: string): Promise<void> {
  await db.run('UPDATE exercises SET archived_at = ? WHERE id = ? AND is_custom = 1', [
    Date.now(),
    id,
  ]);
}

export async function setExerciseFavorite(
  db: SqlExecutor,
  id: string,
  favorite: boolean,
): Promise<void> {
  await db.run('UPDATE exercises SET is_favorite = ? WHERE id = ?', [favorite ? 1 : 0, id]);
}

/**
 * Loads the equipment list and the starter exercises. Runs on every launch but only
 * writes when the bundled version is newer than the stored one. Favorites and custom
 * exercises are never touched.
 */
export async function seedReferenceData(db: Database): Promise<boolean> {
  const stored = Number((await getSetting(db, SETTING_KEYS.starterExercisesVersion)) ?? 0);
  if (stored >= STARTER_EXERCISES_VERSION) return false;

  const now = Date.now();
  await db.transaction(async (tx) => {
    await insertMany(
      tx,
      'equipment',
      ['id', 'name', 'category', 'position'],
      EQUIPMENT.map((item, index) => [item.id, item.name, item.category, index]),
      'ON CONFLICT(id) DO UPDATE SET name = excluded.name, category = excluded.category, position = excluded.position',
    );

    await insertMany(
      tx,
      'exercises',
      [
        'id',
        'name',
        'tracking_type',
        'discipline',
        'movement_pattern',
        'difficulty',
        'instructions',
        'common_mistakes',
        'safety_notes',
        'is_custom',
        'is_reviewed',
        'source',
        'license',
        'created_at',
        'updated_at',
      ],
      STARTER_EXERCISES.map((seed) => [
        seed.id,
        seed.name,
        seed.tracking,
        seed.discipline,
        seed.pattern,
        seed.difficulty,
        seed.how,
        seed.mistakes ?? '',
        seed.safety ?? '',
        0,
        0,
        STARTER_SOURCE,
        STARTER_LICENSE,
        now,
        now,
      ]),
      `ON CONFLICT(id) DO UPDATE SET
         name = excluded.name, tracking_type = excluded.tracking_type,
         discipline = excluded.discipline, movement_pattern = excluded.movement_pattern,
         difficulty = excluded.difficulty, instructions = excluded.instructions,
         common_mistakes = excluded.common_mistakes, safety_notes = excluded.safety_notes,
         source = excluded.source, license = excluded.license, updated_at = excluded.updated_at`,
    );

    const starterIds = `SELECT id FROM exercises WHERE is_custom = 0`;
    await tx.run(`DELETE FROM exercise_aliases WHERE exercise_id IN (${starterIds})`);
    await tx.run(`DELETE FROM exercise_muscles WHERE exercise_id IN (${starterIds})`);
    await tx.run(`DELETE FROM exercise_equipment WHERE exercise_id IN (${starterIds})`);

    await insertMany(
      tx,
      'exercise_aliases',
      ['exercise_id', 'alias'],
      STARTER_EXERCISES.flatMap((seed) => (seed.aliases ?? []).map((alias) => [seed.id, alias])),
    );
    await insertMany(
      tx,
      'exercise_muscles',
      ['exercise_id', 'muscle', 'role', 'position'],
      STARTER_EXERCISES.flatMap((seed) => [
        ...seed.primary.map((muscle, index) => [seed.id, muscle, 'primary', index]),
        ...(seed.secondary ?? []).map((muscle, index) => [
          seed.id,
          muscle,
          'secondary',
          100 + index,
        ]),
      ]),
    );
    await insertMany(
      tx,
      'exercise_equipment',
      ['exercise_id', 'equipment_id'],
      STARTER_EXERCISES.flatMap((seed) =>
        (seed.equipment ?? []).map((equipmentId) => [seed.id, equipmentId]),
      ),
    );

    await setSetting(tx, SETTING_KEYS.starterExercisesVersion, String(STARTER_EXERCISES_VERSION));
  });
  return true;
}
