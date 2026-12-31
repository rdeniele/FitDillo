import { TRACKING_FIELDS } from '@/features/exercises/catalog';
import { newRoutineExercise, newRoutineSet } from './routineRepo';
import {
  SET_TYPES,
  type Routine,
  type RoutineExercise,
  type RoutineSet,
  type SetType,
} from './types';

/** Pure edits to a routine being built. Each returns a new routine. */

export const MAX_SETS = 20;

function mapExercise(
  routine: Routine,
  routineExerciseId: string,
  change: (exercise: RoutineExercise) => RoutineExercise,
): Routine {
  return {
    ...routine,
    exercises: routine.exercises.map((exercise) =>
      exercise.id === routineExerciseId ? change(exercise) : exercise,
    ),
  };
}

export function removeRoutineExercise(routine: Routine, routineExerciseId: string): Routine {
  return {
    ...routine,
    exercises: routine.exercises.filter((exercise) => exercise.id !== routineExerciseId),
  };
}

export function replaceRoutineExercise(
  routine: Routine,
  id: string,
  replacement: Parameters<typeof newRoutineExercise>[0],
) {
  return mapExercise(routine, id, (block) => {
    if (block.exerciseId === replacement.id) return block;
    const reps = TRACKING_FIELDS[replacement.trackingType].includes('reps');
    return {
      ...block,
      exerciseId: replacement.id,
      exerciseName: replacement.name,
      trackingType: replacement.trackingType,
      notes: '',
      sets: block.sets.map((set) => ({
        ...set,
        repsMin: reps ? set.repsMin : null,
        repsMax: reps ? set.repsMax : null,
        // A different lift may use a very different load even when both track weight.
        weightKg: null,
      })),
    };
  });
}

export function moveRoutineExercise(
  routine: Routine,
  routineExerciseId: string,
  offset: -1 | 1,
): Routine {
  const from = routine.exercises.findIndex((exercise) => exercise.id === routineExerciseId);
  const moving = routine.exercises[from];
  const displaced = routine.exercises[from + offset];
  if (!moving || !displaced) return routine;
  const exercises = [...routine.exercises];
  exercises[from] = displaced;
  exercises[from + offset] = moving;
  return { ...routine, exercises };
}

/** Grows by repeating the last set's plan, or shrinks from the end. Always at least one. */
export function setRoutineSetCount(
  routine: Routine,
  routineExerciseId: string,
  count: number,
): Routine {
  const target = Math.min(MAX_SETS, Math.max(1, Math.round(count)));
  return mapExercise(routine, routineExerciseId, (exercise) => {
    if (target <= exercise.sets.length) {
      return { ...exercise, sets: exercise.sets.slice(0, target) };
    }
    const last = exercise.sets[exercise.sets.length - 1];
    const template = {
      // A warm-up is followed by working sets, not by more warm-ups.
      setType: last && last.setType !== 'warmup' ? last.setType : ('normal' as SetType),
      repsMin: last?.repsMin ?? null,
      repsMax: last?.repsMax ?? null,
      weightKg: last?.weightKg ?? null,
    };
    const added = Array.from({ length: target - exercise.sets.length }, () =>
      newRoutineSet(template),
    );
    return { ...exercise, sets: [...exercise.sets, ...added] };
  });
}

/** Applies one rep range to every set. A reversed range is put the right way round. */
export function setRoutineRepRange(
  routine: Routine,
  routineExerciseId: string,
  min: number | null,
  max: number | null,
): Routine {
  const [repsMin, repsMax] = min !== null && max !== null && min > max ? [max, min] : [min, max];
  return mapExercise(routine, routineExerciseId, (exercise) => ({
    ...exercise,
    sets: exercise.sets.map((set) => ({ ...set, repsMin, repsMax })),
  }));
}

export function updateRoutineExercise(
  routine: Routine,
  routineExerciseId: string,
  patch: Partial<Pick<RoutineExercise, 'restSeconds' | 'notes'>>,
): Routine {
  return mapExercise(routine, routineExerciseId, (exercise) => ({ ...exercise, ...patch }));
}

export function updateRoutineSet(
  routine: Routine,
  routineExerciseId: string,
  setId: string,
  patch: Partial<Omit<RoutineSet, 'id'>>,
): Routine {
  return mapExercise(routine, routineExerciseId, (exercise) => ({
    ...exercise,
    sets: exercise.sets.map((set) => (set.id === setId ? { ...set, ...patch } : set)),
  }));
}

export function nextSetType(current: SetType): SetType {
  return SET_TYPES[(SET_TYPES.indexOf(current) + 1) % SET_TYPES.length] ?? 'normal';
}

/** A routine can be saved once it has a name and at least one exercise. */
export function isRoutineSavable(routine: Routine): boolean {
  return routine.name.trim().length > 0 && routine.exercises.length > 0;
}
