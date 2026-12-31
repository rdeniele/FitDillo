import { foods } from './log';
import { term, parseProduct, cached } from './online';
it('matches chocolate offline and caches only complete product records', () => {
  expect(
    foods.filter((f) => term(f.name).includes(term('Chocolates'))).length,
  ).toBeGreaterThanOrEqual(3);
  const data = {
    code: '3017624010701',
    product_name: 'Example',
    nutriments: { 'energy-kcal_100g': 500, proteins_100g: 3, carbohydrates_100g: 55, fat_100g: 25 },
  };
  expect(parseProduct(data)?.food.fiberUnknown).toBe(true);
  const row = parseProduct({ ...data, nutriments: { ...data.nutriments, fiber_100g: 0 } });
  expect(row?.food.kcal).toBe(500);
  expect(cached(JSON.stringify([row]))).toEqual([row]);
  expect(cached('bad')).toEqual([]);
});
