import { fireEvent, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/design/theme';
import { createSet } from '../engine';
import { suggestTarget } from '../progression';
import type { WorkoutExercise, WorkoutSet } from '../types';
import { TargetPanel } from './TargetPanel';

jest.mock('../progression', () => ({ suggestTarget: jest.fn() }));

const target = { weightKg: 20, reps: 9 };
const exercise: WorkoutExercise = {
  id: 'block',
  exerciseId: 'bench',
  exerciseName: 'Bench press',
  trackingType: 'weight_reps',
  notes: '',
  restSeconds: null,
  sets: [createSet({ setType: 'warmup' }), createSet({ id: 'first' }), createSet({ id: 'second' })],
};
const props = {
  exercise,
  sessions: [
    {
      workoutId: 'previous',
      workoutName: 'Push',
      endedAt: 1000,
      trackingType: exercise.trackingType,
      sets: [createSet({ completedAt: 900, weightKg: 20, reps: 8 })],
    },
  ],
  environment: null,
  equipmentIds: ['barbell'],
  units: { weight: 'lb', distance: 'mi' } as const,
  now: 2000,
  onFill: jest.fn(),
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(suggestTarget).mockReturnValue({ kind: 'reps', target, reason: 'Try one more rep.' });
});

it.each(['light', 'dark'] as const)('fills only on request in %s mode', async (preference) => {
  await render(
    <ThemeProvider preference={preference}>
      <TargetPanel {...props} />
    </ThemeProvider>,
  );
  expect(screen.getByText(/44.09 lb × 8/)).toBeTruthy();
  expect(screen.getByText('44.09 lb × 9')).toBeTruthy();
  expect(screen.getByText('Try one more rep.')).toBeTruthy();
  expect(props.onFill).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Fill working set 1' }));
  expect(props.onFill).toHaveBeenCalledWith('first', target);
});

it('asks about dumbbells before suggesting a weight and explains the pair total', async () => {
  await render(<TargetPanel {...props} equipmentIds={['dumbbells']} />);
  expect(suggestTarget).not.toHaveBeenCalled();
  expect(screen.queryByTestId('fill-target')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Pair total'));
  expect(suggestTarget).toHaveBeenLastCalledWith(expect.objectContaining({ dumbbellCount: 2 }));
  expect(screen.getByText('22.05 lb per dumbbell')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('One dumbbell'));
  expect(suggestTarget).toHaveBeenLastCalledWith(expect.objectContaining({ dumbbellCount: 1 }));
  expect(screen.queryByText(/per dumbbell/)).toBeNull();
  expect(props.onFill).not.toHaveBeenCalled();
});

it.each<Partial<WorkoutSet>>([{ completedAt: 0 }, { weightKg: 0 }, { reps: 3 }, { rpe: 7 }])(
  'never overwrites or skips a started first set %o',
  async (entry) => {
    const sets = [createSet(entry), createSet()];
    await render(<TargetPanel {...props} exercise={{ ...exercise, sets }} />);
    expect(screen.queryByTestId('fill-target')).toBeNull();
    expect(props.onFill).not.toHaveBeenCalled();
  },
);

it('explains missing history without offering a fill', async () => {
  jest.mocked(suggestTarget).mockReturnValue({ kind: 'hold', reason: 'No history yet.' });
  await render(<TargetPanel {...props} sessions={[]} equipmentIds={['dumbbells']} />);
  expect(screen.getByText('No history yet.')).toBeTruthy();
  expect(screen.queryByTestId('fill-target')).toBeNull();
});
