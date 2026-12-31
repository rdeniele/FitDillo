import { completedSets } from './engine';
import type { Workout } from './types';

/** Show the most recently worked incomplete exercise, then the next unlogged block. */
export function sessionProgress(workout: Workout) {
  let completed = 0;
  let total = 0;
  let current: string | undefined;
  let recent = -Infinity;
  for (const exercise of workout.exercises) {
    const logged = completedSets(exercise);
    completed += logged.length;
    total += exercise.sets.length;
    if (logged.length === exercise.sets.length) continue;
    const time = logged.reduce(
      (latest, set) => Math.max(latest, set.completedAt ?? -Infinity),
      -Infinity,
    );
    if (!current || time > recent) {
      recent = time;
      current = exercise.exerciseName;
    }
  }
  return {
    completed,
    total,
    current: current ?? (total ? 'All sets complete' : 'Add an exercise'),
  };
}
