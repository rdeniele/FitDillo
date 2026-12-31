import { MUSCLE_GROUPS, MUSCLE_LABELS, equipmentName, type MuscleGroupId } from './catalog';
import type { Exercise } from './types';

/** Lowercases, strips accents and punctuation, and collapses whitespace. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const compact = (text: string) => normalize(text).replace(/ /g, '');

interface IndexedExercise {
  exercise: Exercise;
  /** Name with no spaces, so "pushup", "push up" and "push-up" all compare equal. */
  compactName: string;
  compactAliases: string[];
  nameTokens: string[];
  aliasTokens: string[];
  /** Muscles and equipment: lets "chest" or "dumbbell" find exercises by attribute. */
  attributeTokens: string[];
}

export type ExerciseIndex = readonly IndexedExercise[];

export function buildExerciseIndex(exercises: readonly Exercise[]): ExerciseIndex {
  return exercises.map((exercise) => ({
    exercise,
    compactName: compact(exercise.name),
    compactAliases: exercise.aliases.map(compact),
    nameTokens: normalize(exercise.name).split(' '),
    aliasTokens: exercise.aliases.flatMap((alias) => normalize(alias).split(' ')),
    attributeTokens: [
      ...exercise.primaryMuscles.map((muscle) => MUSCLE_LABELS[muscle]),
      ...exercise.secondaryMuscles.map((muscle) => MUSCLE_LABELS[muscle]),
      ...exercise.equipmentIds.map(equipmentName),
    ].flatMap((label) => normalize(label).split(' ')),
  }));
}

/**
 * Edit distance counting insertions, deletions, substitutions and swapped neighbours
 * (optimal string alignment). Returns early with `limit + 1` once the limit is exceeded.
 */
export function editDistance(first: string, second: string, limit: number): number {
  if (Math.abs(first.length - second.length) > limit) return limit + 1;
  let twoBack: number[] = [];
  let previous = Array.from({ length: second.length + 1 }, (_, index) => index);

  for (let row = 1; row <= first.length; row += 1) {
    const current = [row];
    let rowMinimum = row;
    for (let column = 1; column <= second.length; column += 1) {
      const cost = first[row - 1] === second[column - 1] ? 0 : 1;
      let value = Math.min(
        (previous[column] ?? 0) + 1,
        (current[column - 1] ?? 0) + 1,
        (previous[column - 1] ?? 0) + cost,
      );
      const swapped =
        row > 1 &&
        column > 1 &&
        first[row - 1] === second[column - 2] &&
        first[row - 2] === second[column - 1];
      if (swapped) value = Math.min(value, (twoBack[column - 2] ?? 0) + 1);
      current.push(value);
      rowMinimum = Math.min(rowMinimum, value);
    }
    if (rowMinimum > limit) return limit + 1;
    twoBack = previous;
    previous = current;
  }
  return previous[second.length] ?? limit + 1;
}

/** Short words must match exactly; longer words tolerate one or two typos. */
function allowedTypos(token: string): number {
  if (token.length < 4) return 0;
  return token.length < 8 ? 1 : 2;
}

/** Best typo distance from a query token to a candidate, also trying it as a prefix. */
function fuzzyDistance(queryToken: string, candidate: string): number {
  const limit = allowedTypos(queryToken);
  if (limit === 0) return Number.POSITIVE_INFINITY;
  const whole = editDistance(queryToken, candidate, limit);
  const prefix = editDistance(queryToken, candidate.slice(0, queryToken.length), limit);
  const best = Math.min(whole, prefix);
  return best > limit ? Number.POSITIVE_INFINITY : best;
}

function scoreExercise(
  entry: IndexedExercise,
  queryTokens: string[],
  compactQuery: string,
): number {
  if (entry.compactName === compactQuery) return 100;
  if (entry.compactAliases.includes(compactQuery)) return 95;
  if (entry.compactName.startsWith(compactQuery)) return 90;
  if (entry.compactAliases.some((alias) => alias.startsWith(compactQuery))) return 85;
  if (entry.compactName.includes(compactQuery)) return 75;
  if (entry.compactAliases.some((alias) => alias.includes(compactQuery))) return 70;

  // Every word typed must be accounted for; the weakest match sets the score.
  let score = 60;
  for (const queryToken of queryTokens) {
    if (entry.nameTokens.some((token) => token.startsWith(queryToken))) continue;
    if (entry.aliasTokens.some((token) => token.startsWith(queryToken))) {
      score = Math.min(score, 55);
      continue;
    }
    if (entry.attributeTokens.some((token) => token.startsWith(queryToken))) {
      score = Math.min(score, 45);
      continue;
    }
    const distance = Math.min(
      ...[...entry.nameTokens, ...entry.aliasTokens].map((token) =>
        fuzzyDistance(queryToken, token),
      ),
    );
    if (!Number.isFinite(distance)) return 0;
    score = Math.min(score, 30 - distance * 5);
  }
  return score;
}

/**
 * Ranks exercises against what was typed. Matches names, aliases, muscles and equipment,
 * ignores spacing and punctuation, and tolerates small typos. An empty query returns
 * everything in alphabetical order.
 */
export function searchExercises(index: ExerciseIndex, query: string): Exercise[] {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) {
    return index
      .map((entry) => entry.exercise)
      .sort((first, second) => first.name.localeCompare(second.name));
  }
  const queryTokens = normalizedQuery.split(' ');
  const compactQuery = normalizedQuery.replace(/ /g, '');

  return index
    .map((entry) => ({ entry, score: scoreExercise(entry, queryTokens, compactQuery) }))
    .filter((result) => result.score > 0)
    .sort(
      (first, second) =>
        second.score - first.score ||
        first.entry.exercise.name.localeCompare(second.entry.exercise.name),
    )
    .map((result) => result.entry.exercise);
}

export interface ExerciseFilters {
  muscleGroup?: MuscleGroupId;
  /** Keep only exercises doable with this equipment. Bodyweight exercises always pass. */
  availableEquipment?: ReadonlySet<string>;
  bodyweightOnly?: boolean;
  customOnly?: boolean;
  favoritesOnly?: boolean;
  recentOnly?: boolean;
}

export function filterExercises(
  exercises: readonly Exercise[],
  filters: ExerciseFilters,
): Exercise[] {
  const groupMuscles: readonly string[] | undefined = MUSCLE_GROUPS.find(
    (group) => group.id === filters.muscleGroup,
  )?.muscles;

  const filtered = exercises.filter((exercise) => {
    if (groupMuscles && !exercise.primaryMuscles.some((muscle) => groupMuscles.includes(muscle))) {
      return false;
    }
    if (
      filters.availableEquipment &&
      !exercise.equipmentIds.every((id) => filters.availableEquipment?.has(id))
    ) {
      return false;
    }
    if (filters.bodyweightOnly && exercise.equipmentIds.length > 0) return false;
    if (filters.customOnly && !exercise.isCustom) return false;
    if (filters.favoritesOnly && !exercise.isFavorite) return false;
    if (filters.recentOnly && exercise.lastUsedAt === null) return false;
    return true;
  });

  // "Recent" reads most naturally newest-first; other filters keep the incoming order.
  return filters.recentOnly
    ? filtered.sort((first, second) => (second.lastUsedAt ?? 0) - (first.lastUsedAt ?? 0))
    : filtered;
}
