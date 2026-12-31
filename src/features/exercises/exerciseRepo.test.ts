import { openTestDatabase } from '../../../tests/support/nodeConnection';
import { SETTING_KEYS, setSetting } from '../settings/settingsRepo';
import { EQUIPMENT, TRACKING_FIELDS } from './catalog';
import { exerciseDraft } from './draft';
import {
  archiveCustomExercise,
  getExercise,
  listExercises,
  saveCustomExercise,
  seedReferenceData,
  setExerciseFavorite,
} from './exerciseRepo';
import { STARTER_EXERCISES } from './seed/starterExercises';
import { MUSCLES, customExerciseSchema, videoLink } from './types';
import { combinedMuscles, regions } from './anatomy';

describe('exercise guides', () => {
  it('covers every muscle and counts main targets once across the workout', () => {
    expect(Object.keys(regions).sort()).toEqual([...MUSCLES].sort());
    expect(
      combinedMuscles([
        { primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'forearms'] },
        { primaryMuscles: ['triceps', 'chest'], secondaryMuscles: ['forearms'] },
      ]),
    ).toEqual({ primary: ['chest', 'triceps'], secondary: ['forearms'] });
  });
  it('rejects insecure links and credentials', () => {
    for (const link of [
      'http://example.org',
      'javascript:alert(1)',
      'https://user:password@example.org',
      'file:///private',
    ]) {
      expect(videoLink.safeParse(link).success).toBe(false);
    }
  });
  it('persists, copies and clears custom exercise media and muscle data', async () => {
    const db = await openTestDatabase();
    await seedReferenceData(db);
    const input = customExerciseSchema.parse({
      name: 'Cable variant',
      trackingType: 'weight_reps',
      primaryMuscles: ['chest'],
      secondaryMuscles: ['triceps'],
      iconId: 'push_up',
      videoUrl: 'https://example.org/guide',
      equipmentIds: [],
      instructions: '',
    });
    const id = await saveCustomExercise(db, input);
    const saved = await getExercise(db, id);
    expect(saved).toMatchObject(input);
    if (!saved) throw Error('Missing exercise');
    expect(exerciseDraft(saved, true).values).toMatchObject({
      ...input,
      name: 'Cable variant copy',
    });
    await saveCustomExercise(
      db,
      { ...input, videoUrl: '', iconId: undefined, secondaryMuscles: [] },
      id,
    );
    const updated = await getExercise(db, id);
    expect(updated?.videoUrl).toBeFalsy();
    expect(updated?.iconId).toBeFalsy();
    expect(updated?.secondaryMuscles).toEqual([]);
    await db.close();
  });
});

describe('starter exercise data', () => {
  it('has unique ids and names', () => {
    const ids = STARTER_EXERCISES.map((exercise) => exercise.id);
    const names = STARTER_EXERCISES.map((exercise) => exercise.name.toLowerCase());
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(STARTER_EXERCISES.map((exercise) => [exercise.id, exercise] as const))(
    '%s is complete and uses known muscles, equipment and tracking',
    (_id, exercise) => {
      const equipmentIds: string[] = EQUIPMENT.map((item) => item.id);
      expect(exercise.how.length).toBeGreaterThan(40);
      expect(exercise.primary.length).toBeGreaterThan(0);
      expect(TRACKING_FIELDS[exercise.tracking]).toBeDefined();
      for (const muscle of [...exercise.primary, ...(exercise.secondary ?? [])]) {
        expect(MUSCLES).toContain(muscle);
      }
      for (const equipmentId of exercise.equipment ?? []) {
        expect(equipmentIds).toContain(equipmentId);
      }
      const overlap = exercise.primary.filter((muscle) => exercise.secondary?.includes(muscle));
      expect(overlap).toEqual([]);
    },
  );
});

describe('seedReferenceData', () => {
  it('loads every starter exercise with its details, unreviewed', async () => {
    const db = await openTestDatabase();
    expect(await seedReferenceData(db)).toBe(true);

    const exercises = await listExercises(db);
    expect(exercises).toHaveLength(STARTER_EXERCISES.length);
    expect(exercises.every((exercise) => !exercise.isReviewed && !exercise.isCustom)).toBe(true);

    const deadlift = exercises.find((exercise) => exercise.id === 'deadlift');
    expect(deadlift).toMatchObject({
      name: 'Deadlift',
      trackingType: 'weight_reps',
      primaryMuscles: ['glutes', 'hamstrings', 'lower_back'],
      equipmentIds: ['barbell'],
      lastUsedAt: null,
    });
    expect(deadlift?.aliases).toEqual(['Barbell deadlift', 'Conventional deadlift']);
    await db.close();
  });

  it('writes nothing on later launches', async () => {
    const db = await openTestDatabase();
    await seedReferenceData(db);
    expect(await seedReferenceData(db)).toBe(false);
    await db.close();
  });

  it('keeps favorites and custom exercises when the starter set is refreshed', async () => {
    const db = await openTestDatabase();
    await seedReferenceData(db);
    await setExerciseFavorite(db, 'push_up', true);
    const customId = await saveCustomExercise(db, {
      name: 'Sandbag carry',
      trackingType: 'distance_duration',
      primaryMuscles: ['forearms'],
      equipmentIds: [],
      instructions: '',
    });

    await db.run("DELETE FROM exercises WHERE id='bird_dog'");
    await setSetting(db, SETTING_KEYS.starterExercisesVersion, '1');
    expect(await seedReferenceData(db)).toBe(true);
    expect(await getExercise(db, 'bird_dog')).toMatchObject({
      name: 'Bird dog',
      isReviewed: false,
      trackingType: 'reps_only',
    });
    expect(await seedReferenceData(db)).toBe(false);

    expect((await getExercise(db, 'push_up'))?.isFavorite).toBe(true);
    expect((await getExercise(db, customId))?.primaryMuscles).toEqual(['forearms']);
    expect(await listExercises(db)).toHaveLength(STARTER_EXERCISES.length + 1);
    await db.close();
  });
});

describe('custom exercises', () => {
  it('copies editable values under an independent id', async () => {
    const db = await openTestDatabase();
    await seedReferenceData(db);
    const id = await saveCustomExercise(db, {
      name: 'a'.repeat(60),
      trackingType: 'duration',
      primaryMuscles: [],
      equipmentIds: [],
      instructions: 'Hold',
    });
    const original = (await getExercise(db, id))!;
    const copy = exerciseDraft(original, true);
    expect(copy.id).toBeUndefined();
    expect(copy.values.name).toHaveLength(60);
    const saved = await saveCustomExercise(db, copy.values, copy.id);
    expect(saved).not.toBe(id);
    expect((await getExercise(db, id))?.name).toBe(original.name);
    expect((await getExercise(db, saved))?.instructions).toBe('Hold');
    await db.close();
  });
  it('creates, edits and archives without deleting', async () => {
    const db = await openTestDatabase();
    await seedReferenceData(db);

    const id = await saveCustomExercise(db, {
      name: 'Tire flip',
      trackingType: 'reps_only',
      primaryMuscles: ['glutes', 'hamstrings'],
      equipmentIds: [],
      instructions: 'Lift and flip.',
    });
    expect(await getExercise(db, id)).toMatchObject({
      name: 'Tire flip',
      isCustom: true,
      source: 'You',
      primaryMuscles: ['glutes', 'hamstrings'],
    });

    await saveCustomExercise(
      db,
      {
        name: 'Tyre flip',
        trackingType: 'weight_reps',
        primaryMuscles: ['glutes'],
        equipmentIds: ['kettlebell'],
        instructions: '',
      },
      id,
    );
    expect(await getExercise(db, id)).toMatchObject({
      name: 'Tyre flip',
      trackingType: 'weight_reps',
      primaryMuscles: ['glutes'],
      equipmentIds: ['kettlebell'],
    });

    await archiveCustomExercise(db, id);
    expect((await listExercises(db)).some((exercise) => exercise.id === id)).toBe(false);
    expect((await getExercise(db, id))?.archivedAt).not.toBeNull();
    await db.close();
  });

  it('refuses to edit or archive starter exercises', async () => {
    const db = await openTestDatabase();
    await seedReferenceData(db);
    const input = {
      name: 'Hijacked',
      trackingType: 'reps_only' as const,
      primaryMuscles: [],
      equipmentIds: [],
      instructions: '',
    };
    await expect(saveCustomExercise(db, input, 'push_up')).rejects.toThrow('Only custom');
    await archiveCustomExercise(db, 'push_up');
    expect((await getExercise(db, 'push_up'))?.archivedAt).toBeNull();
    expect((await getExercise(db, 'push_up'))?.name).toBe('Push-up');
    await db.close();
  });

  it('validates input', () => {
    const base = {
      trackingType: 'reps_only',
      primaryMuscles: [],
      equipmentIds: [],
      instructions: '',
    };
    expect(customExerciseSchema.safeParse({ ...base, name: '   ' }).success).toBe(false);
    expect(customExerciseSchema.safeParse({ ...base, name: 'x'.repeat(61) }).success).toBe(false);
    expect(customExerciseSchema.safeParse({ ...base, name: ' Sled push ' })).toMatchObject({
      success: true,
      data: { name: 'Sled push' },
    });
  });
});
