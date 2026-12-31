import { useMutation, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { getDb } from '@/db/client';
import { queryClient, queryKeys } from '@/lib/query';

import {
  archiveCustomExercise,
  getExercise,
  listExercises,
  saveCustomExercise,
  setExerciseFavorite,
} from './exerciseRepo';
import { buildExerciseIndex } from './search';
import type { CustomExerciseInput } from './types';

const invalidateExercises = () => queryClient.invalidateQueries({ queryKey: queryKeys.exercises });

/** The whole library, loaded once and searched in memory. */
export function useExercises() {
  const query = useQuery({ queryKey: queryKeys.exercises, queryFn: () => listExercises(getDb()) });
  const index = useMemo(() => buildExerciseIndex(query.data ?? []), [query.data]);
  return { query, index };
}

export function useExercise(id: string) {
  return useQuery({ queryKey: queryKeys.exercise(id), queryFn: () => getExercise(getDb(), id) });
}

export function useSaveCustomExercise() {
  return useMutation({
    mutationFn: ({ input, id }: { input: CustomExerciseInput; id?: string }) =>
      saveCustomExercise(getDb(), input, id),
    onSuccess: invalidateExercises,
  });
}

export function useArchiveExercise() {
  return useMutation({
    mutationFn: (id: string) => archiveCustomExercise(getDb(), id),
    onSuccess: () =>
      Promise.all([
        invalidateExercises(),
        // Routines list exercise names, and may include the archived one.
        queryClient.invalidateQueries({ queryKey: queryKeys.routines }),
      ]),
  });
}

export function useToggleFavorite() {
  return useMutation({
    mutationFn: ({ id, favorite }: { id: string; favorite: boolean }) =>
      setExerciseFavorite(getDb(), id, favorite),
    onSuccess: invalidateExercises,
  });
}
