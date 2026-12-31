import type { TrainingEnvironment } from '@/features/environments/environmentRepo';
import type { WorkoutExercise, WorkoutSet } from './types';
import type { ExerciseSession } from './workoutRepo';

export interface ProgressionInput {
  exercise: WorkoutExercise;
  /** Most recent session first, as returned by getExerciseSessions. */
  sessions: ExerciseSession[];
  environment: TrainingEnvironment | null;
  equipmentIds: string[];
  dumbbellCount?: 1 | 2;
  now: number;
}

export interface TargetSuggestion {
  kind: 'hold' | 'reps' | 'load' | 'repeat';
  reason: string;
  target?: { weightKg: number | null; reps: number };
}

const MAX_AGE = 28 * 24 * 60 * 60 * 1000;
const HOLD = (reason: string): TargetSuggestion => ({ kind: 'hold', reason });
// Allow for re-entering a weight rounded to two decimals in kg or lb.
const sameWeight = (a: number, b: number) => Math.abs(a - b) <= 0.005;
const working = (set: WorkoutSet) => set.setType !== 'warmup';

function historyIssue(session: ExerciseSession, input: ProgressionInput, count: number) {
  const age = input.now - session.endedAt;
  if (!Number.isFinite(age) || age < 0 || age > MAX_AGE)
    return 'Log a recent session first. Comparisons cover the last 28 days.';
  if (session.trackingType !== input.exercise.trackingType)
    return 'The tracking method changed. Log a new baseline first.';
  const sets = session.sets.filter(working);
  if (sets.length < count || sets.some((s) => s.completedAt === null || !s.reps || s.reps < 1))
    return 'Log a full session with all your working sets before increasing.';
  if (sets.some((s) => s.setType !== 'normal' || (s.rpe ?? 0) >= 9))
    return 'The session included high effort, failure or drop sets. Choose a comfortable target manually.';
  if (input.exercise.trackingType === 'weight_reps') {
    const first = sets[0]?.weightKg;
    if (
      !first ||
      first <= 0 ||
      sets.some((s) => s.weightKg === null || !sameWeight(s.weightKg, first))
    )
      return 'Use a consistent working weight before comparing sessions.';
  }
  return null;
}

/** Optional first working set only. This function never writes a set or changes routine targets. */
export function suggestTarget(input: ProgressionInput): TargetSuggestion {
  const { exercise, sessions, environment, equipmentIds, dumbbellCount } = input;
  const weighted = exercise.trackingType === 'weight_reps';
  if (!weighted && exercise.trackingType !== 'reps_only')
    return HOLD('Suggestions are available for reps and weight with reps.');
  const planned = exercise.sets.filter(working);
  const first = planned[0];
  if (!first || planned.some((s) => s.setType !== 'normal'))
    return HOLD('Use standard working sets for a comparable target.');
  if (
    first.completedAt !== null ||
    first.reps !== null ||
    first.weightKg !== null ||
    first.rpe !== null
  )
    return HOLD('Your first working set already has an entry.');
  if (planned.some((s) => s.completedAt !== null || (s.rpe ?? 0) >= 9))
    return HOLD('Choose your target before logging working sets.');
  const [latest, prior] = sessions;
  if (!latest) return HOLD('Finish a workout with this exercise to establish a baseline.');
  const issue = historyIssue(latest, input, planned.length);
  if (issue) return HOLD(issue);
  const last = latest.sets.filter(working);
  const reps = last[0]?.reps;
  if (!reps) return HOLD('Log a working set with reps first.');
  const weightKg = weighted ? (last[0]?.weightKg ?? null) : null;
  const repeat = (reason: string): TargetSuggestion => ({
    kind: 'repeat',
    reason,
    target: { weightKg, reps },
  });
  if (environment && equipmentIds.some((id) => !environment.equipmentIds.includes(id)))
    return HOLD('This exercise needs equipment missing from your selected gym.');
  const inventories = equipmentIds.filter((id) => environment?.weightsKg?.[id]?.length);
  const equipment = inventories[0];
  if (weighted && inventories.length > 1)
    return HOLD('Several weight lists apply. Choose your load manually.');
  if (weighted && equipment === 'dumbbells' && !dumbbellCount)
    return HOLD('Choose how many dumbbells your logged weight represents.');
  const multiplier = equipment === 'dumbbells' ? (dumbbellCount ?? 1) : 1;
  const loads = equipment
    ? (environment?.weightsKg?.[equipment] ?? []).map((kg) => kg * multiplier).sort((a, b) => a - b)
    : [];
  if (weightKg !== null) {
    if (planned.some((s) => s.targetWeightKg !== null && !sameWeight(s.targetWeightKg, weightKg)))
      return HOLD('Your routine calls for a different load. Review that target first.');
    if (loads.length && !loads.some((kg) => sameWeight(kg, weightKg)))
      return HOLD('The last weight is missing from this gym’s list. Check the available weights.');
  }
  const min = first.targetRepsMin ?? first.targetRepsMax;
  const max = first.targetRepsMax ?? first.targetRepsMin;
  if (
    planned.some(
      (s) => s.targetRepsMin !== first.targetRepsMin || s.targetRepsMax !== first.targetRepsMax,
    )
  )
    return HOLD('Your sets have different rep targets. Follow the individual targets.');
  if (max !== null && reps > max)
    return HOLD(
      'Your last first set exceeded this routine’s rep limit. Follow the current target.',
    );
  if (min !== null && last.some((s) => (s.reps ?? 0) < min))
    return HOLD('Some working sets fell below your rep range. Choose a manageable target.');
  const addRep = (reason: string): TargetSuggestion => ({
    kind: 'reps',
    reason,
    target: { weightKg, reps: reps + 1 },
  });
  if (max !== null && reps < max)
    return addRep('All working sets reached the minimum. Try one more rep on the first set.');
  if (max !== null && last.some((s) => (s.reps ?? 0) < max))
    return repeat('Build the remaining sets to the top of your range first.');
  if (max !== null && !weighted)
    return repeat('You reached the top of your rep range. Review the routine before adding reps.');
  if (!prior || prior.workoutId === latest.workoutId || historyIssue(prior, input, last.length))
    return repeat('Repeat the first set until you have two comparable recent sessions.');
  const earlier = prior.sets.filter(working);
  if (
    earlier.length !== last.length ||
    (weightKg !== null && !sameWeight(earlier[0]?.weightKg ?? 0, weightKg))
  )
    return repeat('Repeat this set to establish two sessions with the same load and set count.');
  if (max === null || min === null) {
    if (last.some((s, i) => (s.reps ?? 0) < (earlier[i]?.reps ?? 0)))
      return repeat('Some reps dropped last time. Repeat the first set before adding reps.');
    return addRep('You matched or improved every set across two sessions. Try one extra rep.');
  }
  if (earlier.some((s) => (s.reps ?? 0) < max))
    return repeat(
      'Reach the top of your range on every set for two sessions before adding weight.',
    );
  if (!loads.length || weightKg === null)
    return repeat('You reached the top twice. Add available weights to your gym to compare loads.');
  const next = loads.find((kg) => kg > weightKg && !sameWeight(kg, weightKg));
  if (next === undefined || next > weightKg * 1.05 + 1e-8)
    return repeat('No higher listed weight is within a 5% increase. Keep the current load.');
  return {
    kind: 'load',
    target: { weightKg: next, reps: min },
    reason:
      'You reached the top on every set twice. Try the next listed load at the bottom of your range.',
  };
}
