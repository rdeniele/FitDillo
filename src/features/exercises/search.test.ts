import { openTestDatabase } from '../../../tests/support/nodeConnection';
import { listExercises, seedReferenceData } from './exerciseRepo';
import {
  buildExerciseIndex,
  editDistance,
  filterExercises,
  normalize,
  searchExercises,
  type ExerciseIndex,
} from './search';
import type { Exercise } from './types';

let exercises: Exercise[];
let index: ExerciseIndex;

beforeAll(async () => {
  const db = await openTestDatabase();
  await seedReferenceData(db);
  exercises = await listExercises(db);
  index = buildExerciseIndex(exercises);
  await db.close();
});

const names = (query: string) => searchExercises(index, query).map((exercise) => exercise.name);

describe('normalize', () => {
  it('ignores case, accents and punctuation', () => {
    expect(normalize("  Child's  POSE ")).toBe('child s pose');
    expect(normalize('Piña-colada')).toBe('pina colada');
  });
});

describe('editDistance', () => {
  it('counts single edits and swapped neighbours as one', () => {
    expect(editDistance('squat', 'squat', 2)).toBe(0);
    expect(editDistance('squatt', 'squat', 2)).toBe(1);
    expect(editDistance('deadlfit', 'deadlift', 2)).toBe(1);
    expect(editDistance('bench', 'press', 2)).toBe(3);
  });
});

describe('searchExercises', () => {
  it('returns everything alphabetically for an empty query', () => {
    const all = names('   ');
    expect(all).toHaveLength(exercises.length);
    expect(all).toEqual([...all].sort((first, second) => first.localeCompare(second)));
  });

  it.each(['push-up', 'pushup', 'Push Up', 'PUSH UP'])('finds Push-up for "%s"', (query) => {
    expect(names(query)[0]).toBe('Push-up');
  });

  it('matches alternative names', () => {
    expect(names('ohp')[0]).toBe('Overhead press');
    expect(names('skipping')[0]).toBe('Jump rope');
    expect(names('rdl')).toEqual(
      expect.arrayContaining(['Romanian deadlift', 'Dumbbell Romanian deadlift']),
    );
    expect(names('australian')[0]).toBe('Inverted row');
  });

  it('ranks an exact name above longer names that contain it', () => {
    expect(names('deadlift').slice(0, 1)).toEqual(['Deadlift']);
    expect(names('dip')[0]).toBe('Dip');
  });

  it('tolerates typos in longer words', () => {
    expect(names('benhc press')).toContain('Barbell bench press');
    expect(names('deadlfit')[0]).toBe('Deadlift');
    expect(names('lateral rasie')[0]).toBe('Lateral raise');
  });

  it('does not fuzzy-match very short words', () => {
    expect(names('xyz')).toEqual([]);
  });

  it('finds exercises by muscle or equipment', () => {
    expect(names('chest')).toEqual(expect.arrayContaining(['Push-up', 'Barbell bench press']));
    expect(names('kettlebell')).toContain('Kettlebell swing');
  });

  it('requires every word to match something', () => {
    expect(names('bench zzzzzz')).toEqual([]);
    expect(names('incline dumbbell')[0]).toBe('Incline dumbbell press');
  });
});

describe('filterExercises', () => {
  it('keeps what the available equipment allows, always including bodyweight', () => {
    const result = filterExercises(exercises, { availableEquipment: new Set(['dumbbells']) });
    const resultNames = result.map((exercise) => exercise.name);
    expect(resultNames).toEqual(expect.arrayContaining(['Push-up', 'Lateral raise']));
    expect(resultNames).not.toContain('Barbell bench press');
    // Needs dumbbells and a bench; a bench was not listed.
    expect(resultNames).not.toContain('Dumbbell bench press');
  });

  it('filters by muscle group using primary muscles', () => {
    const back = filterExercises(exercises, { muscleGroup: 'back' });
    expect(back.map((exercise) => exercise.name)).toEqual(
      expect.arrayContaining(['Pull-up', 'Barbell row', 'Deadlift']),
    );
    expect(back.map((exercise) => exercise.name)).not.toContain('Push-up');
  });

  it('combines bodyweight, favorite, custom and recent filters', () => {
    const sample = exercises.slice(0, 3).map((exercise, position) => ({
      ...exercise,
      isFavorite: position === 0,
      isCustom: position === 1,
      lastUsedAt: position === 2 ? 2000 : position === 0 ? 1000 : null,
    }));
    expect(filterExercises(sample, { favoritesOnly: true })).toHaveLength(1);
    expect(filterExercises(sample, { customOnly: true })).toHaveLength(1);
    expect(filterExercises(sample, { recentOnly: true }).map((e) => e.lastUsedAt)).toEqual([
      2000, 1000,
    ]);
    expect(
      filterExercises(exercises, { bodyweightOnly: true }).every(
        (exercise) => exercise.equipmentIds.length === 0,
      ),
    ).toBe(true);
  });
});
