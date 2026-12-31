import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { getDb } from '@/db/client';
import { useProfileStore } from '@/features/profile/profileStore';
import type { Routine } from '@/features/routines/types';
import { getRoutine } from '@/features/routines/routineRepo';

import { useActiveWorkoutStore } from './activeWorkoutStore';

/** A neutral name for a workout started without a routine. */
export function defaultWorkoutName(date: Date): string {
  const hour = date.getHours();
  if (hour >= 4 && hour < 12) return 'Morning workout';
  if (hour >= 12 && hour < 18) return 'Afternoon workout';
  if (hour >= 18 && hour < 22) return 'Evening workout';
  return 'Night workout';
}

/**
 * Starts a workout (empty, or from a routine) and opens it. If one is already in
 * progress it is opened instead: there is only ever one active workout.
 */
export function useStartWorkout() {
  const router = useRouter();
  const [starting, setStarting] = useState(false);

  const start = useCallback(
    async (routineId?: string, suggestion?: Routine) => {
      const store = useActiveWorkoutStore.getState();
      if (store.workout) {
        router.push('/workout/active');
        return;
      }
      setStarting(true);
      try {
        const routine = suggestion
          ? { ...suggestion, id: null }
          : routineId
            ? await getRoutine(getDb(), routineId)
            : null;
        if (routineId && !routine) {
          useActiveWorkoutStore.setState({
            saveError: 'This routine is no longer available. Choose another routine.',
          });
          return;
        }
        const started = await store.start({
          name: routine?.name ?? defaultWorkoutName(new Date()),
          routine,
          environmentId: useProfileStore.getState().profile.activeEnvironmentId,
        });
        if (started) router.push('/workout/active');
      } catch {
        useActiveWorkoutStore.setState({
          saveError: 'The workout could not be started. Try again.',
        });
      } finally {
        setStarting(false);
      }
    },
    [router],
  );

  return { start, starting };
}
