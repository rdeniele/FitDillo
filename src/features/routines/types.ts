import type { TrackingType } from '@/features/exercises/types';

export const SET_TYPES = ['normal', 'warmup', 'drop', 'failure'] as const;
export type SetType = (typeof SET_TYPES)[number];

export const SET_TYPE_LABELS: Record<SetType, string> = {
  normal: 'Working set',
  warmup: 'Warm-up',
  drop: 'Drop set',
  failure: 'To failure',
};

/** Shown in place of the set number. Working sets show their number instead. */
export const SET_TYPE_MARKS: Record<Exclude<SetType, 'normal'>, string> = {
  warmup: 'W',
  drop: 'D',
  failure: 'F',
};

export interface RoutineSet {
  id: string;
  setType: SetType;
  repsMin: number | null;
  repsMax: number | null;
  weightKg: number | null;
}

export interface RoutineExercise {
  id: string;
  exerciseId: string;
  /** Current name and tracking method of the exercise, read at load time. */
  exerciseName: string;
  trackingType: TrackingType;
  restSeconds: number | null;
  notes: string;
  sets: RoutineSet[];
}

export interface Routine {
  id: string;
  name: string;
  notes: string;
  environmentId: string | null;
  exercises: RoutineExercise[];
}

export interface RoutineSummary {
  id: string;
  name: string;
  exerciseNames: string[];
  setCount: number;
}

/** "3 sets · 8–12 reps", "4 sets · 5 reps" or "3 sets" depending on what is configured. */
export function describeRoutineSets(sets: readonly RoutineSet[]): string {
  const count = `${sets.length} ${sets.length === 1 ? 'set' : 'sets'}`;
  const first = sets.find((set) => set.setType !== 'warmup') ?? sets[0];
  if (!first || (first.repsMin === null && first.repsMax === null)) return count;
  const low = first.repsMin ?? first.repsMax;
  const high = first.repsMax ?? first.repsMin;
  return `${count} · ${low === high ? low : `${low}–${high}`} reps`;
}
