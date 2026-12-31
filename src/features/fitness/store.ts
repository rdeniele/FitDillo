import { useMemo } from 'react';
import { useSettingsStore } from '../settings/settingsStore';
import { useProfile } from '../profile/profileStore';
import { useActiveEnvironment } from '../environments/hooks';
import { decision, planKey, preferences, profileKey, read } from './model';
import { makePlan, signature } from './plan';
import { useLocalToday } from '@/lib/useLocalToday';

export function useFitness() {
  const profile = useProfile();
  const place = useActiveEnvironment();
  const year = useLocalToday().getFullYear();
  const raw = useSettingsStore((s) => s.settings[profileKey]);
  const stored = useSettingsStore((s) => s.settings[planKey]);
  return useMemo(() => {
    const p = read(preferences, raw) ?? {};
    const input = { profile, place, year, p };
    const saved = read(decision, stored);
    const key = signature(input);
    const current = saved?.signature === key ? saved : undefined;
    const accepted = current?.status === 'accepted' ? makePlan(input, current.config) : undefined;
    return { input, key, current, accepted, stale: !!saved && !current };
  }, [profile, place, year, raw, stored]);
}
export function useAcceptedPlan() {
  return useFitness().accepted;
}
