import { predict, suggestedFoods } from './recognition';
import classes from './classes.json';

it('maps Food-101 logits to labels and abstains on flat or invalid input', () => {
  const scores = Array<number>(101).fill(0);
  expect(predict(scores)).toEqual([]);
  expect(() => predict([])).toThrow();
  expect(() => predict([...scores.slice(1), NaN])).toThrow();
  scores[55] = 10;
  expect(predict(scores)[0]?.name).toBe('hot dog');
  expect(predict(scores)[0]!.score).toBeGreaterThan(0.98);
  expect(new Set(classes).size).toBe(101);
});
it('returns reviewable local choices for common photos', () => {
  expect(suggestedFoods('hot dog', []).some((f) => f.name.includes('Hot dog'))).toBe(true);
  expect(suggestedFoods('fried rice', []).some((f) => f.name.includes('Sinangag'))).toBe(true);
});
