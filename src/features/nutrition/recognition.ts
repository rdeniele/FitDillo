import classes from './classes.json';
import { foods, type Food } from './log';
import { normalize, searchReference } from './reference';

export type Prediction = { name: string; score: number };
export function predict(values: unknown): Prediction[] {
  if (
    !Array.isArray(values) ||
    values.length !== classes.length ||
    !values.every((x) => typeof x === 'number' && Number.isFinite(x))
  )
    throw Error('Invalid classifier response');
  const max = Math.max(...values);
  const weights = values.map((x) => Math.exp(x - max));
  const sum = weights.reduce((a, b) => a + b, 0);
  return classes
    .map((name, i) => ({ name, score: weights[i]! / sum }))
    .sort((a, b) => b.score - a.score)
    .filter((p) => p.score >= 0.06)
    .slice(0, 3);
}
const aliases: Record<string, string[]> = {
  'fried rice': ['sinangag', 'rice fried'],
  'spring rolls': ['lumpia', 'egg roll'],
  'chicken wings': ['chicken wing'],
  'grilled salmon': ['salmon dry heat'],
  lasagna: ['lasagne'],
  omelette: ['omelet'],
  donuts: ['doughnut'],
  pancakes: ['pancake'],
  sashimi: ['salmon raw', 'tuna raw'],
  'cup cakes': ['cupcake'],
  gyoza: ['dumpling'],
  steak: ['beef steak grilled'],
  sushi: ['sushi'],
  ramen: ['noodles ramen'],
  'spaghetti bolognese': ['spaghetti meat sauce'],
  'chicken curry': ['curry chicken'],
  'filet mignon': ['beef tenderloin'],
};
export function suggestedFoods(name: string, local: Food[]) {
  const terms = [normalize(name), ...(aliases[name] ?? [])];
  const found = [...local, ...foods].filter((food) =>
    terms.some((t) => normalize(food.name).includes(t)),
  );
  for (const t of terms) {
    if (found.length >= 6) break;
    found.push(...searchReference(t));
  }
  return [...new Map(found.map((f) => [f.name + '|' + f.source, f])).values()].slice(0, 6);
}
