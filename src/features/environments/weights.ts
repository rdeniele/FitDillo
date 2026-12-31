import { formatNumber, fromKg, parseDecimal, toKg, type WeightUnit } from '@/lib/units';

export function describeLoads(values: number[], unit: WeightUnit) {
  return values.map((kg) => formatNumber(fromKg(kg, unit), 3)).join(' ');
}

export function parseLoads(text: string, unit: WeightUnit, original: number[] = []) {
  if (!text.trim()) return [];
  const result = new Set<number>();
  for (const token of text.trim().split(/\s+/)) {
    const amount = parseDecimal(token);
    if (amount === null || amount <= 0) return null;
    // Reuse the original value after changing units, avoiding rounding drift on edit.
    const existing = original.find((kg) => Number(describeLoads([kg], unit)) === amount);
    result.add(existing ?? toKg(amount, unit));
  }
  return [...result].sort((a, b) => a - b);
}
