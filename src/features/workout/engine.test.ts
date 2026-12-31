import type { Routine } from '@/features/routines/types';

import {
  addExercise,
  addSet,
  adjustRest,
  countCompletedSets,
  createSet,
  numberedSets,
  createWorkout,
  elapsedMs,
  finishWorkout,
  isSetLoggable,
  moveExercise,
  pauseWorkout,
  previousOffset,
  removeExercise,
  removeSet,
  replaceExercise,
  restRemainingMs,
  resumeWorkout,
  startRest,
  toggleSetCompleted,
  updateSet,
  workoutVolumeKg,
} from './engine';
import type { SetValues, Workout } from './types';

const T0 = 1_700_000_000_000;
const MINUTE = 60_000;

const squat = { id: 'squat', name: 'Barbell back squat', trackingType: 'weight_reps' as const };
const pullUp = { id: 'pull_up', name: 'Pull-up', trackingType: 'weighted_bodyweight' as const };
const plank = { id: 'plank', name: 'Forearm plank', trackingType: 'duration' as const };

const empty: SetValues = { weightKg: null, reps: null, durationS: null, distanceM: null };

function start(...exercises: (typeof squat | typeof pullUp | typeof plank)[]): Workout {
  return exercises.reduce<Workout>(
    (workout, exercise) => addExercise(workout, exercise),
    createWorkout({ name: 'Session', environmentId: null, now: T0 }),
  );
}

it('continues last-time values after an earlier block of the same movement', () => {
  const workout = start(squat, plank, squat);
  expect(workout.exercises.map((block) => previousOffset(workout, block))).toEqual([0, 0, 1]);
});

const firstIds = (workout: Workout) => {
  const exercise = workout.exercises[0]!;
  return { exerciseId: exercise.id, setId: exercise.sets[0]!.id };
};

describe('createWorkout', () => {
  it('starts empty and active', () => {
    const workout = createWorkout({ name: 'Free workout', environmentId: 'env', now: T0 });
    expect(workout).toMatchObject({
      status: 'active',
      startedAt: T0,
      endedAt: null,
      environmentId: 'env',
      exercises: [],
    });
  });

  it('lays out a routine with its targets and nothing completed', () => {
    const routine: Routine = {
      id: 'r1',
      name: 'Push day',
      notes: '',
      environmentId: null,
      exercises: [
        {
          id: 're1',
          exerciseId: 'squat',
          exerciseName: 'Barbell back squat',
          trackingType: 'weight_reps',
          restSeconds: 120,
          notes: 'Belt on top sets',
          sets: [
            { id: 's1', setType: 'warmup', repsMin: 10, repsMax: 10, weightKg: 40 },
            { id: 's2', setType: 'normal', repsMin: 5, repsMax: 8, weightKg: null },
          ],
        },
      ],
    };
    const workout = createWorkout({ name: routine.name, routine, environmentId: null, now: T0 });

    expect(workout.routineId).toBe('r1');
    expect(workout.exercises[0]).toMatchObject({ restSeconds: 120, notes: 'Belt on top sets' });
    expect(workout.exercises[0]?.sets).toMatchObject([
      { setType: 'warmup', targetRepsMin: 10, targetWeightKg: 40, completedAt: null, reps: null },
      { setType: 'normal', targetRepsMin: 5, targetRepsMax: 8, completedAt: null },
    ]);
    // Ids are new: editing the workout must never touch the routine's own rows.
    expect(workout.exercises[0]?.sets[0]?.id).not.toBe('s1');
  });
});

describe('editing structure', () => {
  it('adds, reorders and removes exercises', () => {
    const workout = start(squat, pullUp, plank);
    const names = (w: Workout) => w.exercises.map((exercise) => exercise.exerciseName);
    const plankId = workout.exercises[2]!.id;

    const moved = moveExercise(workout, plankId, -1);
    expect(names(moved)).toEqual(['Barbell back squat', 'Forearm plank', 'Pull-up']);
    expect(moveExercise(moved, moved.exercises[0]!.id, -1)).toBe(moved);
    expect(names(removeExercise(moved, plankId))).toEqual(['Barbell back squat', 'Pull-up']);
  });

  it('adds a set that carries the targets forward, and removes sets', () => {
    let workout = start(squat);
    const { exerciseId, setId } = firstIds(workout);
    workout = updateSet(workout, exerciseId, setId, { targetRepsMin: 8, targetRepsMax: 12 });
    workout = addSet(workout, exerciseId);

    expect(workout.exercises[0]?.sets).toHaveLength(2);
    expect(workout.exercises[0]?.sets[1]).toMatchObject({ targetRepsMin: 8, targetRepsMax: 12 });
    expect(removeSet(workout, exerciseId, setId).exercises[0]?.sets).toHaveLength(1);
  });

  it('substitutes an exercise, keeping the sets but clearing their values', () => {
    let workout = start(squat);
    const { exerciseId, setId } = firstIds(workout);
    workout = updateSet(workout, exerciseId, setId, { weightKg: 100, reps: 5, completedAt: T0 });
    workout = replaceExercise(workout, exerciseId, plank);

    expect(workout.exercises[0]).toMatchObject({
      id: exerciseId,
      exerciseId: 'plank',
      trackingType: 'duration',
    });
    expect(workout.exercises[0]?.sets[0]).toMatchObject({
      id: setId,
      weightKg: null,
      reps: null,
      completedAt: null,
    });
  });
});

describe('isSetLoggable', () => {
  it.each([
    ['weight_reps', { ...empty, weightKg: 60, reps: 8 }, true],
    ['weight_reps', { ...empty, weightKg: 0, reps: 8 }, true],
    ['weight_reps', { ...empty, reps: 8 }, false],
    ['weight_reps', { ...empty, weightKg: 60, reps: 0 }, false],
    ['reps_only', { ...empty, reps: 12 }, true],
    ['reps_only', empty, false],
    ['weighted_bodyweight', { ...empty, reps: 6 }, true],
    ['assisted_bodyweight', { ...empty, weightKg: 20, reps: 6 }, true],
    ['duration', { ...empty, durationS: 45 }, true],
    ['duration', { ...empty, durationS: 0 }, false],
    ['distance_duration', { ...empty, distanceM: 5000 }, true],
    ['distance_duration', { ...empty, durationS: 1800 }, true],
    ['distance_duration', empty, false],
  ] as const)('%s %j -> %s', (trackingType, values, expected) => {
    expect(isSetLoggable(trackingType, values)).toBe(expected);
  });
});

describe('toggleSetCompleted', () => {
  it('reopens a checked set when a required value is cleared', () => {
    const initial = start(squat);
    const { exerciseId, setId } = firstIds(initial);
    const logged = updateSet(initial, exerciseId, setId, {
      weightKg: 50,
      reps: 6,
      completedAt: T0,
    });
    const edited = updateSet(logged, exerciseId, setId, { reps: null });
    expect(countCompletedSets(edited)).toBe(0);
    expect(finishWorkout(edited, T0 + MINUTE)).toBeNull();
    expect(edited.exercises[0]?.sets[0]?.weightKg).toBe(50);
  });
  it('completes a filled set and undoes it on a second tap', () => {
    let workout = start(squat);
    const { exerciseId, setId } = firstIds(workout);
    workout = updateSet(workout, exerciseId, setId, { weightKg: 80, reps: 5 });

    const done = toggleSetCompleted(workout, exerciseId, setId, T0 + MINUTE);
    expect(done.completed).toBe(true);
    expect(done.workout.exercises[0]?.sets[0]?.completedAt).toBe(T0 + MINUTE);

    const undone = toggleSetCompleted(done.workout, exerciseId, setId, T0 + 2 * MINUTE);
    expect(undone.completed).toBe(false);
    expect(undone.workout.exercises[0]?.sets[0]).toMatchObject({
      completedAt: null,
      weightKg: 80,
      reps: 5,
    });
  });

  it('refuses an empty set and leaves the workout unchanged', () => {
    const workout = start(squat);
    const { exerciseId, setId } = firstIds(workout);
    const result = toggleSetCompleted(workout, exerciseId, setId, T0);
    expect(result).toEqual({ workout, completed: false });
  });

  it('fills empty fields from the previous performance', () => {
    let workout = start(squat);
    const { exerciseId, setId } = firstIds(workout);
    workout = updateSet(workout, exerciseId, setId, { reps: 6 });

    const result = toggleSetCompleted(workout, exerciseId, setId, T0, {
      ...empty,
      weightKg: 100,
      reps: 5,
    });
    // What was typed wins; only the missing weight comes from last time.
    expect(result.workout.exercises[0]?.sets[0]).toMatchObject({ weightKg: 100, reps: 6 });
    expect(result.completed).toBe(true);
  });

  it('treats added weight as optional for bodyweight exercises', () => {
    let workout = start(pullUp);
    const { exerciseId, setId } = firstIds(workout);
    workout = updateSet(workout, exerciseId, setId, { reps: 8 });
    const result = toggleSetCompleted(workout, exerciseId, setId, T0);
    expect(result.workout.exercises[0]?.sets[0]).toMatchObject({ weightKg: 0, reps: 8 });
  });
});

describe('clock', () => {
  it('excludes paused time and freezes while paused', () => {
    let workout = start();
    expect(elapsedMs(workout, T0 + 10 * MINUTE)).toBe(10 * MINUTE);

    workout = pauseWorkout(workout, T0 + 10 * MINUTE);
    expect(elapsedMs(workout, T0 + 25 * MINUTE)).toBe(10 * MINUTE);
    expect(pauseWorkout(workout, T0 + 12 * MINUTE)).toBe(workout);

    workout = resumeWorkout(workout, T0 + 25 * MINUTE);
    expect(workout).toMatchObject({ pausedAt: null, pausedMs: 15 * MINUTE });
    expect(elapsedMs(workout, T0 + 30 * MINUTE)).toBe(15 * MINUTE);
  });

  it('never reports negative time if the device clock moves backwards', () => {
    expect(elapsedMs(start(), T0 - MINUTE)).toBe(0);
  });
});

describe('rest timer', () => {
  it('counts down from a timestamp, so it survives the app being closed', () => {
    const workout = startRest(start(), 90, T0);
    expect(workout).toMatchObject({ restEndsAt: T0 + 90_000, restTotalS: 90 });
    expect(restRemainingMs(workout, T0 + 30_000)).toBe(60_000);
    expect(restRemainingMs(workout, T0 + 5 * MINUTE)).toBe(0);
  });

  it('can be lengthened, shortened and ended early', () => {
    const resting = startRest(start(), 60, T0);
    expect(adjustRest(resting, 15, T0)).toMatchObject({ restEndsAt: T0 + 75_000, restTotalS: 75 });
    expect(adjustRest(resting, -15, T0)).toMatchObject({ restEndsAt: T0 + 45_000 });
    expect(adjustRest(resting, -90, T0)).toMatchObject({ restEndsAt: null, restTotalS: null });
    expect(startRest(resting, 0, T0).restEndsAt).toBeNull();
  });
});

describe('finishWorkout', () => {
  it('keeps only completed sets and the exercises that have them', () => {
    let workout = start(squat, plank);
    const squatId = workout.exercises[0]!.id;
    workout = addSet(workout, squatId);
    const [firstSet] = workout.exercises[0]!.sets;
    workout = updateSet(workout, squatId, firstSet!.id, { weightKg: 100, reps: 5 });
    workout = toggleSetCompleted(workout, squatId, firstSet!.id, T0 + MINUTE).workout;
    workout = startRest(workout, 120, T0 + MINUTE);

    const finished = finishWorkout(workout, T0 + 40 * MINUTE);

    expect(finished).toMatchObject({
      status: 'completed',
      endedAt: T0 + 40 * MINUTE,
      restEndsAt: null,
    });
    expect(finished?.exercises.map((exercise) => exercise.exerciseName)).toEqual([
      'Barbell back squat',
    ]);
    expect(finished?.exercises[0]?.sets).toHaveLength(1);
    expect(countCompletedSets(finished!)).toBe(1);
  });

  it('returns null when nothing was completed', () => {
    expect(finishWorkout(start(squat), T0 + MINUTE)).toBeNull();
  });

  it('ends a paused workout at the moment it was paused', () => {
    let workout = start(squat);
    const { exerciseId, setId } = firstIds(workout);
    workout = updateSet(workout, exerciseId, setId, { weightKg: 60, reps: 10 });
    workout = toggleSetCompleted(workout, exerciseId, setId, T0 + MINUTE).workout;
    workout = pauseWorkout(workout, T0 + 20 * MINUTE);

    const finished = finishWorkout(workout, T0 + 3 * 60 * MINUTE);
    expect(finished?.endedAt).toBe(T0 + 20 * MINUTE);
    expect(elapsedMs(finished!, T0 + 5 * 60 * MINUTE)).toBe(20 * MINUTE);
  });
});

describe('workoutVolumeKg', () => {
  it('sums weight x reps for completed working sets of weighted exercises only', () => {
    let workout = start(squat, pullUp);
    const squatId = workout.exercises[0]!.id;
    const pullId = workout.exercises[1]!.id;
    workout = addSet(addSet(workout, squatId), squatId);
    const [warmup, working, unfinished] = workout.exercises[0]!.sets;

    workout = updateSet(workout, squatId, warmup!.id, {
      setType: 'warmup',
      weightKg: 40,
      reps: 10,
      completedAt: T0,
    });
    workout = updateSet(workout, squatId, working!.id, { weightKg: 100, reps: 5, completedAt: T0 });
    workout = updateSet(workout, squatId, unfinished!.id, { weightKg: 100, reps: 5 });
    workout = updateSet(workout, pullId, workout.exercises[1]!.sets[0]!.id, {
      weightKg: 10,
      reps: 8,
      completedAt: T0,
    });

    expect(workoutVolumeKg(workout)).toBe(500);
  });
});

it('only increments set numbers for standard working sets', () => {
  const sets = (['warmup', 'normal', 'failure', 'drop', 'normal'] as const).map((setType) =>
    createSet({ setType }),
  );
  expect(numberedSets(sets).map((row) => row.workingNumber)).toEqual([0, 1, 1, 1, 2]);
});
