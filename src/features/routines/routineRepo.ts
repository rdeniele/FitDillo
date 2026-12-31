import { insertMany } from '@/db/database';
import type { Database, SqlExecutor } from '@/db/types';
import type { TrackingType } from '@/features/exercises/types';
import { newId } from '@/lib/id';

import type { Routine, RoutineExercise, RoutineSet, RoutineSummary, SetType } from './types';

export async function listRoutines(db: SqlExecutor): Promise<RoutineSummary[]> {
  const routines = await db.all<{ id: string; name: string }>(
    'SELECT id, name FROM routines ORDER BY position, created_at',
  );
  const exercises = await db.all<{ routine_id: string; name: string; set_count: number }>(
    `SELECT re.routine_id, e.name,
       (SELECT COUNT(*) FROM routine_sets rs WHERE rs.routine_exercise_id = re.id) AS set_count
     FROM routine_exercises re JOIN exercises e ON e.id = re.exercise_id
     ORDER BY re.position`,
  );
  return routines.map((routine) => {
    const own = exercises.filter((exercise) => exercise.routine_id === routine.id);
    return {
      ...routine,
      exerciseNames: own.map((exercise) => exercise.name),
      setCount: own.reduce((total, exercise) => total + exercise.set_count, 0),
    };
  });
}

export async function getRoutine(db: SqlExecutor, id: string): Promise<Routine | null> {
  const routine = await db.first<{
    id: string;
    name: string;
    notes: string;
    environment_id: string | null;
  }>('SELECT id, name, notes, environment_id FROM routines WHERE id = ?', [id]);
  if (!routine) return null;

  const exercises = await db.all<{
    id: string;
    exercise_id: string;
    name: string;
    tracking_type: TrackingType;
    rest_seconds: number | null;
    notes: string;
  }>(
    `SELECT re.id, re.exercise_id, e.name, e.tracking_type, re.rest_seconds, re.notes
     FROM routine_exercises re JOIN exercises e ON e.id = re.exercise_id
     WHERE re.routine_id = ? ORDER BY re.position`,
    [id],
  );
  const sets = await db.all<{
    id: string;
    routine_exercise_id: string;
    set_type: SetType;
    reps_min: number | null;
    reps_max: number | null;
    weight_kg: number | null;
  }>(
    `SELECT rs.id, rs.routine_exercise_id, rs.set_type, rs.reps_min, rs.reps_max, rs.weight_kg
     FROM routine_sets rs JOIN routine_exercises re ON re.id = rs.routine_exercise_id
     WHERE re.routine_id = ? ORDER BY rs.position`,
    [id],
  );

  return {
    id: routine.id,
    name: routine.name,
    notes: routine.notes,
    environmentId: routine.environment_id,
    exercises: exercises.map((exercise) => ({
      id: exercise.id,
      exerciseId: exercise.exercise_id,
      exerciseName: exercise.name,
      trackingType: exercise.tracking_type,
      restSeconds: exercise.rest_seconds,
      notes: exercise.notes,
      sets: sets
        .filter((set) => set.routine_exercise_id === exercise.id)
        .map((set) => ({
          id: set.id,
          setType: set.set_type,
          repsMin: set.reps_min,
          repsMax: set.reps_max,
          weightKg: set.weight_kg,
        })),
    })),
  };
}

/** Inserts or fully replaces a routine and its exercises and sets. */
export async function saveRoutine(db: Database, routine: Routine): Promise<void> {
  const now = Date.now();
  await db.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO routines (id, name, notes, environment_id, position, created_at, updated_at)
       VALUES (?, ?, ?, ?, (SELECT COALESCE(MAX(position), -1) + 1 FROM routines), ?, ?)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, notes = excluded.notes,
         environment_id = excluded.environment_id, updated_at = excluded.updated_at`,
      [routine.id, routine.name.trim(), routine.notes, routine.environmentId, now, now],
    );
    // Sets go with their exercises through ON DELETE CASCADE.
    await tx.run('DELETE FROM routine_exercises WHERE routine_id = ?', [routine.id]);
    await insertMany(
      tx,
      'routine_exercises',
      ['id', 'routine_id', 'exercise_id', 'position', 'rest_seconds', 'notes'],
      routine.exercises.map((exercise, position) => [
        exercise.id,
        routine.id,
        exercise.exerciseId,
        position,
        exercise.restSeconds,
        exercise.notes,
      ]),
    );
    await insertMany(
      tx,
      'routine_sets',
      ['id', 'routine_exercise_id', 'position', 'set_type', 'reps_min', 'reps_max', 'weight_kg'],
      routine.exercises.flatMap((exercise) =>
        exercise.sets.map((set, position) => [
          set.id,
          exercise.id,
          position,
          set.setType,
          set.repsMin,
          set.repsMax,
          set.weightKg,
        ]),
      ),
    );
  });
}

export async function deleteRoutine(db: SqlExecutor, id: string): Promise<void> {
  await db.run('DELETE FROM routines WHERE id = ?', [id]);
}

/** A copy with fresh ids, so the copy and the original can be edited independently. */
export function copyRoutine(routine: Routine, name: string): Routine {
  return {
    ...routine,
    id: newId(),
    name,
    exercises: routine.exercises.map((exercise) => ({
      ...exercise,
      id: newId(),
      sets: exercise.sets.map((set) => ({ ...set, id: newId() })),
    })),
  };
}

export async function duplicateRoutine(db: Database, id: string): Promise<string | null> {
  const original = await getRoutine(db, id);
  if (!original) return null;
  const copy = copyRoutine(original, `${original.name} copy`);
  await saveRoutine(db, copy);
  return copy.id;
}

export function newRoutineSet(overrides: Partial<RoutineSet> = {}): RoutineSet {
  return {
    id: newId(),
    setType: 'normal',
    repsMin: null,
    repsMax: null,
    weightKg: null,
    ...overrides,
  };
}

export function newRoutineExercise(
  exercise: { id: string; name: string; trackingType: TrackingType },
  setCount = 3,
): RoutineExercise {
  return {
    id: newId(),
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    trackingType: exercise.trackingType,
    restSeconds: null,
    notes: '',
    sets: Array.from({ length: setCount }, () => newRoutineSet()),
  };
}
