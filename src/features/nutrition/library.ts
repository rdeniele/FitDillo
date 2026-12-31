import { z } from 'zod';
import type { SqlExecutor } from '@/db/types';
import { foodSchema, keys, total } from './log';

export const grams = z.number().min(0.01).max(100000);
const portion = z.object({ food: foodSchema, grams });
export type Portion = z.infer<typeof portion>;
const saved = z.object({
  id: z.string().min(1),
  barcode: z
    .string()
    .regex(/^(?:\d{8}|\d{12,14})$/)
    .nullable(),
  food: foodSchema,
  serving: grams,
  parts: z.array(portion),
  yieldGrams: grams,
});
export type Saved = z.infer<typeof saved>;

export function per100({ food, grams: mass }: Portion) {
  const scaled = { ...food };
  for (const key of keys) scaled[key] = (food[key] * 100) / grams.parse(mass);
  return foodSchema.parse(scaled);
}

export function recipe(name: string, parts: Portion[], yieldGrams: number) {
  const items = z.array(portion).nonempty().parse(parts);
  return per100({
    grams: yieldGrams,
    food: {
      name,
      ...total(items),
      source:
        'Recipe estimate · ' +
        items.map((p) => p.grams + ' g ' + p.food.name).join(', ') +
        ' · Yield ' +
        yieldGrams +
        ' g',
    },
  });
}

export function normalizeBarcode(code: string) {
  return /^\d{12,14}$/.test(code) ? code.padStart(14, '0') : code;
}

export async function listLibrary(db: SqlExecutor) {
  const rows = await db.all<{ snapshot: string }>(
    'SELECT snapshot FROM food_library ORDER BY rowid DESC',
  );
  return rows.map((r) => saved.parse(JSON.parse(r.snapshot)));
}
export async function updateLibrary(db: SqlExecutor, change: Saved | string) {
  if (typeof change === 'string') {
    await db.run('DELETE FROM food_library WHERE id=?', [change]);
    return;
  }
  const item = saved.parse(change);
  await db.run(
    'INSERT INTO food_library(id,barcode,snapshot) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET barcode=excluded.barcode,snapshot=excluded.snapshot',
    [item.id, item.barcode && normalizeBarcode(item.barcode), JSON.stringify(item)],
  );
}
