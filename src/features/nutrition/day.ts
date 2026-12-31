import { useFocusEffect } from 'expo-router';
import { useState, useCallback } from 'react';
import { AppState } from 'react-native';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { cutoffKey, trackingDay, minutes } from './timing';

// Recalculate on focus and foreground. Diary readers only wake at rollover.
export function useFoodClock(rollover?: number) {
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setTimeout>;
      function tick() {
        clearTimeout(timer);
        const current = new Date();
        setNow(current);
        const next = new Date(current);
        if (rollover === undefined) next.setSeconds(60, 0);
        else {
          next.setHours(0, rollover, 0, 0);
          if (next <= current) next.setHours(24, rollover, 0, 0);
        }
        timer = setTimeout(tick, next.getTime() - current.getTime() + 20);
      }
      tick();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') tick();
        else clearTimeout(timer);
      });
      return () => {
        clearTimeout(timer);
        subscription.remove();
      };
    }, [rollover]),
  );
  return now;
}

export function useTrackingToday(): Date {
  const clock = useSettingsStore((state) => state.settings[cutoffKey] ?? '00:00');
  const now = useFoodClock(minutes(clock) ?? 0);
  return trackingDay(now, clock);
}
