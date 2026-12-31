import { openTestDatabase } from '../../../tests/support/nodeConnection';
import { seedReferenceData } from '../exercises/exerciseRepo';
import { DEFAULT_PROFILE } from '../profile/types';
import { makePlan } from './plan';
import { defaults } from './model';
import { toRoutine } from './routine';
import { trainingToday } from './today';
import { createWorkout } from '../workout/engine';
import { saveActiveWorkout, loadActiveWorkout } from '../workout/workoutRepo';
import { retireDailyAlerts } from '@/boot/retireDailyAlerts';
const monday = new Date(2026, 0, 5);
const plan = makePlan(
  { profile: DEFAULT_PROFILE, place: null, year: 2026, p: {} },
  defaults({ days: 1 }),
);
it('uses local weekdays and distinguishes rest, unconfigured and completed days', () => {
  expect(trainingToday(monday, plan, []).suggestion?.day).toBe(0);
  expect(trainingToday(new Date(2026, 0, 11), plan, []).rest).toBe(true);
  expect(trainingToday(monday, undefined, []).rest).toBe(false);
  const done = {
    id: 'one',
    name: 'Upper',
    startedAt: 0,
    endedAt: monday.getTime() + 1000,
    durationMs: 1000,
    exerciseCount: 1,
    setCount: 1,
    volumeKg: 0,
    recordCount: 0,
  };
  expect(trainingToday(monday, plan, [done])).toEqual({ done, rest: false, suggestion: undefined });
  expect(trainingToday(new Date(2026, 0, 12), plan, [done]).suggestion).toBeDefined();
});
it('starts directly from a suggested day without creating a saved routine', async () => {
  const db = await openTestDatabase();
  try {
    await seedReferenceData(db);
    const template = toRoutine(plan.sessions[0]!, null);
    const w = createWorkout({
      name: template.name,
      routine: { ...template, id: null },
      environmentId: null,
      now: monday.getTime(),
    });
    await saveActiveWorkout(db, w);
    expect(await loadActiveWorkout(db)).toMatchObject({
      routineId: null,
      name: template.name,
      exercises: w.exercises,
    });
  } finally {
    await db.close();
  }
});
it('retires only legacy daily alerts and preserves archived entries on failure', async () => {
  const db = await openTestDatabase();
  try {
    await db.run(
      "INSERT INTO daily_events VALUES ('a','First','10:00','old'),('b','Second','11:00','retry')",
    );
    const cancel = jest.fn(async (id: string) => {
      if (id === 'retry') throw Error('offline');
    });
    await retireDailyAlerts(db, cancel);
    expect(await db.all('SELECT notification FROM daily_events ORDER BY id')).toEqual([
      { notification: null },
      { notification: 'retry' },
    ]);
    await retireDailyAlerts(db, cancel);
    expect(cancel.mock.calls).toEqual([['old'], ['retry'], ['retry']]);
  } finally {
    await db.close();
  }
});
