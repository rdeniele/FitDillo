import type { TrackingType } from '@/features/exercises/types';
import type { SetType } from '@/features/routines/types';

/** The values a set can record. Which ones apply depends on the tracking method. */
export interface SetValues {
  /** Load, added load or assistance, depending on the tracking method. */
  weightKg: number | null;
  reps: number | null;
  durationS: number | null;
  distanceM: number | null;
}

export interface WorkoutSet extends SetValues {
  id: string;
  setType: SetType;
  rpe: number | null;
  /** Routine targets captured when the workout started. Guidance only. */
  targetRepsMin: number | null;
  targetRepsMax: number | null;
  targetWeightKg: number | null;
  completedAt: number | null;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  /** Name and tracking method as they were when logged. */
  exerciseName: string;
  trackingType: TrackingType;
  restSeconds: number | null;
  notes: string;
  sets: WorkoutSet[];
}

export interface Workout {
  id: string;
  name: string;
  routineId: string | null;
  environmentId: string | null;
  status: 'active' | 'completed';
  startedAt: number;
  endedAt: number | null;
  /** Set while the workout clock is paused. */
  pausedAt: number | null;
  /** Total time spent paused before `pausedAt`. */
  pausedMs: number;
  /** Rest timer: when it ends and how long it was set for. Timestamps survive restarts. */
  restEndsAt: number | null;
  restTotalS: number | null;
  notes: string;
  exercises: WorkoutExercise[];
}

export interface WorkoutSummary {
  id: string;
  name: string;
  startedAt: number;
  endedAt: number;
  durationMs: number;
  exerciseCount: number;
  setCount: number;
  volumeKg: number;
  /** Improvements over a previous best; first-time baselines are not counted. */
  recordCount: number;
}
