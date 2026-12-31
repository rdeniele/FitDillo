import { TRACKING_FIELDS, type SetField } from '@/features/exercises/catalog';
import type { TrackingType } from '@/features/exercises/types';
import type { Routine } from '@/features/routines/types';
import { newId } from '@/lib/id';

import type { SetValues, Workout, WorkoutExercise, WorkoutSet } from './types';

/**
 * Pure workout rules. Every function returns a new workout and never touches storage or
 * the clock (callers pass `now`), which keeps the rules easy to test.
 */

type ExerciseRef = { id: string; name: string; trackingType: TrackingType };

export function numberedSets(sets: readonly WorkoutSet[]) {
  const rows: { set: WorkoutSet; workingNumber: number }[] = [];
  let workingNumber = 0;
  for (const set of sets) {
    if (set.setType === 'normal') workingNumber += 1;
    rows.push({ set, workingNumber });
  }
  return rows;
}

export function previousOffset(workout: Workout, block: WorkoutExercise): number {
  let offset = 0;
  for (const other of workout.exercises) {
    if (other.id === block.id) break;
    if (other.exerciseId === block.exerciseId) offset += other.sets.length;
  }
  return offset;
}

const FIELD_KEYS: Record<SetField, keyof SetValues> = {
  weight: 'weightKg',
  reps: 'reps',
  duration: 'durationS',
  distance: 'distanceM',
};

export function createSet(overrides: Partial<WorkoutSet> = {}): WorkoutSet {
  return {
    id: newId(),
    setType: 'normal',
    weightKg: null,
    reps: null,
    durationS: null,
    distanceM: null,
    rpe: null,
    targetRepsMin: null,
    targetRepsMax: null,
    targetWeightKg: null,
    completedAt: null,
    ...overrides,
  };
}

function createExercise(exercise: ExerciseRef, sets: WorkoutSet[]): WorkoutExercise {
  return {
    id: newId(),
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    trackingType: exercise.trackingType,
    restSeconds: null,
    notes: '',
    sets,
  };
}

/** Starts a workout, optionally laid out from a routine. Nothing is pre-completed. */
export function createWorkout(input: {
  name: string;
  routine?: (Omit<Routine, 'id'> & { id: string | null }) | null;
  environmentId: string | null;
  now: number;
}): Workout {
  const { routine } = input;
  return {
    id: newId(),
    name: input.name,
    routineId: routine?.id ?? null,
    environmentId: input.environmentId,
    status: 'active',
    startedAt: input.now,
    endedAt: null,
    pausedAt: null,
    pausedMs: 0,
    restEndsAt: null,
    restTotalS: null,
    notes: '',
    exercises: (routine?.exercises ?? []).map((item) => ({
      ...createExercise(
        { id: item.exerciseId, name: item.exerciseName, trackingType: item.trackingType },
        item.sets.map((set) =>
          createSet({
            setType: set.setType,
            targetRepsMin: set.repsMin,
            targetRepsMax: set.repsMax,
            targetWeightKg: set.weightKg,
          }),
        ),
      ),
      restSeconds: item.restSeconds,
      notes: item.notes,
    })),
  };
}

function mapExercise(
  workout: Workout,
  workoutExerciseId: string,
  change: (exercise: WorkoutExercise) => WorkoutExercise,
): Workout {
  return {
    ...workout,
    exercises: workout.exercises.map((exercise) =>
      exercise.id === workoutExerciseId ? change(exercise) : exercise,
    ),
  };
}

export function addExercise(workout: Workout, exercise: ExerciseRef, setCount = 1): Workout {
  const sets = Array.from({ length: Math.max(1, setCount) }, () => createSet());
  return { ...workout, exercises: [...workout.exercises, createExercise(exercise, sets)] };
}

export function removeExercise(workout: Workout, workoutExerciseId: string): Workout {
  return {
    ...workout,
    exercises: workout.exercises.filter((exercise) => exercise.id !== workoutExerciseId),
  };
}

/**
 * Swaps in a different exercise. The number and type of sets stay, but logged values and
 * targets are cleared because they described the old exercise.
 */
export function replaceExercise(
  workout: Workout,
  workoutExerciseId: string,
  replacement: ExerciseRef,
): Workout {
  return mapExercise(workout, workoutExerciseId, (exercise) => ({
    ...exercise,
    exerciseId: replacement.id,
    exerciseName: replacement.name,
    trackingType: replacement.trackingType,
    sets: exercise.sets.map((set) => createSet({ id: set.id, setType: set.setType })),
  }));
}

export function moveExercise(workout: Workout, workoutExerciseId: string, offset: -1 | 1): Workout {
  const from = workout.exercises.findIndex((exercise) => exercise.id === workoutExerciseId);
  const to = from + offset;
  const moving = workout.exercises[from];
  const displaced = workout.exercises[to];
  if (!moving || !displaced) return workout;
  const exercises = [...workout.exercises];
  exercises[from] = displaced;
  exercises[to] = moving;
  return { ...workout, exercises };
}

/** Adds a set, carrying the previous set's targets so a routine's plan continues. */
export function addSet(workout: Workout, workoutExerciseId: string): Workout {
  return mapExercise(workout, workoutExerciseId, (exercise) => {
    const last = exercise.sets[exercise.sets.length - 1];
    const next = createSet({
      targetRepsMin: last?.targetRepsMin ?? null,
      targetRepsMax: last?.targetRepsMax ?? null,
      targetWeightKg: last?.targetWeightKg ?? null,
    });
    return { ...exercise, sets: [...exercise.sets, next] };
  });
}

export function removeSet(workout: Workout, workoutExerciseId: string, setId: string): Workout {
  return mapExercise(workout, workoutExerciseId, (exercise) => ({
    ...exercise,
    sets: exercise.sets.filter((set) => set.id !== setId),
  }));
}

export function updateSet(
  workout: Workout,
  workoutExerciseId: string,
  setId: string,
  patch: Partial<Omit<WorkoutSet, 'id'>>,
): Workout {
  return mapExercise(workout, workoutExerciseId, (exercise) => ({
    ...exercise,
    sets: exercise.sets.map((set) => {
      if (set.id !== setId) return set;
      const next = { ...set, ...patch };
      if (next.completedAt !== null && !isSetLoggable(exercise.trackingType, next)) {
        next.completedAt = null;
      }
      return next;
    }),
  }));
}

export function updateExercise(
  workout: Workout,
  workoutExerciseId: string,
  patch: Partial<Pick<WorkoutExercise, 'restSeconds' | 'notes'>>,
): Workout {
  return mapExercise(workout, workoutExerciseId, (exercise) => ({ ...exercise, ...patch }));
}

/** Whether a set holds enough to count as done for its tracking method. */
export function isSetLoggable(trackingType: TrackingType, set: SetValues): boolean {
  const positive = (value: number | null) => value !== null && value > 0;
  switch (trackingType) {
    case 'weight_reps':
      return set.weightKg !== null && set.weightKg >= 0 && positive(set.reps);
    case 'reps_only':
    case 'weighted_bodyweight':
    case 'assisted_bodyweight':
      return positive(set.reps);
    case 'duration':
      return positive(set.durationS);
    case 'distance_duration':
      return positive(set.distanceM) || positive(set.durationS);
  }
}

/**
 * Marks a set done, or undoes it when it already is. Empty fields are filled from
 * `fallback` (the same set last time) so repeating a session is one tap per set.
 * Returns `completed: false` and the unchanged workout when required values are missing.
 */
export function toggleSetCompleted(
  workout: Workout,
  workoutExerciseId: string,
  setId: string,
  now: number,
  fallback?: SetValues | null,
): { workout: Workout; completed: boolean } {
  const exercise = workout.exercises.find((item) => item.id === workoutExerciseId);
  const set = exercise?.sets.find((item) => item.id === setId);
  if (!exercise || !set) return { workout, completed: false };

  if (set.completedAt !== null) {
    return {
      workout: updateSet(workout, workoutExerciseId, setId, { completedAt: null }),
      completed: false,
    };
  }

  const values: SetValues = {
    weightKg: set.weightKg,
    reps: set.reps,
    durationS: set.durationS,
    distanceM: set.distanceM,
  };
  for (const field of TRACKING_FIELDS[exercise.trackingType]) {
    const key = FIELD_KEYS[field];
    if (values[key] === null && fallback) values[key] = fallback[key];
  }
  // Added load and assistance are optional: leaving them empty means none.
  const optionalWeight =
    exercise.trackingType === 'weighted_bodyweight' ||
    exercise.trackingType === 'assisted_bodyweight';
  if (optionalWeight && values.weightKg === null) values.weightKg = 0;

  if (!isSetLoggable(exercise.trackingType, values)) return { workout, completed: false };
  return {
    workout: updateSet(workout, workoutExerciseId, setId, { ...values, completedAt: now }),
    completed: true,
  };
}

export function pauseWorkout(workout: Workout, now: number): Workout {
  return workout.pausedAt === null ? { ...workout, pausedAt: now } : workout;
}

export function resumeWorkout(workout: Workout, now: number): Workout {
  if (workout.pausedAt === null) return workout;
  return {
    ...workout,
    pausedAt: null,
    pausedMs: workout.pausedMs + Math.max(0, now - workout.pausedAt),
  };
}

/** Time spent training: wall time minus pauses. Frozen while paused and once finished. */
export function elapsedMs(workout: Workout, now: number): number {
  const end = workout.endedAt ?? workout.pausedAt ?? now;
  return Math.max(0, end - workout.startedAt - workout.pausedMs);
}

export function startRest(workout: Workout, seconds: number, now: number): Workout {
  if (seconds <= 0) return clearRest(workout);
  return { ...workout, restEndsAt: now + seconds * 1000, restTotalS: seconds };
}

/** Lengthens or shortens a running rest. Shortening past zero ends it. */
export function adjustRest(workout: Workout, deltaSeconds: number, now: number): Workout {
  if (workout.restEndsAt === null || workout.restTotalS === null) return workout;
  const endsAt = workout.restEndsAt + deltaSeconds * 1000;
  if (endsAt <= now) return clearRest(workout);
  return {
    ...workout,
    restEndsAt: endsAt,
    restTotalS: Math.max(1, workout.restTotalS + deltaSeconds),
  };
}

export function clearRest(workout: Workout): Workout {
  return { ...workout, restEndsAt: null, restTotalS: null };
}

export function restRemainingMs(workout: Workout, now: number): number {
  return workout.restEndsAt === null ? 0 : Math.max(0, workout.restEndsAt - now);
}

export function completedSets(exercise: WorkoutExercise): WorkoutSet[] {
  return exercise.sets.filter(
    (set) => set.completedAt !== null && isSetLoggable(exercise.trackingType, set),
  );
}

export function countCompletedSets(workout: Workout): number {
  return workout.exercises.reduce((total, exercise) => total + completedSets(exercise).length, 0);
}

/** Load moved in weight-and-reps exercises. Warm-up sets are not counted. */
export function workoutVolumeKg(workout: Workout): number {
  return workout.exercises
    .filter((exercise) => exercise.trackingType === 'weight_reps')
    .flatMap(completedSets)
    .filter((set) => set.setType !== 'warmup')
    .reduce((total, set) => total + (set.weightKg ?? 0) * (set.reps ?? 0), 0);
}

/**
 * Closes a workout, keeping only what was actually done: unfinished sets are dropped and
 * so are exercises with no finished set. Returns null when nothing was completed, because
 * an empty workout is discarded, not saved. A paused workout ends at the pause.
 */
export function finishWorkout(workout: Workout, now: number): Workout | null {
  const exercises = workout.exercises
    .map((exercise) => ({ ...exercise, sets: completedSets(exercise) }))
    .filter((exercise) => exercise.sets.length > 0);
  if (exercises.length === 0) return null;
  return {
    ...workout,
    status: 'completed',
    endedAt: workout.pausedAt ?? now,
    pausedAt: null,
    restEndsAt: null,
    restTotalS: null,
    exercises,
  };
}
