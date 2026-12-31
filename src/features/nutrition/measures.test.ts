import { foods } from './log';
import { measures, measuresForCup } from './measures';
import { searchReference } from './reference';
it('finds hotdogs offline with USDA serving sizes', () => {
  const list = searchReference('hotdog');
  expect(list).toEqual(searchReference('hot dogs'));
  const chicken = list.find((f) => f.source.includes('171624'))!;
  expect(measures(chicken).listed.some((o) => o.grams === 45)).toBe(true);
});
it('uses the food-specific cup mass', () => {
  const rice = foods.find((f) => f.source.includes('169757'))!;
  const { mass } = measures(rice);
  expect(mass).toBe(158);
  expect(measuresForCup(mass!).find((o) => o.label === 'Tablespoon')?.grams).toBe(158 / 16);
});
