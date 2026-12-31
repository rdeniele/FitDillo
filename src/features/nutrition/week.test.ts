import { openTestDatabase } from '../../../tests/support/nodeConnection';
import { foods, saveEntry, servingOptions, weeklyNutrition } from './log';
it('uses real cup weights and excludes unlogged days across year boundaries', async () => {
  const db = await openTestDatabase();
  const food = foods.find((f) => f.source.includes('169757'))!;
  expect(servingOptions(food)).toContainEqual(
    expect.objectContaining({ label: '1 cup', grams: 158 }),
  );
  for (const [id, day, grams] of [
    ['a', '2026-12-25', 100],
    ['b', '2026-12-26', 100],
    ['c', '2027-01-01', 200],
  ] as const) {
    await saveEntry(db, day, { id, grams, food, meal: 'Lunch' });
  }
  const week = await weeklyNutrition(db, new Date(2027, 0, 1));
  expect(week.count).toBe(2);
  expect(week.daily).toHaveLength(7);
  expect(week.average?.kcal).toBeCloseTo(195);
});
