import { QueryClient } from '@tanstack/react-query';

/**
 * All data is local SQLite, so it only changes when this app writes. Queries therefore
 * never go stale on their own; writers invalidate the keys they affect.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      gcTime: 5 * 60 * 1000,
      retry: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      // Local reads work offline; never pause them waiting for a network.
      networkMode: 'always',
    },
    mutations: { networkMode: 'always', retry: false },
  },
});

export const queryKeys = {
  exercises: ['exercises'] as const,
  exercise: (id: string) => ['exercises', 'detail', id] as const,
  exerciseSessions: (id: string) => ['exercises', 'sessions', id] as const,
  environments: ['environments'] as const,
  routines: ['routines'] as const,
  routine: (id: string) => ['routines', 'detail', id] as const,
  workouts: ['workouts'] as const,
  calendar: ['workouts', 'calendar'] as const,
  workoutHistory: ['workouts', 'history'] as const,
  workout: (id: string) => ['workouts', 'detail', id] as const,
  workoutWeek: (weekStart: number) => ['workouts', 'calendar', 'week', weekStart] as const,
  workoutTotals: ['workouts', 'totals'] as const,
};
