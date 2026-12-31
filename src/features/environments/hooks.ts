import { useMutation, useQuery } from '@tanstack/react-query';

import { getDb } from '@/db/client';
import { useProfileStore } from '@/features/profile/profileStore';
import { queryClient, queryKeys } from '@/lib/query';

import {
  deleteEnvironment,
  listEnvironments,
  saveEnvironment,
  type TrainingEnvironment,
} from './environmentRepo';

const invalidate = () => queryClient.invalidateQueries({ queryKey: queryKeys.environments });

export function useEnvironments() {
  return useQuery({ queryKey: queryKeys.environments, queryFn: () => listEnvironments(getDb()) });
}

/** The environment currently selected for training, or null when none is. */
export function useActiveEnvironment(): TrainingEnvironment | null {
  const activeId = useProfileStore((state) => state.profile.activeEnvironmentId);
  const { data } = useEnvironments();
  return data?.find((environment) => environment.id === activeId) ?? null;
}

export function useSaveEnvironment() {
  return useMutation({
    mutationFn: ({ input, id }: { input: Omit<TrainingEnvironment, 'id'>; id?: string }) =>
      saveEnvironment(getDb(), input, id),
    onSuccess: invalidate,
  });
}

export function useDeleteEnvironment() {
  return useMutation({
    mutationFn: async (id: string) => {
      await deleteEnvironment(getDb(), id);
      // The database already cleared the link; mirror that in memory.
      if (useProfileStore.getState().profile.activeEnvironmentId === id) {
        useProfileStore.setState((state) => ({
          profile: { ...state.profile, activeEnvironmentId: null },
        }));
      }
    },
    onSuccess: invalidate,
  });
}
