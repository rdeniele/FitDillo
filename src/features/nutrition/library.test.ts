import { openTestDatabase } from '../../../tests/support/nodeConnection';
import { listLibrary, normalizeBarcode, recipe, updateLibrary } from './library';
import { foods } from './log';

it('accounts for cooked yield and matches padded UPCs', async () => {
  const db = await openTestDatabase();
  const rice = foods.find((f) => f.source.includes('169757'))!;
  const parts = [{ food: rice, grams: 200 }];
  const food = recipe('Porridge', parts, 400);
  expect(food.kcal).toBeCloseTo(65);
  expect(() => recipe('Empty', [], 100)).toThrow();
  const row = { id: '1', barcode: '123456789012', food, parts, serving: 150, yieldGrams: 400 };
  await updateLibrary(db, row);
  expect(await listLibrary(db)).toEqual([row]);
  expect(normalizeBarcode(row.barcode)).toEqual(normalizeBarcode('0123456789012'));
  await expect(updateLibrary(db, { ...row, id: '2', barcode: '0123456789012' })).rejects.toThrow();
  await updateLibrary(db, row.id);
  expect(await listLibrary(db)).toEqual([]);
});
