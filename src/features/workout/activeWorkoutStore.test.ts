import { useActiveWorkoutStore } from './activeWorkoutStore';
import { addExercise, createWorkout, createSet, replaceExercise, updateSet } from './engine';
import { deleteWorkout, saveActiveWorkout, saveSet, saveWorkoutMeta } from './workoutRepo';

jest.mock('@/db/client', () => ({ getDb: () => ({}) }));
jest.mock('./workoutRepo', () => ({
  deleteWorkout: jest.fn(),
  saveActiveWorkout: jest.fn(),
  saveSet: jest.fn(),
  saveWorkoutMeta: jest.fn(),
}));

const store = useActiveWorkoutStore;
const workout = addExercise(createWorkout({ name: 'Test', environmentId: null, now: 10 }), {
  id: 'squat',
  name: 'Squat',
  trackingType: 'weight_reps',
});

beforeEach(() => {
  jest.resetAllMocks();
  store.setState({ workout, saveError: null });
});

describe('optional targets', () => {
  const block = workout.exercises[0]!;
  const first = block.sets[0]!;
  const target = { weightKg: 42, reps: 8 };
  it('fills only the first normal set and saves immediately without marking it complete', () => {
    jest.mocked(saveSet).mockResolvedValue(undefined);
    const warmup = createSet({ setType: 'warmup' });
    const later = createSet();
    const active = { ...block, sets: [warmup, { ...first, targetRepsMax: 10 }, later] };
    store.setState({ workout: { ...workout, exercises: [active] } });
    expect(store.getState().fillTarget(active, warmup.id, target)).toBe(false);
    expect(store.getState().fillTarget(active, later.id, target)).toBe(false);
    expect(store.getState().fillTarget(active, first.id, target)).toBe(true);
    expect(store.getState().fillTarget(active, first.id, target)).toBe(false);
    expect(saveSet).toHaveBeenCalledTimes(1);
    expect(saveSet).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ ...target, id: first.id, completedAt: null, targetRepsMax: 10 }),
    );
    expect(store.getState().workout?.restEndsAt).toBeNull();
    expect(store.getState().workout?.exercises[0]?.sets[2]).toEqual(later);
  });
  it('rejects a stale suggestion after replacement or manual entry', () => {
    const swapped = replaceExercise(workout, block.id, {
      id: 'curl',
      name: 'Curl',
      trackingType: 'weight_reps',
    });
    store.setState({ workout: swapped });
    expect(store.getState().fillTarget(block, first.id, target)).toBe(false);
    const edited = updateSet(workout, block.id, first.id, { reps: 4 });
    store.setState({ workout: edited });
    expect(store.getState().fillTarget(block, first.id, target)).toBe(false);
    expect(store.getState().fillTarget(edited.exercises[0]!, first.id, target)).toBe(false);
    expect(saveSet).not.toHaveBeenCalled();
  });
  it('rejects nonfinite or incomplete targets', () => {
    for (const bad of [
      { weightKg: null, reps: 3 },
      { weightKg: Infinity, reps: 2 },
      { weightKg: 10, reps: -1 },
    ]) {
      expect(store.getState().fillTarget(block, first.id, bad)).toBe(false);
    }
    expect(saveSet).not.toHaveBeenCalled();
  });
});

it('keeps a failed write visible until the full workout is saved', async () => {
  jest.mocked(saveSet).mockRejectedValueOnce(new Error('No space'));
  jest.mocked(saveWorkoutMeta).mockResolvedValue(undefined);
  jest.mocked(saveActiveWorkout).mockResolvedValue(undefined);
  const block = workout.exercises[0]!;
  store.getState().updateSet(block.id, block.sets[0]!.id, { reps: 8 });
  await store.getState().flush();
  expect(store.getState().saveError).toBeTruthy();
  store.getState().pause();
  await store.getState().flush();
  expect(saveWorkoutMeta).toHaveBeenCalled();
  expect(store.getState().saveError).toBeTruthy();
  await store.getState().retrySave();
  expect(saveActiveWorkout).toHaveBeenCalledWith({}, store.getState().workout);
  expect(store.getState().saveError).toBeNull();
});

it('keeps the session open when discarding fails', async () => {
  jest.mocked(deleteWorkout).mockRejectedValueOnce(new Error('Disk error'));
  await expect(store.getState().discard()).rejects.toThrow('Disk error');
  expect(store.getState().workout).toEqual(workout);
  expect(store.getState().saveError).toContain('still open');
});
