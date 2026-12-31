import type { TrackingType } from '@/features/exercises/types';

import { detectRecords, type RecordKind } from './records';
import type { ExerciseSession } from './workoutRepo';

const metric: Record<TrackingType, RecordKind> = {
  weight_reps: 'max_weight',
  weighted_bodyweight: 'max_reps',
  assisted_bodyweight: 'max_reps',
  reps_only: 'max_reps',
  duration: 'max_duration',
  distance_duration: 'max_distance',
};

/** Sessions arrive newest first. Skip missing measures instead of drawing false zeroes. */
export function progressSeries(tracking: TrackingType, sessions: readonly ExerciseSession[]) {
  const kind = metric[tracking];
  const points = sessions
    .flatMap(({ workoutId, endedAt, sets }) => {
      const best = detectRecords(tracking, sets, {}).find((record) => record.kind === kind);
      return best ? [{ workoutId, endedAt, value: best.value }] : [];
    })
    .reverse();
  return { kind, points };
}
