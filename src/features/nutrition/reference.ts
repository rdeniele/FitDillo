import type { Food } from './log';
type Row = [string, string, number, number, number, number, number, [string, number][]];
function records(): Row[] {
  return require('../../../assets/usda.json');
}
export function normalize(text: string) {
  return text
    .trim()
    .toLowerCase()
    .replace(/\b(?:hot[- ]?dogs?|frankfurters?)\b/g, 'hot dog')
    .replace(/\bcand(?:ies|y)\b/g, 'candy')
    .replace(
      /\b(breast|drumstick|thigh|wing|egg|banana|cookie|sausage|nugget|apple|slice|burger|roll|bar)s\b/g,
      '$1',
    )
    .replace(/chocolates\b/g, 'chocolate');
}
let byId: Map<string, Row> | undefined;
let index: { row: Row; normalized: string }[] | undefined;
export function searchReference(text: string): Food[] {
  const query = normalize(text);
  if (query.length < 3 || /^\d+$/.test(query)) return [];
  const words = query.split(/\s+/);
  index ??= records().map((row) => ({ row, normalized: normalize(row[1]) }));
  return index
    .filter(({ normalized }) => words.every((w) => normalized.includes(w)))
    .sort(
      (a, b) =>
        Number(b.normalized.startsWith(query)) - Number(a.normalized.startsWith(query)) ||
        a.row[1].length - b.row[1].length,
    )
    .slice(0, 24)
    .map((item) => item.row)
    .map(([id, name, kcal, protein, carbs, fat, fiber]) => ({
      name: name.replace(/^Frankfurter, /i, 'Hot dog · '),
      source: 'USDA SR Legacy 2018, FDC ' + id + ' - ' + name,
      kcal,
      protein,
      carbs,
      fat,
      fiber,
    }));
}
export function extraMeasures(id: string) {
  byId ??= new Map(records().map((r) => [r[0], r]));
  return (
    byId
      .get(id)?.[7]
      .map(([label, grams], i) => ({ label, grams, portion: id + '-' + i, fdc: id })) ?? []
  );
}
