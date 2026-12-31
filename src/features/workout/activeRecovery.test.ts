import { getDb } from '@/db/client';
import { seedReferenceData } from '@/features/exercises/exerciseRepo';
import { openTestDatabase } from '../../../tests/support/nodeConnection';
import { useActiveWorkoutStore } from './activeWorkoutStore';
import { loadActiveWorkout } from './workoutRepo';

jest.mock('@/db/client', () => ({ getDb: jest.fn() }));

it('restores live edits, completed sets, pauses and rest deadlines from SQLite after leaving the logger', async () => {
  const db = await openTestDatabase();
  jest.mocked(getDb).mockReturnValue(db);
  const state = useActiveWorkoutStore.getState;
  try {
    await seedReferenceData(db);
    expect(await state().start({ name: 'Push day', environmentId: null })).toBe(true);
    state().addExercise({ id: 'push_up', name: 'Push-up', trackingType: 'reps_only' });
    const block = state().workout!.exercises[0]!;
    state().updateSet(block.id, block.sets[0]!.id, { reps: 10 });
    expect(state().toggleSet(block.id, block.sets[0]!.id, 90)).toBe(true);
    state().addSet(block.id);
    state().updateSet(block.id, state().workout!.exercises[0]!.sets[1]!.id, { reps: 7 });
    state().pause();
    state().setNotes('Finish later');
    const active = state().workout;
    expect(active?.restEndsAt).toBeGreaterThan(active!.startedAt);
    // Read immediately. No debounce, timer or background flush required.
    const restored = await loadActiveWorkout(db);
    expect(restored).toEqual(active);
    await state().hydrate(restored);
    expect(state().workout).toEqual(active);
    await state().discard();
    expect(await loadActiveWorkout(db)).toBeNull();
  } finally {
    await state().hydrate(null);
    await db.close();
  }
});
