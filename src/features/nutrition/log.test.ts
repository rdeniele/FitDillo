import { openTestDatabase } from '../../../tests/support/nodeConnection';
import { entries, foods, saveEntry, removeEntry, total, type Entry } from './log';
it('stores portions and keeps days separate', async () => {
  const db = await openTestDatabase();
  const day = '2026-12-30';
  const row: Entry = {
    id: 'rice',
    meal: 'Lunch',
    grams: 150,
    food: foods.find((f) => f.source.includes('FDC 169757 '))!,
  };
  await saveEntry(db, day, row);
  expect(total(await entries(db, day)).kcal).toBeCloseTo(195);
  expect(await entries(db, '2026-12-29')).toEqual([]);
  await saveEntry(db, day, { ...row, grams: 100 });
  expect(total(await entries(db, day)).kcal).toBeCloseTo(130);
  await expect(saveEntry(db, day, { ...row, grams: -1 })).rejects.toThrow();
  await removeEntry(db, row.id);
  expect(await entries(db, day)).toEqual([]);
});
