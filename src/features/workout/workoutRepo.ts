import { insertMany } from '@/db/database';
import type { Database, SqlExecutor } from '@/db/types';
import type { TrackingType } from '@/features/exercises/types';
import type { SetType } from '@/features/routines/types';
import { newId } from '@/lib/id';

import { detectRecords, type DetectedRecord, type RecordKind, type RecordValues } from './records';
import type { Workout, WorkoutExercise, WorkoutSet, WorkoutSummary } from './types';

interface WorkoutRow {
  id: string;
  name: string;
  routine_id: string | null;
  environment_id: string | null;
  status: 'active' | 'completed';
  started_at: number;
  ended_at: number | null;
  paused_at: number | null;
  paused_ms: number;
  rest_ends_at: number | null;
  rest_total_s: number | null;
  notes: string;
}

interface ExerciseRow {
  id: string;
  workout_id: string;
  exercise_id: string;
  exercise_name: string;
  tracking_type: TrackingType;
  rest_seconds: number | null;
  notes: string;
}

interface SetRow {
  id: string;
  workout_exercise_id: string;
  set_type: SetType;
  weight_kg: number | null;
  reps: number | null;
  duration_s: number | null;
  distance_m: number | null;
  rpe: number | null;
  target_reps_min: number | null;
  target_reps_max: number | null;
  target_weight_kg: number | null;
  completed_at: number | null;
}

const SET_COLUMNS = `ws.id, ws.workout_exercise_id, ws.set_type, ws.weight_kg, ws.reps, ws.duration_s,
  ws.distance_m, ws.rpe, ws.target_reps_min, ws.target_reps_max, ws.target_weight_kg, ws.completed_at`;

function toSet(row: SetRow): WorkoutSet {
  return {
    id: row.id,
    setType: row.set_type,
    weightKg: row.weight_kg,
    reps: row.reps,
    durationS: row.duration_s,
    distanceM: row.distance_m,
    rpe: row.rpe,
    targetRepsMin: row.target_reps_min,
    targetRepsMax: row.target_reps_max,
    targetWeightKg: row.target_weight_kg,
    completedAt: row.completed_at,
  };
}

async function readWorkout(db: SqlExecutor, row: WorkoutRow | null): Promise<Workout | null> {
  if (!row) return null;
  const exercises = await db.all<ExerciseRow>(
    `SELECT id, workout_id, exercise_id, exercise_name, tracking_type, rest_seconds, notes
     FROM workout_exercises WHERE workout_id = ? ORDER BY position`,
    [row.id],
  );
  const sets = await db.all<SetRow>(
    `SELECT ${SET_COLUMNS} FROM workout_sets ws
     JOIN workout_exercises we ON we.id = ws.workout_exercise_id
     WHERE we.workout_id = ? ORDER BY ws.position`,
    [row.id],
  );
  return {
    id: row.id,
    name: row.name,
    routineId: row.routine_id,
    environmentId: row.environment_id,
    status: row.status,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    pausedAt: row.paused_at,
    pausedMs: row.paused_ms,
    restEndsAt: row.rest_ends_at,
    restTotalS: row.rest_total_s,
    notes: row.notes,
    exercises: exercises.map((exercise) => ({
      id: exercise.id,
      exerciseId: exercise.exercise_id,
      exerciseName: exercise.exercise_name,
      trackingType: exercise.tracking_type,
      restSeconds: exercise.rest_seconds,
      notes: exercise.notes,
      sets: sets.filter((set) => set.workout_exercise_id === exercise.id).map(toSet),
    })),
  };
}

/** The workout in progress, if any. This is what restores a session after a crash. */
export async function loadActiveWorkout(db: SqlExecutor): Promise<Workout | null> {
  const row = await db.first<WorkoutRow>("SELECT * FROM workouts WHERE status = 'active'");
  return readWorkout(db, row);
}

export async function getWorkout(db: SqlExecutor, id: string): Promise<Workout | null> {
  const row = await db.first<WorkoutRow>('SELECT * FROM workouts WHERE id = ?', [id]);
  return readWorkout(db, row);
}

async function writeWorkout(tx: SqlExecutor, workout: Workout): Promise<void> {
  const now = Date.now();
  await tx.run(
    `INSERT INTO workouts (id, name, routine_id, environment_id, status, started_at, ended_at,
       paused_at, paused_ms, rest_ends_at, rest_total_s, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name, routine_id = excluded.routine_id,
       environment_id = excluded.environment_id, status = excluded.status,
       started_at = excluded.started_at, ended_at = excluded.ended_at,
       paused_at = excluded.paused_at, paused_ms = excluded.paused_ms,
       rest_ends_at = excluded.rest_ends_at, rest_total_s = excluded.rest_total_s,
       notes = excluded.notes, updated_at = excluded.updated_at`,
    [
      workout.id,
      workout.name,
      workout.routineId,
      workout.environmentId,
      workout.status,
      workout.startedAt,
      workout.endedAt,
      workout.pausedAt,
      workout.pausedMs,
      workout.restEndsAt,
      workout.restTotalS,
      workout.notes,
      now,
      now,
    ],
  );
  // Sets go with their exercises through ON DELETE CASCADE.
  await tx.run('DELETE FROM workout_exercises WHERE workout_id = ?', [workout.id]);
  await insertMany(
    tx,
    'workout_exercises',
    [
      'id',
      'workout_id',
      'exercise_id',
      'exercise_name',
      'tracking_type',
      'position',
      'rest_seconds',
      'notes',
    ],
    workout.exercises.map((exercise, position) => [
      exercise.id,
      workout.id,
      exercise.exerciseId,
      exercise.exerciseName,
      exercise.trackingType,
      position,
      exercise.restSeconds,
      exercise.notes,
    ]),
  );
  await insertMany(
    tx,
    'workout_sets',
    [
      'id',
      'workout_exercise_id',
      'position',
      'set_type',
      'weight_kg',
      'reps',
      'duration_s',
      'distance_m',
      'rpe',
      'target_reps_min',
      'target_reps_max',
      'target_weight_kg',
      'completed_at',
    ],
    workout.exercises.flatMap((exercise) =>
      exercise.sets.map((set, position) => [
        set.id,
        exercise.id,
        position,
        set.setType,
        set.weightKg,
        set.reps,
        set.durationS,
        set.distanceM,
        set.rpe,
        set.targetRepsMin,
        set.targetRepsMax,
        set.targetWeightKg,
        set.completedAt,
      ]),
    ),
  );
}

/**
 * Writes the whole active workout. Used when its structure changes (exercises or sets
 * added, removed or reordered). Not for completed workouts: rewriting their sets would
 * remove the records attached to them.
 */
export async function saveActiveWorkout(db: Database, workout: Workout): Promise<void> {
  if (workout.status !== 'active') throw new Error('saveActiveWorkout is for active workouts.');
  await db.transaction((tx) => writeWorkout(tx, workout));
}

/** Writes one set's values. The cheap path used while typing and when ticking a set. */
export async function saveSet(db: SqlExecutor, set: WorkoutSet): Promise<void> {
  await db.run(
    `UPDATE workout_sets SET set_type = ?, weight_kg = ?, reps = ?, duration_s = ?,
       distance_m = ?, rpe = ?, completed_at = ? WHERE id = ?`,
    [
      set.setType,
      set.weightKg,
      set.reps,
      set.durationS,
      set.distanceM,
      set.rpe,
      set.completedAt,
      set.id,
    ],
  );
}

/** Writes the workout's own fields (name, notes, clock and rest timer), not its sets. */
export async function saveWorkoutMeta(db: SqlExecutor, workout: Workout): Promise<void> {
  await db.run(
    `UPDATE workouts SET name = ?, notes = ?, paused_at = ?, paused_ms = ?, rest_ends_at = ?,
       rest_total_s = ?, updated_at = ? WHERE id = ?`,
    [
      workout.name,
      workout.notes,
      workout.pausedAt,
      workout.pausedMs,
      workout.restEndsAt,
      workout.restTotalS,
      Date.now(),
      workout.id,
    ],
  );
}

export async function saveExerciseMeta(db: SqlExecutor, exercise: WorkoutExercise): Promise<void> {
  await db.run('UPDATE workout_exercises SET rest_seconds = ?, notes = ? WHERE id = ?', [
    exercise.restSeconds,
    exercise.notes,
    exercise.id,
  ]);
}

export async function getExerciseBests(db: SqlExecutor, exerciseId: string): Promise<RecordValues> {
  const rows = await db.all<{ kind: RecordKind; best: number }>(
    'SELECT kind, MAX(value) AS best FROM personal_records WHERE exercise_id = ? GROUP BY kind',
    [exerciseId],
  );
  return Object.fromEntries(rows.map((row) => [row.kind, row.best]));
}

export interface WorkoutRecord extends DetectedRecord {
  exerciseId: string;
  exerciseName: string;
}

/**
 * Stores a finished workout (from `finishWorkout`) and the records it set, in one
 * transaction: either the workout and its records are saved together, or neither is.
 */
export async function completeWorkout(db: Database, finished: Workout): Promise<WorkoutRecord[]> {
  if (finished.status !== 'completed' || finished.endedAt === null) {
    throw new Error('completeWorkout expects a finished workout.');
  }
  const achievedAt = finished.endedAt;

  return db.transaction(async (tx) => {
    await writeWorkout(tx, finished);
    await tx.run(
      `INSERT INTO workout_muscles(workout_exercise_id,muscle,role)
       SELECT we.id, em.muscle, em.role FROM workout_exercises we
       JOIN exercise_muscles em ON em.exercise_id=we.exercise_id
       WHERE we.workout_id=?`,
      [finished.id],
    );

    // The same exercise can appear twice in a session; judge its sets together.
    const byExercise = new Map<string, WorkoutExercise[]>();
    for (const exercise of finished.exercises) {
      byExercise.set(exercise.exerciseId, [
        ...(byExercise.get(exercise.exerciseId) ?? []),
        exercise,
      ]);
    }

    const records: WorkoutRecord[] = [];
    for (const [exerciseId, entries] of byExercise) {
      const first = entries[0];
      if (!first) continue;
      const detected = detectRecords(
        first.trackingType,
        entries.flatMap((entry) => entry.sets),
        await getExerciseBests(tx, exerciseId),
      );
      records.push(
        ...detected.map((record) => ({ ...record, exerciseId, exerciseName: first.exerciseName })),
      );
    }

    await writeRecords(tx, records, achievedAt);
    return records;
  });
}

async function writeRecords(
  tx: SqlExecutor,
  records: (DetectedRecord & { exerciseId: string })[],
  achievedAt: number,
) {
  await insertMany(
    tx,
    'personal_records',
    ['id', 'exercise_id', 'workout_set_id', 'kind', 'value', 'previous_value', 'achieved_at'],
    records.map((record) => [
      newId(),
      record.exerciseId,
      record.setId,
      record.kind,
      record.value,
      record.previousValue,
      achievedAt,
    ]),
  );
}

/** Removing an early best can turn a later ordinary set into the new record. */
export async function deleteWorkout(db: Database, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const affected = await tx.all<{ exercise_id: string }>(
      `SELECT DISTINCT pr.exercise_id FROM personal_records pr
       JOIN workout_sets ws ON ws.id = pr.workout_set_id
       JOIN workout_exercises we ON we.id = ws.workout_exercise_id
       WHERE we.workout_id = ?`,
      [id],
    );
    await tx.run('DELETE FROM workouts WHERE id = ?', [id]);
    for (const { exercise_id: exerciseId } of affected) {
      const history = await getExerciseSessions(tx, exerciseId, -1);
      await tx.run('DELETE FROM personal_records WHERE exercise_id = ?', [exerciseId]);
      const bests: RecordValues = {};
      for (const session of history.reverse()) {
        const records = detectRecords(session.trackingType, session.sets, bests);
        for (const record of records) bests[record.kind] = record.value;
        if (records.length) {
          await writeRecords(
            tx,
            records.map((record) => ({ ...record, exerciseId })),
            session.endedAt,
          );
        }
      }
    }
  });
}

const SETS_OF_WORKOUT = `FROM workout_sets ws JOIN workout_exercises we ON we.id = ws.workout_exercise_id
  WHERE we.workout_id = w.id AND ws.completed_at IS NOT NULL`;

export async function listWorkoutHistory(
  db: SqlExecutor,
  limit = 50,
  offset = 0,
): Promise<WorkoutSummary[]> {
  const rows = await db.all<{
    id: string;
    name: string;
    started_at: number;
    ended_at: number;
    paused_ms: number;
    exercise_count: number;
    set_count: number;
    volume_kg: number;
    record_count: number;
  }>(
    `SELECT w.id, w.name, w.started_at, w.ended_at, w.paused_ms,
       (SELECT COUNT(*) FROM workout_exercises we WHERE we.workout_id = w.id) AS exercise_count,
       (SELECT COUNT(*) ${SETS_OF_WORKOUT}) AS set_count,
       (SELECT COALESCE(SUM(ws.weight_kg * ws.reps), 0) ${SETS_OF_WORKOUT}
          AND ws.set_type != 'warmup' AND we.tracking_type = 'weight_reps') AS volume_kg,
       (SELECT COUNT(*) FROM personal_records pr
          JOIN workout_sets ws ON ws.id = pr.workout_set_id
          JOIN workout_exercises we ON we.id = ws.workout_exercise_id
          WHERE we.workout_id = w.id AND pr.previous_value IS NOT NULL) AS record_count
     FROM workouts w WHERE w.status = 'completed'
     ORDER BY w.ended_at DESC, w.id DESC LIMIT ? OFFSET ?`,
    [limit, offset],
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    durationMs: Math.max(0, row.ended_at - row.started_at - row.paused_ms),
    exerciseCount: row.exercise_count,
    setCount: row.set_count,
    volumeKg: row.volume_kg,
    recordCount: row.record_count,
  }));
}

export async function getWorkoutRecords(
  db: SqlExecutor,
  workoutId: string,
): Promise<WorkoutRecord[]> {
  const rows = await db.all<{
    kind: RecordKind;
    value: number;
    previous_value: number | null;
    workout_set_id: string;
    exercise_id: string;
    exercise_name: string;
  }>(
    `SELECT pr.kind, pr.value, pr.previous_value, pr.workout_set_id, we.exercise_id, we.exercise_name
     FROM personal_records pr
     JOIN workout_sets ws ON ws.id = pr.workout_set_id
     JOIN workout_exercises we ON we.id = ws.workout_exercise_id
     WHERE we.workout_id = ? ORDER BY we.position, pr.kind`,
    [workoutId],
  );
  return rows.map((row) => ({
    kind: row.kind,
    value: row.value,
    previousValue: row.previous_value,
    setId: row.workout_set_id,
    exerciseId: row.exercise_id,
    exerciseName: row.exercise_name,
  }));
}

/** The finished sets from the most recent completed workout that included this exercise. */
export async function getPreviousSets(db: SqlExecutor, exerciseId: string): Promise<WorkoutSet[]> {
  const [latest] = await getExerciseSessions(db, exerciseId, 1);
  return latest?.sets ?? [];
}

export interface ExerciseSession {
  /** Chart points combine all blocks. Set-by-set comparisons require a single block. */
  repeatedBlocks?: boolean;
  trackingType: TrackingType;
  workoutId: string;
  workoutName: string;
  endedAt: number;
  sets: WorkoutSet[];
}

/** Recent sessions of one exercise, newest first, for its history view. */
export async function getExerciseSessions(
  db: SqlExecutor,
  exerciseId: string,
  limit = 10,
): Promise<ExerciseSession[]> {
  // Repeated blocks of one exercise belong to a single point on the progress chart.
  const rows = await db.all<
    SetRow & { workout_id: string; name: string; ended_at: number; tracking_type: TrackingType }
  >(
    `WITH recent AS (
       SELECT DISTINCT w.id, w.name, w.ended_at
       FROM workout_exercises e JOIN workouts w ON w.id = e.workout_id
       WHERE e.exercise_id = ? AND w.status = 'completed'
       ORDER BY w.ended_at DESC, w.id DESC LIMIT ?
     )
     SELECT r.id AS workout_id, r.name, r.ended_at, we.tracking_type, ${SET_COLUMNS}
     FROM recent r JOIN workout_exercises we ON we.workout_id = r.id
     JOIN workout_sets ws ON ws.workout_exercise_id = we.id
     WHERE we.exercise_id = ? AND ws.completed_at IS NOT NULL
     ORDER BY r.ended_at DESC, r.id DESC, we.position, ws.position`,
    [exerciseId, limit, exerciseId],
  );
  const result: ExerciseSession[] = [];
  let lastBlock: string | undefined;
  for (const row of rows) {
    let session = result[result.length - 1];
    if (!session || session.workoutId !== row.workout_id) {
      session = {
        workoutId: row.workout_id,
        workoutName: row.name,
        endedAt: row.ended_at,
        trackingType: row.tracking_type,
        sets: [],
      };
      result.push(session);
    } else if (lastBlock !== row.workout_exercise_id) {
      session.repeatedBlocks = true;
    }
    lastBlock = row.workout_exercise_id;
    session.sets.push(toSet(row));
  }
  return result;
}

/** End times of completed workouts in a range, for the week strip. */
export async function listWorkoutEndTimes(
  db: SqlExecutor,
  from: number,
  to: number,
): Promise<number[]> {
  const rows = await db.all<{ ended_at: number }>(
    "SELECT ended_at FROM workouts WHERE status = 'completed' AND ended_at >= ? AND ended_at < ?",
    [from, to],
  );
  return rows.map((row) => row.ended_at);
}

export async function getWorkoutTotals(
  db: SqlExecutor,
): Promise<{ workouts: number; sets: number }> {
  const row = await db.first<{ workouts: number; sets: number }>(
    `SELECT
       (SELECT COUNT(*) FROM workouts WHERE status = 'completed') AS workouts,
       (SELECT COUNT(*) FROM workout_sets ws
          JOIN workout_exercises we ON we.id = ws.workout_exercise_id
          JOIN workouts w ON w.id = we.workout_id
          WHERE w.status = 'completed' AND ws.completed_at IS NOT NULL) AS sets`,
  );
  return row ?? { workouts: 0, sets: 0 };
}
