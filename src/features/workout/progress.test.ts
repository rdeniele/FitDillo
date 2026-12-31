import { createSet } from './engine';
import { progressSeries } from './progress';
import type { WorkoutSet } from './types';

const session = (time: number, ...sets: WorkoutSet[]) => ({
  trackingType: 'weight_reps' as const,
  workoutId: String(time),
  endedAt: time,
  workoutName: 'Push',
  sets,
});

it('shows the best working set per workout in chronological order', () => {
  const set = (weightKg: number) => createSet({ weightKg, reps: 8, completedAt: 1 });
  const list = [
    session(3, set(20), set(25), { ...set(30), setType: 'warmup' }),
    session(2, { ...set(21), completedAt: null }),
    session(1, set(15)),
  ];
  expect(progressSeries('weight_reps', list).points.map((p) => p.value)).toEqual([15, 25]);
  expect(list[0]?.endedAt).toBe(3);
});

it('does not confuse added weight or assistance with reps', () => {
  const list = [session(1, createSet({ weightKg: 40, reps: 7, completedAt: 1 }))];
  expect(progressSeries('assisted_bodyweight', list).points[0]?.value).toBe(7);
  expect(progressSeries('weighted_bodyweight', list).points[0]?.value).toBe(7);
});
