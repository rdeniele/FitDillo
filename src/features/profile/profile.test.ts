import type { Database } from '@/db/types';
import {
  deleteEnvironment,
  listEnvironments,
  saveEnvironment,
} from '@/features/environments/environmentRepo';
import { seedReferenceData } from '@/features/exercises/exerciseRepo';
import { getAllSettings, getSetting, setSetting } from '@/features/settings/settingsRepo';
import { readDefaultRestSeconds } from '@/features/settings/settingsStore';

import { openTestDatabase } from '../../../tests/support/nodeConnection';
import { fromDetailsForm, profileDetailsSchema, toDetailsForm } from './profileForm';
import { loadProfile, saveProfile } from './profileRepo';
import { DEFAULT_PROFILE, type Profile } from './types';

// The settings store imports the app database module, which needs the native binding.
jest.mock('@/db/client', () => ({ getDb: jest.fn() }));

let db: Database;
beforeEach(async () => {
  db = await openTestDatabase();
  await seedReferenceData(db);
});
afterEach(() => db.close());

describe('profile storage', () => {
  it('returns defaults before anything is saved', async () => {
    expect(await loadProfile(db)).toEqual(DEFAULT_PROFILE);
  });

  it('saves and reloads every field, keeping goal order', async () => {
    const environmentId = await saveEnvironment(db, {
      name: 'Home',
      kind: 'home',
      equipmentIds: [],
    });
    const profile: Profile = {
      name: 'Ron',
      birthYear: 1996,
      heightCm: 172,
      weightKg: 78.4,
      weightUnit: 'lb',
      lengthUnit: 'in',
      distanceUnit: 'mi',
      theme: 'dark',
      goals: ['strength', 'fat_loss'],
      activeEnvironmentId: environmentId,
      onboardedAt: 1_700_000_000_000,
    };
    await saveProfile(db, profile);
    expect(await loadProfile(db)).toEqual(profile);

    await saveProfile(db, { ...profile, goals: ['muscle'], name: '  Ron D  ' });
    expect(await loadProfile(db)).toMatchObject({ goals: ['muscle'], name: 'Ron D' });
  });

  it('clears the selected place when that place is deleted', async () => {
    const environmentId = await saveEnvironment(db, {
      name: 'Gym',
      kind: 'commercial',
      equipmentIds: ['barbell'],
    });
    await saveProfile(db, { ...DEFAULT_PROFILE, activeEnvironmentId: environmentId });
    await deleteEnvironment(db, environmentId);
    expect((await loadProfile(db)).activeEnvironmentId).toBeNull();
  });
});

describe('profile details form', () => {
  const valid = {
    name: 'Ron',
    age: '30',
    height: '172',
    weight: '78',
    weightUnit: 'kg',
    lengthUnit: 'cm',
  };
  const errorsFor = (values: object) => {
    const result = profileDetailsSchema.safeParse({ ...valid, ...values });
    return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
  };

  it('accepts everything empty, because every field is optional', () => {
    expect(errorsFor({ name: '', age: '', height: '', weight: '' })).toEqual([]);
  });

  it('flags values that are probably typos or in the wrong unit', () => {
    expect(errorsFor({ age: '7' })).toEqual(['age']);
    expect(errorsFor({ age: 'abc' })).toEqual(['age']);
    expect(errorsFor({ height: '5.9' })).toEqual(['height']);
    expect(errorsFor({ height: '68', lengthUnit: 'in' })).toEqual([]);
    expect(errorsFor({ weight: '900' })).toEqual(['weight']);
    expect(errorsFor({ weight: '172', weightUnit: 'lb' })).toEqual([]);
  });

  it('converts to metric for storage and back for display', () => {
    const stored = fromDetailsForm(
      { name: ' Ron ', age: '30', height: '68', weight: '172', weightUnit: 'lb', lengthUnit: 'in' },
      2026,
    );
    expect(stored).toMatchObject({
      name: 'Ron',
      birthYear: 1996,
      weightUnit: 'lb',
      lengthUnit: 'in',
    });
    expect(stored.heightCm).toBeCloseTo(172.72, 2);
    expect(stored.weightKg).toBeCloseTo(78.018, 3);

    expect(toDetailsForm({ ...DEFAULT_PROFILE, ...stored }, 2027)).toMatchObject({
      age: '31',
      height: '68',
      weight: '172',
    });
  });

  it('stores empty fields as null rather than zero', () => {
    expect(
      fromDetailsForm(
        { name: '', age: '', height: '', weight: '', weightUnit: 'kg', lengthUnit: 'cm' },
        2026,
      ),
    ).toMatchObject({ birthYear: null, heightCm: null, weightKg: null });
  });
});

describe('environments', () => {
  it('stores equipment, and none for a bodyweight-only place', async () => {
    const gymId = await saveEnvironment(db, {
      name: ' Fitness Zone ',
      kind: 'commercial',
      equipmentIds: ['dumbbells', 'barbell', 'barbell'],
    });
    await saveEnvironment(db, { name: 'Park', kind: 'bodyweight', equipmentIds: ['barbell'] });

    expect(await listEnvironments(db)).toEqual([
      {
        id: gymId,
        name: 'Fitness Zone',
        kind: 'commercial',
        equipmentIds: ['barbell', 'dumbbells'],
      },
      { id: expect.any(String), name: 'Park', kind: 'bodyweight', equipmentIds: [] },
    ]);

    await saveEnvironment(
      db,
      { name: 'Fitness Zone', kind: 'commercial', equipmentIds: ['bench'] },
      gymId,
    );
    expect((await listEnvironments(db))[0]?.equipmentIds).toEqual(['bench']);
  });
});

describe('settings', () => {
  it('stores, overwrites and lists values', async () => {
    expect(await getSetting(db, 'missing')).toBeNull();
    await setSetting(db, 'workout.default_rest_seconds', '120');
    await setSetting(db, 'workout.default_rest_seconds', '60');
    expect(await getSetting(db, 'workout.default_rest_seconds')).toBe('60');
    expect(await getAllSettings(db)).toMatchObject({ 'workout.default_rest_seconds': '60' });
  });

  it('reads the default rest, falling back when unset or unreadable', () => {
    expect(readDefaultRestSeconds({})).toBe(90);
    expect(readDefaultRestSeconds({ 'workout.default_rest_seconds': '0' })).toBe(0);
    expect(readDefaultRestSeconds({ 'workout.default_rest_seconds': '180' })).toBe(180);
    expect(readDefaultRestSeconds({ 'workout.default_rest_seconds': 'soon' })).toBe(90);
    expect(readDefaultRestSeconds({ 'workout.default_rest_seconds': '' })).toBe(90);
  });
});
