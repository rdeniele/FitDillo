import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback } from 'react';
import { getDb } from '@/db/client';
import { readInsights } from './insights';

export function useInsights() {
  const focused = useIsFocused();
  const query = useQuery({
    queryKey: ['workouts', 'insights'],
    queryFn: () => readInsights(getDb(), Date.now()),
    refetchInterval: focused ? 60000 : false,
  });
  const { refetch } = query;
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );
  return query;
}
