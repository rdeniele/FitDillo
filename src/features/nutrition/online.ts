import { z } from 'zod';
import { normalize } from './reference';
import { foodSchema } from './log';
import { normalizeBarcode } from './library';
const products = z.array(z.object({ code: z.string(), food: foodSchema }));
export const cacheKey = 'nutrition.publicProducts';
export function cached(value?: string) {
  try {
    return products.parse(JSON.parse(value ?? '[]'));
  } catch {
    return [];
  }
}
export function term(text: string) {
  return normalize(text);
}
const product = z.object({
  code: z.string().regex(/^\d{8,14}$/),
  product_name: z.string().trim().min(1).max(220),
  brands: z
    .union([z.string(), z.array(z.string()).transform((values) => values.join(', '))])
    .optional(),
  serving_size: z.unknown().optional(),
  nutriments: z.record(z.string(), z.unknown()),
});
export function parseProduct(input: unknown) {
  const p = product.safeParse(input);
  if (!p.success) return;
  const { product_name, brands, code, nutriments: n } = p.data;
  // Use only explicit mass on a serving label. Never equate mL to grams.
  const serving = typeof p.data.serving_size === 'string' ? p.data.serving_size : '';
  const mass = serving.match(/(?:^|[\s(])(\d+(?:[.,]\d+)?)\s*(?:g|grams?)\b/i);
  const labelGrams = Number(mass?.[1]?.replace(',', '.'));
  const pieces = serving.match(
    /(?:^|[\s(])(\d+)\s*(?:pcs?|pieces?|squares?|slices?|cookies?|bars?|candies|tablets?)\b/i,
  );
  const labelPieces = Number(pieces?.[1]);
  const food = foodSchema.safeParse({
    ...(labelGrams > 0 && labelGrams <= 100000
      ? { labelGrams, ...(labelPieces > 0 && labelPieces <= 10000 ? { labelPieces } : {}) }
      : {}),
    name: [product_name, brands?.slice(0, 60)].filter(Boolean).join(' · '),
    source: 'Open Food Facts (ODbL) · ' + code + ' · Verify the package label.',
    kcal: n['energy-kcal_100g'],
    protein: n.proteins_100g,
    carbs: n.carbohydrates_100g,
    fat: n.fat_100g,
    fiber: n.fiber_100g ?? 0,
    fiberUnknown: n.fiber_100g == null,
  });
  if (
    !food.success ||
    food.data.kcal > 1000 ||
    Math.max(food.data.protein, food.data.carbs, food.data.fat, food.data.fiber) > 100
  )
    return;
  return { code: normalizeBarcode(code), food: food.data };
}
let next = 0;
export async function lookup(text: string) {
  if (Date.now() < next) throw Error('Wait a few seconds before searching again.');
  next = Date.now() + 6200;
  const fields = 'code,product_name,brands,serving_size,nutriments';
  const path = /^\d{8,14}$/.test(text)
    ? 'https://world.openfoodfacts.org/api/v2/product/' + text + '.json?'
    : 'https://search.openfoodfacts.org/search?q=' +
      encodeURIComponent(term(text)) +
      '&page_size=30&';
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 9000);
  try {
    const response = await fetch(path + 'fields=' + fields, {
      signal: abort.signal,
      credentials: 'omit',
      headers: { 'User-Agent': 'FitDillo/0.1 (ACQRON; Android)' },
    });
    if (!response.ok) throw Error();
    const data = await response.json();
    const rows: unknown[] = Array.isArray(data.hits) ? data.hits : [data.product];
    return rows.map(parseProduct).filter((x) => x !== undefined);
  } finally {
    clearTimeout(timeout);
  }
}
