import { openTestDatabase } from '../../../tests/support/nodeConnection';
import { foods, saveEntry, entries, recentFoods, weeklyNutrition, total } from './log';
import { initialSelection, portionMass, unitsFor, preview } from './measures';
import { searchReference } from './reference';
import { parseProduct } from './online';

it('scales a USDA half breast correctly and offers a palm for visual logging', () => {
  const chicken = foods.find((f) => f.name.startsWith('Manok'))!;
  const choice = initialSelection(chicken);
  expect(choice.unit.label).toMatch(/^Breast/);
  expect(portionMass({ ...choice, count: '0.5' })).toBe(86);
  expect(unitsFor(chicken).find((o) => o.label === 'Palm')?.grams).toBe(85);
  expect(searchReference('chicken breasts')).toEqual(searchReference('chicken breast'));
});
it('distinguishes drumsticks, candy and chocolate by piece', () => {
  const leg = searchReference('chicken drumsticks').find((f) => f.source.includes('172376'))!;
  expect(initialSelection(leg).unit.grams).toBe(96);
  const candy = searchReference('hard candy').find((f) => f.name === 'Candies, hard')!;
  expect(portionMass({ ...initialSelection(candy), count: '3' })).toBe(18);
  const bar = foods.find((f) => f.name === 'Milk chocolate')!;
  expect(initialSelection(bar).unit).toMatchObject({ label: 'Square', approx: true });
  expect(preview(bar)).not.toContain('100 g');
  expect(portionMass({ ...initialSelection(bar), count: '2,5' })).toBe(12.5);
});
it('uses label mass per piece and refuses to interpret volume as weight', () => {
  const product = {
    code: '3017624010701',
    product_name: 'Sample',
    nutriments: { 'energy-kcal_100g': 430, proteins_100g: 9, carbohydrates_100g: 55, fat_100g: 20 },
  };
  const pieces = parseProduct({ ...product, serving_size: '4 pieces (32 g)' })!.food;
  expect(initialSelection(pieces).unit).toMatchObject({ label: 'Piece', grams: 8 });
  const drink = parseProduct({ ...product, serving_size: '200 ml' })!.food;
  expect(portionMass(initialSelection(drink))).toBeNull();
  expect(unitsFor(drink, 180).find((o) => o.label === 'Medium bowl')?.grams).toBe(270);
});
it('keeps portion snapshots through repeat logging and excludes missing days from averages', async () => {
  const db = await openTestDatabase();
  const food = foods.find((f) => f.name.startsWith('Kanin'))!;
  const unit = unitsFor(food).find((u) => u.label === 'Cupped hand')!;
  const portion = { ...unit, count: 2 };
  const grams = portionMass({ unit, count: '2' })!;
  expect(grams).toBe(158);
  const entry = { id: 'rice', food, grams, portion, meal: 'Lunch' as const };
  await saveEntry(db, '2026-02-07', entry);
  expect(await entries(db, '2026-02-07')).toEqual([entry]);
  expect((await recentFoods(db))[0]?.portion).toEqual(portion);
  const week = await weeklyNutrition(db, new Date(2026, 1, 7));
  expect(week.count).toBe(1);
  expect(week.average?.kcal).toBeCloseTo(total([entry]).kcal);
  expect(week.daily[1]?.amounts).toBeNull();
});
it('rejects invalid quantities and honors manual serving sizes', () => {
  const choice = initialSelection(foods[0]!, 67);
  expect(portionMass(choice)).toBe(67);
  for (const count of ['0', '-1', 'bad', '100000'])
    expect(portionMass({ ...choice, count })).toBeNull();
});
