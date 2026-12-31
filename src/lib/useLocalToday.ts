import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { dayKey, startOfDay } from '@/lib/time';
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
