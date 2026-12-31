import { create } from 'zustand';

import { getDb } from '@/db/client';
import type { Database } from '@/db/types';
import type { TrackingType } from '@/features/exercises/types';
import type { Routine } from '@/features/routines/types';
import { queryClient, queryKeys } from '@/lib/query';

import * as engine from './engine';
import type { SetValues, Workout, WorkoutExercise, WorkoutSet } from './types';
import {
  completeWorkout,
  deleteWorkout,
  getPreviousSets,
  saveActiveWorkout,
  saveExerciseMeta,
  saveSet,
  saveWorkoutMeta,
  type WorkoutRecord,
} from './workoutRepo';

type ExerciseRef = { id: string; name: string; trackingType: TrackingType };

export type FinishResult =
  | { status: 'saved'; workoutId: string; records: WorkoutRecord[] }
  | { status: 'empty' }
  | { status: 'error' };

interface ActiveWorkoutState {
  workout: Workout | null;
  /** Finished sets from the last session of each exercise, keyed by exercise id. */
  previous: Record<string, WorkoutSet[]>;
  /** Set when a change could not be written, so the screen can say so. */
  saveError: string | null;

  /** Puts a workout restored from storage back in memory (app start, crash recovery). */
  hydrate: (workout: Workout | null) => Promise<void>;
  start: (input: {
    name: string;
    routine?: (Omit<Routine, 'id'> & { id: string | null }) | null;
    environmentId: string | null;
  }) => Promise<boolean>;
  addExercise: (exercise: ExerciseRef) => void;
  removeExercise: (workoutExerciseId: string) => void;
  replaceExercise: (workoutExerciseId: string, exercise: ExerciseRef) => void;
  moveExercise: (workoutExerciseId: string, offset: -1 | 1) => void;
  setExerciseRest: (workoutExerciseId: string, seconds: number | null) => void;
  setExerciseNotes: (workoutExerciseId: string, notes: string) => void;
  addSet: (workoutExerciseId: string) => void;
  removeSet: (workoutExerciseId: string, setId: string) => void;
  updateSet: (workoutExerciseId: string, setId: string, patch: Partial<WorkoutSet>) => void;
  fillTarget: (
    block: WorkoutExercise,
    setId: string,
    target: { weightKg: number | null; reps: number },
  ) => boolean;
  /** Ticks or unticks a set. Returns false when required values are missing. */
  toggleSet: (workoutExerciseId: string, setId: string, restSeconds: number) => boolean;
  pause: () => void;
  resume: () => void;
  adjustRest: (deltaSeconds: number) => void;
  skipRest: () => void;
  setNotes: (notes: string) => void;
  /** Writes anything still waiting, for example when the app goes to the background. */
  flush: () => Promise<void>;
  retrySave: () => Promise<void>;
  finish: () => Promise<FinishResult>;
  discard: () => Promise<void>;
}

const SAVE_ERROR = 'Your last change could not be saved. Check that the device has free storage.';
function findSet(workout: Workout | null, setId: string): WorkoutSet | undefined {
  return workout?.exercises.flatMap((exercise) => exercise.sets).find((set) => set.id === setId);
}

function findExercise(workout: Workout | null, id: string): WorkoutExercise | undefined {
  return workout?.exercises.find((exercise) => exercise.id === id);
}

export const useActiveWorkoutStore = create<ActiveWorkoutState>((set, get) => {
  // SQLite queues writes in order. Submit edits immediately to minimize the window
  // where an OS kill could lose unsaved values. flush waits for in-flight writes.
  const pending = new Set<Promise<void>>();
  /** Runs a write in the background and surfaces failure without blocking the lifter. */
  function persist(write: (db: Database) => Promise<void>, fullSnapshot = false): Promise<void> {
    const operation = write(getDb()).then(
      () => {
        // A successful timer update cannot repair an earlier failed set write.
        if (fullSnapshot && get().saveError) set({ saveError: null });
      },
      () => set({ saveError: SAVE_ERROR }),
    );
    pending.add(operation);
    void operation.then(() => pending.delete(operation));
    return operation;
  }

  /** Applies a structural change and rewrites the stored workout to match. */
  function changeStructure(change: (workout: Workout) => Workout): void {
    const current = get().workout;
    if (!current) return;
    const next = change(current);
    if (next === current) return;
    set({ workout: next });
    void persist((db) => saveActiveWorkout(db, next), true);
  }

  function changeMeta(change: (workout: Workout) => Workout): void {
    const current = get().workout;
    if (!current) return;
    const next = change(current);
    set({ workout: next });
    void persist((db) => saveWorkoutMeta(db, next));
  }

  function saveSetNow(setId: string, includeRest = false) {
    const workout = get().workout;
    const latest = findSet(workout, setId);
    if (!workout || !latest) return;
    if (includeRest) {
      void persist((db) =>
        db.transaction(async (tx) => {
          await saveSet(tx, latest);
          await saveWorkoutMeta(tx, workout);
        }),
      );
    } else void persist((db) => saveSet(db, latest));
  }

  function changeExercise(
    id: string,
    patch: Partial<Pick<WorkoutExercise, 'restSeconds' | 'notes'>>,
  ) {
    const current = get().workout;
    if (!current) return;
    const next = engine.updateExercise(current, id, patch);
    set({ workout: next });
    const exercise = findExercise(next, id);
    if (exercise) void persist((db) => saveExerciseMeta(db, exercise));
  }

  async function loadPrevious(exerciseIds: readonly string[]): Promise<void> {
    const missing = [...new Set(exerciseIds)].filter((id) => !(id in get().previous));
    if (missing.length === 0) return;
    try {
      const db = getDb();
      const loaded: Record<string, WorkoutSet[]> = {};
      for (const id of missing) loaded[id] = await getPreviousSets(db, id);
      set({ previous: { ...get().previous, ...loaded } });
    } catch {
      // Previous performance is a convenience; logging works without it.
    }
  }

  return {
    workout: null,
    previous: {},
    saveError: null,

    hydrate: async (workout) => {
      set({ workout, previous: {}, saveError: null });
      if (workout) await loadPrevious(workout.exercises.map((exercise) => exercise.exerciseId));
    },

    start: async (input) => {
      if (get().workout) return false;
      const workout = engine.createWorkout({ ...input, now: Date.now() });
      try {
        await saveActiveWorkout(getDb(), workout);
      } catch {
        set({ saveError: SAVE_ERROR });
        return false;
      }
      set({ workout, previous: {}, saveError: null });
      void loadPrevious(workout.exercises.map((exercise) => exercise.exerciseId));
      return true;
    },

    addExercise: (exercise) => {
      // Offer as many sets as were done last time; one when the exercise is new.
      const lastTime = get().previous[exercise.id]?.length ?? 0;
      changeStructure((workout) => engine.addExercise(workout, exercise, Math.max(1, lastTime)));
      void loadPrevious([exercise.id]);
    },
    removeExercise: (id) => changeStructure((workout) => engine.removeExercise(workout, id)),
    replaceExercise: (id, exercise) => {
      changeStructure((workout) => engine.replaceExercise(workout, id, exercise));
      void loadPrevious([exercise.id]);
    },
    moveExercise: (id, offset) =>
      changeStructure((workout) => engine.moveExercise(workout, id, offset)),

    setExerciseRest: (id, restSeconds) => changeExercise(id, { restSeconds }),
    setExerciseNotes: (id, notes) => changeExercise(id, { notes }),

    addSet: (id) => changeStructure((workout) => engine.addSet(workout, id)),
    removeSet: (id, setId) => changeStructure((workout) => engine.removeSet(workout, id, setId)),

    fillTarget: (block, setId, { weightKg, reps }) => {
      const current = get().workout;
      // Replacements keep block and set IDs, so also require the same immutable block.
      if (!current || findExercise(current, block.id) !== block) return false;
      if (current.exercises.filter((e) => e.exerciseId === block.exerciseId).length !== 1)
        return false;
      const first = block.sets.find((s) => s.setType === 'normal');
      if (
        !first ||
        first.id !== setId ||
        first.completedAt !== null ||
        first.weightKg !== null ||
        first.reps !== null ||
        first.rpe !== null ||
        first.durationS !== null ||
        first.distanceM !== null
      )
        return false;
      if (!Number.isSafeInteger(reps) || reps <= 0) return false;
      if (block.trackingType === 'weight_reps') {
        if (weightKg === null || !Number.isFinite(weightKg) || weightKg < 0) return false;
      } else if (block.trackingType !== 'reps_only' || weightKg !== null) return false;
      set({ workout: engine.updateSet(current, block.id, setId, { weightKg, reps }) });
      saveSetNow(setId);
      return true;
    },
    updateSet: (id, setId, patch) => {
      const current = get().workout;
      if (!current) return;
      set({ workout: engine.updateSet(current, id, setId, patch) });
      saveSetNow(setId);
    },

    toggleSet: (id, setId, restSeconds) => {
      const current = get().workout;
      const exercise = findExercise(current, id);
      if (!current || !exercise) return false;
      const wasCompleted = findSet(current, setId)?.completedAt != null;

      const position = exercise.sets.findIndex((item) => item.id === setId);
      const lastTime =
        get().previous[exercise.exerciseId]?.[engine.previousOffset(current, exercise) + position];
      const fallback: SetValues | null = lastTime ?? null;
      const now = Date.now();
      const result = engine.toggleSetCompleted(current, id, setId, now, fallback);
      if (!result.completed && !wasCompleted) return false;

      const next = result.completed
        ? engine.startRest(result.workout, restSeconds, now)
        : result.workout;
      set({ workout: next });
      saveSetNow(setId, result.completed);
      return true;
    },

    pause: () => changeMeta((workout) => engine.pauseWorkout(workout, Date.now())),
    resume: () => changeMeta((workout) => engine.resumeWorkout(workout, Date.now())),
    adjustRest: (delta) => changeMeta((workout) => engine.adjustRest(workout, delta, Date.now())),
    skipRest: () => changeMeta(engine.clearRest),
    setNotes: (notes) => changeMeta((workout) => ({ ...workout, notes })),

    flush: async () => {
      await Promise.all(pending);
    },

    retrySave: async () => {
      const latest = get().workout;
      if (latest) await persist((db) => saveActiveWorkout(db, latest), true);
    },

    finish: async () => {
      const current = get().workout;
      if (!current) return { status: 'empty' };
      const finished = engine.finishWorkout(current, Date.now());
      if (!finished) return { status: 'empty' };

      try {
        await get().flush();
        const records = await completeWorkout(getDb(), finished);
        set({ workout: null, previous: {}, saveError: null });
        // History, "last used" on exercises, and the week strip all changed.
        void queryClient.invalidateQueries({ queryKey: queryKeys.workouts });
        void queryClient.invalidateQueries({ queryKey: queryKeys.exercises });
        return { status: 'saved', workoutId: finished.id, records };
      } catch {
        set({ saveError: 'The workout could not be saved. Nothing was lost; try again.' });
        return { status: 'error' };
      }
    },

    discard: async () => {
      const current = get().workout;
      if (!current) return;
      await get().flush();
      try {
        await deleteWorkout(getDb(), current.id);
      } catch (error) {
        set({ saveError: 'Could not discard this workout. Your session is still open.' });
        throw error;
      }
      set({ workout: null, previous: {}, saveError: null });
    },
  };
});
