import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { getDb } from '@/db/client';
import { queryClient, queryKeys } from '@/lib/query';
import { readMuscleLog } from './muscleActivity';

import {
  deleteWorkout,
  getExerciseBests,
  getExerciseSessions,
  getWorkout,
  getWorkoutRecords,
  getWorkoutTotals,
  listWorkoutHistory,
} from './workoutRepo';

export function useMuscleLog() {
  return useQuery({
    queryKey: [...queryKeys.workouts, 'muscle-log'],
    queryFn: async () => {
      const now = Date.now();
      return { now, rows: await readMuscleLog(getDb(), now) };
    },
    staleTime: 0,
    refetchInterval: 60000,
  });
}

export function useHistoryPages() {
  const size = 30;
  return useInfiniteQuery({
    queryKey: [...queryKeys.workoutHistory, 'pages'],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const rows = await listWorkoutHistory(getDb(), size + 1, pageParam);
      return {
        items: rows.slice(0, size),
        next: rows.length > size ? pageParam + size : undefined,
      };
    },
    getNextPageParam: (page) => page.next,
  });
}

export function useWorkoutHistory(limit = 50) {
  return useQuery({
    queryKey: [...queryKeys.workoutHistory, limit],
    queryFn: () => listWorkoutHistory(getDb(), limit),
  });
}

/** A stored workout together with the records it set. */
export function useWorkoutDetail(id: string) {
  return useQuery({
    queryKey: queryKeys.workout(id),
    queryFn: async () => {
      const db = getDb();
      const workout = await getWorkout(db, id);
      return workout ? { workout, records: await getWorkoutRecords(db, id) } : null;
    },
  });
}

export function useWorkoutTotals() {
  return useQuery({ queryKey: queryKeys.workoutTotals, queryFn: () => getWorkoutTotals(getDb()) });
}

export function useExerciseSessions(exerciseId: string) {
  return useQuery({
    queryKey: queryKeys.exerciseSessions(exerciseId),
    queryFn: async () => {
      const db = getDb();
      return {
        sessions: await getExerciseSessions(db, exerciseId, 5),
        bests: await getExerciseBests(db, exerciseId),
      };
    },
  });
}

export function useDeleteWorkout() {
  return useMutation({
    mutationFn: (id: string) => deleteWorkout(getDb(), id),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.workouts }),
        queryClient.invalidateQueries({ queryKey: queryKeys.exercises }),
      ]),
  });
}

/**
 * The current time, refreshed on an interval while `running`. Only timer readouts use
 * this, so a ticking clock re-renders one text node rather than the whole screen.
 */
export function useNow(running: boolean, intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    let timer: ReturnType<typeof setInterval> | undefined;
    function refresh(state: string) {
      clearInterval(timer);
      if (state === 'active') {
        tick();
        timer = setInterval(tick, intervalMs);
      }
    }
    const first = setTimeout(() => refresh(AppState.currentState ?? 'active'), 0);
    const subscription = AppState.addEventListener('change', refresh);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      subscription.remove();
    };
  }, [running, intervalMs]);
  return now;
}
