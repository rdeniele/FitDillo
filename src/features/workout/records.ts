import type { TrackingType } from '@/features/exercises/types';
import { formatSeconds } from '@/lib/time';
import {
  formatDistance,
  formatNumber,
  formatWeight,
  type DistanceUnit,
  type WeightUnit,
} from '@/lib/units';

import type { WorkoutSet } from './types';

export const RECORD_KINDS = [
  'max_weight',
  'est_1rm',
  'max_set_volume',
  'max_reps',
  'max_duration',
  'max_distance',
] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

export const RECORD_LABELS: Record<RecordKind, string> = {
  max_weight: 'Heaviest weight',
  est_1rm: 'Estimated one-rep max',
  max_set_volume: 'Most volume in a set',
  max_reps: 'Most reps',
  max_duration: 'Longest time',
  max_distance: 'Longest distance',
};

export type RecordValues = Partial<Record<RecordKind, number>>;

export interface DetectedRecord {
  kind: RecordKind;
  value: number;
  /** Null when there was nothing to beat: a first-time baseline rather than a record. */
  previousValue: number | null;
  setId: string;
}

/**
 * Estimated one-rep max using the Epley formula, weight x (1 + reps / 30). An estimate
 * only; it is not offered above 12 reps where the formula stops being meaningful.
 */
export function estimateOneRepMax(weightKg: number, reps: number): number | null {
  if (weightKg <= 0 || reps < 1 || reps > 12) return null;
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}

/** What a single finished set could set a record in, for its tracking method. */
export function recordValuesForSet(trackingType: TrackingType, set: WorkoutSet): RecordValues {
  const weight = set.weightKg ?? 0;
  const reps = set.reps ?? 0;
  const values: RecordValues = {};

  switch (trackingType) {
    case 'weight_reps': {
      if (weight > 0 && reps > 0) {
        values.max_weight = weight;
        values.max_set_volume = weight * reps;
        const oneRepMax = estimateOneRepMax(weight, reps);
        if (oneRepMax !== null) values.est_1rm = oneRepMax;
      }
      break;
    }
    case 'weighted_bodyweight':
      if (reps > 0) values.max_reps = reps;
      if (weight > 0 && reps > 0) values.max_weight = weight;
      break;
    case 'reps_only':
    case 'assisted_bodyweight':
      if (reps > 0) values.max_reps = reps;
      break;
    case 'duration':
      if ((set.durationS ?? 0) > 0) values.max_duration = set.durationS ?? 0;
      break;
    case 'distance_duration':
      if ((set.distanceM ?? 0) > 0) values.max_distance = set.distanceM ?? 0;
      if ((set.durationS ?? 0) > 0) values.max_duration = set.durationS ?? 0;
      break;
  }
  return values;
}

const EPSILON = 1e-9;

/**
 * Compares one exercise's finished sets with its previous bests. Warm-up sets never set
 * records. At most one record per kind is returned: the best set of the session.
 */
export function detectRecords(
  trackingType: TrackingType,
  sets: readonly WorkoutSet[],
  previousBests: RecordValues,
): DetectedRecord[] {
  const sessionBest = new Map<RecordKind, { value: number; setId: string }>();
  for (const set of sets) {
    if (set.completedAt === null || set.setType === 'warmup') continue;
    const values = recordValuesForSet(trackingType, set);
    for (const kind of RECORD_KINDS) {
      const value = values[kind];
      if (value === undefined) continue;
      const best = sessionBest.get(kind);
      if (!best || value > best.value + EPSILON) sessionBest.set(kind, { value, setId: set.id });
    }
  }

  const records: DetectedRecord[] = [];
  for (const kind of RECORD_KINDS) {
    const best = sessionBest.get(kind);
    if (!best) continue;
    const previous = previousBests[kind];
    if (previous === undefined || best.value > previous + EPSILON) {
      records.push({ kind, ...best, previousValue: previous ?? null });
    }
  }
  return records;
}

export function formatRecordValue(
  kind: RecordKind,
  value: number,
  units: { weight: WeightUnit; distance: DistanceUnit },
): string {
  switch (kind) {
    case 'max_weight':
    case 'est_1rm':
    case 'max_set_volume':
      return formatWeight(value, units.weight);
    case 'max_reps':
      return `${formatNumber(value, 0)} reps`;
    case 'max_duration':
      return formatSeconds(value);
    case 'max_distance':
      return formatDistance(value, units.distance);
  }
}
