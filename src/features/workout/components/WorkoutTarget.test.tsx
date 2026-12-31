import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { getDb } from '@/db/client';
import { queryClient } from '@/lib/query';
import { openTestDatabase } from '../../../../tests/support/nodeConnection';
import { saveEnvironment } from '@/features/environments/environmentRepo';
import { seedReferenceData } from '@/features/exercises/exerciseRepo';
import { useActiveWorkoutStore } from '../activeWorkoutStore';
import { createWorkout, addExercise, createSet, finishWorkout } from '../engine';
import { saveActiveWorkout, completeWorkout, loadActiveWorkout } from '../workoutRepo';
import { WorkoutTarget } from './WorkoutTarget';

jest.mock('@/db/client', () => ({ getDb: jest.fn() }));

it('reads the workout gym and two saved sessions, then fills an editable set only on request', async () => {
  const db = await openTestDatabase();
  jest.mocked(getDb).mockReturnValue(db);
  const store = useActiveWorkoutStore;
  try {
    await seedReferenceData(db);
    const gym = await saveEnvironment(db, {
      kind: 'home',
      name: 'Garage',
      equipmentIds: ['barbell', 'squat_rack'],
      weightsKg: { barbell: [50, 52.5] },
    });
    const now = Date.now();
    const makeWorkout = (time: number) =>
      addExercise(createWorkout({ name: 'Legs', environmentId: gym, now: time }), {
        id: 'barbell_back_squat',
        name: 'Squat',
        trackingType: 'weight_reps',
      });
    for (const days of [6, 2]) {
      const time = now - days * 86400000;
      const past = makeWorkout(time);
      past.exercises[0]!.sets = [createSet({ weightKg: 50, reps: 10, completedAt: time + 1000 })];
      await completeWorkout(db, finishWorkout(past, time + 2000)!);
    }
    const workout = makeWorkout(now);
    const exercise = workout.exercises[0]!;
    exercise.sets = [createSet({ targetRepsMin: 8, targetRepsMax: 10 })];
    await saveActiveWorkout(db, workout);
    store.setState({ workout });
    const onFilled = jest.fn();
    const view = await render(
      <QueryClientProvider client={queryClient}>
        <WorkoutTarget
          exercise={exercise}
          units={{ weight: 'kg', distance: 'km' }}
          onFilled={onFilled}
        />
      </QueryClientProvider>,
    );
    expect(await screen.findByText('52.5 kg × 8')).toBeTruthy();
    expect(screen.getByText('Garage')).toBeTruthy();
    expect(store.getState().workout?.exercises[0]?.sets[0]?.reps).toBeNull();
    await fireEvent.press(screen.getByTestId('fill-target'));
    expect(onFilled).toHaveBeenCalledTimes(1);
    expect((await loadActiveWorkout(db))?.exercises[0]?.sets[0]).toMatchObject({
      weightKg: 52.5,
      reps: 8,
      completedAt: null,
      targetRepsMax: 10,
    });
    await view.unmount();
  } finally {
    store.setState({ workout: null });
    queryClient.clear();
    await db.close();
  }
});
