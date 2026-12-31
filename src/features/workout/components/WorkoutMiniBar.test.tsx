import { fireEvent, render, screen } from '@testing-library/react-native';
import { useActiveWorkoutStore } from '../activeWorkoutStore';
import { createWorkout, addExercise, pauseWorkout, toggleSetCompleted, updateSet } from '../engine';
import { WorkoutMiniBar } from './WorkoutMiniBar';

const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
  useIsFocused: () => true,
}));
jest.mock('@/db/client', () => ({ getDb: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

it('reviews incomplete sets before ending and lets the user keep and reopen the session', async () => {
  const start = addExercise(
    createWorkout({ name: 'Push day', environmentId: null, now: 1000 }),
    { id: 'push_up', name: 'Push-up', trackingType: 'reps_only' },
    2,
  );
  const block = start.exercises[0]!;
  const setId = block.sets[0]!.id;
  const edited = updateSet(start, block.id, setId, { reps: 8 });
  const paused = pauseWorkout(toggleSetCompleted(edited, block.id, setId, 5000).workout, 66000);
  useActiveWorkoutStore.setState({ workout: paused });
  const view = await render(<WorkoutMiniBar />);
  expect(screen.getByText('01:05')).toBeTruthy();
  expect(screen.getByText('Paused')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('mini-end'));
  expect(screen.getByText(/1 unfinished set will be omitted/)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Keep training'));
  expect(useActiveWorkoutStore.getState().workout).toEqual(paused);
  await fireEvent.press(screen.getByLabelText(/Return to workout, Push day/));
  expect(mockNavigate).toHaveBeenCalledWith('/workout/active');
  await view.unmount();
  useActiveWorkoutStore.setState({ workout: null });
});
