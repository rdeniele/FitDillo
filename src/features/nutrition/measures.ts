import { parseDecimal } from '@/lib/units';
import { servingOptions, type Entry, type Food } from './log';
export function measures(food: Food) {
  const listed = servingOptions(food);
  const cup = listed.find((p) => /^1 cup\b/i.test(p.label));
  const partial = listed.find((p) => /^0\.\d+ cups?\b/i.test(p.label));
  const tbsp = listed.find((p) => /^1 tbsp\b/i.test(p.label));
  const tsp = listed.find((p) => /^1 tsp\b/i.test(p.label));
  const base = cup ?? tbsp ?? tsp ?? partial;
  const mass =
    cup?.grams ??
    (tbsp
      ? tbsp.grams * 16
      : tsp
        ? tsp.grams * 48
        : partial
          ? partial.grams / parseFloat(partial.label)
          : undefined);
  return { listed, base, mass };
}
export function measuresForCup(grams: number) {
  return [
    ['Cup', 1],
    ['Small bowl', 1],
    ['Medium bowl', 1.5],
    ['Large bowl', 2],
    ['Tablespoon', 1 / 16],
    ['Teaspoon', 1 / 48],
    ['Ladle', 0.5],
    ['Fist', 1],
    ['Cupped hand', 0.5],
    ['Thumb', 1 / 16],
    ['Thumb tip', 1 / 48],
  ].map((pair) => ({
    label: String(pair[0]),
    grams: grams * Number(pair[1]),
    fraction: Number(pair[1]),
  }));
}

export type Unit = { label: string; grams: number; approx?: boolean };
export type Selection = { unit: Unit; count: string };
export const gram: Unit = { label: 'Gram', grams: 1 };

function priority(label: string) {
  if (
    /^(?:medium\b|piece\b|breast|drumstick|thigh|wing|slice|fillet|link|frankfurter|patty|egg|fruit\b|cookie|roll\b|bar\b|large egg|large$|square|package serving)/i.test(
      label,
    )
  )
    return 0;
  if (/^(?:oz\b|ounce|lb\b|pound|g\b|gram|unit\b|quantity|serving\b|cubic inch)/i.test(label))
    return 5;
  if (/^(?:cup|tbsp|tsp|fl oz|tablespoon|teaspoon)/i.test(label)) return 3;
  return 2;
}
function listedUnit(label: string, grams: number, food: string): Unit {
  const match = label.match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
  if (!match || !match[2] || !Number(match[1])) return { label, grams };
  let text = match[2];
  if (
    Number(match[1]) !== 1 &&
    !/^(?:breasts?|pieces?|slices?|cups?|cookies?|crackers?|chips?|nuts?|almonds?|candies|tablespoons?|teaspoons?|tbsp|tsp|oz|fl oz|bars?|grapes?|berries|wings?|squares?|rolls?|links?|eggs?|patties|biscuits?|nuggets?)\b/i.test(
      text,
    )
  )
    return { label, grams };
  text = text
    .replace(
      /^(pieces|cups|breasts|slices|cookies|crackers|chips|nuts|almonds|tablespoons|teaspoons|bars|grapes|wings|squares|rolls|links|eggs|biscuits|nuggets)\b/i,
      (s) => s.slice(0, -1),
    )
    .replace(/^candies\b/i, 'candy')
    .replace(/^patties\b/i, 'patty')
    .replace(/^tbsp\b/i, 'tablespoon')
    .replace(/^tsp\b/i, 'teaspoon');
  if (/^(small|medium|large)$/i.test(text) && /\begg\b/i.test(food)) text += ' egg';
  return { label: text.charAt(0).toUpperCase() + text.slice(1), grams: grams / Number(match[1]) };
}
export function unitsFor(food: Food, customCup?: number): Unit[] {
  const { listed, mass } = measures(food);
  const name = (
    food.source.startsWith('Open Food Facts') ? food.name.split(' · ')[0]! : food.name
  ).toLowerCase();
  const units: Unit[] = [];
  function add(label: string, grams: number, approx = true) {
    if (grams > 0 && grams <= 100000 && !units.some((u) => u.label === label))
      units.push({ label, grams, approx });
  }
  if (food.labelGrams) {
    if (food.labelPieces) add('Piece', food.labelGrams / food.labelPieces, false);
    add('Package serving', food.labelGrams, false);
  }
  const specific = listed
    .map((o) => listedUnit(o.label, o.grams, name))
    .sort((a, b) => priority(a.label) - priority(b.label));
  for (const u of specific.filter((u) => priority(u.label) < 3)) add(u.label, u.grams, false);
  if (
    /chocolate/.test(name) &&
    !/(milk,|drink|syrup|powder|cookie|cake|cereal|ice cream|yogurt|pudding|spread|sauce|wafer|muffin|beverage|protein|granola|chips|mix|pie|shake|frosting|doughnut|brownie|hot cocoa)/.test(
      name,
    )
  ) {
    add('Square', 5);
    add('Small piece', 10);
    add('Mini bar', 20);
    add('Regular bar', 45);
  } else if (/^(candies|candy|hard candy|gummy|gummies|caramels?)\b/.test(name)) {
    add('Piece', 5);
    add('Small piece', 3);
    add('Large piece', 10);
  }
  const meat =
    /\b(chicken|manok|pork|beef|steak|fish|salmon|tuna|tilapia|turkey|bangus|baboy|tofu)\b/.test(
      name,
    ) &&
    !/\b(soup|broth|stock|sauce|rice|salad|pizza|sandwich|noodles|gravy|flavor|paste|seasoning|fat|oil|bouillon)\b/.test(
      name,
    );
  if (meat) {
    if (/chicken|manok/.test(name)) {
      if (/drumstick/.test(name) && !units.some((u) => /drumstick/i.test(u.label)))
        add('Drumstick · edible part', 75);
      if (/breast/.test(food.name.toLowerCase()) && !units.some((u) => /breast/i.test(u.label)))
        add('Breast fillet', 150);
      if (/wing/.test(name) && !units.some((u) => /wing/i.test(u.label)))
        add('Wing · edible part', 30);
    }
    add('Palm', 85);
    add('Half palm', 42.5);
  }
  for (const u of specific.filter((u) => priority(u.label) === 3))
    if (!customCup || !/^(cup|tablespoon|teaspoon)$/i.test(u.label)) add(u.label, u.grams, false);
  const cup =
    customCup ??
    mass ??
    (/^(?:sinangag|garlic pork rice bowl|cooked rice)/.test(name)
      ? 160
      : /^ginisang monggo/.test(name)
        ? 220
        : undefined);
  if (cup) {
    for (const o of measuresForCup(cup)) add(o.label, o.grams);
    add('Glass · 1 cup', cup);
    add('Handful · ¼ cup', cup / 4);
    add('Scoop · ½ cup', cup / 2);
    add('Mug · 1½ cups', cup * 1.5);
    add('Fluid ounce', cup / 8);
  }
  if (food.recipeGrams)
    units.unshift({ label: 'Recipe portion', grams: food.recipeGrams, approx: true });
  for (const u of specific.filter((u) => priority(u.label) > 3)) add(u.label, u.grams, false);
  return units;
}
export function initialSelection(food: Food, serving?: number): Selection {
  if (serving) return { unit: { label: 'Serving', grams: serving }, count: '1' };
  const unit = unitsFor(food)[0];
  return unit ? { unit, count: '1' } : { unit: gram, count: '' };
}
export function portionMass({ unit, count }: Selection) {
  const n = parseDecimal(count);
  if (!n) return null;
  const mass = Number((n * unit.grams).toFixed(3));
  return mass > 0 && mass <= 100000 ? mass : null;
}
export function portionText(portion: NonNullable<Entry['portion']>) {
  return (portion.approx ? '≈ ' : '') + portion.count + ' × ' + portion.label;
}
export function preview(food: Food, serving?: number) {
  const { unit, count } = initialSelection(food, serving);
  return count
    ? (unit.approx ? '≈ ' : '') +
        Math.round((food.kcal * unit.grams) / 100) +
        ' kcal · 1 × ' +
        unit.label
    : 'Choose a portion';
}
