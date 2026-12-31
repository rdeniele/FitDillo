export type WeightUnit = 'kg' | 'lb';
export type LengthUnit = 'cm' | 'in';
export type DistanceUnit = 'km' | 'mi';

const KG_PER_LB = 0.45359237;
const CM_PER_IN = 2.54;
const METRES_PER: Record<DistanceUnit, number> = { km: 1000, mi: 1609.344 };

export const toKg = (value: number, unit: WeightUnit) =>
  unit === 'lb' ? value * KG_PER_LB : value;
export const fromKg = (kg: number, unit: WeightUnit) => (unit === 'lb' ? kg / KG_PER_LB : kg);

export const toCm = (value: number, unit: LengthUnit) =>
  unit === 'in' ? value * CM_PER_IN : value;
export const fromCm = (cm: number, unit: LengthUnit) => (unit === 'in' ? cm / CM_PER_IN : cm);

export const toMetres = (value: number, unit: DistanceUnit) => value * METRES_PER[unit];
export const fromMetres = (metres: number, unit: DistanceUnit) => metres / METRES_PER[unit];

/** Formats with at most `maxDecimals` places and no trailing zeros: 60, 62.5, 132.28. */
export function formatNumber(value: number, maxDecimals = 2): string {
  const factor = 10 ** maxDecimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return String(rounded);
}

export const formatWeight = (kg: number, unit: WeightUnit) =>
  `${formatNumber(fromKg(kg, unit))} ${unit}`;

export const formatDistance = (metres: number, unit: DistanceUnit) =>
  `${formatNumber(fromMetres(metres, unit))} ${unit}`;

/**
 * Parses what a person types into a numeric field. Accepts a decimal comma.
 * Returns null for empty, negative or non-numeric input rather than guessing.
 */
export function parseDecimal(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d{1,7}(\.\d{0,3})?$|^\.\d{1,3}$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

export function parseWholeNumber(text: string): number | null {
  const normalized = text.trim();
  if (!/^\d{1,6}$/.test(normalized)) return null;
  return Number(normalized);
}
