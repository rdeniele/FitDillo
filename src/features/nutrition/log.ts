import { z } from 'zod';
import type { SqlExecutor } from '@/db/types';
import staples from './staples.json';
import portions from './portions.json';
import { dayKey } from '@/lib/time';
import { extraMeasures } from './reference';

export function servingOptions(food: Food) {
  const code = food.source.match(/^USDA SR Legacy 2018, FDC (\d+) /)?.[1];
  const options = portions.filter((option) => option.fdc === code);
  return options.length || !code ? options : extraMeasures(code);
}

export async function weeklyNutrition(db: SqlExecutor, end: Date) {
  const days = Array.from(
    { length: 7 },
    (_, index) => new Date(end.getFullYear(), end.getMonth(), end.getDate() - index),
  );
  const rows = await db.all<{ day: string; snapshot: string }>(
    'SELECT day,snapshot FROM food_log WHERE day BETWEEN ? AND ?',
    [dayKey(days[6]!), dayKey(end)],
  );
  const entries = rows.map((row) => ({ day: row.day, ...schema.parse(JSON.parse(row.snapshot)) }));
  const daily = days.map((date) => {
    const meals = entries.filter((e) => e.day === dayKey(date));
    return { date, amounts: meals.length ? total(meals) : null };
  });
  const count = daily.filter((day) => day.amounts !== null).length;
  const average = total(entries);
  if (count) for (const key of keys) average[key] /= count;
  return { daily, count, average: count ? average : null };
}

const value = z.number().finite().nonnegative();
const nutrients = z.object({
  kcal: value,
  protein: value,
  carbs: value,
  fat: value,
  fiber: value,
  fiberUnknown: z.boolean().optional(),
});
export type Food = z.infer<typeof foodSchema>;
export const meals = ['Breakfast', 'Lunch', 'Dinner', 'Snack'] as const;
export const foodSchema = nutrients.extend({
  name: z.string().trim().min(1),
  source: z.string().min(1),
  recipeGrams: value.positive().max(100000).optional(),
  labelGrams: value.positive().max(100000).optional(),
  labelPieces: z.number().int().min(1).max(10000).optional(),
});
const schema = z.object({
  id: z.string().min(1),
  meal: z.enum(meals),
  portion: z
    .object({
      label: z.string().min(1).max(500),
      grams: value.positive().max(100000),
      count: value.positive().max(10000000),
      approx: z.boolean().optional(),
    })
    .optional(),
  grams: value.positive().max(100000),
  food: foodSchema,
});
export type Entry = z.infer<typeof schema>;
export const keys = ['kcal', 'protein', 'carbs', 'fat', 'fiber'] as const;
export function total(rows: { food: Food; grams: number }[]) {
  const result = {
    kcal: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fiber: 0,
    fiberUnknown: rows.some((r) => r.food.fiberUnknown),
  };
  for (const row of rows) for (const key of keys) result[key] += (row.food[key] * row.grams) / 100;
  return result;
}

function estimate(name: string, parts: Record<string, number>): Food {
  const rows = Object.entries(parts).map(([id, grams]) => {
    const food = staples.find((f) => f.source.includes('FDC ' + id + ' '));
    if (!food) throw Error('Unknown ingredient');
    return { food, grams };
  });
  const mass = rows.reduce((sum, r) => sum + r.grams, 0);
  const amounts = total(rows);
  for (const key of keys) amounts[key] *= 100 / mass;
  return {
    name,
    ...amounts,
    recipeGrams: mass,
    source:
      'Recipe estimate · ' +
      rows.map((r) => r.grams + ' g ' + r.food.name).join(', ') +
      '. USDA SR Legacy ingredients, no cooking loss assumed.',
  };
}
export const foods: Food[] = [
  estimate('Sinangag · garlic rice', { 169757: 150, 169230: 5, 171412: 5 }),
  estimate('Chicken adobo · breast', { 171477: 120, 174277: 12, 172237: 15, 169230: 4, 171412: 4 }),
  estimate('Ginisang monggo', { 174257: 150, 170457: 40, 170000: 20, 169230: 4, 171412: 5 }),
  estimate('Bangsilog', { 171995: 90, 169757: 150, 169230: 5, 171412: 5, 173424: 50 }),
  estimate('Bacolod-style chicken inasal · breast approximation', {
    171477: 140,
    172237: 10,
    169230: 5,
    171412: 6,
  }),
  estimate('Garlic pork rice bowl', {
    168250: 90,
    169757: 150,
    169230: 4,
    171412: 6,
    174277: 8,
    170000: 20,
  }),
  ...staples,
];

export async function entries(db: SqlExecutor, day: string) {
  const rows = await db.all<{ snapshot: string }>(
    'SELECT snapshot FROM food_log WHERE day=? ORDER BY rowid',
    [day],
  );
  return rows.map((row) => schema.parse(JSON.parse(row.snapshot)));
}
export async function recentFoods(db: SqlExecutor) {
  const rows = await db.all<{ snapshot: string }>(
    'SELECT snapshot FROM food_log ORDER BY day DESC,rowid DESC LIMIT 60',
  );
  const unique = new Map<string, Entry>();
  for (const row of rows) {
    const item = schema.parse(JSON.parse(row.snapshot));
    if (!unique.has(item.food.name)) unique.set(item.food.name, item);
    if (unique.size === 5) break;
  }
  return [...unique.values()];
}
export async function saveEntry(db: SqlExecutor, day: string, entry: Entry) {
  const validated = schema.parse(entry);
  await db.run(
    'INSERT INTO food_log(id,day,snapshot) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET snapshot=excluded.snapshot',
    [entry.id, day, JSON.stringify(validated)],
  );
}
export function removeEntry(db: SqlExecutor, id: string) {
  return db.run('DELETE FROM food_log WHERE id=?', [id]);
}
