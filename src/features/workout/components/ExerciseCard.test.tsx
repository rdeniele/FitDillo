import { useActiveWorkoutStore } from '../activeWorkoutStore';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { createSet } from '../engine';
import { ExerciseCard } from './ExerciseCard';

jest.mock('@/db/client', () => ({ getDb: jest.fn() }));
jest.mock('@/features/exercises/components/ExerciseGuide', () => ({ ExerciseBadge: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

it('switches units for existing values and previous sets without modifying the load', async () => {
  const set = createSet({ id: 'example', weightKg: 20, reps: 10 });
  await render(
    <ExerciseCard
      exercise={{
        id: 'block',
        exerciseId: 'bench',
        exerciseName: 'Bench press',
        trackingType: 'weight_reps',
        restSeconds: null,
        notes: '',
        sets: [set],
      }}
      previous={[createSet({ weightKg: 10, reps: 6 })]}
      previousStart={0}
      units={{ weight: 'kg', distance: 'km' }}
      defaultRestSeconds={90}
      isFirst
      isLast
      onReplace={jest.fn()}
    />,
  );
  expect(screen.getByTestId('set-weight-example')).toHaveDisplayValue('20');
  await fireEvent.press(screen.getByTestId('weight-options-bench'));
  await fireEvent.press(screen.getByLabelText('Pounds (lb)'));
  expect(screen.getByTestId('set-weight-example')).toHaveDisplayValue('44.09');
  expect(screen.getByText('22.05 lb × 6')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('weight-options-bench'));
  await fireEvent.press(screen.getByLabelText('Kilograms (kg)'));
  expect(screen.getByTestId('set-weight-example')).toHaveDisplayValue('20');
  expect(set.weightKg).toBe(20);
  const update = jest
    .spyOn(useActiveWorkoutStore.getState(), 'updateSet')
    .mockImplementation(() => undefined);
  try {
    await fireEvent.press(screen.getByTestId('set-previous-example'));
    expect(update).toHaveBeenCalledWith(
      'block',
      'example',
      expect.objectContaining({ weightKg: 20, reps: 10 }),
    );
  } finally {
    update.mockRestore();
  }
  await fireEvent.press(screen.getByTestId('quick-note-bench'));
  expect(screen.getByTestId('exercise-note-bench')).toBeTruthy();
});
