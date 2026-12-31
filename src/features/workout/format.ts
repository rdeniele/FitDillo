import type { TrackingType } from '@/features/exercises/types';
import { formatDay, formatDuration, formatSeconds } from '@/lib/time';
import { formatNumber, fromKg, fromMetres, type DistanceUnit, type WeightUnit } from '@/lib/units';

import type { SetValues, WorkoutSummary } from './types';

/** "Wed, Dec 30 · 12 sets · 45 min", the second line of a workout in a list. */
export function describeWorkoutSummary(workout: WorkoutSummary): string {
  const sets = `${workout.setCount} ${workout.setCount === 1 ? 'set' : 'sets'}`;
  return `${formatDay(workout.endedAt)} · ${sets} · ${formatDuration(workout.durationMs)}`;
}

export interface DisplayUnits {
  weight: WeightUnit;
  distance: DistanceUnit;
}

/**
 * One set in a compact, readable form: "80 kg × 5", "+10 kg × 8", "12 reps", "1:30",
 * "5 km in 25:00". Returns an empty string when the set holds nothing to show.
 */
export function formatSet(trackingType: TrackingType, set: SetValues, units: DisplayUnits): string {
  const weight = set.weightKg === null ? null : formatNumber(fromKg(set.weightKg, units.weight));
  const reps = set.reps;

  switch (trackingType) {
    case 'weight_reps':
      if (weight === null || reps === null) return '';
      return `${weight} ${units.weight} × ${reps}`;
    case 'reps_only':
      return reps === null ? '' : `${reps} reps`;
    case 'weighted_bodyweight':
      if (reps === null) return '';
      return set.weightKg ? `+${weight} ${units.weight} × ${reps}` : `${reps} reps`;
    case 'assisted_bodyweight':
      if (reps === null) return '';
      return set.weightKg ? `−${weight} ${units.weight} × ${reps}` : `${reps} reps`;
    case 'duration':
      return set.durationS === null ? '' : formatSeconds(set.durationS);
    case 'distance_duration': {
      const distance =
        set.distanceM === null
          ? null
          : `${formatNumber(fromMetres(set.distanceM, units.distance))} ${units.distance}`;
      const duration = set.durationS === null ? null : formatSeconds(set.durationS);
      if (distance && duration) return `${distance} in ${duration}`;
      return distance ?? duration ?? '';
    }
  }
}

/** Column heading for the weight field, which means different things per method. */
export function weightColumnLabel(trackingType: TrackingType, unit: WeightUnit): string {
  if (trackingType === 'weighted_bodyweight') return `+${unit}`;
  if (trackingType === 'assisted_bodyweight') return `−${unit}`;
  return unit;
}

/** "8–12 reps" style guidance from a routine target, or an empty string. */
export function formatRepTarget(min: number | null, max: number | null): string {
  const low = min ?? max;
  const high = max ?? min;
  if (low === null || high === null) return '';
  return low === high ? `${low}` : `${low}–${high}`;
}
