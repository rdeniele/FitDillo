import { z } from 'zod';
export const photoKey = 'nutrition.personalPalette.v1';
const examples = z
  .array(
    z.object({
      name: z.string().min(1),
      grams: z.number().positive().max(100000).optional(),
      bins: z.array(z.number().nonnegative().max(1)).length(64),
    }),
  )
  .max(40);
export type Example = z.infer<typeof examples>[number];
export function readExamples(value?: string) {
  try {
    return examples.parse(JSON.parse(value ?? '[]'));
  } catch {
    return [];
  }
}

// 4 bins per channel. Collapse spatial information to avoid retaining the image.
export function histogram(pixels: Uint8Array) {
  if (pixels.length !== 32 * 32 * 4) throw Error('Expected 32 by 32 RGBA');
  const bins = Array<number>(64).fill(0);
  for (let i = 0; i < pixels.length; i += 4) {
    const key = (pixels[i]! >> 6) * 16 + (pixels[i + 1]! >> 6) * 4 + (pixels[i + 2]! >> 6);
    bins[key] = bins[key]! + 1 / 1024;
  }
  return bins;
}
export function nearest(bins: number[], items: Example[]) {
  return matchExample(bins, items)?.name;
}
export function matchExample(bins: number[], items: Example[]) {
  // Total variation distance. Conservative heuristic cutoffs, not probabilities.
  const ranked = items
    .map(({ name, bins: ref, grams }) => ({
      name,
      grams,
      distance: bins.reduce((sum, b, i) => sum + Math.abs(b - ref[i]!), 0) / 2,
    }))
    .sort((a, b) => a.distance - b.distance);
  const best = ranked[0];
  if (!best || best.distance > 0.22) return;
  if (ranked.some((r) => r.name !== best.name && r.distance - best.distance < 0.08)) return;
  return best;
}
export function remember(items: Example[], next: Example) {
  return [next, ...items.filter((item) => item.bins.some((v, i) => v !== next.bins[i]))].slice(
    0,
    40,
  );
}
