import { openTestDatabase } from '../../../tests/support/nodeConnection';
import { seedReferenceData } from '../exercises/exerciseRepo';
import { STARTER_EXERCISES } from '../exercises/seed/starterExercises';
import { DEFAULT_PROFILE } from '../profile/types';
import { loadProfile } from '../profile/profileRepo';
import { getSetting } from '../settings/settingsRepo';
import { listEnvironments } from '../environments/environmentRepo';
import { saveRoutine, getRoutine } from '../routines/routineRepo';
import { toRoutine } from './routine';
import { saveFitness } from './repository';
import { profileKey, preferences, read, defaults, decision } from './model';
import { makePlan, mealIdeas, targets, signature, adjustment, type Inputs } from './plan';

const input: Inputs = {
  year: 2026,
  place: null,
  profile: {
    ...DEFAULT_PROFILE,
    birthYear: 1996,
    weightKg: 80,
    heightCm: 180,
    goals: ['fat_loss'],
  },
  p: { activity: 'Moderately active', experience: 'Intermediate', sex: 'Male' },
};
const config = defaults(input.p);
it('calculates a modest deficit and consistent macros, independent of appearance', () => {
  const n = targets(input, config)!;
  expect(n.bmr).toBe(1780);
  expect(n.tdee).toBe(2759);
  expect(n.kcal).toBe(2538);
  expect(n.protein * 4 + n.carbs * 4 + n.fat * 9).toBeCloseTo(n.kcal, -1);
  expect(n.waterMl).toBe(2400);
  expect(targets({ ...input, p: { ...input.p, build: 'Slim' } }, config)).toEqual(n);
  expect(targets({ ...input, p: { ...input.p, sex: undefined } }, config)?.range).toEqual([
    1614, 1780,
  ]);
  expect(targets(input, { ...config, energy: 'Maintain' })?.kcal).toBe(n.tdee);
  expect(
    targets({ ...input, profile: { ...input.profile, goals: ['gain', 'fat_loss'] } }, config)?.kcal,
  ).toBe(n.tdee);
});
it('withholds inappropriate estimates and unrestricted recommendations', () => {
  for (const profile of [
    { birthYear: 2010 },
    { birthYear: null },
    { weightKg: 44 },
    { heightCm: null },
  ]) {
    expect(
      targets({ ...input, profile: { ...input.profile, ...profile } }, config),
    ).toBeUndefined();
  }
  expect(targets({ ...input, p: { ...input.p, skipNutrition: true } }, config)).toBeUndefined();
  expect(mealIdeas({ allergies: 'peanut' }, 0)).toEqual([]);
  expect(mealIdeas({ avoid: 'specific diet' }, 0)).toEqual([]);
  const vegan = mealIdeas({ diet: 'Vegan', budget: 'Very low', favorites: 'tokwa' }, 0);
  expect(vegan[0]).toContain('Tokwa');
  expect(vegan.join(' ')).not.toMatch(/chicken|egg|salmon|yogurt|bangus/i);
});
it('keeps rest, respects available equipment and avoids empty training days', () => {
  for (const days of [0, 1, 2, 3, 4, 5, 6, 7]) {
    for (const experience of ['Beginner', 'Intermediate', 'Advanced'] as const) {
      for (const variant of [0, 1, 2, 3, 4]) {
        const p = makePlan({ ...input, p: { experience } }, { ...config, variant, days });
        const sessions = p.sessions.filter((s) => s.exercises.length);
        expect(sessions).toHaveLength(Math.min(days, 6));
        for (const e of sessions.flatMap((s) => s.exercises)) {
          const item = STARTER_EXERCISES.find((x) => x.id === e.id)!;
          expect(item.equipment ?? []).toHaveLength(0);
          if (experience === 'Beginner') expect(item.difficulty).toBe('beginner');
        }
      }
    }
  }
});
it('persists optional preferences and generates an editable routine using local IDs', async () => {
  const db = await openTestDatabase();
  try {
    await seedReferenceData(db);
    const result = await saveFitness(db, input.profile, input.p, {
      name: 'Home',
      kind: 'home',
      equipmentIds: ['dumbbells'],
    });
    const profile = await loadProfile(db);
    expect(profile).toEqual(result.profile);
    expect(read(preferences, (await getSetting(db, profileKey))!)).toEqual(input.p);
    const place = (await listEnvironments(db))[0]!;
    const session = makePlan({ ...input, place }, config).sessions[0]!;
    expect(session.exercises.some((e) => e.id === 'goblet_squat')).toBe(true);
    const routine = toRoutine(session, place.id);
    await saveRoutine(db, routine);
    expect(await getRoutine(db, routine.id)).toEqual(routine);
    await expect(
      saveFitness(db, { ...profile, name: 'Changed' }, input.p, {
        name: 'Invalid',
        kind: 'home',
        equipmentIds: ['missing'],
      }),
    ).rejects.toThrow();
    expect(await loadProfile(db)).toEqual(profile);
    expect(await listEnvironments(db)).toHaveLength(1);
  } finally {
    await db.close();
  }
});
it('requires plan review on input changes and handles corrupt data', () => {
  expect(read(decision, '{invalid')).toBeUndefined();
  expect(signature(input)).not.toEqual(
    signature({ ...input, p: { ...input.p, allergies: 'egg' } }),
  );
  expect(signature(input)).toBe(signature({ ...input, p: { ...input.p, dismissed: true } }));
  expect(adjustment([], [], 0)).toBeUndefined();
  expect(
    adjustment(
      [],
      [
        { day: '2026-03-25', weight: 80 },
        { day: '2026-03-11', weight: 85 },
      ],
      Date.parse('2026-03-26'),
    ),
  ).toContain('measurements');
});
