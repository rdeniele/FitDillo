import { fireEvent, render, screen } from '@testing-library/react-native';
import PlanScreen from '../../../app/fitness-plan';
import { createContext, useState, useContext } from 'react';
const mockReport = jest.fn(() => ({ data: { now: 1 } }));
const mockContext = createContext({ tab: 'overview', setParams: (_params: { tab: string }) => {} });
const mockUseParams = function useParams() {
  return useContext(mockContext);
};
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockUseParams(),
  useRouter: () => mockUseParams(),
}));
function Harness() {
  const [tab, set] = useState('overview');
  return (
    <mockContext.Provider value={{ tab, setParams: (params) => set(params.tab) }}>
      <PlanScreen />
    </mockContext.Provider>
  );
}
jest.setTimeout(30000);
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
  useSafeAreaInsets: () => ({ bottom: 0 }),
}));
jest.mock('@/components/TodayExtras', () => ({ TodayExtras: () => null }));
jest.mock('@/components/brand/Logo', () => ({ LogoMark: () => null }));
jest.mock('@/components/insights/TrainingReport', () => ({ PlanSuggestions: () => null }));
jest.mock('@/features/exercises/components/ExerciseGuide', () => ({ ExerciseBadge: () => null }));
jest.mock('@/components/insights/ProgressGraphs', () => ({
  ProgressGraphs: () => {
    mockReport();
    return null;
  },
}));
jest.mock('@/features/checkins/hooks', () => ({ useCheckins: () => ({ query: { data: [] } }) }));
jest.mock('@/features/workout/hooks', () => ({ useWorkoutHistory: () => ({ data: [] }) }));
jest.mock('@/features/workout/useStartWorkout', () => ({ useStartWorkout: () => ({}) }));
jest.mock('@/features/workout/activeWorkoutStore', () => ({
  useActiveWorkoutStore: () => undefined,
}));
jest.mock('@/features/routines/hooks', () => ({ useSaveRoutine: () => ({}) }));
jest.mock('@/features/environments/hooks', () => ({
  useEnvironments: () => ({ isSuccess: true }),
}));
jest.mock('@/features/fitness/store', () => ({
  useFitness: () => ({
    key: 'test',
    input: { profile: { goals: [] }, p: { days: 0 }, year: 2026, place: null },
  }),
}));
jest.mock('@/features/settings/settingsStore', () => ({ useVisibleTabs: () => 'food' }));
jest.mock('@/lib/useLocalToday', () => ({ useLocalToday: () => new Date(2026, 0, 5) }));
jest.mock('@/lib/haptics', () => ({ hapticTick: jest.fn() }));
jest.mock('@/db/client', () => ({ getDb: jest.fn() }));
it('opens Overview, loads the report only on Progress and retains draft options across tabs', async () => {
  await render(<Harness />);
  expect(screen.getByTestId('fitness-overview')).toBeTruthy();
  expect(screen.queryByText('Accept plan')).toBeNull();
  await fireEvent.press(screen.getByLabelText('My Plan'));
  await fireEvent.press(screen.getByText('Customize'));
  await fireEvent.press(screen.getByLabelText('Easy'));
  expect(mockReport).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText('Progress'));
  expect(mockReport).toHaveBeenCalled();
  expect(screen.queryByText('Accept plan')).toBeNull();
  await fireEvent.press(screen.getByLabelText('My Plan'));
  expect(screen.getByLabelText('Easy')).toBeChecked();
  expect(screen.getByText('Accept plan')).toBeTruthy();
});
