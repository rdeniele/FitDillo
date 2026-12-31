import { useMutation, useQuery } from '@tanstack/react-query';

import { getDb } from '@/db/client';
import { queryClient, queryKeys } from '@/lib/query';

import {
  deleteRoutine,
  duplicateRoutine,
  getRoutine,
  listRoutines,
  saveRoutine,
} from './routineRepo';
import type { Routine } from './types';

const invalidate = () =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.routines }),
    queryClient.invalidateQueries({ queryKey: queryKeys.calendar }),
  ]);

export function useRoutines() {
  return useQuery({ queryKey: queryKeys.routines, queryFn: () => listRoutines(getDb()) });
}

export function useRoutine(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.routine(id ?? 'new'),
    queryFn: () => (id ? getRoutine(getDb(), id) : null),
    enabled: Boolean(id),
  });
}

export function useSaveRoutine() {
  return useMutation({
    mutationFn: (routine: Routine) => saveRoutine(getDb(), routine),
    onSuccess: invalidate,
  });
}

export function useDeleteRoutine() {
  return useMutation({
    mutationFn: (id: string) => deleteRoutine(getDb(), id),
    onSuccess: invalidate,
  });
}

export function useDuplicateRoutine() {
  return useMutation({
    mutationFn: (id: string) => duplicateRoutine(getDb(), id),
    onSuccess: invalidate,
  });
}
