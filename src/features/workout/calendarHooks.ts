import { useQuery, useMutation } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { getDb } from '@/db/client';
import { queryClient, queryKeys } from '@/lib/query';
import { dayKey, startOfDay } from '@/lib/time';
import { changePlan, readCalendar, type PlanChange } from './calendar';

export function useCalendar(date: Date) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  return useQuery({
    queryKey: [...queryKeys.calendar, first.getTime()],
    queryFn: () => readCalendar(getDb(), first),
  });
}

export function usePlanChange() {
  return useMutation({
    mutationFn: (change: PlanChange) => changePlan(getDb(), change),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.calendar }),
  });
}

export function useLocalToday() {
  const [today, setToday] = useState(() => startOfDay(new Date()));
  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setTimeout>;
      const refresh = () => {
        clearTimeout(timer);
        const now = new Date();
        setToday((last) =>
          dayKey(last) === dayKey(now) && last.getTimezoneOffset() === now.getTimezoneOffset()
            ? last
            : startOfDay(now),
        );
        const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        timer = setTimeout(refresh, Math.max(100, next.getTime() - now.getTime() + 100));
      };
      refresh();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') refresh();
      });
      return () => {
        clearTimeout(timer);
        subscription.remove();
      };
    }, []),
  );
  return today;
}
