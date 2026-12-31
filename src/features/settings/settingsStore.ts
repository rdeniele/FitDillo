import { create } from 'zustand';

import { getDb } from '@/db/client';

import { enabledModules, visibleTabs } from './modules';
import { SETTING_KEYS, setSetting } from './settingsRepo';

/** Used when no default rest has been chosen. Zero means rest timers are off. */
export const FALLBACK_REST_SECONDS = 90;
export const REST_CHOICES = [0, 30, 60, 90, 120, 180, 300] as const;

interface SettingsState {
  settings: Record<string, string>;
  set: (key: string, value: string) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: {},
  set: async (key, value) => {
    await setSetting(getDb(), key, value);
    set({ settings: { ...get().settings, [key]: value } });
  },
}));

export function readDefaultRestSeconds(settings: Readonly<Record<string, string>>): number {
  const stored = Number(settings[SETTING_KEYS.defaultRestSeconds]);
  return Number.isInteger(stored) && stored >= 0 && settings[SETTING_KEYS.defaultRestSeconds] !== ''
    ? stored
    : FALLBACK_REST_SECONDS;
}

export const useDefaultRestSeconds = () =>
  useSettingsStore((state) => readDefaultRestSeconds(state.settings));

/** The primary destinations to show, as a stable comma-joined string for cheap equality. */
export const useVisibleTabs = () =>
  useSettingsStore((state) => visibleTabs(enabledModules(state.settings)).join(','));
