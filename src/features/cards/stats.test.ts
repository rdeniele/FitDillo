import { openTestDatabase, openEmptyDatabase } from '../../../tests/support/nodeConnection';
import { migrate } from '@/db/migrate';
import { migrations } from '@/db/migrations';
import { seedReferenceData } from '../exercises/exerciseRepo';
import {
  addExercise,
  createWorkout,
  updateSet,
  toggleSetCompleted,
  finishWorkout,
} from '../workout/engine';
import { completeWorkout, getWorkoutRecords } from '../workout/workoutRepo';
import { saveEntry } from '../nutrition/log';
import { dayKey } from '@/lib/time';
import { checkinCard, musclesFor, workoutCard, consistency } from './stats';
import { progress, datesFor, buckets } from '../insights/progress';
import { snapshot, replaceRecords } from '../privacy/archive';

it('preserves old check-ins, accepts old backups and allows stats alone', async () => {
  const db = await openEmptyDatabase();
  try {
    await migrate(db, migrations.slice(0, 9));
    await db.run("INSERT INTO checkins(day,weight) VALUES ('2026-01-01',70)");
    const backup = await snapshot(db);
    await migrate(db, migrations);
    expect(await db.first('SELECT weight FROM checkins')).toEqual({ weight: 70 });
    await replaceRecords(db, backup);
    await db.run("INSERT INTO checkins(day) VALUES ('2026-01-02')");
    expect(await db.all('SELECT day FROM checkins')).toHaveLength(2);
  } finally {
    await db.close();
  }
});
it('uses local calendar days, leap years and distinct training days', () => {
  const end = new Date(2024, 2, 31);
  expect(datesFor(end, '1 month')).toHaveLength(31);
  expect(datesFor(end, '1 year')).toHaveLength(366);
  expect(datesFor(end, '360 days')).toHaveLength(360);
  expect(consistency(end, [+end, +end + 3600000, +new Date(2024, 2, 30)])).toEqual({
    week: 2,
    streak: 2,
  });
});
it('uses completed lifting snapshots and logged portions without double counting', async () => {
  const db = await openTestDatabase();
  try {
    await seedReferenceData(db);
    const date = new Date(2026, 0, 7);
    const day = dayKey(date);
    await db.run("INSERT INTO checkins(day,weight) VALUES ('2026-01-04',71),('2026-01-07',70)");
    await saveEntry(db, day, {
      id: 'one',
      meal: 'Dinner',
      grams: 150,
      food: {
        name: 'Example',
        source: 'Test',
        kcal: 200,
        protein: 12,
        carbs: 20,
        fat: 8,
        fiber: 1,
      },
    });
    for (const kg of [40, 50]) {
      const now = +date + kg * 360000;
      let w = addExercise(
        createWorkout({ name: 'Legs', environmentId: null, now }),
        { id: 'barbell_back_squat', name: 'Squat', trackingType: 'weight_reps' },
        1,
      );
      const e = w.exercises[0]!,
        id = e.sets[0]!.id;
      w = updateSet(w, e.id, id, { weightKg: kg, reps: 10 });
      const finished = finishWorkout(
        toggleSetCompleted(w, e.id, id, now + 60000).workout,
        now + 120000,
      )!;
      await completeWorkout(db, finished);
      const muscles = await musclesFor(db, w.id);
      expect(muscles).toContain('Quads');
      const card = workoutCard(finished, await getWorkoutRecords(db, w.id), 'kg', muscles);
      expect(card.stats[3]?.value).toBe('10');
      if (kg === 40) expect(card.stats[5]?.value).toBe('0');
    }
    const days = await progress(db, date, '7 days');
    expect(days.at(-1)).toMatchObject({
      sessions: 2,
      training: 1,
      sets: 2,
      volume: 900,
      kcal: 300,
      protein: 18,
      food: 1,
    });
    expect(days.at(-1)?.muscles.get('quads')).toBe(900);
    expect(buckets(days, (d) => d.volume).at(-1)?.value).toBe(900);
    const data = await checkinCard(db, day, 'kg', 3, { kcal: 2000 });
    expect(Object.fromEntries(data.stats.map((s) => [s.label, s.value]))).toMatchObject({
      'Days this week': '1 / 3',
      'Weight change': '-1 kg',
      'Best lift gain · 7d': '+10 kg',
      'Energy · kcal': '300 / 2000',
    });
  } finally {
    await db.close();
  }
});
