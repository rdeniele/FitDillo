import type { Database } from '@/db/types';
import {
  listExercises,
  saveCustomExercise,
  seedReferenceData,
} from '@/features/exercises/exerciseRepo';

import { openEmptyDatabase, openTestDatabase } from '../../../tests/support/nodeConnection';
import { migrate } from '@/db/migrate';
import { migrations } from '@/db/migrations';
import { muscleActivity, readMuscleLog } from './muscleActivity';
import {
  addExercise,
  addSet,
  createWorkout,
  finishWorkout,
  pauseWorkout,
  startRest,
  toggleSetCompleted,
  updateSet,
} from './engine';
import type { Workout } from './types';
import {
  completeWorkout,
  deleteWorkout,
  getExerciseBests,
  getExerciseSessions,
  getPreviousSets,
  getWorkout,
  getWorkoutRecords,
  getWorkoutTotals,
  listWorkoutEndTimes,
  listWorkoutHistory,
  loadActiveWorkout,
  saveActiveWorkout,
  saveExerciseMeta,
  saveSet,
  saveWorkoutMeta,
} from './workoutRepo';

const T0 = 1_700_000_000_000;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const squat = {
  id: 'barbell_back_squat',
  name: 'Barbell back squat',
  trackingType: 'weight_reps' as const,
};
const plank = { id: 'forearm_plank', name: 'Forearm plank', trackingType: 'duration' as const };

let db: Database;

beforeEach(async () => {
  db = await openTestDatabase();
  await seedReferenceData(db);
});
afterEach(() => db.close());

/** Logs squat sets given as [kg, reps] and completes the workout. */
async function logSquatSession(startedAt: number, sets: [kg: number, reps: number][]) {
  let workout = addExercise(
    createWorkout({ name: 'Legs', environmentId: null, now: startedAt }),
    squat,
    sets.length,
  );
  const exercise = workout.exercises[0]!;
  sets.forEach(([weightKg, reps], index) => {
    const setId = exercise.sets[index]!.id;
    workout = updateSet(workout, exercise.id, setId, { weightKg, reps });
    workout = toggleSetCompleted(workout, exercise.id, setId, startedAt + MINUTE).workout;
  });
  const finished = finishWorkout(workout, startedAt + 45 * MINUTE)!;
  const records = await completeWorkout(db, finished);
  return { finished, records };
}

describe('muscle activity', () => {
  it('aggregates direct and supporting sets and expires work at exact time boundaries', () => {
    const row = { muscle: 'quads' as const, endedAt: T0, direct: 4, supporting: 5 };
    expect(muscleActivity([row], T0)[0]?.band).toBe('recent');
    expect(muscleActivity([row, { ...row, endedAt: T0 + MINUTE }], T0 + MINUTE)[0]).toMatchObject({
      band: 'volume',
      direct: 8,
      supporting: 10,
    });
    expect(muscleActivity([row], T0 + DAY)[0]?.band).toBe('rest');
    expect(muscleActivity([row], T0 + 2 * DAY)[0]?.band).toBe('older');
    expect(muscleActivity([row], T0 + 7 * DAY)).toEqual([]);
    expect(muscleActivity([row], T0 - 1)).toEqual([]);
  });
  it('keeps the logged muscle roles after edits and removes them with the workout', async () => {
    const { finished } = await logSquatSession(T0, [
      [40, 5],
      [50, 4],
    ]);
    await db.run('DELETE FROM exercise_muscles WHERE exercise_id=?', [squat.id]);
    const rows = await readMuscleLog(db, T0 + DAY);
    expect(rows).toContainEqual({
      muscle: 'quads',
      direct: 2,
      supporting: 0,
      endedAt: finished.endedAt,
    });
    expect(rows).toContainEqual({
      muscle: 'abs',
      direct: 0,
      supporting: 2,
      endedAt: finished.endedAt,
    });
    expect(await readMuscleLog(db, T0 + 8 * DAY)).toEqual([]);
    await deleteWorkout(db, finished.id);
    expect(await db.all('SELECT * FROM workout_muscles')).toEqual([]);
  });
  it('backfills version 3 history, excluding warm-ups and unchecked sets', async () => {
    const old = await openEmptyDatabase();
    try {
      await migrate(old, migrations.slice(0, 3));
      await seedReferenceData(old);
      const workout = addExercise(
        createWorkout({ name: 'Legs', environmentId: null, now: T0 }),
        squat,
        3,
      );
      await saveActiveWorkout(old, workout);
      await old.run("UPDATE workouts SET status='completed',ended_at=?", [T0 + MINUTE]);
      await old.run('UPDATE workout_sets SET completed_at=? WHERE position<2', [T0 + MINUTE]);
      await old.run("UPDATE workout_sets SET set_type='warmup' WHERE position=0");
      await migrate(old, migrations);
      expect(await readMuscleLog(old, T0 + DAY)).toContainEqual({
        muscle: 'quads',
        direct: 1,
        supporting: 0,
        endedAt: T0 + MINUTE,
      });
    } finally {
      await old.close();
    }
  });
});

describe('active workout persistence', () => {
  it('keeps exercise notes on recovery and in the saved summary', async () => {
    const workout = addExercise(
      createWorkout({ name: 'Legs', environmentId: null, now: T0 }),
      squat,
    );
    const block = workout.exercises[0]!;
    await saveActiveWorkout(db, workout);
    await saveExerciseMeta(db, { ...block, notes: 'Rack setting 3' });
    const loaded = (await loadActiveWorkout(db))!;
    expect(loaded.exercises[0]?.notes).toBe('Rack setting 3');
    const setId = block.sets[0]!.id;
    const edited = updateSet(loaded, block.id, setId, { weightKg: 40, reps: 5, rpe: 7 });
    const done = toggleSetCompleted(edited, block.id, setId, T0 + MINUTE).workout;
    await completeWorkout(db, finishWorkout(done, T0 + 2 * MINUTE)!);
    expect((await getWorkout(db, workout.id))?.exercises[0]?.notes).toBe('Rack setting 3');
    expect((await getWorkout(db, workout.id))?.exercises[0]?.sets[0]?.rpe).toBe(7);
  });
  it('restores an unfinished workout exactly, as after a crash', async () => {
    let workout = addExercise(
      createWorkout({ name: 'Morning session', environmentId: null, now: T0 }),
      squat,
    );
    workout = addExercise(workout, plank);
    const squatEntry = workout.exercises[0]!;
    workout = addSet(workout, squatEntry.id);
    await saveActiveWorkout(db, workout);

    // The cheap per-set and per-workout writes used while training.
    const setId = squatEntry.sets[0]!.id;
    workout = updateSet(workout, squatEntry.id, setId, { weightKg: 82.5, reps: 5 });
    workout = toggleSetCompleted(workout, squatEntry.id, setId, T0 + MINUTE).workout;
    await saveSet(db, workout.exercises[0]!.sets[0]!);
    workout = startRest(
      pauseWorkout({ ...workout, notes: 'Felt strong' }, T0 + 2 * MINUTE),
      90,
      T0,
    );
    await saveWorkoutMeta(db, workout);

    // A fresh read stands in for the app starting again with nothing in memory.
    expect(await loadActiveWorkout(db)).toEqual(workout);
  });

  it('returns null when no workout is in progress', async () => {
    expect(await loadActiveWorkout(db)).toBeNull();
  });

  it('rejects a second active workout instead of silently replacing the first', async () => {
    await saveActiveWorkout(db, createWorkout({ name: 'First', environmentId: null, now: T0 }));
    await expect(
      saveActiveWorkout(db, createWorkout({ name: 'Second', environmentId: null, now: T0 })),
    ).rejects.toThrow(/UNIQUE/i);
    expect((await loadActiveWorkout(db))?.name).toBe('First');
  });

  it('only accepts active workouts', async () => {
    const { finished } = await logSquatSession(T0, [[60, 5]]);
    await expect(saveActiveWorkout(db, finished)).rejects.toThrow('active workouts');
  });
});

describe('completing workouts', () => {
  it('moves the workout into history with correct totals', async () => {
    await logSquatSession(T0, [
      [60, 5],
      [80, 5],
    ]);

    expect(await loadActiveWorkout(db)).toBeNull();
    expect(await listWorkoutHistory(db)).toEqual([
      {
        id: expect.any(String),
        name: 'Legs',
        startedAt: T0,
        endedAt: T0 + 45 * MINUTE,
        durationMs: 45 * MINUTE,
        exerciseCount: 1,
        setCount: 2,
        volumeKg: 700,
        recordCount: 0,
      },
    ]);
    expect(await getWorkoutTotals(db)).toEqual({ workouts: 1, sets: 2 });
  });

  it('stores a baseline first, then real records when they are beaten', async () => {
    const first = await logSquatSession(T0, [[100, 5]]);
    expect(first.records.every((record) => record.previousValue === null)).toBe(true);

    const second = await logSquatSession(T0 + DAY, [
      [100, 5],
      [105, 5],
    ]);
    expect(
      second.records.map((record) => [record.kind, record.value, record.previousValue]),
    ).toEqual([
      ['max_weight', 105, 100],
      ['est_1rm', expect.closeTo(122.5, 5), expect.closeTo(116.67, 2)],
      ['max_set_volume', 525, 500],
    ]);

    const third = await logSquatSession(T0 + 2 * DAY, [[105, 5]]);
    expect(third.records).toEqual([]);

    expect(await getExerciseBests(db, squat.id)).toMatchObject({ max_weight: 105 });
    const history = await listWorkoutHistory(db);
    expect(history.map((workout) => workout.recordCount)).toEqual([0, 3, 0]);
    expect(await getWorkoutRecords(db, second.finished.id)).toHaveLength(3);
  });

  it('judges an exercise that appears twice in one session as a whole', async () => {
    let workout = addExercise(
      createWorkout({ name: 'Twice', environmentId: null, now: T0 }),
      squat,
    );
    workout = addExercise(workout, squat);
    workout.exercises.forEach((exercise, index) => {
      const setId = exercise.sets[0]!.id;
      workout = updateSet(workout, exercise.id, setId, { weightKg: 100 + index * 10, reps: 3 });
      workout = toggleSetCompleted(workout, exercise.id, setId, T0).workout;
    });
    const records = await completeWorkout(db, finishWorkout(workout, T0 + MINUTE)!);
    const history = await getExerciseSessions(db, squat.id);
    expect(history).toHaveLength(1);
    expect(history[0]?.sets.map((set) => set.weightKg)).toEqual([100, 110]);
    expect(history[0]?.repeatedBlocks).toBe(true);
    expect(await getPreviousSets(db, squat.id)).toEqual(history[0]?.sets);
    expect(records.filter((record) => record.kind === 'max_weight')).toEqual([
      expect.objectContaining({ value: 110 }),
    ]);
  });

  it('rejects a workout that was not finished', async () => {
    const active = createWorkout({ name: 'Open', environmentId: null, now: T0 });
    await expect(completeWorkout(db, active)).rejects.toThrow('finished workout');
  });

  it('saves nothing when storing the records fails', async () => {
    const finished = finishWorkout(
      (() => {
        let workout = addExercise(createWorkout({ name: 'Broken', environmentId: null, now: T0 }), {
          id: 'not_in_database',
          name: 'Ghost',
          trackingType: 'reps_only',
        });
        const exercise = workout.exercises[0]!;
        workout = updateSet(workout, exercise.id, exercise.sets[0]!.id, { reps: 5 });
        return toggleSetCompleted(workout, exercise.id, exercise.sets[0]!.id, T0).workout;
      })(),
      T0 + MINUTE,
    )!;

    await expect(completeWorkout(db, finished)).rejects.toThrow(/FOREIGN KEY/i);
    expect(await listWorkoutHistory(db)).toEqual([]);
  });
});

describe('history', () => {
  it('lists newest first and pages', async () => {
    for (let day = 0; day < 3; day += 1) await logSquatSession(T0 + day * DAY, [[60 + day, 5]]);
    const all = await listWorkoutHistory(db);
    expect(all.map((workout) => workout.startedAt)).toEqual([T0 + 2 * DAY, T0 + DAY, T0]);
    expect(await listWorkoutHistory(db, 1, 1)).toEqual([all[1]]);
  });

  it('finds workouts that ended inside a time range', async () => {
    await logSquatSession(T0, [[60, 5]]);
    await logSquatSession(T0 + 3 * DAY, [[60, 5]]);
    expect(await listWorkoutEndTimes(db, T0, T0 + DAY)).toEqual([T0 + 45 * MINUTE]);
  });

  it('restores the next best and fixes later comparisons when an early record is removed', async () => {
    const first = await logSquatSession(T0, [[120, 5]]);
    const next = await logSquatSession(T0 + DAY, [[90, 5]]);
    const last = await logSquatSession(T0 + 2 * DAY, [[105, 5]]);
    await deleteWorkout(db, first.finished.id);
    expect((await getExerciseBests(db, squat.id)).max_weight).toBe(105);
    expect(
      (await getWorkoutRecords(db, next.finished.id)).find((r) => r.kind === 'max_weight')
        ?.previousValue,
    ).toBeNull();
    expect(
      (await getWorkoutRecords(db, last.finished.id)).find((r) => r.kind === 'max_weight')
        ?.previousValue,
    ).toBe(90);
  });

  it('deleting a workout removes its sets and records but nothing else', async () => {
    const first = await logSquatSession(T0, [[100, 5]]);
    const second = await logSquatSession(T0 + DAY, [[110, 5]]);

    await deleteWorkout(db, second.finished.id);

    expect((await listWorkoutHistory(db)).map((workout) => workout.id)).toEqual([
      first.finished.id,
    ]);
    expect(await getExerciseBests(db, squat.id)).toMatchObject({ max_weight: 100 });
    expect(await db.all('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('keeps reading as logged after the exercise is renamed and archived', async () => {
    const customId = await saveCustomExercise(db, {
      name: 'Sandbag squat',
      trackingType: 'weight_reps',
      primaryMuscles: ['quads'],
      equipmentIds: [],
      instructions: '',
    });
    let workout = addExercise(createWorkout({ name: 'Yard', environmentId: null, now: T0 }), {
      id: customId,
      name: 'Sandbag squat',
      trackingType: 'weight_reps',
    });
    const exercise = workout.exercises[0]!;
    workout = updateSet(workout, exercise.id, exercise.sets[0]!.id, { weightKg: 50, reps: 10 });
    workout = toggleSetCompleted(workout, exercise.id, exercise.sets[0]!.id, T0).workout;
    const finished = finishWorkout(workout, T0 + MINUTE)!;
    await completeWorkout(db, finished);

    await saveCustomExercise(
      db,
      {
        name: 'Renamed',
        trackingType: 'reps_only',
        primaryMuscles: [],
        equipmentIds: [],
        instructions: '',
      },
      customId,
    );
    await db.run('UPDATE exercises SET archived_at = 1 WHERE id = ?', [customId]);

    const stored = await getWorkout(db, finished.id);
    expect(stored?.exercises[0]).toMatchObject({
      exerciseName: 'Sandbag squat',
      trackingType: 'weight_reps',
    });
    expect((await listExercises(db)).some((item) => item.id === customId)).toBe(false);
  });
});

describe('previous performance', () => {
  it('returns the finished sets of the latest completed session only', async () => {
    await logSquatSession(T0, [[60, 5]]);
    await logSquatSession(T0 + DAY, [
      [70, 5],
      [75, 4],
    ]);

    // An in-progress workout must not count as "previous".
    const active: Workout = addExercise(
      createWorkout({ name: 'Now', environmentId: null, now: T0 + 2 * DAY }),
      squat,
    );
    await saveActiveWorkout(db, active);

    const previous = await getPreviousSets(db, squat.id);
    expect(previous.map((set) => [set.weightKg, set.reps])).toEqual([
      [70, 5],
      [75, 4],
    ]);
    expect(await getPreviousSets(db, plank.id)).toEqual([]);
  });

  it('lists recent sessions of an exercise, newest first', async () => {
    await logSquatSession(T0, [[60, 5]]);
    await logSquatSession(T0 + DAY, [[70, 5]]);
    const sessions = await getExerciseSessions(db, squat.id);
    expect(sessions.map((session) => session.sets[0]?.weightKg)).toEqual([70, 60]);
    expect(sessions[0]).toMatchObject({ workoutName: 'Legs', endedAt: T0 + DAY + 45 * MINUTE });
  });
});
